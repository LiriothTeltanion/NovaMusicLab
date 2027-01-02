// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  LOUDNESS_OFFSET,
  kWeightingCoefficients,
  kWeightingGainDb,
  loudnessFromSteps,
  measureLoudness,
  measureLoudnessSteps,
} from './loudness';
import { concatenate, silence, sine, whiteNoise } from './syntheticSignals';

const SAMPLE_RATE = 48_000;

function amplitude(levelDb: number): number {
  return 10 ** (levelDb / 20);
}

/**
 * Stereo, both channels carrying the same 1 kHz sine, one level per part.
 * For this signal the loudness in LUFS equals the sine's peak level in dBFS:
 * the two channels add 3.01 dB, the mean square of a sine takes 3.01 dB away,
 * and the K-weighting gain at 1 kHz (0.69 dB) cancels the -0.691 offset.
 */
function stereoTone(parts: Array<[seconds: number, levelDb: number]>, sampleRate = SAMPLE_RATE): Float32Array[] {
  const channel = concatenate(parts.map(([seconds, levelDb]) => sine(1000, seconds, sampleRate, amplitude(levelDb))));
  return [channel, channel];
}

describe('K-weighting', () => {
  it('reproduces the coefficients tabulated in BS.1770 for 48 kHz', () => {
    const { shelf, highPass } = kWeightingCoefficients(48_000);
    expect(shelf.b0).toBeCloseTo(1.53512485958697, 10);
    expect(shelf.b1).toBeCloseTo(-2.69169618940638, 10);
    expect(shelf.b2).toBeCloseTo(1.19839281085285, 10);
    expect(shelf.a1).toBeCloseTo(-1.69065929318241, 10);
    expect(shelf.a2).toBeCloseTo(0.73248077421585, 10);
    expect(highPass.b0).toBe(1);
    expect(highPass.b1).toBe(-2);
    expect(highPass.b2).toBe(1);
    expect(highPass.a1).toBeCloseTo(-1.99004745483398, 10);
    expect(highPass.a2).toBeCloseTo(0.99007225036621, 10);
  });

  it('has the documented shape at every sample rate', () => {
    for (const sampleRate of [22_050, 44_100, 48_000, 96_000]) {
      // The offset of -0.691 exists to cancel the gain at 1 kHz.
      expect(kWeightingGainDb(1000, sampleRate)).toBeGreaterThan(0.6);
      expect(kWeightingGainDb(1000, sampleRate)).toBeLessThan(0.75);
      // The shelf settles at +4 dB; the high-pass removes the lowest octave.
      expect(kWeightingGainDb(8000, sampleRate)).toBeGreaterThan(3.8);
      expect(kWeightingGainDb(8000, sampleRate)).toBeLessThan(4.2);
      expect(kWeightingGainDb(100, sampleRate)).toBeLessThan(-0.9);
      expect(kWeightingGainDb(20, sampleRate)).toBeLessThan(-12);
    }
  });
});

describe('integrated loudness', () => {
  it('reads -3.01 LUFS for a full-scale 1 kHz sine on one channel (BS.1770 reference point)', () => {
    const result = measureLoudness([sine(997, 10, SAMPLE_RATE, 1)], SAMPLE_RATE);
    expect(result.integratedLufs).toBeCloseTo(-3.01, 1);
  });

  it('reads the level of a steady stereo tone', () => {
    for (const level of [-23, -33, -40]) {
      const result = measureLoudness(stereoTone([[20, level]]), SAMPLE_RATE);
      expect(Math.abs((result.integratedLufs ?? 0) - level)).toBeLessThan(0.1);
      expect(Math.abs((result.momentaryMaxLufs ?? 0) - level)).toBeLessThan(0.1);
      expect(Math.abs((result.shortTermMaxLufs ?? 0) - level)).toBeLessThan(0.1);
      expect(result.rangeLu).toBeCloseTo(0, 3);
    }
  });

  it('matches the closed-form value for other frequencies, levels and sample rates', () => {
    for (const [sampleRate, frequency, level, channels] of [
      [48_000, 100, -20, 2],
      [48_000, 5000, -30, 1],
      [44_100, 250, -18, 2],
      [44_100, 10_000, -26, 1],
      [22_050, 440, -12, 2],
      [96_000, 60, -23, 2],
    ]) {
      const tone = sine(frequency, 10, sampleRate, amplitude(level));
      const result = measureLoudness(channels === 2 ? [tone, tone] : [tone], sampleRate);
      // Mean square of a sine is A² / 2 per channel; the filter adds its gain at that frequency.
      const expected =
        LOUDNESS_OFFSET + 10 * Math.log10((channels * amplitude(level) ** 2) / 2) + kWeightingGainDb(frequency, sampleRate);
      expect(Math.abs((result.integratedLufs ?? 0) - expected)).toBeLessThan(0.03);
    }
  });

  it('gives the same reading at 44.1, 48 and 96 kHz', () => {
    const readings = [44_100, 48_000, 96_000].map(
      (sampleRate) => measureLoudness(stereoTone([[10, -23]], sampleRate), sampleRate).integratedLufs ?? 0,
    );
    for (const reading of readings) expect(Math.abs(reading - -23)).toBeLessThan(0.05);
  });

  it('applies the relative gate: quiet passages 13 LU down do not pull the reading', () => {
    // Ungated mean of the three parts is -24.2 LUFS, so the gate sits at -34.2
    // and removes the -36 parts: the result is the level of the loud part.
    const result = measureLoudness(
      stereoTone([
        [10, -36],
        [60, -23],
        [10, -36],
      ]),
      SAMPLE_RATE,
    );
    expect(Math.abs((result.integratedLufs ?? 0) - -23)).toBeLessThan(0.1);
    expect(result.relativeGateLufs).toBeGreaterThan(-35);
    expect(result.relativeGateLufs).toBeLessThan(-33);
    expect(result.gatedBlocks).toBeLessThan(result.momentaryBlocks);
  });

  it('applies the absolute gate: parts under -70 LUFS are ignored', () => {
    const result = measureLoudness(
      stereoTone([
        [10, -72],
        [10, -36],
        [60, -23],
        [10, -36],
        [10, -72],
      ]),
      SAMPLE_RATE,
    );
    expect(Math.abs((result.integratedLufs ?? 0) - -23)).toBeLessThan(0.1);
  });

  it('averages power, not decibels, when nothing is gated', () => {
    // (20 s x 10^-2.6 + 20.1 s x 10^-2.0 + 20 s x 10^-2.6) / 60.1 s = 10^-2.2996, i.e. -23.0 LUFS.
    const result = measureLoudness(
      stereoTone([
        [20, -26],
        [20.1, -20],
        [20, -26],
      ]),
      SAMPLE_RATE,
    );
    expect(Math.abs((result.integratedLufs ?? 0) - -23)).toBeLessThan(0.1);
    expect(result.gatedBlocks).toBe(result.momentaryBlocks);
  });

  it('reports nothing for silence or for less than one block', () => {
    const quiet = measureLoudness([silence(5, SAMPLE_RATE), silence(5, SAMPLE_RATE)], SAMPLE_RATE);
    expect(quiet.integratedLufs).toBeNull();
    expect(quiet.rangeLu).toBeNull();
    expect(quiet.momentaryMaxLufs).toBeNull();
    expect(quiet.shortTermMaxLufs).toBeNull();
    const brief = measureLoudness([sine(1000, 0.3, SAMPLE_RATE, 0.5)], SAMPLE_RATE);
    expect(brief.momentaryBlocks).toBe(0);
    expect(brief.integratedLufs).toBeNull();
    const short = measureLoudness([sine(1000, 2, SAMPLE_RATE, 0.5)], SAMPLE_RATE);
    expect(short.integratedLufs).not.toBeNull();
    expect(short.shortTermBlocks).toBe(0);
    expect(short.rangeLu).toBeNull();
  });

  it('pools separate runs without inventing audio between them', () => {
    const whole = measureLoudness(stereoTone([[20, -23]]), SAMPLE_RATE);
    const first = measureLoudnessSteps(stereoTone([[10, -23]]), SAMPLE_RATE);
    const second = measureLoudnessSteps(stereoTone([[10, -23]]), SAMPLE_RATE);
    const pooled = loudnessFromSteps([first, second]);
    expect(pooled.integratedLufs).toBeCloseTo(whole.integratedLufs ?? 0, 2);
    // Blocks never straddle the two runs: 2 x (100 - 3) instead of 200 - 3.
    expect(pooled.momentaryBlocks).toBe(2 * (first.energies.length - 3));
  });

  it('reads white noise close to its closed-form level', () => {
    // White noise spreads evenly over frequency; K-weighting lifts most of the
    // band by up to 4 dB, so the reading lies above the unweighted level.
    const rms = 0.1;
    const noise = whiteNoise(10, SAMPLE_RATE, rms, 4);
    const result = measureLoudness([noise], SAMPLE_RATE);
    const unweighted = LOUDNESS_OFFSET + 20 * Math.log10(rms);
    expect(result.integratedLufs).toBeGreaterThan(unweighted + 2);
    expect(result.integratedLufs).toBeLessThan(unweighted + 4.1);
  });
});

describe('loudness range', () => {
  it.each([
    [-20, -30, 10],
    [-20, -15, 5],
    [-40, -20, 20],
  ])('reads the distance between two 20 s plateaus (%i and %i LUFS)', (first, second, expected) => {
    const result = measureLoudness(
      stereoTone([
        [20, first],
        [20, second],
      ]),
      SAMPLE_RATE,
    );
    expect(Math.abs((result.rangeLu ?? 0) - expected)).toBeLessThan(1);
  });

  it('ignores a passage more than 20 LU under the gated mean', () => {
    // -50 is 27 LU under the loud plateau: gated out, so only the 5 LU step remains.
    const result = measureLoudness(
      stereoTone([
        [20, -50],
        [20, -20],
        [20, -15],
      ]),
      SAMPLE_RATE,
    );
    expect(Math.abs((result.rangeLu ?? 0) - 5)).toBeLessThan(1);
  });
});
