/**
 * Programme loudness after Recommendation ITU-R BS.1770-4 and EBU R 128.
 *
 * Method, in the order the code applies it:
 *
 * 1. K-weighting. Each channel passes through two biquads: a high-shelf that
 *    models the head (+4 dB above about 1.7 kHz) and the RLB high-pass
 *    (38 Hz). BS.1770 tabulates the coefficients for 48 kHz only; here they
 *    are derived for any sample rate from the analogue prototype behind that
 *    table, and a test checks that 48 kHz reproduces the published values.
 * 2. Mean square per channel over 100 ms steps, summed over channels with
 *    weight 1 (left, right and mono all weigh 1 in the Recommendation).
 * 3. Momentary blocks: 400 ms with 75 % overlap (four steps). Block loudness
 *    is `-0.691 + 10·log10(mean square)` in LUFS.
 * 4. Integrated loudness: drop blocks under -70 LUFS (absolute gate), average
 *    the rest, drop blocks more than 10 LU under that average (relative
 *    gate) and average again.
 * 5. Loudness range (EBU Tech 3342): 3 s short-term blocks every 100 ms,
 *    absolute gate -70 LUFS, relative gate 20 LU under the gated mean, then
 *    the distance between the 10th and 95th percentiles.
 *
 * A mono source is measured as one channel, as the Recommendation defines it;
 * no dual-mono compensation is added.
 */

export interface BiquadCoefficients {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

export interface KWeighting {
  shelf: BiquadCoefficients;
  highPass: BiquadCoefficients;
}

export const ABSOLUTE_GATE_LUFS = -70;
export const RELATIVE_GATE_LU = -10;
export const RANGE_RELATIVE_GATE_LU = -20;
export const LOUDNESS_OFFSET = -0.691;
export const STEP_SECONDS = 0.1;
const MOMENTARY_STEPS = 4;
const SHORT_TERM_STEPS = 30;

/** K-weighting coefficients for any sample rate (analogue prototype of BS.1770). */
export function kWeightingCoefficients(sampleRate: number): KWeighting {
  const shelfHz = 1681.974450955533;
  const shelfGainDb = 3.999843853973347;
  const shelfQ = 0.7071752369554196;
  const shelfK = Math.tan((Math.PI * shelfHz) / sampleRate);
  const high = 10 ** (shelfGainDb / 20);
  const band = high ** 0.4996667741545416;
  const shelfNorm = 1 + shelfK / shelfQ + shelfK * shelfK;
  const shelf: BiquadCoefficients = {
    b0: (high + (band * shelfK) / shelfQ + shelfK * shelfK) / shelfNorm,
    b1: (2 * (shelfK * shelfK - high)) / shelfNorm,
    b2: (high - (band * shelfK) / shelfQ + shelfK * shelfK) / shelfNorm,
    a1: (2 * (shelfK * shelfK - 1)) / shelfNorm,
    a2: (1 - shelfK / shelfQ + shelfK * shelfK) / shelfNorm,
  };
  const passHz = 38.13547087602444;
  const passQ = 0.5003270373238773;
  const passK = Math.tan((Math.PI * passHz) / sampleRate);
  const passNorm = 1 + passK / passQ + passK * passK;
  const highPass: BiquadCoefficients = {
    b0: 1,
    b1: -2,
    b2: 1,
    a1: (2 * (passK * passK - 1)) / passNorm,
    a2: (1 - passK / passQ + passK * passK) / passNorm,
  };
  return { shelf, highPass };
}

/** Linear magnitude response of one biquad at `frequency`. */
export function biquadGain(coefficients: BiquadCoefficients, frequency: number, sampleRate: number): number {
  const omega = (2 * Math.PI * frequency) / sampleRate;
  const cos1 = Math.cos(omega);
  const sin1 = Math.sin(omega);
  const cos2 = Math.cos(2 * omega);
  const sin2 = Math.sin(2 * omega);
  const numeratorRe = coefficients.b0 + coefficients.b1 * cos1 + coefficients.b2 * cos2;
  const numeratorIm = -(coefficients.b1 * sin1 + coefficients.b2 * sin2);
  const denominatorRe = 1 + coefficients.a1 * cos1 + coefficients.a2 * cos2;
  const denominatorIm = -(coefficients.a1 * sin1 + coefficients.a2 * sin2);
  return Math.hypot(numeratorRe, numeratorIm) / Math.hypot(denominatorRe, denominatorIm);
}

/** Gain of the whole K-weighting curve in dB at `frequency`. */
export function kWeightingGainDb(frequency: number, sampleRate: number): number {
  const { shelf, highPass } = kWeightingCoefficients(sampleRate);
  return 20 * Math.log10(biquadGain(shelf, frequency, sampleRate) * biquadGain(highPass, frequency, sampleRate));
}

/** Channel-summed K-weighted mean square of consecutive 100 ms steps. */
export interface LoudnessSteps {
  stepSamples: number;
  energies: Float64Array;
}

function filterIntoSteps(samples: Float32Array, weighting: KWeighting, stepSamples: number, energies: Float64Array): void {
  const { shelf, highPass } = weighting;
  let shelfState1 = 0;
  let shelfState2 = 0;
  let passState1 = 0;
  let passState2 = 0;
  const steps = energies.length;
  let position = 0;
  for (let step = 0; step < steps; step += 1) {
    let sum = 0;
    for (let index = 0; index < stepSamples; index += 1) {
      const input = samples[position];
      position += 1;
      const shelved = shelf.b0 * input + shelfState1;
      shelfState1 = shelf.b1 * input - shelf.a1 * shelved + shelfState2;
      shelfState2 = shelf.b2 * input - shelf.a2 * shelved;
      const weighted = highPass.b0 * shelved + passState1;
      passState1 = highPass.b1 * shelved - highPass.a1 * weighted + passState2;
      passState2 = highPass.b2 * shelved - highPass.a2 * weighted;
      sum += weighted * weighted;
    }
    energies[step] += sum / stepSamples;
  }
}

/** K-weights one contiguous run of audio and reduces it to 100 ms steps. */
export function measureLoudnessSteps(channels: Float32Array[], sampleRate: number): LoudnessSteps {
  const stepSamples = Math.max(1, Math.round(sampleRate * STEP_SECONDS));
  const length = channels.length > 0 ? channels[0].length : 0;
  const energies = new Float64Array(Math.floor(length / stepSamples));
  const weighting = kWeightingCoefficients(sampleRate);
  for (const samples of channels) filterIntoSteps(samples, weighting, stepSamples, energies);
  return { stepSamples, energies };
}

export function meanSquareToLufs(meanSquare: number): number {
  return meanSquare > 0 ? LOUDNESS_OFFSET + 10 * Math.log10(meanSquare) : Number.NEGATIVE_INFINITY;
}

function slidingMeans(runs: LoudnessSteps[], steps: number): Float64Array {
  let count = 0;
  for (const run of runs) count += Math.max(0, run.energies.length - steps + 1);
  const means = new Float64Array(count);
  let cursor = 0;
  for (const run of runs) {
    const { energies } = run;
    if (energies.length < steps) continue;
    let sum = 0;
    for (let index = 0; index < steps; index += 1) sum += energies[index];
    means[cursor] = sum / steps;
    cursor += 1;
    for (let index = steps; index < energies.length; index += 1) {
      sum += energies[index] - energies[index - steps];
      means[cursor] = (sum > 0 ? sum : 0) / steps;
      cursor += 1;
    }
  }
  return means;
}

export interface LoudnessMeasurement {
  /** `null` when no 400 ms block exists or none passes the absolute gate. */
  integratedLufs: number | null;
  /** `null` when no 3 s block passes the gates. */
  rangeLu: number | null;
  momentaryMaxLufs: number | null;
  shortTermMaxLufs: number | null;
  /** Relative gate used for the integrated value, in LUFS. */
  relativeGateLufs: number | null;
  momentaryBlocks: number;
  gatedBlocks: number;
  shortTermBlocks: number;
}

/**
 * Gating over one or more contiguous runs. Blocks never straddle two runs, so
 * sampled segments of a long file can be pooled without inventing audio
 * between them.
 */
export function loudnessFromSteps(runs: LoudnessSteps[]): LoudnessMeasurement {
  const momentary = slidingMeans(runs, MOMENTARY_STEPS);
  const shortTerm = slidingMeans(runs, SHORT_TERM_STEPS);
  const absoluteGate = 10 ** ((ABSOLUTE_GATE_LUFS - LOUDNESS_OFFSET) / 10);

  let momentaryMax = 0;
  let aboveAbsoluteSum = 0;
  let aboveAbsoluteCount = 0;
  for (let index = 0; index < momentary.length; index += 1) {
    const value = momentary[index];
    if (value > momentaryMax) momentaryMax = value;
    if (value > absoluteGate) {
      aboveAbsoluteSum += value;
      aboveAbsoluteCount += 1;
    }
  }

  let integratedLufs: number | null = null;
  let relativeGateLufs: number | null = null;
  let gatedBlocks = 0;
  if (aboveAbsoluteCount > 0) {
    const relativeGate = (aboveAbsoluteSum / aboveAbsoluteCount) * 10 ** (RELATIVE_GATE_LU / 10);
    relativeGateLufs = meanSquareToLufs(relativeGate);
    let gatedSum = 0;
    for (let index = 0; index < momentary.length; index += 1) {
      const value = momentary[index];
      if (value > absoluteGate && value > relativeGate) {
        gatedSum += value;
        gatedBlocks += 1;
      }
    }
    if (gatedBlocks > 0) integratedLufs = meanSquareToLufs(gatedSum / gatedBlocks);
  }

  let shortTermMax = 0;
  let rangeSum = 0;
  let rangeCount = 0;
  for (let index = 0; index < shortTerm.length; index += 1) {
    const value = shortTerm[index];
    if (value > shortTermMax) shortTermMax = value;
    if (value > absoluteGate) {
      rangeSum += value;
      rangeCount += 1;
    }
  }
  let rangeLu: number | null = null;
  if (rangeCount > 0) {
    const relativeGate = (rangeSum / rangeCount) * 10 ** (RANGE_RELATIVE_GATE_LU / 10);
    const kept: number[] = [];
    for (let index = 0; index < shortTerm.length; index += 1) {
      const value = shortTerm[index];
      if (value > absoluteGate && value > relativeGate) kept.push(value);
    }
    if (kept.length > 0) {
      kept.sort((first, second) => first - second);
      const low = kept[Math.round((kept.length - 1) * 0.1)];
      const high = kept[Math.round((kept.length - 1) * 0.95)];
      rangeLu = meanSquareToLufs(high) - meanSquareToLufs(low);
    }
  }

  return {
    integratedLufs,
    rangeLu,
    momentaryMaxLufs: momentary.length > 0 && momentaryMax > absoluteGate ? meanSquareToLufs(momentaryMax) : null,
    shortTermMaxLufs: shortTerm.length > 0 && shortTermMax > absoluteGate ? meanSquareToLufs(shortTermMax) : null,
    relativeGateLufs,
    momentaryBlocks: momentary.length,
    gatedBlocks,
    shortTermBlocks: shortTerm.length,
  };
}

/** Integrated loudness and range of one contiguous signal. */
export function measureLoudness(channels: Float32Array[], sampleRate: number): LoudnessMeasurement {
  return loudnessFromSteps([measureLoudnessSteps(channels, sampleRate)]);
}

export interface LoudnessCurve {
  /** Time between two points, in seconds. */
  stepSeconds: number;
  /** Time of the first point (the centre of its 3 s window), in seconds. */
  startSeconds: number;
  /** Short-term loudness in LUFS; `-Infinity` where the window is silent. */
  values: Float32Array;
}

/** Short-term (3 s) loudness over the track, thinned to at most `maxPoints`; `null` under 3 s. */
export function shortTermCurve(steps: LoudnessSteps, sampleRate: number, maxPoints = 600): LoudnessCurve | null {
  const means = slidingMeans([steps], SHORT_TERM_STEPS);
  if (means.length === 0) return null;
  const stride = Math.max(1, Math.ceil(means.length / maxPoints));
  const values = new Float32Array(Math.ceil(means.length / stride));
  for (let index = 0; index < values.length; index += 1) values[index] = meanSquareToLufs(means[index * stride]);
  const step = steps.stepSamples / sampleRate;
  return { stepSeconds: step * stride, startSeconds: (step * SHORT_TERM_STEPS) / 2, values };
}
