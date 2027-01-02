import { AudioInputError } from './errors';

export interface MelFilter {
  /** First FFT bin the filter touches. */
  startBin: number;
  weights: Float64Array;
}

export interface MelFilterBank {
  bandCount: number;
  filters: MelFilter[];
  /** Centre frequency of each band in Hz. */
  centerHz: Float64Array;
  minHz: number;
  maxHz: number;
}

export interface MelSpectrogram {
  /** Row-major band power: `frameCount` rows of `bandCount` values. */
  data: Float32Array;
  frameCount: number;
  bandCount: number;
  framesPerSecond: number;
  frameSize: number;
  hopSize: number;
  sampleRate: number;
  centerHz: Float64Array;
}

/** HTK mel scale. */
export function hzToMel(hz: number): number {
  return 2595 * Math.log10(1 + hz / 700);
}

export function melToHz(mel: number): number {
  return 700 * (10 ** (mel / 2595) - 1);
}

/**
 * Triangular filters with unit peak, evenly spaced on the mel scale. A band
 * narrower than one FFT bin falls back to its nearest bin so no band is empty.
 */
export function createMelFilterBank(
  sampleRate: number,
  frameSize: number,
  bandCount: number,
  minHz = 30,
  maxHz = Math.min(sampleRate / 2, 16_000),
): MelFilterBank {
  if (!Number.isInteger(bandCount) || bandCount < 1) {
    throw new AudioInputError('invalid-option', `bandCount must be a positive integer, received ${bandCount}`);
  }
  const nyquist = sampleRate / 2;
  const top = Math.min(maxHz, nyquist);
  if (!(minHz >= 0) || !(top > minHz)) {
    throw new AudioInputError('invalid-option', `mel range ${minHz}..${maxHz} Hz is not usable at ${sampleRate} Hz`);
  }
  const binHz = sampleRate / frameSize;
  const lastBin = frameSize / 2;
  const melMin = hzToMel(minHz);
  const melStep = (hzToMel(top) - melMin) / (bandCount + 1);
  const edges = new Float64Array(bandCount + 2);
  for (let index = 0; index < edges.length; index += 1) edges[index] = melToHz(melMin + melStep * index);

  const filters: MelFilter[] = [];
  const centerHz = new Float64Array(bandCount);
  for (let band = 0; band < bandCount; band += 1) {
    const lower = edges[band];
    const center = edges[band + 1];
    const upper = edges[band + 2];
    centerHz[band] = center;
    const firstBin = Math.max(0, Math.ceil(lower / binHz));
    const finalBin = Math.min(lastBin, Math.floor(upper / binHz));
    const weights: number[] = [];
    let startBin = firstBin;
    let total = 0;
    for (let bin = firstBin; bin <= finalBin; bin += 1) {
      const hz = bin * binHz;
      const weight = hz <= center ? (hz - lower) / (center - lower) : (upper - hz) / (upper - center);
      const clamped = weight > 0 ? weight : 0;
      weights.push(clamped);
      total += clamped;
    }
    if (total <= 0) {
      startBin = Math.min(lastBin, Math.max(0, Math.round(center / binHz)));
      weights.length = 0;
      weights.push(1);
    }
    filters.push({ startBin, weights: Float64Array.from(weights) });
  }
  return { bandCount, filters, centerHz, minHz, maxHz: top };
}

/** Writes the band powers of one magnitude frame into `out`. */
export function applyMelFilterBank(bank: MelFilterBank, magnitude: Float64Array, out: Float32Array, outOffset: number): void {
  for (let band = 0; band < bank.bandCount; band += 1) {
    const { startBin, weights } = bank.filters[band];
    let power = 0;
    for (let index = 0; index < weights.length; index += 1) {
      const value = magnitude[startBin + index];
      power += weights[index] * value * value;
    }
    out[outOffset + band] = power;
  }
}

/** Band power in decibels relative to `reference`, floored at `floorDb`. */
export function powerToDb(power: number, reference = 1, floorDb = -100): number {
  if (!(power > 0) || !(reference > 0)) return floorDb;
  return Math.max(floorDb, 10 * Math.log10(power / reference));
}
