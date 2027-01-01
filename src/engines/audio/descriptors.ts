/**
 * Spectral descriptors of one magnitude frame. The definitions are the
 * textbook ones; each function documents exactly what it sums so a room can
 * label the number truthfully.
 *
 * All functions ignore the 0 Hz bin and return `NaN` for a frame without
 * energy, so a silent frame never produces a plausible-looking figure.
 */

/** Frames quieter than this level (dBFS, RMS) are treated as silent. */
export const SILENT_FRAME_DBFS = -70;

/**
 * Mean square of the signal inside the frame, recovered from its
 * amplitude-normalised Hann spectrum: for a steady signal the squared
 * magnitudes sum to three times its mean square (the window is compensated).
 */
export function frameMeanSquare(magnitude: Float64Array): number {
  let total = 0;
  for (let bin = 1; bin < magnitude.length; bin += 1) total += magnitude[bin] * magnitude[bin];
  return total / 3;
}

/** Spectral centroid in Hz: the magnitude-weighted mean frequency. */
export function spectralCentroid(magnitude: Float64Array, binHz: number): number {
  let weighted = 0;
  let total = 0;
  for (let bin = 1; bin < magnitude.length; bin += 1) {
    weighted += bin * magnitude[bin];
    total += magnitude[bin];
  }
  return total > 0 ? (weighted / total) * binHz : Number.NaN;
}

/**
 * Spectral roll-off in Hz: the frequency below which `share` of the spectral
 * energy (squared magnitude) lies, interpolated inside the crossing bin.
 */
export function spectralRolloff(magnitude: Float64Array, binHz: number, share = 0.85): number {
  let total = 0;
  for (let bin = 1; bin < magnitude.length; bin += 1) total += magnitude[bin] * magnitude[bin];
  if (!(total > 0)) return Number.NaN;
  const target = total * share;
  let running = 0;
  for (let bin = 1; bin < magnitude.length; bin += 1) {
    const energy = magnitude[bin] * magnitude[bin];
    if (running + energy >= target) {
      const inside = energy > 0 ? (target - running) / energy : 0;
      return (bin - 0.5 + inside) * binHz;
    }
    running += energy;
  }
  return (magnitude.length - 1) * binHz;
}

/**
 * Spectral flatness (Wiener entropy): geometric mean of the power spectrum
 * divided by its arithmetic mean. Near 0 for a pure tone, about 0.56 for
 * Gaussian white noise (the expected value is `exp(-γ)`, γ being Euler's
 * constant), 1 for a perfectly flat spectrum.
 */
export function spectralFlatness(magnitude: Float64Array): number {
  const count = magnitude.length - 1;
  let sum = 0;
  for (let bin = 1; bin < magnitude.length; bin += 1) sum += magnitude[bin] * magnitude[bin];
  if (!(sum > 0)) return Number.NaN;
  const mean = sum / count;
  // A floor 120 dB below the mean keeps an exact zero bin from collapsing the product.
  const floor = mean * 1e-12;
  // The logarithm of a product of eight ratios replaces eight logarithms; each
  // ratio is at least 1e-12, so the product cannot underflow.
  let logSum = 0;
  let product = 1;
  let pending = 0;
  for (let bin = 1; bin < magnitude.length; bin += 1) {
    const power = magnitude[bin] * magnitude[bin];
    product *= (power > floor ? power : floor) / mean;
    pending += 1;
    if (pending === 8) {
      logSum += Math.log(product);
      product = 1;
      pending = 0;
    }
  }
  if (pending > 0) logSum += Math.log(product);
  return Math.exp(logSum / count);
}

/**
 * Spectral flux between two frames: the Euclidean distance between their
 * magnitude spectra after each is scaled to sum 1. Level changes alone do not
 * move it; 0 means the same spectral shape, √2 is the largest possible value.
 */
export function spectralFlux(previous: Float64Array, current: Float64Array): number {
  let previousSum = 0;
  let currentSum = 0;
  for (let bin = 1; bin < current.length; bin += 1) {
    previousSum += previous[bin];
    currentSum += current[bin];
  }
  if (!(previousSum > 0) || !(currentSum > 0)) return Number.NaN;
  let distance = 0;
  for (let bin = 1; bin < current.length; bin += 1) {
    const difference = current[bin] / currentSum - previous[bin] / previousSum;
    distance += difference * difference;
  }
  return Math.sqrt(distance);
}

export interface DescriptorSummary {
  /** Frames that contributed (finite values only). */
  count: number;
  mean: number;
  median: number;
  p10: number;
  p90: number;
}

/** Order statistics over the finite values of one or more frame series. */
export function summarizeSeries(series: Float32Array[]): DescriptorSummary | null {
  let count = 0;
  for (const values of series) {
    for (let index = 0; index < values.length; index += 1) if (Number.isFinite(values[index])) count += 1;
  }
  if (count === 0) return null;
  const finite = new Float64Array(count);
  let cursor = 0;
  let sum = 0;
  for (const values of series) {
    for (let index = 0; index < values.length; index += 1) {
      const value = values[index];
      if (Number.isFinite(value)) {
        finite[cursor] = value;
        cursor += 1;
        sum += value;
      }
    }
  }
  finite.sort();
  const pick = (share: number): number => {
    const position = (count - 1) * share;
    const lower = Math.floor(position);
    const upper = Math.min(count - 1, lower + 1);
    return finite[lower] + (finite[upper] - finite[lower]) * (position - lower);
  };
  return { count, mean: sum / count, median: pick(0.5), p10: pick(0.1), p90: pick(0.9) };
}
