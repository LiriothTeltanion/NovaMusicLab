import { localMediaOnly } from '../mediaPolicy';
import type { RecordPalette } from './recordTypes';

/**
 * The light a record throws on the room, read from its own cover. Work happens
 * in OKLCH because "the same lamp, another colour" is only true when lightness
 * is perceptual; the result is plain sRGB hex so any stylesheet can use it.
 */

type Triple = [number, number, number];

const toLinear = (channel: number) => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

/** sRGB bytes to OKLCH: lightness 0-1, chroma, hue in degrees. */
export function toOklch(red: number, green: number, blue: number): Triple {
  const r = toLinear(red);
  const g = toLinear(green);
  const b = toLinear(blue);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [lightness, Math.hypot(a, bb), ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360];
}

function oklchToLinear(lightness: number, chroma: number, hue: number): Triple {
  const angle = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(angle);
  const b = chroma * Math.sin(angle);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** OKLCH to hex. A colour no screen can show loses chroma, never hue. */
export function oklchToHex(lightness: number, chroma: number, hue: number): string {
  let reach = chroma;
  let rgb = oklchToLinear(lightness, reach, hue);
  while (reach > 0 && rgb.some(channel => channel < -0.0005 || channel > 1.0005)) {
    reach = Math.max(0, reach - 0.004);
    rgb = oklchToLinear(lightness, reach, hue);
  }
  return `#${rgb
    .map(channel => Math.round(Math.min(1, Math.max(0, fromLinear(Math.max(0, channel)))) * 255).toString(16).padStart(2, '0'))
    .join('')}`;
}

const HUE_BINS = 36;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const hueGap = (left: number, right: number) => {
  const gap = Math.abs(left - right) % 360;
  return gap > 180 ? 360 - gap : gap;
};

/** What a photograph without colour throws: cool silver, as from a grey sky. */
const SILVER: RecordPalette = { key: oklchToHex(0.84, 0.018, 245), fill: oklchToHex(0.68, 0.016, 255), deep: oklchToHex(0.2, 0.012, 255) };

/** Reads RGBA bytes and returns the two strongest lamps in the picture. */
export function extractPalette(pixels: ArrayLike<number>): RecordPalette | null {
  const weight = new Float64Array(HUE_BINS);
  const chromaSum = new Float64Array(HUE_BINS);
  let counted = 0;
  let vivid = 0;
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    if (pixels[index + 3] < 200) continue;
    counted += 1;
    const [lightness, chroma, hue] = toOklch(pixels[index], pixels[index + 1], pixels[index + 2]);
    if (chroma < 0.03 || lightness < 0.12) continue;
    // Saturated mid tones are what the eye calls "the colour of the cover".
    const strength = chroma ** 1.5 * (1 - Math.abs(lightness - 0.62) * 0.9);
    const bin = Math.floor((hue / 360) * HUE_BINS) % HUE_BINS;
    weight[bin] += strength;
    chromaSum[bin] += chroma * strength;
    vivid += 1;
  }
  if (!counted) return null;
  if (vivid / counted < 0.012) return SILVER;

  // Neighbouring bins belong to the same paint.
  const smooth = (bin: number) => weight[bin]
    + 0.6 * (weight[(bin + 1) % HUE_BINS] + weight[(bin + HUE_BINS - 1) % HUE_BINS])
    + 0.25 * (weight[(bin + 2) % HUE_BINS] + weight[(bin + HUE_BINS - 2) % HUE_BINS]);
  const scores = Array.from({ length: HUE_BINS }, (_, bin) => smooth(bin));
  const centre = (bin: number) => ((bin + 0.5) * 360) / HUE_BINS;
  const chromaOf = (bin: number) => (weight[bin] ? chromaSum[bin] / weight[bin] : 0);

  const first = scores.indexOf(Math.max(...scores));
  let second = -1;
  scores.forEach((score, bin) => {
    if (hueGap(centre(bin), centre(first)) < 50 || score < scores[first] * 0.1) return;
    if (second < 0 || score > scores[second]) second = bin;
  });

  const keyHue = centre(first);
  const keyChroma = clamp(chromaOf(first) * 1.25, 0.09, 0.21);
  const fillHue = second < 0 ? (keyHue + 24) % 360 : centre(second);
  const fillChroma = second < 0 ? keyChroma * 0.7 : clamp(chromaOf(second) * 1.2, 0.08, 0.2);
  return {
    key: oklchToHex(0.76, keyChroma, keyHue),
    fill: oklchToHex(0.64, fillChroma, fillHue),
    deep: oklchToHex(0.21, Math.min(0.06, keyChroma * 0.4), keyHue),
  };
}

/**
 * The smallest sibling of a cover, only for image hosts that state in their
 * headers that any page may read their pixels. Everyone else keeps the theme's
 * light: `null` means "do not ask".
 */
export function paletteSampleUrl(url: string | null | undefined): string | null {
  if (!url || localMediaOnly()) return null;
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (host === 'coverartarchive.org') return url.replace(/\/front-\d+(?=([?#]|$))/, '/front-250');
  if (host === 'mzstatic.com' || host.endsWith('.mzstatic.com')) return url.replace(/\/\d+x\d+bb\.(jpg|png)$/i, '/60x60bb.$1');
  if (host === 'cdn-images.dzcdn.net') return url.replace(/\/\d+x\d+-/, '/56x56-');
  return null;
}

const SAMPLE_SIDE = 28;
const cache = new Map<string, Promise<RecordPalette | null>>();

function samplePixels(source: string): Promise<RecordPalette | null> {
  return new Promise(resolve => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.decoding = 'async';
    image.onerror = () => resolve(null);
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = SAMPLE_SIDE;
        canvas.height = SAMPLE_SIDE;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return resolve(null);
        context.drawImage(image, 0, 0, SAMPLE_SIDE, SAMPLE_SIDE);
        return resolve(extractPalette(context.getImageData(0, 0, SAMPLE_SIDE, SAMPLE_SIDE).data));
      } catch {
        // A host that stopped allowing it: the theme lights the room instead.
        return resolve(null);
      }
    };
    image.src = source;
  });
}

/** One small request per chosen record, remembered for the rest of the visit. */
export function readRecordPalette(url: string | null | undefined): Promise<RecordPalette | null> {
  const source = paletteSampleUrl(url);
  if (!source || typeof Image === 'undefined') return Promise.resolve(null);
  const known = cache.get(source);
  if (known) return known;
  const pending = samplePixels(source);
  cache.set(source, pending);
  return pending;
}
