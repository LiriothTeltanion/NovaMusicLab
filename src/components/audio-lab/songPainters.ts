/**
 * Turns the bytes of an analysed song into pixels: the record, the spectrum
 * over time, the waveform and the oscilloscope. Nothing here decides a colour:
 * every palette comes from the lead colour of the active theme.
 */
import type { GrooveTrace, StereoScope, TrackPicture, WaveformOutline } from '../../engines/audio';
import { GROOVE_INNER, GROOVE_OUTER, groovePitch, turnPhase, type RecordCut } from './recordGeometry';

export type Rgb = [number, number, number];

export interface SongPalette {
  /** Dark ground of screens and vinyl. */
  night: Rgb;
  low: Rgb;
  mid: Rgb;
  high: Rgb;
}

const NIGHT: Rgb = [6, 11, 22];
const DEEP: Rgb = [28, 78, 190];
const ICE: Rgb = [240, 250, 255];
const DEFAULT_LEAD = '#00f2fe';

function mix(from: Rgb, to: Rgb, share: number): Rgb {
  return [0, 1, 2].map((part) => from[part] + (to[part] - from[part]) * share) as Rgb;
}

function readHex(color: string): Rgb | null {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color.trim());
  return match ? [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)] : null;
}

/** Bass in deep blue, the middle in the lead colour and treble close to white. */
export function songPalette(lead: string): SongPalette {
  let color = readHex(lead) ?? (readHex(DEFAULT_LEAD) as Rgb);
  // Light themes use dark leads; on the dark vinyl they need to be lit.
  const light = (0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2]) / 255;
  if (light < 0.45) color = mix(color, [255, 255, 255], (0.45 - light) / (1 - light));
  return { night: NIGHT, low: mix(color, DEEP, 0.72), mid: color, high: mix(color, ICE, 0.82) };
}

/** Byte to brightness: quiet stays dark, so silences are visible. */
const BRIGHTNESS = Float32Array.from({ length: 256 }, (_unused, byte) => (byte / 255) ** 1.9);

/** Paints some rows of the record at rest. `groove` is `null` for a record that has not been cut. */
export function paintRecordRows(
  pixels: Uint8ClampedArray,
  size: number,
  fromRow: number,
  toRow: number,
  palette: SongPalette,
  cut: RecordCut | null,
  groove: GrooveTrace | null,
): void {
  const half = size / 2;
  const pitch = cut ? groovePitch(cut) : 1;
  const pitchPixels = pitch * half;
  const reads = pitchPixels >= 1.5 ? 1 : Math.min(4, Math.ceil(1.5 / pitchPixels));
  const { night, low, mid, high } = palette;
  for (let row = fromRow; row < toRow; row += 1) {
    const y = (row + 0.5 - half) / half;
    for (let column = 0; column < size; column += 1) {
      const x = (column + 0.5 - half) / half;
      const radius = Math.sqrt(x * x + y * y);
      const cover = (1 - radius) * half + 0.5;
      if (cover <= 0) continue;
      let bass = 0;
      let body = 0;
      let air = 0;
      if (cut && groove && radius < GROOVE_OUTER + pitch && radius > GROOVE_INNER - pitch) {
        const phase = turnPhase(x, y);
        for (let read = 0; read < reads; read += 1) {
          const turns = (GROOVE_OUTER - radius) / pitch - phase + ((read + 0.5) / reads - 0.5) / pitchPixels;
          const turn = Math.round(turns);
          const seconds = (turn + phase) * cut.secondsPerTurn;
          if (seconds < 0 || seconds >= cut.seconds) continue;
          const position = Math.min(groove.steps - 1, seconds / groove.stepSeconds);
          const index = Math.floor(position);
          const next = Math.min(groove.steps - 1, index + 1);
          const share = position - index;
          // Wide grooves show their wall; narrow ones are finer than that.
          const wall = pitchPixels > 3 ? 1 - 0.8 * (2 * Math.abs(turns - turn)) ** 4 : 1;
          bass += wall * (BRIGHTNESS[groove.low[index]] * (1 - share) + BRIGHTNESS[groove.low[next]] * share);
          body += wall * (BRIGHTNESS[groove.mid[index]] * (1 - share) + BRIGHTNESS[groove.mid[next]] * share);
          air += wall * (BRIGHTNESS[groove.high[index]] * (1 - share) + BRIGHTNESS[groove.high[next]] * share);
        }
        bass = (0.95 * bass) / reads;
        body = (0.62 * body) / reads;
        air = (0.5 * air) / reads;
      }
      // Bare vinyl: a hair of light in every groove, and a raised rim.
      const ground = 1 + 0.35 * Math.sin(radius * half * 1.7) + (radius > 0.975 ? 2.2 : 0);
      const offset = (row * size + column) * 4;
      for (let part = 0; part < 3; part += 1) {
        pixels[offset + part] = night[part] * ground + bass * low[part] + body * mid[part] + air * high[part];
      }
      pixels[offset + 3] = 255 * Math.min(1, cover);
    }
  }
}

/** Colours of a level, from the ground up to almost white. */
function levelRamp(palette: SongPalette): Uint8ClampedArray {
  const stops: Array<[number, Rgb]> = [
    [0, palette.night],
    [0.34, mix(palette.night, palette.low, 0.62)],
    [0.62, mix(palette.low, palette.mid, 0.62)],
    [0.82, palette.mid],
    [1, palette.high],
  ];
  const ramp = new Uint8ClampedArray(256 * 3);
  for (let level = 0; level < 256; level += 1) {
    const at = level / 255;
    const upper = Math.max(1, stops.findIndex(([stop]) => stop >= at));
    const [from, fromColor] = stops[upper - 1];
    const [to, toColor] = stops[upper];
    ramp.set(mix(fromColor, toColor, (at - from) / (to - from)), level * 3);
  }
  return ramp;
}

/** The spectrum as an image of one pixel a band, treble on top, thinned to `columns` when it holds more moments. */
export function spectrumPixels(
  picture: TrackPicture,
  columns: number,
  palette: SongPalette,
): { width: number; height: number; pixels: Uint8ClampedArray<ArrayBuffer> } {
  const { rows, bands, levels } = picture;
  const width = Math.max(1, Math.min(columns, rows));
  const ramp = levelRamp(palette);
  const pixels = new Uint8ClampedArray(width * bands * 4);
  for (let column = 0; column < width; column += 1) {
    const from = Math.floor((column * rows) / width);
    const to = Math.max(from + 1, Math.floor(((column + 1) * rows) / width));
    for (let band = 0; band < bands; band += 1) {
      let sum = 0;
      for (let row = from; row < to; row += 1) sum += levels[row * bands + band];
      const level = Math.round(sum / (to - from));
      const offset = ((bands - 1 - band) * width + column) * 4;
      pixels[offset] = ramp[level * 3];
      pixels[offset + 1] = ramp[level * 3 + 1];
      pixels[offset + 2] = ramp[level * 3 + 2];
      pixels[offset + 3] = 255;
    }
  }
  return { width, height: bands, pixels };
}

/** The oscilloscope figure, transparent where the beam never went. */
export function scopePixels(scope: StereoScope, palette: SongPalette): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(scope.density.length * 4);
  scope.density.forEach((level, cell) => {
    const color = mix(palette.mid, palette.high, level / 255);
    pixels.set([...color, 255 * (level / 255) ** 1.5], cell * 4);
  });
  return pixels;
}

/** Colour of the waveform at a moment: the mix of its three bands. */
export function grooveColor(groove: GrooveTrace, from: number, to: number, palette: SongPalette): Rgb {
  let bass = 0;
  let body = 0;
  let air = 0;
  for (let step = from; step < to; step += 1) {
    bass += BRIGHTNESS[groove.low[step]];
    body += BRIGHTNESS[groove.mid[step]];
    air += BRIGHTNESS[groove.high[step]];
  }
  const total = bass + body + air;
  if (!(total > 0)) return palette.low;
  return [0, 1, 2].map((part) => (bass * palette.low[part] + body * palette.mid[part] + air * palette.high[part]) / total) as Rgb;
}

/** Draws the outline: the left channel upwards, the right one downwards. */
export function drawWaveform(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  outline: WaveformOutline,
  groove: GrooveTrace,
  palette: SongPalette,
): void {
  context.clearRect(0, 0, width, height);
  const middle = height / 2;
  const columns = Math.min(width, outline.columns);
  const thickness = width / columns;
  for (let column = 0; column < columns; column += 1) {
    const from = Math.floor((column * outline.columns) / columns);
    const to = Math.max(from + 1, Math.floor(((column + 1) * outline.columns) / columns));
    let up = 0;
    let down = 0;
    for (let index = from; index < to; index += 1) {
      up = Math.max(up, outline.left[index]);
      down = Math.max(down, outline.right[index]);
    }
    const first = Math.floor((column * groove.steps) / columns);
    const last = Math.min(groove.steps, Math.max(first + 1, Math.floor(((column + 1) * groove.steps) / columns)));
    const [red, green, blue] = grooveColor(groove, first, last, palette);
    context.fillStyle = `rgb(${Math.round(red)} ${Math.round(green)} ${Math.round(blue)})`;
    const top = Math.min(1, up) * middle;
    const bottom = Math.min(1, down) * middle;
    context.fillRect(column * thickness, middle - top, Math.max(0.5, thickness), Math.max(1, top + bottom));
  }
}
