import { AudioInputError } from './errors';
import type { AnalysisMix } from './types';

/**
 * A mono signal described as a weighted sum of one or two planar channels.
 * Readers combine the channels sample by sample, so a long stereo file never
 * needs a second full-length copy just to be analysed in mono.
 */
export interface MixSource {
  length: number;
  first: Float32Array;
  firstGain: number;
  second: Float32Array | null;
  secondGain: number;
}

export type SignalSource = Float32Array | MixSource;

export function toMixSource(signal: SignalSource): MixSource {
  if (signal instanceof Float32Array) {
    return { length: signal.length, first: signal, firstGain: 1, second: null, secondGain: 0 };
  }
  return signal;
}

/** The mono signal a given mix of the channels stands for. */
export function mixSource(channels: Float32Array[], mix: AnalysisMix): MixSource {
  const left = channels[0];
  const right = channels.length > 1 ? channels[1] : null;
  if (mix === 'mid' && right) {
    return { length: left.length, first: left, firstGain: 0.5, second: right, secondGain: 0.5 };
  }
  if (mix === 'right' && right) {
    return { length: right.length, first: right, firstGain: 1, second: null, secondGain: 0 };
  }
  return { length: left.length, first: left, firstGain: 1, second: null, secondGain: 0 };
}

/** Copies the mix into one array. Meant for short signals and tests. */
export function renderMix(source: SignalSource): Float32Array {
  const { length, first, firstGain, second, secondGain } = toMixSource(source);
  const out = new Float32Array(length);
  if (second) {
    for (let index = 0; index < length; index += 1) out[index] = first[index] * firstGain + second[index] * secondGain;
  } else {
    for (let index = 0; index < length; index += 1) out[index] = first[index] * firstGain;
  }
  return out;
}

/** Level in decibels of a linear amplitude; `-Infinity` for zero. */
export function amplitudeToDb(amplitude: number): number {
  return amplitude > 0 ? 20 * Math.log10(amplitude) : Number.NEGATIVE_INFINITY;
}

/** Level in decibels of a power or mean square; `-Infinity` for zero. */
export function powerToDecibels(power: number): number {
  return power > 0 ? 10 * Math.log10(power) : Number.NEGATIVE_INFINITY;
}

/** Zeroth-order modified Bessel function of the first kind (power series). */
export function besselI0(value: number): number {
  const quarter = (value * value) / 4;
  let term = 1;
  let sum = 1;
  for (let index = 1; index < 64; index += 1) {
    term *= quarter / (index * index);
    sum += term;
    if (term < sum * 1e-16) break;
  }
  return sum;
}

/** Kaiser window value at `position` in [-1, 1]; 0 outside. */
export function kaiser(position: number, beta: number): number {
  const inside = 1 - position * position;
  if (inside < 0) return 0;
  return besselI0(beta * Math.sqrt(inside)) / besselI0(beta);
}

export function sinc(value: number): number {
  if (value === 0) return 1;
  const scaled = Math.PI * value;
  return Math.sin(scaled) / scaled;
}

export interface DecimatedSignal {
  samples: Float32Array;
  sampleRate: number;
  factor: number;
  /** Frequencies up to this value are kept within 0.1 dB. */
  passbandHz: number;
}

/**
 * Low-pass filters the mix and keeps every `factor`-th sample.
 *
 * The filter is a Kaiser-windowed sinc (60 dB stop band) designed so that
 * nothing folds back below `passbandHz`: its transition band runs from
 * `passbandHz` to `sampleRate / factor - passbandHz`. Output sample `m` is the
 * filtered input at sample `m * factor` (zero phase).
 */
export function decimateMix(source: SignalSource, sampleRate: number, factor: number, passbandHz: number): DecimatedSignal {
  const mix = toMixSource(source);
  if (!Number.isInteger(factor) || factor < 1) {
    throw new AudioInputError('invalid-option', `decimation factor must be a positive integer, received ${factor}`);
  }
  if (factor === 1) return { samples: renderMix(mix), sampleRate, factor, passbandHz };
  const outputRate = sampleRate / factor;
  const stopHz = outputRate - passbandHz;
  if (!(stopHz > passbandHz)) {
    throw new AudioInputError('invalid-option', `passband ${passbandHz} Hz does not fit a decimation by ${factor} at ${sampleRate} Hz`);
  }
  const transition = (stopHz - passbandHz) / sampleRate;
  const attenuationDb = 60;
  const beta = 0.1102 * (attenuationDb - 8.7);
  const half = Math.max(4, Math.ceil((attenuationDb - 8) / (2.285 * 2 * Math.PI * transition) / 2));
  const cutoff = (passbandHz + stopHz) / 2 / sampleRate;
  const taps = new Float64Array(2 * half + 1);
  let total = 0;
  for (let index = -half; index <= half; index += 1) {
    const tap = 2 * cutoff * sinc(2 * cutoff * index) * kaiser(index / (half + 1), beta);
    taps[index + half] = tap;
    total += tap;
  }
  for (let index = 0; index < taps.length; index += 1) taps[index] /= total;

  const { length, first, firstGain, second, secondGain } = mix;
  const outputLength = Math.ceil(length / factor);
  const samples = new Float32Array(outputLength);
  for (let output = 0; output < outputLength; output += 1) {
    const center = output * factor;
    const from = Math.max(0, center - half);
    const to = Math.min(length - 1, center + half);
    let sum = 0;
    if (second) {
      for (let position = from; position <= to; position += 1) {
        sum += (first[position] * firstGain + second[position] * secondGain) * taps[position - center + half];
      }
    } else {
      for (let position = from; position <= to; position += 1) sum += first[position] * taps[position - center + half];
      sum *= firstGain;
    }
    samples[output] = sum;
  }
  return { samples, sampleRate: outputRate, factor, passbandHz };
}
