// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { AudioInputError } from './errors';
import { createFft, createRealFft, hannWindow, isPowerOfTwo, nearestPowerOfTwo } from './fft';
import { seededGaussian } from './syntheticSignals';

function naiveDft(signal: Float64Array): { re: Float64Array; im: Float64Array } {
  const size = signal.length;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let bin = 0; bin < size; bin += 1) {
    for (let index = 0; index < size; index += 1) {
      const angle = (-2 * Math.PI * bin * index) / size;
      re[bin] += signal[index] * Math.cos(angle);
      im[bin] += signal[index] * Math.sin(angle);
    }
  }
  return { re, im };
}

function randomSignal(size: number, seed: number): Float64Array {
  const gaussian = seededGaussian(seed);
  return Float64Array.from({ length: size }, () => gaussian());
}

describe('fast Fourier transform', () => {
  it.each([2, 4, 8, 64, 256])('matches the direct transform at size %i', (size) => {
    const signal = randomSignal(size, size);
    const expected = naiveDft(signal);
    const re = Float64Array.from(signal);
    const im = new Float64Array(size);
    createFft(size).forward(re, im);
    for (let bin = 0; bin < size; bin += 1) {
      expect(re[bin]).toBeCloseTo(expected.re[bin], 9);
      expect(im[bin]).toBeCloseTo(expected.im[bin], 9);
    }
  });

  it('puts a cosine on its own bin with half the length as magnitude', () => {
    const size = 1024;
    const re = Float64Array.from({ length: size }, (_, index) => Math.cos((2 * Math.PI * 37 * index) / size));
    const im = new Float64Array(size);
    createFft(size).forward(re, im);
    expect(Math.hypot(re[37], im[37])).toBeCloseTo(size / 2, 6);
    expect(Math.hypot(re[36], im[36])).toBeLessThan(1e-6);
    expect(Math.hypot(re[38], im[38])).toBeLessThan(1e-6);
  });

  it('preserves energy (Parseval)', () => {
    const size = 2048;
    const signal = randomSignal(size, 5);
    const re = Float64Array.from(signal);
    const im = new Float64Array(size);
    createFft(size).forward(re, im);
    let timeEnergy = 0;
    let frequencyEnergy = 0;
    for (let index = 0; index < size; index += 1) {
      timeEnergy += signal[index] * signal[index];
      frequencyEnergy += re[index] * re[index] + im[index] * im[index];
    }
    expect(frequencyEnergy / size).toBeCloseTo(timeEnergy, 6);
  });

  it.each([4, 8, 64, 2048])('real transform equals the complex one at size %i', (size) => {
    const signal = randomSignal(size, size + 1);
    const re = Float64Array.from(signal);
    const im = new Float64Array(size);
    createFft(size).forward(re, im);
    const realRe = new Float64Array(size / 2 + 1);
    const realIm = new Float64Array(size / 2 + 1);
    const untouched = Float64Array.from(signal);
    createRealFft(size).forward(signal, realRe, realIm);
    expect(Array.from(signal)).toEqual(Array.from(untouched));
    for (let bin = 0; bin <= size / 2; bin += 1) {
      expect(realRe[bin]).toBeCloseTo(re[bin], 9);
      expect(realIm[bin]).toBeCloseTo(im[bin], 9);
    }
  });

  it('rejects sizes that are not powers of two', () => {
    expect(() => createFft(1000)).toThrow(AudioInputError);
    expect(() => createRealFft(2)).toThrow(AudioInputError);
    try {
      createFft(3);
    } catch (error) {
      expect((error as AudioInputError).code).toBe('invalid-option');
    }
  });

  it('knows powers of two', () => {
    expect(isPowerOfTwo(1024)).toBe(true);
    expect(isPowerOfTwo(1000)).toBe(false);
    expect(isPowerOfTwo(1)).toBe(false);
    expect(nearestPowerOfTwo(44_100 * 0.046)).toBe(2048);
    expect(nearestPowerOfTwo(22_050 * 0.046)).toBe(1024);
    expect(nearestPowerOfTwo(0)).toBe(2);
  });

  it('builds a periodic Hann window', () => {
    const window = hannWindow(8);
    expect(window[0]).toBe(0);
    expect(window[4]).toBeCloseTo(1, 12);
    expect(window[1]).toBeCloseTo(window[7], 12);
    let sum = 0;
    for (const value of window) sum += value;
    expect(sum).toBeCloseTo(4, 12);
  });
});
