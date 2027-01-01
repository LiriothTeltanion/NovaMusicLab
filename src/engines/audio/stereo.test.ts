// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { STEREO_FLOOR_DB, accumulateStereo, createStereoAccumulator, finishStereo, measureStereo, rateMonoCompatibility } from './stereo';
import { concatenate, mixInto, pinkNoise, scaled, silence, sine, whiteNoise, widePad } from './syntheticSignals';

const SAMPLE_RATE = 44_100;

function delayed(source: Float32Array, seconds: number): Float32Array {
  const shift = Math.round(seconds * SAMPLE_RATE);
  const out = new Float32Array(source.length);
  out.set(source.subarray(0, source.length - shift), shift);
  return out;
}

function ratingOf(left: Float32Array, right: Float32Array) {
  const result = measureStereo(left, right, SAMPLE_RATE);
  return { ...result, rating: rateMonoCompatibility(result.correlation ?? 1, result.negativeCorrelationShare) };
}

/**
 * Wide but healthy: the channels are unrelated, so the mono sum loses about
 * 3 dB and nothing disappears. Counting every window a hair below zero as out
 * of phase used to call half of these a cancellation risk.
 */
describe('wide stereo is not a fault', () => {
  it.each([1, 3, 5, 7, 9])('does not warn of cancellation for double-tracked synths (take %i)', (seed) => {
    const wide = ratingOf(widePad(12, SAMPLE_RATE, seed), widePad(12, SAMPLE_RATE, seed + 1));
    expect(Math.abs(wide.correlation ?? 1)).toBeLessThan(0.3);
    expect(wide.monoFoldDownDb ?? -99).toBeGreaterThan(-4.5);
    expect(wide.rating).not.toBe('cancellation-risk');
  });

  it.each([1, 2, 3, 4, 5, 6])('calls an unrelated room or rain wide, never cancelling (seed %i)', (seed) => {
    const rain = ratingOf(whiteNoise(8, SAMPLE_RATE, 0.1, seed), whiteNoise(8, SAMPLE_RATE, 0.1, seed + 50));
    const room = ratingOf(pinkNoise(8, SAMPLE_RATE, 0.1, seed), pinkNoise(8, SAMPLE_RATE, 0.1, seed + 50));
    for (const reading of [rain, room]) {
      expect(reading.rating).toBe('caution');
      expect(reading.negativeCorrelationShare).toBe(0);
    }
  });

  it('does not warn of cancellation for a 12 ms delay between the sides', () => {
    const take = widePad(12, SAMPLE_RATE, 31);
    expect(ratingOf(take, delayed(take, 0.012)).rating).not.toBe('cancellation-risk');
  });

  it('calls a mono recording in a wide room compatible', () => {
    const voice = widePad(12, SAMPLE_RATE, 41);
    const left = mixInto(Float32Array.from(voice), pinkNoise(12, SAMPLE_RATE, 0.02, 1));
    const right = mixInto(Float32Array.from(voice), pinkNoise(12, SAMPLE_RATE, 0.02, 2));
    expect(ratingOf(left, right).rating).toBe('compatible');
  });

  it('still warns when a widener really turns the sides against each other', () => {
    const middle = widePad(12, SAMPLE_RATE, 61);
    const side = widePad(12, SAMPLE_RATE, 62);
    const left = mixInto(Float32Array.from(middle), side, 1.6);
    const right = mixInto(Float32Array.from(middle), side, -1.6);
    const reading = ratingOf(left, right);
    expect(reading.correlation ?? 0).toBeLessThan(-0.3);
    expect(reading.rating).toBe('cancellation-risk');
  });
});

describe('stereo image', () => {
  it('reads identical channels as mono: correlation +1, no width, nothing lost in mono', () => {
    const tone = sine(440, 2, SAMPLE_RATE, 0.5);
    const result = measureStereo(tone, tone, SAMPLE_RATE);
    expect(result.state).toBe('ok');
    expect(result.correlation).toBeCloseTo(1, 9);
    expect(result.width).toBeCloseTo(0, 9);
    expect(result.monoFoldDownDb).toBeCloseTo(0, 6);
    expect(result.balanceDb).toBeCloseTo(0, 9);
    // A sine of amplitude 0.5 has a mean square of 0.125: -9.03 dBFS.
    expect(result.midEnergyDb).toBeCloseTo(-9.03, 2);
    expect(result.sideEnergyDb).toBe(STEREO_FLOOR_DB);
    expect(result.negativeCorrelationShare).toBe(0);
  });

  it('reads an inverted channel as correlation -1, full width and total cancellation', () => {
    const tone = sine(440, 2, SAMPLE_RATE, 0.5);
    const result = measureStereo(tone, scaled(tone, -1), SAMPLE_RATE);
    expect(result.correlation).toBeCloseTo(-1, 9);
    expect(result.width).toBeCloseTo(1, 9);
    expect(result.monoFoldDownDb).toBe(STEREO_FLOOR_DB);
    expect(result.midEnergyDb).toBe(STEREO_FLOOR_DB);
    expect(result.sideEnergyDb).toBeCloseTo(-9.03, 2);
    expect(result.negativeCorrelationShare).toBe(1);
    expect(rateMonoCompatibility(result.correlation ?? 0, result.negativeCorrelationShare)).toBe('cancellation-risk');
  });

  it('reads unrelated channels as correlation 0, half width and 3 dB lost in mono', () => {
    const left = whiteNoise(8, SAMPLE_RATE, 0.1, 1);
    const right = whiteNoise(8, SAMPLE_RATE, 0.1, 2);
    const result = measureStereo(left, right, SAMPLE_RATE);
    expect(Math.abs(result.correlation ?? 1)).toBeLessThan(0.02);
    expect(result.width).toBeCloseTo(0.5, 1);
    expect(result.monoFoldDownDb).toBeCloseTo(-3.01, 1);
    expect(rateMonoCompatibility(result.correlation ?? 0, result.negativeCorrelationShare)).toBe('caution');
  });

  it('reads a partly shared signal in between, as the closed form says', () => {
    // L = s + n1, R = s + n2 with equal powers: correlation = 1 / 2, width = 1 / 4.
    const shared = whiteNoise(10, SAMPLE_RATE, 0.1, 3);
    const left = whiteNoise(10, SAMPLE_RATE, 0.1, 4);
    const right = whiteNoise(10, SAMPLE_RATE, 0.1, 5);
    for (let index = 0; index < shared.length; index += 1) {
      left[index] += shared[index];
      right[index] += shared[index];
    }
    const result = measureStereo(left, right, SAMPLE_RATE);
    expect(result.correlation).toBeCloseTo(0.5, 1);
    expect(result.width).toBeCloseTo(0.25, 1);
    // Mono keeps (1 + correlation) / 2 of the power: -1.25 dB.
    expect(result.monoFoldDownDb).toBeCloseTo(10 * Math.log10(0.75), 1);
    expect(rateMonoCompatibility(result.correlation ?? 0, result.negativeCorrelationShare)).toBe('compatible');
  });

  it('reads the balance as the level difference between the channels', () => {
    const tone = sine(440, 2, SAMPLE_RATE, 0.5);
    expect(measureStereo(tone, scaled(tone, 0.5), SAMPLE_RATE).balanceDb).toBeCloseTo(6.02, 2);
    expect(measureStereo(scaled(tone, 0.25), tone, SAMPLE_RATE).balanceDb).toBeCloseTo(-12.04, 2);
  });

  it('finds an out-of-phase passage inside a track that is fine on average', () => {
    const tone = sine(440, 6, SAMPLE_RATE, 0.5);
    const flipped = scaled(sine(440, 2, SAMPLE_RATE, 0.5), -1);
    const left = concatenate([tone, sine(440, 2, SAMPLE_RATE, 0.5)]);
    const right = concatenate([tone, flipped]);
    const result = measureStereo(left, right, SAMPLE_RATE);
    expect(result.correlation).toBeCloseTo(0.5, 2);
    expect(result.negativeCorrelationShare).toBeGreaterThan(0.2);
    expect(result.negativeCorrelationShare).toBeLessThan(0.3);
    expect(rateMonoCompatibility(result.correlation ?? 0, result.negativeCorrelationShare)).toBe('caution');
  });

  it('says so when one channel or both are silent, instead of a correlation', () => {
    const tone = sine(440, 1, SAMPLE_RATE, 0.5);
    const oneSided = measureStereo(tone, silence(1, SAMPLE_RATE), SAMPLE_RATE);
    expect(oneSided.state).toBe('silent-channel');
    expect(oneSided.correlation).toBeNull();
    expect(oneSided.balanceDb).toBeNull();
    // Half of the amplitude goes to mid and half to side.
    expect(oneSided.width).toBeCloseTo(0.5, 9);
    expect(oneSided.monoFoldDownDb).toBeCloseTo(-3.01, 2);
    const quiet = measureStereo(silence(1, SAMPLE_RATE), silence(1, SAMPLE_RATE), SAMPLE_RATE);
    expect(quiet).toEqual({
      state: 'silence',
      correlation: null,
      width: null,
      midEnergyDb: null,
      sideEnergyDb: null,
      monoFoldDownDb: null,
      balanceDb: null,
      negativeCorrelationShare: null,
    });
  });

  it('pools runs and never lets a window straddle two of them', () => {
    const tone = sine(440, 1, SAMPLE_RATE, 0.5);
    const accumulator = createStereoAccumulator(SAMPLE_RATE);
    accumulateStereo(accumulator, tone, tone);
    accumulateStereo(accumulator, tone, scaled(tone, -1));
    const result = finishStereo(accumulator);
    expect(result.correlation).toBeCloseTo(0, 6);
    // Ten 100 ms steps per run give seven 400 ms windows each.
    expect(accumulator.audibleWindows).toBe(14);
    expect(accumulator.negativeWindows).toBe(7);
  });

  it('rates by correlation and by the share of negative windows', () => {
    expect(rateMonoCompatibility(0.9, 0)).toBe('compatible');
    expect(rateMonoCompatibility(0.9, null)).toBe('compatible');
    expect(rateMonoCompatibility(0.9, 0.2)).toBe('caution');
    expect(rateMonoCompatibility(0.1, 0)).toBe('caution');
    expect(rateMonoCompatibility(0.4, 0.6)).toBe('cancellation-risk');
    expect(rateMonoCompatibility(-0.2, 0)).toBe('cancellation-risk');
  });
});
