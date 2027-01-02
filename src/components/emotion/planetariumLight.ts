/** Colours and noise shared by the moving sky and by its still picture. */
import { mulberry32 } from '../../utils/seededRandom';

export type Rgb = readonly [number, number, number];

function hexToRgb(hex: string): Rgb {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return [0.45, 0.85, 1];
  const full = match[1].length === 3 ? [...match[1]].map(digit => digit + digit).join('') : match[1];
  return [0, 2, 4].map(at => parseInt(full.slice(at, at + 2), 16) / 255) as unknown as Rgb;
}

function rgbToHsl([r, g, b]: Rgb): Rgb {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  const spread = max - min;
  if (spread === 0) return [0, 0, light];
  const saturation = spread / (1 - Math.abs(2 * light - 1));
  const hue = max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
  return [hue / 6, saturation, light];
}

function hslToRgb([h, s, l]: Rgb): Rgb {
  const part = (n: number) => {
    const k = (n + h * 12) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [part(0), part(8), part(4)];
}

/**
 * Same hue, bright enough to shine on a night sky. Some mood and theme colours
 * are made for a light page and would sink into the dark one.
 */
export function neon(hex: string, light = 0.66): Rgb {
  const [h, s, l] = rgbToHsl(hexToRgb(hex));
  return hslToRgb([h, s < 0.08 ? s : Math.max(0.72, s), Math.min(0.8, Math.max(light, l))]);
}

export function css([r, g, b]: Rgb, alpha = 1): string {
  return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${alpha})`;
}

/**
 * Four independent fractal noises packed as the channels of one square picture
 * that repeats without seams. One texture read gives a whole cloud.
 */
export function buildNoise(size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const sum = new Float32Array(size * size);
  for (let channel = 0; channel < 4; channel += 1) {
    sum.fill(0);
    let amplitude = 1;
    for (let octave = 0; octave < 5; octave += 1) {
      const period = 4 << octave;
      const random = mulberry32(9176 + channel * 101 + octave * 17);
      const lattice = Float32Array.from({ length: period * period }, () => random());
      const low = new Int32Array(size);
      const high = new Int32Array(size);
      const blend = new Float32Array(size);
      for (let at = 0; at < size; at += 1) {
        const position = (at / size) * period;
        const cell = Math.floor(position);
        const t = position - cell;
        low[at] = cell % period;
        high[at] = (cell + 1) % period;
        blend[at] = t * t * (3 - 2 * t);
      }
      for (let y = 0; y < size; y += 1) {
        const top = low[y] * period;
        const bottom = high[y] * period;
        const ty = blend[y];
        for (let x = 0; x < size; x += 1) {
          const tx = blend[x];
          const a = lattice[top + low[x]] + (lattice[top + high[x]] - lattice[top + low[x]]) * tx;
          const b = lattice[bottom + low[x]] + (lattice[bottom + high[x]] - lattice[bottom + low[x]]) * tx;
          sum[y * size + x] += (a + (b - a) * ty) * amplitude;
        }
      }
      amplitude *= 0.52;
    }
    // The octaves add up to about 0.35..1.65; spread them over the whole byte.
    for (let at = 0; at < sum.length; at += 1) {
      out[at * 4 + channel] = Math.max(0, Math.min(255, ((sum[at] - 0.36) / 1.28) * 255));
    }
  }
  return out;
}

/** Smooth read of the same picture for the still painting. `u`, `v` repeat. */
export function readNoise(noise: Uint8Array, size: number, u: number, v: number, channel: number): number {
  const x = (u - Math.floor(u)) * size;
  const y = (v - Math.floor(v)) * size;
  const x0 = Math.floor(x) % size;
  const y0 = Math.floor(y) % size;
  const x1 = (x0 + 1) % size;
  const y1 = (y0 + 1) % size;
  const tx = x - Math.floor(x);
  const ty = y - Math.floor(y);
  const at = (px: number, py: number) => noise[(py * size + px) * 4 + channel];
  const top = at(x0, y0) + (at(x1, y0) - at(x0, y0)) * tx;
  const bottom = at(x0, y1) + (at(x1, y1) - at(x0, y1)) * tx;
  return (top + (bottom - top) * ty) / 255;
}
