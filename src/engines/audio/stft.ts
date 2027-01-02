import { AudioInputError } from './errors';
import { createRealFft, hannWindow, isPowerOfTwo, nearestPowerOfTwo } from './fft';
import { toMixSource, type SignalSource } from './signal';

export interface StftOptions {
  /** Frame length in samples; a power of two. */
  frameSize: number;
  /** Step between frames in samples. */
  hopSize: number;
  /**
   * `true` (default): frame `t` is centred on sample `t * hopSize` and the
   * signal is zero-padded at both ends. `false`: frame `t` starts there and
   * only complete frames are produced.
   */
  center?: boolean;
}

export interface StftLayout {
  sampleRate: number;
  frameSize: number;
  hopSize: number;
  center: boolean;
  frameCount: number;
  /** `frameSize / 2 + 1` bins from 0 Hz to the Nyquist frequency. */
  binCount: number;
  binHz: number;
  framesPerSecond: number;
}

export interface Stft extends StftLayout {
  /** Row-major magnitudes: `frameCount` rows of `binCount` values. */
  magnitudes: Float32Array;
}

/** Largest matrix `computeStft` returns (64 MB of Float32). */
export const MAX_STFT_VALUES = 16_000_000;

/**
 * Frame length for general spectral work: about 46 ms, which is 2048 samples
 * at 44.1 and 48 kHz and 1024 samples at 22.05 kHz.
 */
export function defaultFrameSize(sampleRate: number): number {
  return Math.max(256, nearestPowerOfTwo(sampleRate * 0.046));
}

export function stftFrameCount(length: number, frameSize: number, hopSize: number, center = true): number {
  if (length <= 0) return 0;
  if (center) return 1 + Math.floor(length / hopSize);
  return length >= frameSize ? 1 + Math.floor((length - frameSize) / hopSize) : 0;
}

export function stftLayout(length: number, sampleRate: number, options: StftOptions): StftLayout {
  const { frameSize, hopSize } = options;
  const center = options.center ?? true;
  if (!isPowerOfTwo(frameSize) || frameSize < 4) {
    throw new AudioInputError('invalid-option', `frameSize must be a power of two of at least 4, received ${frameSize}`);
  }
  if (!Number.isInteger(hopSize) || hopSize < 1 || hopSize > frameSize) {
    throw new AudioInputError('invalid-option', `hopSize must be an integer in 1..frameSize, received ${hopSize}`);
  }
  if (!(sampleRate > 0) || !Number.isFinite(sampleRate)) {
    throw new AudioInputError('invalid-sample-rate', `sampleRate must be positive, received ${sampleRate}`);
  }
  return {
    sampleRate,
    frameSize,
    hopSize,
    center,
    frameCount: stftFrameCount(length, frameSize, hopSize, center),
    binCount: frameSize / 2 + 1,
    binHz: sampleRate / frameSize,
    framesPerSecond: sampleRate / hopSize,
  };
}

/**
 * Streams Hann-windowed magnitude frames to `visit` without keeping them.
 *
 * Magnitudes are amplitude-normalised: a steady sine of amplitude `A` whose
 * frequency sits on a bin reads `A` there. The `magnitude` array is reused
 * between calls; copy it to keep a frame.
 */
export function forEachStftFrame(
  signal: SignalSource,
  sampleRate: number,
  options: StftOptions,
  visit: (magnitude: Float64Array, frameIndex: number) => void,
): StftLayout {
  const { length, first, firstGain, second, secondGain } = toMixSource(signal);
  const layout = stftLayout(length, sampleRate, options);
  const { frameSize, hopSize, center, frameCount, binCount } = layout;
  if (frameCount === 0) return layout;

  const fft = createRealFft(frameSize);
  const window = hannWindow(frameSize);
  let windowSum = 0;
  for (let index = 0; index < frameSize; index += 1) windowSum += window[index];
  const scale = 2 / windowSum;
  const frameSamples = new Float64Array(frameSize);
  const re = new Float64Array(binCount);
  const im = new Float64Array(binCount);
  const magnitude = new Float64Array(binCount);
  const offset = center ? frameSize >> 1 : 0;

  for (let frame = 0; frame < frameCount; frame += 1) {
    const start = frame * hopSize - offset;
    const from = Math.max(0, -start);
    const to = Math.min(frameSize, length - start);
    frameSamples.fill(0);
    if (second) {
      for (let index = from; index < to; index += 1) {
        const position = start + index;
        frameSamples[index] = (first[position] * firstGain + second[position] * secondGain) * window[index];
      }
    } else {
      for (let index = from; index < to; index += 1) frameSamples[index] = first[start + index] * firstGain * window[index];
    }
    fft.forward(frameSamples, re, im);
    for (let bin = 0; bin < binCount; bin += 1) {
      magnitude[bin] = Math.sqrt(re[bin] * re[bin] + im[bin] * im[bin]) * scale;
    }
    visit(magnitude, frame);
  }
  return layout;
}

/**
 * Full short-time Fourier transform as one matrix. Meant for a spectrogram of
 * a bounded excerpt; long signals should use `forEachStftFrame` or the mel
 * spectrogram, which is far smaller.
 */
export function computeStft(signal: SignalSource, sampleRate: number, options: StftOptions): Stft {
  const layout = stftLayout(toMixSource(signal).length, sampleRate, options);
  const total = layout.frameCount * layout.binCount;
  if (total > MAX_STFT_VALUES) {
    throw new AudioInputError(
      'result-too-large',
      `STFT would hold ${total} values (limit ${MAX_STFT_VALUES}); analyse a shorter excerpt or use the mel spectrogram`,
    );
  }
  const magnitudes = new Float32Array(total);
  forEachStftFrame(signal, sampleRate, options, (magnitude, frame) => {
    magnitudes.set(magnitude, frame * layout.binCount);
  });
  return { ...layout, magnitudes };
}
