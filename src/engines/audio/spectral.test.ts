// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  frameMeanSquare,
  spectralCentroid,
  spectralFlatness,
  spectralFlux,
  spectralRolloff,
  summarizeSeries,
} from './descriptors';
import { AudioInputError } from './errors';
import { createMelFilterBank, hzToMel, melToHz, powerToDb } from './mel';
import { decimateMix, mixSource, renderMix } from './signal';
import { runSpectralPass } from './spectralPass';
import { computeStft, defaultFrameSize, forEachStftFrame, stftFrameCount } from './stft';
import { concatenate, silence, sine, whiteNoise } from './syntheticSignals';

const SAMPLE_RATE = 44_100;

/** A frequency that sits exactly on bin `bin` of a frame. */
function binFrequency(bin: number, frameSize: number, sampleRate = SAMPLE_RATE): number {
  return (bin * sampleRate) / frameSize;
}

function middleFrame(signal: Float32Array, frameSize: number, sampleRate = SAMPLE_RATE): Float64Array {
  const stft = computeStft(signal, sampleRate, { frameSize, hopSize: frameSize / 4 });
  const frame = Math.floor(stft.frameCount / 2);
  return Float64Array.from(stft.magnitudes.subarray(frame * stft.binCount, (frame + 1) * stft.binCount));
}

describe('short-time Fourier transform', () => {
  it('reads the amplitude of a sine that sits on a bin', () => {
    const frameSize = 2048;
    const magnitude = middleFrame(sine(binFrequency(100, frameSize), 1, SAMPLE_RATE, 0.25), frameSize);
    expect(magnitude[100]).toBeCloseTo(0.25, 4);
    // A Hann window spreads half of that amplitude to each neighbour.
    expect(magnitude[99]).toBeCloseTo(0.125, 4);
    expect(magnitude[101]).toBeCloseTo(0.125, 4);
    expect(magnitude[110]).toBeLessThan(1e-4);
  });

  it('lays frames out as documented', () => {
    expect(stftFrameCount(44_100, 2048, 512, true)).toBe(1 + Math.floor(44_100 / 512));
    expect(stftFrameCount(44_100, 2048, 512, false)).toBe(1 + Math.floor((44_100 - 2048) / 512));
    expect(stftFrameCount(1000, 2048, 512, false)).toBe(0);
    expect(stftFrameCount(0, 2048, 512)).toBe(0);
    const stft = computeStft(sine(440, 0.5, SAMPLE_RATE), SAMPLE_RATE, { frameSize: 1024, hopSize: 256 });
    expect(stft.binCount).toBe(513);
    expect(stft.binHz).toBeCloseTo(SAMPLE_RATE / 1024, 9);
    expect(stft.framesPerSecond).toBeCloseTo(SAMPLE_RATE / 256, 9);
    expect(stft.magnitudes.length).toBe(stft.frameCount * stft.binCount);
  });

  it('chooses a frame of about 46 ms', () => {
    expect(defaultFrameSize(44_100)).toBe(2048);
    expect(defaultFrameSize(48_000)).toBe(2048);
    expect(defaultFrameSize(22_050)).toBe(1024);
    expect(defaultFrameSize(96_000)).toBe(4096);
  });

  it('reads a stereo mix without copying it and gets the same frames as the rendered mix', () => {
    const left = sine(440, 0.3, SAMPLE_RATE, 0.3);
    const right = sine(1250, 0.3, SAMPLE_RATE, 0.2);
    const source = mixSource([left, right], 'mid');
    const direct: number[] = [];
    const rendered: number[] = [];
    forEachStftFrame(source, SAMPLE_RATE, { frameSize: 1024, hopSize: 512 }, (magnitude) => direct.push(magnitude[10], magnitude[29]));
    forEachStftFrame(renderMix(source), SAMPLE_RATE, { frameSize: 1024, hopSize: 512 }, (magnitude) =>
      rendered.push(magnitude[10], magnitude[29]),
    );
    expect(direct.length).toBeGreaterThan(10);
    direct.forEach((value, index) => expect(value).toBeCloseTo(rendered[index], 6));
  });

  it('rejects bad options and oversized results with a code', () => {
    const signal = sine(440, 0.1, SAMPLE_RATE);
    expect(() => computeStft(signal, SAMPLE_RATE, { frameSize: 1000, hopSize: 250 })).toThrow(AudioInputError);
    expect(() => computeStft(signal, SAMPLE_RATE, { frameSize: 1024, hopSize: 0 })).toThrow(AudioInputError);
    expect(() => computeStft(signal, 0, { frameSize: 1024, hopSize: 256 })).toThrow(AudioInputError);
    try {
      computeStft(new Float32Array(SAMPLE_RATE * 200), SAMPLE_RATE, { frameSize: 2048, hopSize: 512 });
      expect.unreachable('a 200 s spectrogram must be refused');
    } catch (error) {
      expect((error as AudioInputError).code).toBe('result-too-large');
    }
  });
});

describe('mel filter bank', () => {
  it('converts between hertz and mel both ways', () => {
    for (const hz of [0, 100, 440, 1000, 8000]) expect(melToHz(hzToMel(hz))).toBeCloseTo(hz, 6);
    expect(hzToMel(1000)).toBeCloseTo(1000, 0);
  });

  it('has no empty band and rising centres', () => {
    for (const [sampleRate, frameSize, bands] of [
      [44_100, 2048, 64],
      [44_100, 2048, 128],
      [22_050, 1024, 64],
    ]) {
      const bank = createMelFilterBank(sampleRate, frameSize, bands);
      expect(bank.filters).toHaveLength(bands);
      for (let band = 0; band < bands; band += 1) {
        const sum = bank.filters[band].weights.reduce((total, weight) => total + weight, 0);
        expect(sum).toBeGreaterThan(0);
        if (band > 0) expect(bank.centerHz[band]).toBeGreaterThan(bank.centerHz[band - 1]);
      }
    }
  });

  it('puts a 1 kHz sine in the band whose centre is closest to 1 kHz', () => {
    const pass = runSpectralPass(sine(1000, 1, SAMPLE_RATE, 0.5), SAMPLE_RATE);
    const frame = Math.floor(pass.mel.frameCount / 2);
    let loudest = 0;
    let closest = 0;
    for (let band = 0; band < pass.mel.bandCount; band += 1) {
      if (pass.mel.data[frame * pass.mel.bandCount + band] > pass.mel.data[frame * pass.mel.bandCount + loudest]) loudest = band;
      if (Math.abs(pass.mel.centerHz[band] - 1000) < Math.abs(pass.mel.centerHz[closest] - 1000)) closest = band;
    }
    expect(Math.abs(loudest - closest)).toBeLessThanOrEqual(1);
  });

  it('rejects unusable ranges', () => {
    expect(() => createMelFilterBank(44_100, 2048, 0)).toThrow(AudioInputError);
    expect(() => createMelFilterBank(44_100, 2048, 40, 5000, 1000)).toThrow(AudioInputError);
  });

  it('floors decibels instead of returning minus infinity', () => {
    expect(powerToDb(1)).toBe(0);
    expect(powerToDb(0.01)).toBeCloseTo(-20, 9);
    expect(powerToDb(0)).toBe(-100);
  });
});

describe('spectral descriptors', () => {
  const frameSize = 2048;

  it('centroid of a sine is its frequency', () => {
    const frequency = binFrequency(200, frameSize);
    const magnitude = middleFrame(sine(frequency, 1, SAMPLE_RATE, 0.5), frameSize);
    expect(spectralCentroid(magnitude, SAMPLE_RATE / frameSize)).toBeCloseTo(frequency, 0);
  });

  it('centroid of two equal sines is their mean frequency', () => {
    const low = binFrequency(100, frameSize);
    const high = binFrequency(300, frameSize);
    const signal = sine(low, 1, SAMPLE_RATE, 0.3);
    const second = sine(high, 1, SAMPLE_RATE, 0.3);
    for (let index = 0; index < signal.length; index += 1) signal[index] += second[index];
    const magnitude = middleFrame(signal, frameSize);
    expect(spectralCentroid(magnitude, SAMPLE_RATE / frameSize)).toBeCloseTo((low + high) / 2, 0);
  });

  it('roll-off of a sine sits at the sine and moves with the share', () => {
    const frequency = binFrequency(150, frameSize);
    const binHz = SAMPLE_RATE / frameSize;
    const magnitude = middleFrame(sine(frequency, 1, SAMPLE_RATE, 0.5), frameSize);
    expect(Math.abs(spectralRolloff(magnitude, binHz, 0.85) - frequency)).toBeLessThan(binHz);
    // Two sines, the lower with 80 % of the energy: 0.5 falls on the lower, 0.95 on the upper.
    const low = sine(binFrequency(100, frameSize), 1, SAMPLE_RATE, 0.4);
    const high = sine(binFrequency(400, frameSize), 1, SAMPLE_RATE, 0.2);
    for (let index = 0; index < low.length; index += 1) low[index] += high[index];
    const both = middleFrame(low, frameSize);
    expect(Math.abs(spectralRolloff(both, binHz, 0.5) - binFrequency(100, frameSize))).toBeLessThan(binHz);
    expect(Math.abs(spectralRolloff(both, binHz, 0.95) - binFrequency(400, frameSize))).toBeLessThan(binHz);
  });

  it('flatness is near zero for a tone and near exp(-gamma) for white noise', () => {
    const tone = middleFrame(sine(binFrequency(100, frameSize), 1, SAMPLE_RATE, 0.5), frameSize);
    expect(spectralFlatness(tone)).toBeLessThan(0.001);
    const pass = runSpectralPass(whiteNoise(4, SAMPLE_RATE, 0.1, 11), SAMPLE_RATE);
    const summary = summarizeSeries([pass.descriptors.flatness]);
    // Expected value for Gaussian noise: exp(-0.5772) = 0.5615.
    expect(summary?.mean).toBeGreaterThan(0.53);
    expect(summary?.mean).toBeLessThan(0.59);
  });

  it('flux is zero for a steady spectrum, unaffected by level and bounded by sqrt(2)', () => {
    const first = middleFrame(sine(binFrequency(100, frameSize), 1, SAMPLE_RATE, 0.5), frameSize);
    const louder = middleFrame(sine(binFrequency(100, frameSize), 1, SAMPLE_RATE, 0.9), frameSize);
    const other = middleFrame(sine(binFrequency(600, frameSize), 1, SAMPLE_RATE, 0.5), frameSize);
    expect(spectralFlux(first, first)).toBe(0);
    expect(spectralFlux(first, louder)).toBeLessThan(1e-6);
    const moved = spectralFlux(first, other);
    expect(moved).toBeGreaterThan(0.5);
    expect(moved).toBeLessThanOrEqual(Math.SQRT2);
  });

  it('recovers the mean square of the signal in the frame', () => {
    // A sine of amplitude A has a mean square of A² / 2.
    const magnitude = middleFrame(sine(binFrequency(100, frameSize), 1, SAMPLE_RATE, 0.4), frameSize);
    expect(frameMeanSquare(magnitude)).toBeCloseTo((0.4 * 0.4) / 2, 5);
    const noise = runSpectralPass(whiteNoise(4, SAMPLE_RATE, 0.1, 21), SAMPLE_RATE);
    const levels = summarizeSeries([noise.descriptors.levelDb]);
    expect(levels?.median).toBeGreaterThan(-20.5);
    expect(levels?.median).toBeLessThan(-19.5);
  });

  it('gives NaN, never a number, for a frame without energy', () => {
    const empty = new Float64Array(1025);
    expect(spectralCentroid(empty, 21.5)).toBeNaN();
    expect(spectralRolloff(empty, 21.5)).toBeNaN();
    expect(spectralFlatness(empty)).toBeNaN();
    expect(spectralFlux(empty, empty)).toBeNaN();
  });

  it('summarises only finite values', () => {
    const summary = summarizeSeries([Float32Array.from([1, Number.NaN, 3]), Float32Array.from([5, 7, Number.NaN])]);
    expect(summary).toEqual({ count: 4, mean: 4, median: 4, p10: expect.closeTo(1.6, 6), p90: expect.closeTo(6.4, 6) });
    expect(summarizeSeries([Float32Array.from([Number.NaN])])).toBeNull();
  });
});

describe('spectral pass', () => {
  it('marks silent frames as not measured and keeps descriptors for audible ones', () => {
    const signal = concatenate([silence(1, SAMPLE_RATE), sine(2000, 1, SAMPLE_RATE, 0.3), silence(1, SAMPLE_RATE)]);
    const pass = runSpectralPass(signal, SAMPLE_RATE);
    const quietFrame = Math.round(0.5 * pass.mel.framesPerSecond);
    const toneFrame = Math.round(1.5 * pass.mel.framesPerSecond);
    expect(pass.descriptors.centroidHz[quietFrame]).toBeNaN();
    expect(pass.descriptors.flatness[quietFrame]).toBeNaN();
    expect(pass.descriptors.levelDb[quietFrame]).toBe(Number.NEGATIVE_INFINITY);
    expect(pass.descriptors.centroidHz[toneFrame]).toBeCloseTo(2000, -1);
    expect(pass.descriptors.flux[toneFrame]).toBeLessThan(0.01);
    expect(pass.activeFrames).toBeGreaterThan(0.25 * pass.layout.frameCount);
    expect(pass.activeFrames).toBeLessThan(0.45 * pass.layout.frameCount);
  });

  it('keeps memory near frames x bands whatever the frame size', () => {
    const pass = runSpectralPass(whiteNoise(2, SAMPLE_RATE, 0.1, 3), SAMPLE_RATE, { melBands: 128 });
    expect(pass.mel.bandCount).toBe(128);
    expect(pass.mel.data.length).toBe(pass.mel.frameCount * 128);
    expect(pass.mel.framesPerSecond).toBeCloseTo(SAMPLE_RATE / 512, 6);
  });
});

describe('decimation', () => {
  it('keeps a tone in the passband and removes one that would fold back', () => {
    const inBand = decimateMix(sine(1000, 1, SAMPLE_RATE, 0.5), SAMPLE_RATE, 4, 2300);
    expect(inBand.sampleRate).toBeCloseTo(11_025, 6);
    expect(inBand.samples.length).toBe(Math.ceil(SAMPLE_RATE / 4));
    let peak = 0;
    for (let index = 200; index < inBand.samples.length - 200; index += 1) peak = Math.max(peak, Math.abs(inBand.samples[index]));
    expect(20 * Math.log10(peak / 0.5)).toBeGreaterThan(-0.1);
    expect(20 * Math.log10(peak / 0.5)).toBeLessThan(0.1);

    // 10 kHz would alias to 1025 Hz after decimation by four.
    const outOfBand = decimateMix(sine(10_000, 1, SAMPLE_RATE, 0.5), SAMPLE_RATE, 4, 2300);
    let leak = 0;
    for (let index = 200; index < outOfBand.samples.length - 200; index += 1) leak = Math.max(leak, Math.abs(outOfBand.samples[index]));
    expect(20 * Math.log10(leak / 0.5)).toBeLessThan(-55);
  });

  it('returns the mix itself for a factor of one and rejects impossible designs', () => {
    const signal = sine(440, 0.1, 8000, 0.5);
    expect(Array.from(decimateMix(signal, 8000, 1, 2300).samples)).toEqual(Array.from(signal));
    expect(() => decimateMix(signal, 8000, 4, 2300)).toThrow(AudioInputError);
    expect(() => decimateMix(signal, 8000, 1.5, 100)).toThrow(AudioInputError);
  });
});
