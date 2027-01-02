// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { AudioInputError } from './errors';
import { amplitudeToDb } from './signal';
import { silence, sine, whiteNoise, withFades } from './syntheticSignals';
import { measureChannelPeaks, measurePeaks } from './truePeak';

const SAMPLE_RATE = 48_000;

function faded(frequency: number, level: number, phase: number, sampleRate = SAMPLE_RATE): Float32Array {
  return withFades(sine(frequency, 2, sampleRate, level, phase), sampleRate);
}

describe('true peak', () => {
  it('finds the 3 dB the samples miss on a quarter-rate sine at 45 degrees', () => {
    // sin(n·π/2 + π/4) only ever takes the values ±0.7071: every sample sits
    // 3.01 dB under the crest of the wave.
    const { samplePeak, truePeak } = measureChannelPeaks(faded(SAMPLE_RATE / 4, 0.5, Math.PI / 4));
    expect(amplitudeToDb(samplePeak)).toBeCloseTo(amplitudeToDb(0.5) - 3.01, 2);
    expect(Math.abs(amplitudeToDb(truePeak) - amplitudeToDb(0.5))).toBeLessThan(0.05);
  });

  it('finds the crest between samples at an eighth of the rate', () => {
    // sin(n·π/4 + π/8) peaks at sin(3π/8) = 0.9239 on the samples: 0.69 dB short.
    const { samplePeak, truePeak } = measureChannelPeaks(faded(SAMPLE_RATE / 8, 0.5, Math.PI / 8));
    expect(amplitudeToDb(samplePeak)).toBeCloseTo(amplitudeToDb(0.5 * Math.sin((3 * Math.PI) / 8)), 2);
    expect(Math.abs(amplitudeToDb(truePeak) - amplitudeToDb(0.5))).toBeLessThan(0.05);
  });

  it.each([44_100, 48_000, 96_000])('reads the amplitude of low and mid sines at %i Hz', (sampleRate) => {
    for (const frequency of [50, 997, 4000, 0.3 * sampleRate]) {
      const { truePeak } = measureChannelPeaks(faded(frequency, 0.25, 0.4, sampleRate));
      expect(Math.abs(amplitudeToDb(truePeak) - amplitudeToDb(0.25))).toBeLessThan(0.05);
    }
  });

  it('stays within a quarter of a decibel up to 0.4 times the sample rate', () => {
    const { truePeak } = measureChannelPeaks(faded(0.4 * SAMPLE_RATE, 0.5, 1.1));
    expect(Math.abs(amplitudeToDb(truePeak) - amplitudeToDb(0.5))).toBeLessThan(0.25);
  });

  it('is never below the sample peak and equals it for a lone impulse', () => {
    const impulse = new Float32Array(2000);
    impulse[1000] = -0.8;
    expect(measureChannelPeaks(impulse)).toEqual({ samplePeak: expect.closeTo(0.8, 6), truePeak: expect.closeTo(0.8, 6) });
    const noise = whiteNoise(2, SAMPLE_RATE, 0.1, 8);
    const peaks = measureChannelPeaks(noise);
    expect(peaks.truePeak).toBeGreaterThanOrEqual(peaks.samplePeak);
    // Band-limited reconstruction of white noise overshoots its samples.
    expect(amplitudeToDb(peaks.truePeak) - amplitudeToDb(peaks.samplePeak)).toBeLessThan(6);
  });

  it('reads zero for silence', () => {
    expect(measureChannelPeaks(silence(1, SAMPLE_RATE))).toEqual({ samplePeak: 0, truePeak: 0 });
    expect(measureChannelPeaks(new Float32Array(0))).toEqual({ samplePeak: 0, truePeak: 0 });
  });

  it('gives the same answer whether or not quiet stretches are skipped', () => {
    // A loud passage first lets the search skip the quiet rest; reversing the
    // order forces it to interpolate everything. Both must agree.
    const loud = faded(SAMPLE_RATE / 4, 0.7, Math.PI / 4);
    const quiet = faded(SAMPLE_RATE / 4, 0.05, Math.PI / 4);
    const loudFirst = new Float32Array(loud.length + quiet.length);
    loudFirst.set(loud);
    loudFirst.set(quiet, loud.length);
    const quietFirst = new Float32Array(loud.length + quiet.length);
    quietFirst.set(quiet);
    quietFirst.set(loud, quiet.length);
    expect(measureChannelPeaks(loudFirst).truePeak).toBeCloseTo(measureChannelPeaks(quietFirst).truePeak, 6);
    // A floor higher than anything in the signal is returned unchanged.
    expect(measureChannelPeaks(quiet, 0.9).truePeak).toBe(0.9);
  });

  it('takes the largest value over channels and runs', () => {
    const left = faded(1000, 0.2, 0);
    const right = faded(SAMPLE_RATE / 4, 0.6, Math.PI / 4);
    const later = faded(1000, 0.4, 0);
    const peaks = measurePeaks([[left, right], [later]]);
    expect(Math.abs(amplitudeToDb(peaks.truePeak) - amplitudeToDb(0.6))).toBeLessThan(0.05);
    expect(peaks.samplePeak).toBeCloseTo(0.6 * Math.SQRT1_2, 3);
  });

  it('refuses samples that are not finite numbers', () => {
    const broken = sine(440, 0.1, SAMPLE_RATE, 0.5);
    broken[100] = Number.NaN;
    expect(() => measureChannelPeaks(broken)).toThrow(AudioInputError);
    broken[100] = Number.POSITIVE_INFINITY;
    expect(() => measureChannelPeaks(broken)).toThrow(AudioInputError);
  });
});
