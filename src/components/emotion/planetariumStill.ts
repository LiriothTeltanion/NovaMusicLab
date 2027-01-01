/**
 * The same night without a graphics card: painted once on a 2D canvas, small
 * for the haze and at full size for the stars, the city and its reflection.
 */
import { mulberry32 } from '../../utils/seededRandom';
import { buildNoise, css, readNoise, type Rgb } from './planetariumLight';
import { paintCityStill } from './planetariumCity';
import type { SkyMoment } from './planetariumSky';
import type { SkylineDistrict, StageFrame } from './planetariumView';

const NOISE = 128;
let noise: Uint8Array | null = null;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Colour of the haze at one stage point; mirrors `sky()` of the shader. */
function hazeAt(x: number, y: number, frame: StageFrame, moment: SkyMoment, accents: readonly [Rgb, Rgb]): Rgb {
  const field = noise as Uint8Array;
  const up = clamp01((frame.horizon - y) / frame.horizon);
  const deep = up ** 0.6;
  const colour = [0.02 + (0.0035 - 0.02) * deep, 0.034 + (0.0055 - 0.034) * deep, 0.098 + (0.0185 - 0.098) * deep];
  const cx = x - frame.width / 2;
  const cy = y - frame.height / 2;
  const fx = cx / moment.camera.zoom ** 0.22 + moment.camera.x * 0.1;
  const fy = cy / moment.camera.zoom ** 0.22 + moment.camera.y * 0.1;
  const nx = cx / moment.camera.zoom ** 0.62 + moment.camera.x * 0.42;
  const ny = cy / moment.camera.zoom ** 0.62 + moment.camera.y * 0.42;
  const read = (u: number, v: number, channel: number) => readNoise(field, NOISE, u, v, channel);
  const a = [0, 1, 2, 3].map(channel => read(fx * 0.00105, fy * 0.00105, channel));
  const wx = (a[0] - 0.5) * 0.3;
  const wy = (a[1] - 0.5) * 0.3;
  const b = [0, 1, 2].map(channel => read(nx * 0.00185 + wx, ny * 0.00185 + wy, channel));
  const du = nx * 0.0058 + wx * 1.8 + (b[1] - 0.5) * 0.16;
  const dv = ny * 0.0058 + wy * 1.8 + (b[2] - 0.5) * 0.16;
  const d = [0, 1, 2].map(channel => read(du, dv, channel));
  const body = smooth(0.34, 0.82, a[2] * 0.5 + b[0] * 0.58);
  const density = body * (0.45 + 1.05 * d[1]);
  const thread = clamp01(1 - Math.abs(b[1] * 2 - 1) * 1.7) ** 2.6 * smooth(0.25, 0.8, d[0]);
  const lane = smooth(0.46, 0.74, b[2] * 0.66 + d[2] * 0.38);
  const across = (fx * 0.42 + fy) / Math.hypot(0.42, 1) + (a[3] - 0.5) * 120;
  const river = Math.exp(-((across / (frame.height * 0.27)) ** 2));
  const turn = smooth(0.35, 0.65, a[1]);
  const flow = river * (0.018 + 0.125 * density);
  colour[0] += flow * (0.26 + 0.4 * turn);
  colour[1] += flow * (0.44 - 0.1 * turn);
  colour[2] += flow * (1 - 0.05 * turn);
  let mass = 0;
  const glow = 0.03 + 0.62 * density * density + 0.34 * thread * body + 0.2 * density ** 5;
  for (const cloud of moment.clouds) {
    const qx = (x - cloud.x) / cloud.reachX + (b[0] - 0.5) * 0.7;
    const qy = (y - cloud.y) / cloud.reachY + (a[3] - 0.5) * 0.7;
    const g = Math.exp(-(qx * qx + qy * qy) * 1.5) * cloud.strength;
    mass += g;
    for (let i = 0; i < 3; i += 1) colour[i] += cloud.tint[i] * g * glow;
  }
  const shade = 1 - 0.62 * lane * smooth(0.02, 0.5, mass + river * 0.5);
  const high = Math.max(0, frame.horizon - y);
  const side = (x - moment.year.x) / Math.max(1, moment.year.half);
  const along = read(x * 0.00075 + 0.11, 0.37, 0);
  const pick = smooth(0.34, 0.66, along);
  const city = (Math.exp(-high / 20) * 0.2 + Math.exp(-high / 84) * 0.105) * (0.55 + 0.7 * along);
  const year = moment.year.light * Math.exp(-side * side * 0.8) * (Math.exp(-high / 30) * 0.34 + Math.exp(-high / 110) * 0.1);
  const away = Math.hypot(x - moment.comet.x, y - moment.comet.y);
  const comet = moment.comet.light * (Math.exp(-away / 34) * 0.16 + Math.exp(-away / 120) * 0.2 * (0.15 + 1.5 * density));
  const cold = [0.72, 0.9, 1];
  const { text } = frame;
  const outside = Math.hypot(
    Math.max(0, text.left - x, x - text.left - text.width),
    Math.max(0, text.top - y, y - text.top - text.height),
  );
  const quiet = 0.34 + 0.66 * smooth(0, 120, outside);
  return colour.map((value, i) => {
    const lit = value * shade
      + (accents[0][i] + (accents[1][i] - accents[0][i]) * pick) * city
      + moment.year.tint[i] * year
      + cold[i] * comet;
    return 1 - Math.exp(-lit * quiet * 1.42);
  }) as unknown as Rgb;
}

export function paintStillSky(
  canvas: HTMLCanvasElement,
  frame: StageFrame,
  districts: readonly SkylineDistrict[],
  moment: SkyMoment,
  accents: readonly [Rgb, Rgb],
  litYear: number | null,
  scale: number,
): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  canvas.width = Math.max(1, Math.round(frame.width * scale));
  canvas.height = Math.max(1, Math.round(frame.height * scale));
  noise ??= buildNoise(NOISE);

  const cell = 5;
  const columns = Math.ceil(frame.width / cell) + 1;
  const rows = Math.ceil(frame.horizon / cell) + 1;
  const small = document.createElement('canvas');
  small.width = columns;
  small.height = rows;
  const smallCtx = small.getContext('2d');
  if (!smallCtx) return false;
  const pixels = smallCtx.createImageData(columns, rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const colour = hazeAt(column * cell, row * cell, frame, moment, accents);
      const at = (row * columns + column) * 4;
      for (let i = 0; i < 3; i += 1) pixels.data[at + i] = Math.round(colour[i] * 255);
      pixels.data[at + 3] = 255;
    }
  }
  smallCtx.putImageData(pixels, 0, 0);

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = css([0.008, 0.014, 0.04]);
  ctx.fillRect(0, 0, frame.width, frame.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, -cell / 2, -cell / 2, columns * cell, rows * cell);

  const random = mulberry32(7741);
  const count = Math.round((frame.width * frame.horizon) / 620);
  for (let index = 0; index < count; index += 1) {
    const x = random() * frame.width;
    const y = random() * frame.horizon * 0.9;
    const rare = random() ** 7;
    ctx.fillStyle = css(random() < 0.7 ? [0.78, 0.91, 1] : [1, 0.86, 0.96], (0.1 + 0.75 * rare) * (1 - (y / frame.horizon) ** 3));
    ctx.beginPath();
    ctx.arc(x, y, 0.45 + rare * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  paintCityStill(ctx, districts, frame, accents, litYear);

  // The wet ground gives the picture back, broken into thin strips.
  const depth = frame.height - frame.horizon;
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let y = 0; y < depth; y += 2) {
    const sway = (readNoise(noise, NOISE, 0.3, y * 0.05, 1) - 0.5) * (3 + y * 0.34);
    const from = frame.horizon - y * 1.06 - 2;
    ctx.globalAlpha = 0.62 - 0.4 * (y / depth);
    ctx.drawImage(canvas, 0, Math.max(0, from * scale), canvas.width, 2 * scale, sway, frame.horizon + y, frame.width, 2);
  }
  ctx.restore();
  const shore = ctx.createLinearGradient(0, frame.horizon - 1, 0, frame.horizon + 3);
  shore.addColorStop(0, css(accents[0], 0));
  shore.addColorStop(0.4, css(accents[0], 0.32));
  shore.addColorStop(1, css(accents[0], 0));
  ctx.fillStyle = shore;
  ctx.fillRect(0, frame.horizon - 1, frame.width, 4);
  return true;
}
