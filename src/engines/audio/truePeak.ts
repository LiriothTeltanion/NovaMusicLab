/**
 * Sample peak and true peak.
 *
 * True peak follows the idea of Annex 2 of Recommendation ITU-R BS.1770-4:
 * oversample by four and take the largest absolute value. The Recommendation
 * lists one example 48-tap interpolator; this module designs its own filter
 * (a Kaiser-windowed sinc, sixteen taps per phase). Its gain stays within
 * 0.01 dB of unity up to a quarter of the sample rate and within 0.2 dB up to
 * 0.4 times the sample rate; like any four-times meter it under-reads peaks
 * made of content closer to the Nyquist frequency than that.
 *
 * The search is exact for that filter but skips work: an interpolated value
 * can never exceed the largest nearby sample times the filter's absolute
 * gain, so quiet stretches are not interpolated at all.
 */
import { AudioInputError } from './errors';
import { kaiser, sinc } from './signal';

export const TRUE_PEAK_OVERSAMPLING = 4;
export const TRUE_PEAK_TAPS_PER_PHASE = 16;
export const TRUE_PEAK_KAISER_BETA = 6;

const HALF_TAPS = TRUE_PEAK_TAPS_PER_PHASE / 2;
const BLOCK = 256;

interface Interpolator {
  /** Phases 1..3, each `TRUE_PEAK_TAPS_PER_PHASE` taps, normalised to unit DC gain. */
  phases: Float64Array[];
  /** Largest sum of absolute tap values over the phases. */
  absoluteGain: number;
}

let cachedInterpolator: Interpolator | null = null;

function interpolator(): Interpolator {
  if (cachedInterpolator) return cachedInterpolator;
  const phases: Float64Array[] = [];
  let absoluteGain = 0;
  for (let phase = 1; phase < TRUE_PEAK_OVERSAMPLING; phase += 1) {
    const fraction = phase / TRUE_PEAK_OVERSAMPLING;
    const taps = new Float64Array(TRUE_PEAK_TAPS_PER_PHASE);
    let total = 0;
    for (let tap = 0; tap < TRUE_PEAK_TAPS_PER_PHASE; tap += 1) {
      // Tap `tap` multiplies input sample `n + tap - HALF_TAPS + 1`.
      const distance = fraction - (tap - HALF_TAPS + 1);
      taps[tap] = sinc(distance) * kaiser(distance / HALF_TAPS, TRUE_PEAK_KAISER_BETA);
      total += taps[tap];
    }
    let absolute = 0;
    for (let tap = 0; tap < TRUE_PEAK_TAPS_PER_PHASE; tap += 1) {
      taps[tap] /= total;
      absolute += Math.abs(taps[tap]);
    }
    if (absolute > absoluteGain) absoluteGain = absolute;
    phases.push(taps);
  }
  cachedInterpolator = { phases, absoluteGain };
  return cachedInterpolator;
}

export interface PeakMeasurement {
  /** Largest absolute sample value (linear). */
  samplePeak: number;
  /** Largest absolute value of the four-times oversampled signal (linear). */
  truePeak: number;
}

/**
 * Peaks of one channel. `floor` lets a caller carry the true peak already
 * found in other channels or segments, which lets more of the signal be
 * skipped; the returned `truePeak` is never lower than `floor`.
 */
export function measureChannelPeaks(samples: Float32Array, floor = 0): PeakMeasurement {
  const length = samples.length;
  const blockCount = Math.ceil(length / BLOCK);
  const blockPeaks = new Float32Array(blockCount);
  let samplePeak = 0;
  for (let block = 0; block < blockCount; block += 1) {
    const end = Math.min(length, (block + 1) * BLOCK);
    let peak = 0;
    for (let index = block * BLOCK; index < end; index += 1) {
      const value = samples[index];
      const absolute = value < 0 ? -value : value;
      if (absolute > peak) peak = absolute;
      else if (absolute !== absolute) {
        throw new AudioInputError('invalid-segment', 'samples must be finite numbers');
      }
    }
    if (!(peak < Number.POSITIVE_INFINITY)) {
      throw new AudioInputError('invalid-segment', 'samples must be finite numbers');
    }
    blockPeaks[block] = peak;
    if (peak > samplePeak) samplePeak = peak;
  }

  const { phases, absoluteGain } = interpolator();
  const [phase1, phase2, phase3] = phases;
  let truePeak = Math.max(samplePeak, floor);
  const firstOffset = HALF_TAPS - 1;
  for (let block = 0; block < blockCount; block += 1) {
    let nearby = blockPeaks[block];
    if (block > 0 && blockPeaks[block - 1] > nearby) nearby = blockPeaks[block - 1];
    if (block + 1 < blockCount && blockPeaks[block + 1] > nearby) nearby = blockPeaks[block + 1];
    if (nearby * absoluteGain <= truePeak) continue;
    const end = Math.min(length, (block + 1) * BLOCK);
    for (let index = block * BLOCK; index < end; index += 1) {
      const start = index - firstOffset;
      let sum1 = 0;
      let sum2 = 0;
      let sum3 = 0;
      if (start >= 0 && start + TRUE_PEAK_TAPS_PER_PHASE <= length) {
        for (let tap = 0; tap < TRUE_PEAK_TAPS_PER_PHASE; tap += 1) {
          const value = samples[start + tap];
          sum1 += value * phase1[tap];
          sum2 += value * phase2[tap];
          sum3 += value * phase3[tap];
        }
      } else {
        for (let tap = 0; tap < TRUE_PEAK_TAPS_PER_PHASE; tap += 1) {
          const position = start + tap;
          if (position < 0 || position >= length) continue;
          const value = samples[position];
          sum1 += value * phase1[tap];
          sum2 += value * phase2[tap];
          sum3 += value * phase3[tap];
        }
      }
      if (sum1 < 0) sum1 = -sum1;
      if (sum2 < 0) sum2 = -sum2;
      if (sum3 < 0) sum3 = -sum3;
      if (sum1 > truePeak) truePeak = sum1;
      if (sum2 > truePeak) truePeak = sum2;
      if (sum3 > truePeak) truePeak = sum3;
    }
  }
  return { samplePeak, truePeak };
}

/** Peaks over every channel of one or more runs of audio. */
export function measurePeaks(runs: Float32Array[][]): PeakMeasurement {
  let samplePeak = 0;
  let truePeak = 0;
  for (const channels of runs) {
    for (const samples of channels) {
      const result = measureChannelPeaks(samples, truePeak);
      if (result.samplePeak > samplePeak) samplePeak = result.samplePeak;
      if (result.truePeak > truePeak) truePeak = result.truePeak;
    }
  }
  return { samplePeak, truePeak };
}
