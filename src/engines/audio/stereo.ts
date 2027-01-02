/**
 * Stereo image from plain sums over the two channels.
 *
 * With `mid = (L + R) / 2` and `side = (L - R) / 2`:
 *
 * - correlation   `ΣLR / √(ΣL² · ΣR²)`, the reading of a phase meter over the
 *                 whole analysed audio: +1 identical channels, 0 unrelated,
 *                 -1 one channel is the inverse of the other;
 * - width         `side energy / (mid energy + side energy)`: 0 for a mono
 *                 signal on two channels, 0.5 for unrelated channels, 1 when
 *                 the channels cancel;
 * - mono fold-down the level of the mono sum `mid` relative to the mean
 *                 level of the two channels, in dB (0 dB when nothing is
 *                 lost, about -3 dB for unrelated channels);
 * - balance       left level minus right level in dB.
 *
 * The windowed reading repeats the sum over 400 ms windows (100 ms step) and
 * reports the share of audible windows that cancel, so a track that is fine on
 * average but has an out-of-phase passage still shows.
 *
 * A window cancels when it loses clearly more than two unrelated channels do.
 * Unrelated channels (double-tracked synths, a wide room, rain) lose 3 dB in
 * mono and their correlation wanders around zero, so half of their windows sit
 * below zero by chance. Counting those as out of phase raised an alarm on
 * every wide recording; the line is therefore drawn at 6 dB.
 */
import { powerToDecibels } from './signal';

/** Decibel readings are floored here so a total cancellation stays a finite number. */
export const STEREO_FLOOR_DB = -120;
const STEP_SECONDS = 0.1;
const WINDOW_STEPS = 4;
/** Windows quieter than this mean square (about -70 dBFS) are ignored. */
const SILENT_MEAN_SQUARE = 1e-7;
/**
 * `2ΣLR / (ΣL² + ΣR²)` at which a window counts as cancelling. The mono sum
 * keeps `(1 + value) / 2` of the power, so -0.5 means 6 dB lost.
 */
export const CANCELLING_WINDOW_CORRELATION = -0.5;

export interface StereoAccumulator {
  sampleRate: number;
  sumLeftSquared: number;
  sumRightSquared: number;
  sumProduct: number;
  sampleCount: number;
  audibleWindows: number;
  /** Audible windows that lose 6 dB or more when summed to mono. */
  negativeWindows: number;
}

export function createStereoAccumulator(sampleRate: number): StereoAccumulator {
  return {
    sampleRate,
    sumLeftSquared: 0,
    sumRightSquared: 0,
    sumProduct: 0,
    sampleCount: 0,
    audibleWindows: 0,
    negativeWindows: 0,
  };
}

/** Adds one contiguous run of stereo audio. Windows never straddle two runs. */
export function accumulateStereo(accumulator: StereoAccumulator, left: Float32Array, right: Float32Array): void {
  const length = Math.min(left.length, right.length);
  const stepSamples = Math.max(1, Math.round(accumulator.sampleRate * STEP_SECONDS));
  const steps = Math.floor(length / stepSamples);
  const stepLeft = new Float64Array(steps);
  const stepRight = new Float64Array(steps);
  const stepProduct = new Float64Array(steps);
  let sumLeftSquared = 0;
  let sumRightSquared = 0;
  let sumProduct = 0;
  let position = 0;
  for (let step = 0; step < steps; step += 1) {
    let leftSquared = 0;
    let rightSquared = 0;
    let product = 0;
    for (let index = 0; index < stepSamples; index += 1) {
      const leftValue = left[position];
      const rightValue = right[position];
      position += 1;
      leftSquared += leftValue * leftValue;
      rightSquared += rightValue * rightValue;
      product += leftValue * rightValue;
    }
    stepLeft[step] = leftSquared;
    stepRight[step] = rightSquared;
    stepProduct[step] = product;
    sumLeftSquared += leftSquared;
    sumRightSquared += rightSquared;
    sumProduct += product;
  }
  for (; position < length; position += 1) {
    const leftValue = left[position];
    const rightValue = right[position];
    sumLeftSquared += leftValue * leftValue;
    sumRightSquared += rightValue * rightValue;
    sumProduct += leftValue * rightValue;
  }
  accumulator.sumLeftSquared += sumLeftSquared;
  accumulator.sumRightSquared += sumRightSquared;
  accumulator.sumProduct += sumProduct;
  accumulator.sampleCount += length;

  const windowSamples = stepSamples * WINDOW_STEPS;
  for (let start = 0; start + WINDOW_STEPS <= steps; start += 1) {
    let leftSquared = 0;
    let rightSquared = 0;
    let product = 0;
    for (let offset = 0; offset < WINDOW_STEPS; offset += 1) {
      leftSquared += stepLeft[start + offset];
      rightSquared += stepRight[start + offset];
      product += stepProduct[start + offset];
    }
    if ((leftSquared + rightSquared) / (2 * windowSamples) <= SILENT_MEAN_SQUARE) continue;
    accumulator.audibleWindows += 1;
    if (2 * product <= CANCELLING_WINDOW_CORRELATION * (leftSquared + rightSquared)) accumulator.negativeWindows += 1;
  }
}

export type StereoState = 'ok' | 'silence' | 'silent-channel';

export interface StereoMeasurement {
  state: StereoState;
  /** `null` unless both channels carry signal. */
  correlation: number | null;
  width: number | null;
  midEnergyDb: number | null;
  sideEnergyDb: number | null;
  monoFoldDownDb: number | null;
  balanceDb: number | null;
  /** Share of audible 400 ms windows that cancel (6 dB or more lost in mono); `null` when none is audible. */
  negativeCorrelationShare: number | null;
}

function flooredDb(power: number): number {
  return Math.max(STEREO_FLOOR_DB, powerToDecibels(power));
}

export function finishStereo(accumulator: StereoAccumulator): StereoMeasurement {
  const { sumLeftSquared, sumRightSquared, sumProduct, sampleCount } = accumulator;
  const total = sumLeftSquared + sumRightSquared;
  if (sampleCount === 0 || !(total > 0)) {
    return {
      state: 'silence',
      correlation: null,
      width: null,
      midEnergyDb: null,
      sideEnergyDb: null,
      monoFoldDownDb: null,
      balanceDb: null,
      negativeCorrelationShare: null,
    };
  }
  // Σmid² = (ΣL² + ΣR² + 2ΣLR) / 4 and Σside² = (ΣL² + ΣR² - 2ΣLR) / 4.
  const midSum = Math.max(0, (total + 2 * sumProduct) / 4);
  const sideSum = Math.max(0, (total - 2 * sumProduct) / 4);
  const midEnergyDb = flooredDb(midSum / sampleCount);
  const sideEnergyDb = flooredDb(sideSum / sampleCount);
  const width = sideSum / (midSum + sideSum);
  const monoFoldDownDb = flooredDb(midSum / (total / 2));
  const negativeCorrelationShare =
    accumulator.audibleWindows > 0 ? accumulator.negativeWindows / accumulator.audibleWindows : null;
  if (!(sumLeftSquared > 0) || !(sumRightSquared > 0)) {
    return {
      state: 'silent-channel',
      correlation: null,
      width,
      midEnergyDb,
      sideEnergyDb,
      monoFoldDownDb,
      balanceDb: null,
      negativeCorrelationShare,
    };
  }
  const correlation = Math.max(-1, Math.min(1, sumProduct / Math.sqrt(sumLeftSquared * sumRightSquared)));
  const balanceDb = powerToDecibels(sumLeftSquared) - powerToDecibels(sumRightSquared);
  return {
    state: 'ok',
    correlation,
    width,
    midEnergyDb,
    sideEnergyDb,
    monoFoldDownDb,
    balanceDb,
    negativeCorrelationShare,
  };
}

/** Stereo image of one contiguous signal. */
export function measureStereo(left: Float32Array, right: Float32Array, sampleRate: number): StereoMeasurement {
  const accumulator = createStereoAccumulator(sampleRate);
  accumulateStereo(accumulator, left, right);
  return finishStereo(accumulator);
}

export const MONO_COMPATIBLE_CORRELATION = 0.3;
/**
 * A whole-track correlation this far below zero is no accident: wide but
 * unrelated channels stay within about a tenth of zero.
 */
export const MONO_RISK_CORRELATION = -0.15;
export const MONO_CAUTION_NEGATIVE_SHARE = 0.1;
export const MONO_RISK_NEGATIVE_SHARE = 0.5;

/**
 * Conventional reading of a phase meter: a positive correlation folds to mono
 * safely, values around zero lose some level, clearly negative values cancel.
 */
export function rateMonoCompatibility(
  correlation: number,
  negativeCorrelationShare: number | null,
): 'compatible' | 'caution' | 'cancellation-risk' {
  const negativeShare = negativeCorrelationShare ?? 0;
  if (correlation <= MONO_RISK_CORRELATION || negativeShare > MONO_RISK_NEGATIVE_SHARE) return 'cancellation-risk';
  if (correlation < MONO_COMPATIBLE_CORRELATION || negativeShare > MONO_CAUTION_NEGATIVE_SHARE) return 'caution';
  return 'compatible';
}
