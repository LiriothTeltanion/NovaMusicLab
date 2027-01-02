// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { runSpectralPass } from './spectralPass';
import { clickTrack, drumPattern, mixInto, pinkNoise, seededRandom, whiteNoise, type DrumPatternOptions } from './syntheticSignals';
import { estimateTempo, onsetEnvelope, type TempoEstimate } from './tempo';

/**
 * The tempo confidence is called "calibrated on synthetic signals". This file
 * is that calibration in executable form: a fixed corpus with known tempi,
 * and the accuracy observed in each confidence band. The corpus is seeded, so
 * the bands always hold the same signals.
 */
const SAMPLE_RATE = 22_050;

interface Reading {
  kind: 'click' | 'pattern' | 'noise';
  truth: number;
  estimate: TempoEstimate;
}

type Outcome = 'unavailable' | 'correct' | 'octave' | 'wrong';

function tempoOf(samples: Float32Array): TempoEstimate {
  const pass = runSpectralPass(samples, SAMPLE_RATE);
  return estimateTempo([{ startSeconds: 0, framesPerSecond: pass.mel.framesPerSecond, envelope: onsetEnvelope(pass.mel) }]);
}

function outcome(reading: Reading): Outcome {
  const { bpm } = reading.estimate;
  if (bpm === null) return 'unavailable';
  const ratio = bpm / reading.truth;
  if (Math.abs(ratio - 1) <= 0.02) return 'correct';
  for (const factor of [0.5, 2, 1 / 3, 3]) if (Math.abs(ratio / factor - 1) <= 0.02) return 'octave';
  return 'wrong';
}

const PATTERNS: DrumPatternOptions[] = [
  { kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14] },
  { kick: [0, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  { kick: [0, 8], snare: [4, 12], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
  { kick: [0, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  { kick: [0], snare: [8], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  { kick: [0, 4, 8, 12], snare: [], hat: [] },
];

function buildCorpus(): Reading[] {
  const random = seededRandom(2026);
  const readings: Reading[] = [];
  let seed = 100;
  for (const jitterSeconds of [0, 0.005, 0.01, 0.02, 0.03, 0.045]) {
    for (const noiseLevel of [0, 1]) {
      for (let repeat = 0; repeat < 4; repeat += 1) {
        const truth = 60 + Math.floor(random() * 141);
        const seconds = 12 + Math.floor(random() * 9);
        const { samples } = clickTrack(truth, seconds, SAMPLE_RATE, { jitterSeconds, seed: (seed += 1), amplitude: 0.5 });
        if (noiseLevel > 0) mixInto(samples, whiteNoise(seconds, SAMPLE_RATE, 0.02, (seed += 1)));
        readings.push({ kind: 'click', truth, estimate: tempoOf(samples) });
      }
    }
  }
  for (const pattern of PATTERNS) {
    for (let repeat = 0; repeat < 7; repeat += 1) {
      const truth = 60 + Math.floor(random() * 141);
      readings.push({ kind: 'pattern', truth, estimate: tempoOf(drumPattern(truth, 20, SAMPLE_RATE, pattern)) });
    }
  }
  for (let repeat = 0; repeat < 12; repeat += 1) {
    const seconds = 8 + repeat;
    const noise = repeat % 2 === 0 ? whiteNoise(seconds, SAMPLE_RATE, 0.1, 900 + repeat) : pinkNoise(seconds, SAMPLE_RATE, 0.1, 900 + repeat);
    readings.push({ kind: 'noise', truth: Number.NaN, estimate: tempoOf(noise) });
  }
  return readings;
}

function band(readings: Reading[], from: number, to: number): { total: number; correct: number; octave: number; wrong: number } {
  const counts = { total: 0, correct: 0, octave: 0, wrong: 0 };
  for (const reading of readings) {
    const confidence = reading.estimate.confidence;
    if (reading.kind === 'noise' || confidence === null || confidence < from || confidence >= to) continue;
    const result = outcome(reading);
    if (result === 'unavailable') continue;
    counts.total += 1;
    counts[result] += 1;
  }
  return counts;
}

describe('tempo confidence on a seeded synthetic corpus', () => {
  const readings = buildCorpus();
  const high = band(readings, 0.85, 1.01);
  const middle = band(readings, 0.5, 0.85);
  const low = band(readings, 0, 0.5);

  it('holds enough signals in every band to mean something', () => {
    expect(readings).toHaveLength(48 + 42 + 12);
    expect(high.total).toBeGreaterThanOrEqual(25);
    expect(middle.total).toBeGreaterThanOrEqual(15);
    expect(low.total).toBeGreaterThanOrEqual(5);
  });

  it('is right every time it is highly confident', () => {
    expect(high.correct).toBe(high.total);
  });

  it('is right more often the more confident it is', () => {
    const highRate = high.correct / high.total;
    const middleRate = middle.correct / middle.total;
    expect(highRate).toBeGreaterThan(middleRate);
    expect(middleRate).toBeGreaterThanOrEqual(0.6);
  });

  it('only ever misses by an octave relation when it is at least half confident', () => {
    expect(middle.wrong).toBe(0);
    expect(high.wrong).toBe(0);
  });

  it('errs towards saying nothing: a weak pulse is unavailable or low in confidence', () => {
    const heavyJitter = readings.filter((reading) => reading.kind === 'click').slice(40);
    for (const reading of heavyJitter) {
      const confidence = reading.estimate.confidence;
      expect(confidence === null || confidence < 0.85).toBe(true);
    }
  });

  it('gives no tempo to any noise signal', () => {
    for (const reading of readings.filter((entry) => entry.kind === 'noise')) {
      expect(reading.estimate.state).toBe('no-stable-pulse');
      expect(reading.estimate.bpm).toBeNull();
    }
  });
});
