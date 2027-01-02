import { AudioInputError } from './errors';

/**
 * In-place iterative radix-2 fast Fourier transform with precomputed tables.
 * Written for this project: no dependency, no allocation per call.
 */
export interface Fft {
  readonly size: number;
  /** Forward transform of `re + i·im`, in place. Both arrays hold `size` values. */
  forward(re: Float64Array, im: Float64Array): void;
}

export function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value >= 2 && (value & (value - 1)) === 0;
}

/** The power of two closest to `value` on a logarithmic scale (at least 2). */
export function nearestPowerOfTwo(value: number): number {
  if (!(value > 0)) return 2;
  return Math.max(2, 2 ** Math.round(Math.log2(value)));
}

export function createFft(size: number): Fft {
  if (!isPowerOfTwo(size)) {
    throw new AudioInputError('invalid-option', `FFT size must be a power of two, received ${size}`);
  }
  const half = size >> 1;
  const cosTable = new Float64Array(half);
  const sinTable = new Float64Array(half);
  for (let index = 0; index < half; index += 1) {
    const angle = (-2 * Math.PI * index) / size;
    cosTable[index] = Math.cos(angle);
    sinTable[index] = Math.sin(angle);
  }
  const bits = Math.log2(size);
  const reversed = new Uint32Array(size);
  for (let index = 0; index < size; index += 1) {
    let source = index;
    let target = 0;
    for (let bit = 0; bit < bits; bit += 1) {
      target = (target << 1) | (source & 1);
      source >>= 1;
    }
    reversed[index] = target;
  }

  function forward(re: Float64Array, im: Float64Array): void {
    for (let index = 0; index < size; index += 1) {
      const other = reversed[index];
      if (other > index) {
        const realValue = re[index];
        re[index] = re[other];
        re[other] = realValue;
        const imaginaryValue = im[index];
        im[index] = im[other];
        im[other] = imaginaryValue;
      }
    }
    // First stage: the twiddle factor is 1, so it is a plain sum and difference.
    for (let start = 0; start < size; start += 2) {
      const realValue = re[start + 1];
      const imaginaryValue = im[start + 1];
      re[start + 1] = re[start] - realValue;
      im[start + 1] = im[start] - imaginaryValue;
      re[start] += realValue;
      im[start] += imaginaryValue;
    }
    for (let length = 4; length <= size; length <<= 1) {
      const halfLength = length >> 1;
      const step = size / length;
      for (let start = 0; start < size; start += length) {
        let table = 0;
        for (let offset = 0; offset < halfLength; offset += 1) {
          const cosine = cosTable[table];
          const sine = sinTable[table];
          const low = start + offset;
          const high = low + halfLength;
          const realValue = re[high] * cosine - im[high] * sine;
          const imaginaryValue = re[high] * sine + im[high] * cosine;
          re[high] = re[low] - realValue;
          im[high] = im[low] - imaginaryValue;
          re[low] += realValue;
          im[low] += imaginaryValue;
          table += step;
        }
      }
    }
  }

  return { size, forward };
}

/**
 * Forward transform of a real signal at half the cost: the even and odd
 * samples are packed into one complex signal of half the length, transformed
 * once and then separated again.
 */
export interface RealFft {
  readonly size: number;
  /**
   * Reads `size` real values from `input` and writes bins `0..size / 2` of the
   * spectrum to `re` and `im` (each at least `size / 2 + 1` long). `input` is
   * left untouched.
   */
  forward(input: Float64Array, re: Float64Array, im: Float64Array): void;
}

export function createRealFft(size: number): RealFft {
  if (!isPowerOfTwo(size) || size < 4) {
    throw new AudioInputError('invalid-option', `FFT size must be a power of two of at least 4, received ${size}`);
  }
  const half = size >> 1;
  const inner = createFft(half);
  const packedRe = new Float64Array(half);
  const packedIm = new Float64Array(half);
  const cosTable = new Float64Array(half + 1);
  const sinTable = new Float64Array(half + 1);
  for (let bin = 0; bin <= half; bin += 1) {
    const angle = (-2 * Math.PI * bin) / size;
    cosTable[bin] = Math.cos(angle);
    sinTable[bin] = Math.sin(angle);
  }

  function forward(input: Float64Array, re: Float64Array, im: Float64Array): void {
    for (let index = 0; index < half; index += 1) {
      packedRe[index] = input[2 * index];
      packedIm[index] = input[2 * index + 1];
    }
    inner.forward(packedRe, packedIm);
    for (let bin = 0; bin <= half; bin += 1) {
      const at = bin === half ? 0 : bin;
      const mirror = bin === 0 ? 0 : half - bin;
      const atRe = packedRe[at];
      const atIm = packedIm[at];
      const mirrorRe = packedRe[mirror];
      const mirrorIm = -packedIm[mirror];
      // Spectra of the even and of the odd samples.
      const evenRe = 0.5 * (atRe + mirrorRe);
      const evenIm = 0.5 * (atIm + mirrorIm);
      const oddRe = 0.5 * (atIm - mirrorIm);
      const oddIm = -0.5 * (atRe - mirrorRe);
      const cosine = cosTable[bin];
      const sine = sinTable[bin];
      re[bin] = evenRe + cosine * oddRe - sine * oddIm;
      im[bin] = evenIm + cosine * oddIm + sine * oddRe;
    }
  }

  return { size, forward };
}

/** Periodic Hann window, the usual choice for overlapping analysis frames. */
export function hannWindow(size: number): Float64Array {
  const window = new Float64Array(size);
  for (let index = 0; index < size; index += 1) {
    window[index] = 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size);
  }
  return window;
}
