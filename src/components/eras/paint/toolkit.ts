/**
 * Painting tools for the era posters: seeded noise, pixel fields, soft light,
 * wet reflections, rim light and print grain. Every mark comes from code and
 * from the numbers of one listening year. Nothing here loads an image, calls a
 * model or touches the network.
 *
 * The gradient noise, colour ramps, eased glow and size-stepping blur are
 * adapted from the cover engine of Nova DAW, by the same author (MIT licence).
 */
import { hashSeed, mulberry32 } from '../../../utils/seededRandom';

/** Posters are composed in design units: 1000 wide by 1500 tall, a 2:3 sheet. */
export const SHEET_WIDTH = 1000;
export const SHEET_HEIGHT = 1500;
export const TAU = Math.PI * 2;

export type Rgb = [number, number, number];
export type Pixel = [number, number, number, number];
export type PixelPainter = (x: number, y: number, out: Pixel) => void;
export type Point = readonly [number, number];
export type Box = readonly [x: number, y: number, width: number, height: number];

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
export const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function rgbOf(hex: string): Rgb {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

export function mixHex(from: string, to: string, t: number): string {
  const a = rgbOf(from);
  const b = rgbOf(to);
  return `#${a
    .map((value, index) => Math.round(clamp(lerp(value, b[index], t), 0, 255)).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function rgba(hex: string, alpha: number): string {
  const [red, green, blue] = rgbOf(hex);
  return `rgba(${red},${green},${blue},${clamp(alpha)})`;
}

export interface Noise {
  /** Gradient noise, about -1..1. */
  noise: (x: number, y: number) => number;
  /** Cloud-like sum of octaves, about -1..1. */
  fbm: (x: number, y: number, octaves?: number) => number;
  /** Sharp crests for stone and mountains, about 0..1. */
  ridge: (x: number, y: number, octaves?: number) => number;
}

/** The same seed always gives the same field. */
export function createNoise(seed: number): Noise {
  const random = mulberry32(seed);
  const order = Array.from({ length: 256 }, (_, index) => index);
  for (let index = 255; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  const table = new Uint8Array(512);
  for (let index = 0; index < 512; index += 1) table[index] = order[index & 255];
  const gradX = Float32Array.from({ length: 256 }, (_, index) => Math.cos((index / 256) * TAU));
  const gradY = Float32Array.from({ length: 256 }, (_, index) => Math.sin((index / 256) * TAU));

  const noise = (x: number, y: number) => {
    const cellX = Math.floor(x);
    const cellY = Math.floor(y);
    const fx = x - cellX;
    const fy = y - cellY;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const row = table[cellY & 255];
    const nextRow = table[(cellY + 1) & 255];
    const a = table[(cellX & 255) + row];
    const b = table[((cellX + 1) & 255) + row];
    const c = table[(cellX & 255) + nextRow];
    const d = table[((cellX + 1) & 255) + nextRow];
    const top = lerp(gradX[a] * fx + gradY[a] * fy, gradX[b] * (fx - 1) + gradY[b] * fy, u);
    const bottom = lerp(
      gradX[c] * fx + gradY[c] * (fy - 1),
      gradX[d] * (fx - 1) + gradY[d] * (fy - 1),
      u,
    );
    return lerp(top, bottom, v) * 1.41;
  };
  const fbm = (x: number, y: number, octaves = 5) => {
    let sum = 0;
    let amplitude = 0.5;
    let px = x;
    let py = y;
    for (let octave = 0; octave < octaves; octave += 1) {
      sum += noise(px, py) * amplitude;
      px = px * 2.03 + 17.1;
      py = py * 2.03 + 9.7;
      amplitude *= 0.5;
    }
    return sum;
  };
  const ridge = (x: number, y: number, octaves = 5) => {
    let sum = 0;
    let amplitude = 0.55;
    let px = x;
    let py = y;
    for (let octave = 0; octave < octaves; octave += 1) {
      const crest = 1 - Math.abs(noise(px, py));
      sum += crest * crest * amplitude;
      px = px * 2.1 + 5.3;
      py = py * 2.1 + 31.7;
      amplitude *= 0.47;
    }
    return sum;
  };
  return { noise, fbm, ridge };
}

export type Ramp = Float32Array;
export type Stop = readonly [at: number, color: string];

/** 256 colours between the given stops. */
export function makeRamp(stops: readonly Stop[]): Ramp {
  const colors = stops.map(([at, color]) => [at, rgbOf(color)] as const);
  const ramp = new Float32Array(256 * 3);
  for (let index = 0; index < 256; index += 1) {
    const t = index / 255;
    let segment = 0;
    while (segment < colors.length - 2 && t > colors[segment + 1][0]) segment += 1;
    const [fromAt, from] = colors[segment];
    const [toAt, to] = colors[Math.min(colors.length - 1, segment + 1)];
    const k = clamp((t - fromAt) / Math.max(1e-6, toAt - fromAt));
    for (let channel = 0; channel < 3; channel += 1) {
      ramp[index * 3 + channel] = lerp(from[channel], to[channel], k);
    }
  }
  return ramp;
}

export function shade(out: Pixel, ramp: Ramp, t: number): void {
  const index = Math.round(clamp(t) * 255) * 3;
  out[0] = ramp[index];
  out[1] = ramp[index + 1];
  out[2] = ramp[index + 2];
}

/** Adds light to a pixel without leaving the range. */
export function addLight(out: Pixel, color: Rgb, amount: number): void {
  out[0] += (255 - out[0]) * (color[0] / 255) * amount;
  out[1] += (255 - out[1]) * (color[1] / 255) * amount;
  out[2] += (255 - out[2]) * (color[2] / 255) * amount;
}

/** Moves a pixel towards a colour. */
export function tint(out: Pixel, color: Rgb, amount: number): void {
  const k = clamp(amount);
  out[0] += (color[0] - out[0]) * k;
  out[1] += (color[1] - out[1]) * k;
  out[2] += (color[2] - out[2]) * k;
}

/**
 * A working sheet. Inside a worker there is no document, and an offscreen
 * canvas answers to the same drawing calls.
 */
export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw the era poster.');
  context.imageSmoothingQuality = 'high';
  return context;
}

/**
 * Keeps the page responsive: long pixel loops ask it for a rest, and it hands
 * the thread back to the browser once the current slice has lasted too long.
 */
export class Pace {
  private sliceStart = performance.now();
  private readonly sliceMs: number;
  private readonly signal?: AbortSignal;

  constructor(sliceMs = 12, signal?: AbortSignal) {
    this.sliceMs = sliceMs;
    this.signal = signal;
  }

  async rest(): Promise<void> {
    if (this.signal?.aborted) throw new DOMException('Poster no longer needed', 'AbortError');
    if (performance.now() - this.sliceStart < this.sliceMs) return;
    await new Promise<void>(resolve => { setTimeout(resolve, 0); });
    this.sliceStart = performance.now();
  }
}

/** Five colours from darkest to lightest plus one contrasting neon. */
export interface ScenePalette {
  deep: string;
  dark: string;
  mid: string;
  hot: string;
  light: string;
  accent: string;
}

export type SceneHour = 'dawn' | 'day' | 'dusk' | 'night';

/** What one year lends to its scene, already reduced to proportions. */
export interface SceneNumbers {
  /** Twelve monthly volumes relative to the loudest month of the year. */
  months: readonly number[];
  /** Index of the loudest month, 0 to 11. */
  peak: number;
  /** Months with at least one play. */
  active: number;
  /** Volume of the year relative to the loudest year of the archive. */
  power: number;
  /** Diversity index of the year, 0 to 1. */
  variety: number;
  hour: SceneHour;
}

export interface Stage extends SceneNumbers {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  /** Pixels per design unit. */
  k: number;
  W: number;
  H: number;
  c: ScenePalette;
  n: Noise;
  r: () => number;
  pace: Pace;
}

export function createStage(
  canvas: HTMLCanvasElement,
  seed: string,
  palette: ScenePalette,
  numbers: SceneNumbers,
  pace: Pace,
): Stage {
  const g = contextOf(canvas);
  const k = canvas.width / SHEET_WIDTH;
  g.setTransform(k, 0, 0, k, 0, 0);
  const base = hashSeed(seed);
  return {
    ...numbers,
    canvas,
    g,
    k,
    W: SHEET_WIDTH,
    H: SHEET_HEIGHT,
    c: palette,
    n: createNoise(base),
    r: mulberry32(base ^ 0x5bd1e995),
    pace,
  };
}

interface FieldOptions {
  /** Columns across the whole sheet; the field is scaled up softly. */
  detail?: number;
  box?: Box;
  blend?: GlobalCompositeOperation;
  alpha?: number;
}

/** A picture worked out point by point, in design units, in small slices. */
export async function field(s: Stage, options: FieldOptions, paint: PixelPainter): Promise<void> {
  const { detail = 360, box = [0, 0, s.W, s.H], blend = 'source-over', alpha = 1 } = options;
  const columnsAcross = Math.min(detail, s.canvas.width);
  const width = Math.max(2, Math.round((box[2] / s.W) * columnsAcross));
  const height = Math.max(2, Math.round((box[3] / s.W) * columnsAcross));
  const sheet = makeCanvas(width, height);
  const context = contextOf(sheet);
  const image = context.createImageData(width, height);
  const { data } = image;
  const out: Pixel = [0, 0, 0, 255];
  for (let row = 0, index = 0; row < height; row += 1) {
    if ((row & 7) === 0) await s.pace.rest();
    const y = box[1] + ((row + 0.5) / height) * box[3];
    for (let column = 0; column < width; column += 1, index += 4) {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0;
      out[3] = 255;
      paint(box[0] + ((column + 0.5) / width) * box[2], y, out);
      // Half a level of noise hides the steps of long gradients.
      const dither = (((column * 7919 + row * 104729) ^ (column * row)) & 255) / 255 - 0.5;
      data[index] = out[0] + dither;
      data[index + 1] = out[1] + dither;
      data[index + 2] = out[2] + dither;
      data[index + 3] = out[3];
    }
  }
  context.putImageData(image, 0, 0);
  s.g.save();
  s.g.globalCompositeOperation = blend;
  s.g.globalAlpha = alpha;
  s.g.imageSmoothingQuality = 'high';
  s.g.drawImage(sheet, box[0], box[1], box[2], box[3]);
  s.g.restore();
}

/** Soft round light. An eased fall avoids the visible ring of a straight one. */
export function glow(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha = 1,
  options: { sx?: number; sy?: number; blend?: GlobalCompositeOperation } = {},
): void {
  const { sx = 1, sy = 1, blend = 'screen' } = options;
  g.save();
  g.globalCompositeOperation = blend;
  g.translate(x, y);
  g.scale(sx, sy);
  const gradient = g.createRadialGradient(0, 0, 0, 0, 0, radius);
  for (let step = 0; step <= 10; step += 1) {
    const t = step / 10;
    gradient.addColorStop(t, rgba(color, alpha * (1 - t) ** 2.6));
  }
  g.fillStyle = gradient;
  g.fillRect(-radius, -radius, radius * 2, radius * 2);
  g.restore();
}

export function sweep(
  g: CanvasRenderingContext2D,
  line: readonly [number, number, number, number],
  stops: ReadonlyArray<readonly [number, string]>,
): CanvasGradient {
  const gradient = g.createLinearGradient(line[0], line[1], line[2], line[3]);
  for (const [at, color] of stops) gradient.addColorStop(clamp(at), color);
  return gradient;
}

/** Blur by stepping down and up in size: every browser can do it, at any strength. */
export function blurred(source: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  let current = source;
  const sizes: Array<[number, number]> = [];
  const steps = Math.max(1, Math.round(Math.log2(Math.max(2, radius))));
  for (let step = 0; step < steps && current.width > 4 && current.height > 4; step += 1) {
    sizes.push([current.width, current.height]);
    const next = makeCanvas(current.width / 2, current.height / 2);
    contextOf(next).drawImage(current, 0, 0, next.width, next.height);
    current = next;
  }
  for (const [width, height] of sizes.reverse()) {
    const next = makeCanvas(width, height);
    contextOf(next).drawImage(current, 0, 0, width, height);
    current = next;
  }
  return current;
}

export function trace(g: CanvasRenderingContext2D, points: readonly Point[], close = true): void {
  g.beginPath();
  points.forEach(([x, y], index) => { if (index) g.lineTo(x, y); else g.moveTo(x, y); });
  if (close) g.closePath();
}

/** Smooth line through points. */
export function traceCurve(g: CanvasRenderingContext2D, points: readonly Point[]): void {
  const at = (index: number) => points[clamp(index, 0, points.length - 1)];
  g.beginPath();
  g.moveTo(points[0][0], points[0][1]);
  for (let index = 0; index < points.length - 1; index += 1) {
    const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    g.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) / 6,
      p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6,
      p2[1] - (p3[1] - p1[1]) / 6,
      p2[0],
      p2[1],
    );
  }
}

/** A transparent sheet of the same size, for shapes that need their own light. */
export function layerOf(s: Stage, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const sheet = makeCanvas(s.canvas.width, s.canvas.height);
  const g = contextOf(sheet);
  g.setTransform(s.k, 0, 0, s.k, 0, 0);
  draw(g);
  return sheet;
}

export function place(
  s: Stage,
  sheet: HTMLCanvasElement,
  options: { alpha?: number; blend?: GlobalCompositeOperation; dx?: number; dy?: number } = {},
): void {
  const { alpha = 1, blend = 'source-over', dx = 0, dy = 0 } = options;
  s.g.save();
  s.g.globalAlpha = alpha;
  s.g.globalCompositeOperation = blend;
  s.g.drawImage(sheet, dx, dy, s.W, s.H);
  s.g.restore();
}

/**
 * Light that only catches the edge facing it. The shape is tinted, then the
 * same shape moved away from the light is cut out, which leaves the rim.
 */
export function rim(
  s: Stage,
  shape: HTMLCanvasElement,
  towards: Point,
  width: number,
  color: string,
  alpha = 1,
): void {
  const length = Math.hypot(towards[0], towards[1]) || 1;
  const edge = makeCanvas(shape.width, shape.height);
  const g = contextOf(edge);
  g.drawImage(shape, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, edge.width, edge.height);
  g.globalCompositeOperation = 'destination-out';
  const shift = width * s.k;
  g.drawImage(shape, (-towards[0] / length) * shift, (-towards[1] / length) * shift);
  place(s, edge, { alpha, blend: 'screen' });
}

/** Colours a shape from top to bottom without leaving its outline. */
export function wash(
  sheet: HTMLCanvasElement,
  s: Stage,
  from: number,
  to: number,
  stops: ReadonlyArray<readonly [number, string]>,
): void {
  const g = contextOf(sheet);
  g.save();
  g.setTransform(s.k, 0, 0, s.k, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = sweep(g, [0, from, 0, to], stops);
  g.fillRect(0, 0, s.W, s.H);
  g.restore();
}

interface ReflectOptions {
  depth?: number;
  /** How much of the picture above fits in the mirror; 1 keeps its height. */
  squash?: number;
  wave?: number;
  alpha?: number;
  fade?: number;
  /** Vertical smear of rough wet ground, in design units. */
  smear?: number;
}

/** Mirror on water or wet ground: what is above, upside down and broken in waves. */
export function reflect(s: Stage, horizon: number, options: ReflectOptions = {}): void {
  const {
    depth = s.H - horizon,
    squash = 1,
    wave = 8,
    alpha = 0.6,
    fade = 1.2,
    smear = 0,
  } = options;
  let mirror = makeCanvas(s.canvas.width / 2, s.canvas.height / 2);
  contextOf(mirror).drawImage(s.canvas, 0, 0, mirror.width, mirror.height);
  if (smear > 0) {
    // Squeezing only the height and stretching it back smears light downwards.
    const squeezed = makeCanvas(mirror.width, Math.max(4, s.H / smear));
    contextOf(squeezed).drawImage(mirror, 0, 0, squeezed.width, squeezed.height);
    const stretched = makeCanvas(mirror.width, mirror.height);
    contextOf(stretched).drawImage(squeezed, 0, 0, stretched.width, stretched.height);
    mirror = stretched;
  }
  const scale = mirror.width / s.W;
  const strip = 2.6;
  const rows = Math.ceil(depth / strip);
  s.g.save();
  for (let row = 0; row < rows; row += 1) {
    const t = row / rows;
    const sourceY = horizon - (row + 1) * strip * squash;
    if (sourceY < 0) break;
    const ripple = Math.sin(row * 0.9 + s.n.noise(row * 0.35, 4) * 5) * 0.55
      + s.n.noise(row * 0.8, 9) * 0.9;
    const dx = ripple * wave * (0.2 + t * 1.9);
    s.g.globalAlpha = alpha * (1 - t) ** fade;
    s.g.drawImage(
      mirror,
      0,
      sourceY * scale,
      mirror.width,
      Math.max(1, strip * squash * scale),
      dx - 24,
      horizon + row * strip,
      s.W + 48,
      strip + 0.9,
    );
  }
  s.g.restore();
}

/** Bright areas spill over their neighbours, as they do through a lens. */
export function bloom(s: Stage, strength = 0.55, radius = 26, warmth?: string): void {
  const small = makeCanvas(s.canvas.width / 3, s.canvas.height / 3);
  const g = contextOf(small);
  g.drawImage(s.canvas, 0, 0, small.width, small.height);
  // Multiplying the picture by itself keeps the lights and drops the rest.
  g.globalCompositeOperation = 'multiply';
  const copy = makeCanvas(small.width, small.height);
  contextOf(copy).drawImage(s.canvas, 0, 0, copy.width, copy.height);
  g.drawImage(copy, 0, 0);
  g.drawImage(copy, 0, 0);
  if (warmth) {
    g.globalAlpha = 0.45;
    g.fillStyle = warmth;
    g.fillRect(0, 0, small.width, small.height);
    g.globalAlpha = 1;
  }
  const scale = s.canvas.width / 720;
  place(s, blurred(small, (radius * scale) / 3), { alpha: strength, blend: 'screen' });
  place(s, blurred(small, (radius * 3.4 * scale) / 3), { alpha: strength * 0.6, blend: 'screen' });
}

/** Drifting mist that thins out away from its height. */
export async function mist(
  s: Stage,
  color: string,
  y: number,
  tall: number,
  alpha = 0.8,
  seed = 0,
): Promise<void> {
  const [red, green, blue] = rgbOf(color);
  const top = Math.max(0, y - tall * 2.4);
  const bottom = Math.min(s.H, y + tall * 2.4);
  await field(s, { detail: 170, box: [0, top, s.W, bottom - top] }, (px, py, out) => {
    out[0] = red;
    out[1] = green;
    out[2] = blue;
    out[3] = 255 * alpha
      * Math.exp(-(((py - y) / tall) ** 2))
      * smooth(-0.35, 0.5, s.n.fbm(px / 300 + seed * 7.3, py / 80 + seed, 4));
  });
}

export function stars(s: Stage, count: number, bottom: number, color: string, alpha = 1): void {
  const { g } = s;
  g.save();
  g.globalCompositeOperation = 'screen';
  for (let index = 0; index < count; index += 1) {
    const x = s.r() * s.W;
    const y = s.r() ** 1.35 * bottom;
    const size = 0.5 + s.r() ** 9 * 2.6;
    g.globalAlpha = alpha * (0.15 + s.r() * 0.8);
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, size, 0, TAU);
    g.fill();
    if (size > 1.9) glow(g, x, y, size * 9, color, 0.5 * alpha);
  }
  g.restore();
}

/** Falling lines. `lean` is the sideways travel of one full drop. */
export function rain(
  s: Stage,
  options: { count: number; box: Box; color: string; alpha?: number; length?: number; lean?: number; width?: number },
): void {
  const { count, box, color, alpha = 0.3, length = 70, lean = -14, width = 1.1 } = options;
  const { g } = s;
  g.save();
  g.globalCompositeOperation = 'screen';
  g.lineCap = 'round';
  for (let index = 0; index < count; index += 1) {
    const near = s.r() ** 2;
    const x = box[0] + s.r() * box[2];
    const y = box[1] + s.r() * box[3];
    const tall = length * (0.35 + near);
    g.globalAlpha = alpha * (0.25 + near * 0.9);
    g.lineWidth = width * (0.5 + near * 1.3);
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + lean * (tall / length), y + tall);
    g.stroke();
  }
  g.restore();
}

let grainTile: HTMLCanvasElement | null = null;

/** Print grain, the same at any size. */
export function grain(s: Stage, amount = 0.5): void {
  if (!grainTile) {
    grainTile = makeCanvas(256, 256);
    const g = contextOf(grainTile);
    const image = g.createImageData(256, 256);
    const random = mulberry32(7);
    for (let index = 0; index < image.data.length; index += 4) {
      const value = 128 + ((random() + random() + random()) / 3 - 0.5) * 300;
      image.data[index] = value;
      image.data[index + 1] = value;
      image.data[index + 2] = value;
      image.data[index + 3] = 255;
    }
    g.putImageData(image, 0, 0);
  }
  const pattern = s.g.createPattern(grainTile, 'repeat');
  if (!pattern) return;
  s.g.save();
  s.g.setTransform(1, 0, 0, 1, 0, 0);
  s.g.globalCompositeOperation = 'overlay';
  s.g.globalAlpha = clamp(amount) * 0.5;
  s.g.fillStyle = pattern;
  s.g.fillRect(0, 0, s.canvas.width, s.canvas.height);
  s.g.restore();
}

export function vignette(s: Stage, strength = 0.6, cx = 500, cy = 640): void {
  const { g } = s;
  g.save();
  const gradient = g.createRadialGradient(cx, cy, 320, cx, cy, 1120);
  gradient.addColorStop(0, rgba(s.c.deep, 0));
  gradient.addColorStop(0.55, rgba(s.c.deep, strength * 0.34));
  gradient.addColorStop(1, rgba(mixHex(s.c.deep, '#000000', 0.5), strength));
  g.fillStyle = gradient;
  g.fillRect(0, 0, s.W, s.H);
  g.restore();
}

/** The lower third stays dark and quiet: the ridge and the type live there. */
export function calmFloor(s: Stage, from = 960, strength = 0.94): void {
  const { g } = s;
  const ink = mixHex(s.c.deep, '#000000', 0.35);
  g.save();
  g.fillStyle = sweep(g, [0, from, 0, s.H], [
    [0, rgba(ink, 0)],
    [0.34, rgba(ink, strength * 0.55)],
    [0.68, rgba(ink, strength)],
    [1, rgba(ink, 1)],
  ]);
  g.fillRect(0, from, s.W, s.H - from);
  g.restore();
}

/** Pulls every colour towards the five inks of the poster, like a print run. */
export async function printInks(s: Stage, amount = 0.45): Promise<void> {
  const ramp = makeRamp([
    [0, mixHex(s.c.deep, '#000000', 0.4)],
    [0.2, s.c.dark],
    [0.46, s.c.mid],
    [0.74, s.c.hot],
    [1, s.c.light],
  ]);
  const width = s.canvas.width;
  const height = s.canvas.height;
  const band = 64;
  const ink: Pixel = [0, 0, 0, 255];
  for (let top = 0; top < height; top += band) {
    await s.pace.rest();
    const rows = Math.min(band, height - top);
    const image = s.g.getImageData(0, top, width, rows);
    const { data } = image;
    for (let index = 0; index < data.length; index += 4) {
      const value = (data[index] * 0.3 + data[index + 1] * 0.59 + data[index + 2] * 0.11) / 255;
      shade(ink, ramp, value ** 0.86);
      data[index] += (ink[0] - data[index]) * amount;
      data[index + 1] += (ink[1] - data[index + 1]) * amount;
      data[index + 2] += (ink[2] - data[index + 2]) * amount;
    }
    s.g.putImageData(image, 0, top);
  }
}

/** Gradient from the top of the sheet to the horizon, warmed around a light. */
export async function sky(
  s: Stage,
  options: {
    horizon: number;
    stops: readonly Stop[];
    light?: Point;
    spread?: Point;
    weather?: number;
    reach?: number;
  },
): Promise<void> {
  const { horizon, stops, light, spread = [620, 420], weather = 0.16, reach = 0.34 } = options;
  const ramp = makeRamp(stops);
  await field(s, { detail: 300, box: [0, 0, s.W, Math.min(s.H, horizon + 20)] }, (x, y, out) => {
    const near = light
      ? Math.exp(-(((x - light[0]) / spread[0]) ** 2 + ((y - light[1]) / spread[1]) ** 2))
      : 0;
    shade(
      out,
      ramp,
      clamp(y / horizon) ** 1.3 * (1 - reach) + near * reach + s.n.fbm(x / 460, y / 130, 5) * weather,
    );
  });
}

/** Clouds with a lit side: noise shaded by its own slope towards the light. */
export async function clouds(
  s: Stage,
  options: {
    top: number;
    bottom: number;
    light: Point;
    dark: string;
    lit: string;
    edge: string;
    cover?: number;
    scale?: number;
    alpha?: number;
    seed?: number;
    detail?: number;
  },
): Promise<void> {
  const {
    top, bottom, light, dark, lit, edge, cover = 0, scale = 300, alpha = 1, seed = 0, detail = 300,
  } = options;
  const ramp = makeRamp([[0, dark], [0.5, mixHex(dark, lit, 0.5)], [0.8, lit], [1, edge]]);
  const at = (x: number, y: number) => s.n.fbm(x / scale + seed, y / (scale * 0.5) + seed * 2, 5);
  const from = Math.max(0, top - 120);
  const to = Math.min(s.H, bottom + 180);
  await field(s, { detail, box: [0, from, s.W, to - from] }, (x, y, out) => {
    const inside = smooth(top - 90, top + 130, y) * (1 - smooth(bottom - 60, bottom + 160, y));
    const lift = (inside - 0.62) * 1.05 + cover;
    const value = at(x, y) + lift;
    if (value < -0.05) { out[3] = 0; return; }
    const distance = Math.hypot(light[0] - x, light[1] - y) || 1;
    const towards = at(
      x + ((light[0] - x) / distance) * 30,
      y + ((light[1] - y) / distance) * 30,
    ) + lift;
    shade(
      out,
      ramp,
      0.42 + (value - towards) * 1.6 + Math.exp(-((distance / 420) ** 2)) * 0.38 - value * 0.14,
    );
    out[3] = 255 * smooth(-0.05, 0.2, value) * alpha;
  });
}

/** Sea or wet ground with a path of light running towards the viewer. */
export async function water(
  s: Stage,
  options: {
    horizon: number;
    light: number;
    far: string;
    near: string;
    glint: string;
    strength?: number;
    bottom?: number;
  },
): Promise<void> {
  const { horizon, light, far, near, glint, strength = 1, bottom = s.H } = options;
  const ramp = makeRamp([[0, far], [0.34, mixHex(far, near, 0.62)], [1, near]]);
  const spark = rgbOf(glint);
  await field(s, { detail: 460, box: [0, horizon, s.W, bottom - horizon] }, (x, y, out) => {
    const d = (y - horizon) / (s.H - horizon);
    const p = 1 / (d + 0.035);
    const wave = s.n.fbm((x - s.W / 2) * p * 0.0055 + 7, p * 5.2, 3)
      + s.n.noise((x - s.W / 2) * p * 0.02, p * 15) * 0.35;
    shade(out, ramp, d ** 0.62 - wave * 0.2);
    const path = Math.exp(-(((x - light) / (50 + d * 330)) ** 2))
      * smooth(0.02, 0.34, wave) * (1 - d * 0.55) * strength;
    const sparkle = smooth(0.42, 0.62, wave) * 0.28 * (1 - d);
    tint(out, spark, path + sparkle);
  });
}

/** Lightning: a line that keeps splitting. */
export function bolt(
  s: Stage,
  from: Point,
  to: Point,
  width: number,
  halo: string,
  core: string,
  depth = 0,
): void {
  const { g } = s;
  const steps = 15;
  const points: Point[] = [from];
  for (let step = 1; step <= steps; step += 1) {
    const t = step / steps;
    const jitter = step < steps ? (s.r() - 0.5) * Math.min(78, Math.abs(to[1] - from[1]) * 0.19) : 0;
    points.push([lerp(from[0], to[0], t) + jitter, lerp(from[1], to[1], t)]);
  }
  const stroke = (lineWidth: number, style: string, alpha: number) => {
    g.globalAlpha = alpha;
    g.strokeStyle = style;
    g.lineWidth = lineWidth;
    trace(g, points, false);
    g.stroke();
  };
  g.save();
  g.globalCompositeOperation = 'screen';
  g.lineJoin = 'miter';
  stroke(width * 13, halo, 0.06);
  stroke(width * 7, halo, 0.12);
  stroke(width * 3.2, halo, 0.34);
  stroke(width, core, 1);
  g.restore();
  if (depth >= 3) return;
  for (let step = 2; step < steps - 1; step += 1) {
    const left = ((steps - step) / steps) * (to[1] - from[1]);
    if (left < 60 || s.r() > 0.24 - depth * 0.04) continue;
    const side = s.r() < 0.5 ? -1 : 1;
    const start = points[step];
    bolt(
      s,
      start,
      [start[0] + side * left * (0.25 + s.r() * 0.6), start[1] + left * (0.35 + s.r() * 0.4)],
      width * 0.5,
      halo,
      core,
      depth + 1,
    );
  }
}

/** Small standing figure seen from behind; it gives a place its scale. */
export function person(g: CanvasRenderingContext2D, x: number, y: number, height: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.scale(height / 100, height / 100);
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(0, -92, 6.4, 7.6, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.moveTo(-4, -86);
  g.bezierCurveTo(-15, -83, -16, -76, -17, -44);
  g.lineTo(-13, -43);
  g.lineTo(-12, -56);
  g.bezierCurveTo(-13, -38, -11, -20, -10, 0);
  g.lineTo(-3, 0);
  g.lineTo(0, -38);
  g.lineTo(3, 0);
  g.lineTo(10, 0);
  g.bezierCurveTo(11, -20, 13, -38, 12, -56);
  g.lineTo(13, -43);
  g.lineTo(17, -44);
  g.bezierCurveTo(16, -76, 15, -83, 4, -86);
  g.closePath();
  g.fill();
  g.restore();
}
