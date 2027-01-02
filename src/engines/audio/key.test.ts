// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  KEY_PROFILES,
  PITCH_CLASSES,
  estimateKey,
  keyAnalysisLayout,
  keyConfidence,
  rankKeys,
  type KeyEstimate,
  type KeyProfileName,
} from './key';
import {
  chordProgression,
  clickTrack,
  harmonicTone,
  mixInto,
  pinkNoise,
  silence,
  sine,
  triad,
  whiteNoise,
} from './syntheticSignals';
import type { KeyMode } from './types';

const SAMPLE_RATE = 22_050;
const MODES: KeyMode[] = ['major', 'minor'];

function label(estimate: KeyEstimate): string {
  return estimate.key ? `${estimate.key.tonic} ${estimate.key.mode}` : `none (${estimate.state})`;
}

describe('key of triads with harmonics', () => {
  const cases: Array<[string, number, KeyMode]> = [];
  for (let tonicIndex = 0; tonicIndex < 12; tonicIndex += 1) {
    for (const mode of MODES) cases.push([`${PITCH_CLASSES[tonicIndex]} ${mode}`, tonicIndex, mode]);
  }

  it.each(cases)('reads %s', (name, tonicIndex, mode) => {
    const estimate = estimateKey(triad(tonicIndex, mode, 5, SAMPLE_RATE), SAMPLE_RATE);
    expect(label(estimate)).toBe(name);
    expect(estimate.state).toBe('ok');
    expect(estimate.confidence).toBeGreaterThan(0.7);
    expect(estimate.candidates[0]).toMatchObject({ tonicIndex, mode, relation: 'best' });
    expect(estimate.tonalFrameShare).toBeGreaterThan(0.9);
  });

  it.each(['temperley-kostka-payne', 'krumhansl-kessler'] as KeyProfileName[])('reads all 24 with the %s profile', (profile) => {
    let correct = 0;
    for (const [, tonicIndex, mode] of cases) {
      const estimate = estimateKey(triad(tonicIndex, mode, 4, SAMPLE_RATE), SAMPLE_RATE, { profile });
      if (estimate.key?.tonicIndex === tonicIndex && estimate.key.mode === mode) correct += 1;
    }
    expect(correct).toBe(24);
  });

  it('separates neighbouring semitones in the low register (D3-F#3-A3 is D major, not F# minor)', () => {
    const estimate = estimateKey(triad(2, 'major', 5, 44_100), 44_100);
    expect(label(estimate)).toBe('D major');
    const lower = estimateKey(triad(9, 'minor', 5, 44_100, { baseMidi: 36 }), 44_100);
    expect(label(lower)).toBe('A minor');
    const lowest = estimateKey(triad(2, 'major', 5, 44_100, { baseMidi: 36 }), 44_100);
    expect(label(lowest)).toBe('D major');
  });

  it.each([8000, 16_000, 32_000, 44_100, 48_000, 96_000])('reads the same key at %i Hz', (sampleRate) => {
    expect(label(estimateKey(triad(6, 'major', 4, sampleRate), sampleRate))).toBe('F# major');
    expect(label(estimateKey(triad(10, 'minor', 4, sampleRate), sampleRate))).toBe('A# minor');
  });

  it('returns a chroma that sums to one and peaks on the chord notes', () => {
    const estimate = estimateKey(triad(0, 'major', 5, SAMPLE_RATE), SAMPLE_RATE);
    const chroma = estimate.chroma ?? [];
    expect(chroma).toHaveLength(12);
    expect(chroma.reduce((total, value) => total + value, 0)).toBeCloseTo(1, 9);
    const strongest = chroma
      .map((value, index) => ({ value, index }))
      .sort((first, second) => second.value - first.value)
      .slice(0, 3)
      .map((entry) => entry.index)
      .sort((first, second) => first - second);
    expect(strongest).toEqual([0, 4, 7]);
    expect(estimate.chromagram.length).toBe(estimate.runs[0].frameCount * 12);
  });
});

describe('tuning', () => {
  it.each([-40, -20, 0, 15, 30])('estimates a concert pitch %i cents away from 440 Hz', (cents) => {
    const estimate = estimateKey(triad(4, 'minor', 5, SAMPLE_RATE, { tuningCents: cents }), SAMPLE_RATE);
    expect(Math.abs((estimate.tuning?.cents ?? 99) - cents)).toBeLessThan(3);
    expect(estimate.tuning?.concentration).toBeGreaterThan(0.9);
    // The key survives the detuning because the pitch grid moves with it.
    expect(label(estimate)).toBe('E minor');
  });
});

describe('key of chord progressions', () => {
  it('reads C major from I-IV-V-I', () => {
    const chords = [
      [48, 52, 55],
      [53, 57, 60],
      [55, 59, 62],
      [48, 52, 55],
    ];
    const estimate = estimateKey(chordProgression(chords, 2, SAMPLE_RATE), SAMPLE_RATE);
    expect(label(estimate)).toBe('C major');
    expect(estimate.confidence).toBeGreaterThan(0.9);
  });

  it('reads A minor from i-iv-V-i and names the relative major as a candidate', () => {
    const chords = [
      [45, 48, 52],
      [50, 53, 57],
      [52, 56, 59],
      [45, 48, 52],
    ];
    const estimate = estimateKey(chordProgression(chords, 2, SAMPLE_RATE), SAMPLE_RATE);
    expect(label(estimate)).toBe('A minor');
    expect(estimate.candidates.some((candidate) => candidate.tonic === 'C' && candidate.relation === 'relative')).toBe(true);
  });

  it('is less sure when two relative chords alternate than when a cadence fixes the key', () => {
    const alternating = [
      [48, 52, 55],
      [45, 48, 52],
      [48, 52, 55],
      [45, 48, 52],
    ];
    const cadence = [
      [48, 52, 55],
      [53, 57, 60],
      [55, 59, 62],
      [48, 52, 55],
    ];
    const unsure = estimateKey(chordProgression(alternating, 2, SAMPLE_RATE), SAMPLE_RATE);
    const sure = estimateKey(chordProgression(cadence, 2, SAMPLE_RATE), SAMPLE_RATE);
    expect(unsure.confidence ?? 0).toBeLessThan(sure.confidence ?? 0);
    const names = unsure.candidates.slice(0, 2).map((candidate) => `${candidate.tonic} ${candidate.mode}`);
    expect(names.sort()).toEqual(['A minor', 'C major']);
  });

  it('keeps the key under drums and broadband noise', () => {
    const chords = [
      [45, 48, 52],
      [50, 53, 57],
      [52, 56, 59],
      [45, 48, 52],
    ];
    const music = chordProgression(chords, 2, SAMPLE_RATE);
    mixInto(music, clickTrack(120, 8, SAMPLE_RATE, { amplitude: 0.3 }).samples);
    mixInto(music, whiteNoise(8, SAMPLE_RATE, 0.05, 17));
    expect(label(estimateKey(music, SAMPLE_RATE))).toBe('A minor');
  });
});

describe('signals without a key', () => {
  const tuneless: Array<[string, Float32Array, number]> = [
    ['white noise', whiteNoise(20, SAMPLE_RATE, 0.1, 41), SAMPLE_RATE],
    ['loud white noise', whiteNoise(30, 44_100, 0.3, 42), 44_100],
    ['pink noise', pinkNoise(20, SAMPLE_RATE, 0.1, 43), SAMPLE_RATE],
    ['loud pink noise', pinkNoise(30, 44_100, 0.3, 44), 44_100],
    ['a click track', clickTrack(120, 12, SAMPLE_RATE).samples, SAMPLE_RATE],
  ];

  it.each(tuneless)('gives no key to %s and says it is not tonal', (_name, samples, sampleRate) => {
    const estimate = estimateKey(samples, sampleRate);
    expect(estimate.key).toBeNull();
    expect(estimate.state).toBe('not-tonal');
    expect(estimate.tonalFrameShare).toBeLessThan(0.2);
  });

  it('never gives a key to noise, whatever the seed', () => {
    for (let seed = 0; seed < 24; seed += 1) {
      const noise = seed % 2 === 0 ? whiteNoise(6 + seed, SAMPLE_RATE, 0.1, 500 + seed) : pinkNoise(6 + seed, SAMPLE_RATE, 0.1, 500 + seed);
      const estimate = estimateKey(noise, SAMPLE_RATE);
      expect(estimate.key).toBeNull();
      expect(estimate.state).toBe('not-tonal');
    }
  });

  it('gives no key to silence and says it is silence', () => {
    const estimate = estimateKey(silence(5, SAMPLE_RATE), SAMPLE_RATE);
    expect(estimate.key).toBeNull();
    expect(estimate.state).toBe('silence');
    expect(estimate.chroma).toBeNull();
    expect(estimate.tuning).toBeNull();
    expect(estimate.confidence).toBeNull();
  });

  it('does not turn one note into a key', () => {
    for (const samples of [sine(440, 5, SAMPLE_RATE, 0.3), harmonicTone(57, 5, SAMPLE_RATE)]) {
      const estimate = estimateKey(samples, SAMPLE_RATE);
      expect(estimate.key).toBeNull();
      expect(estimate.state).toBe('ambiguous-key');
      // The note itself is still visible in the chroma and the candidates.
      expect((estimate.chroma ?? [])[9]).toBeGreaterThan(0.5);
      expect(estimate.candidates.length).toBe(3);
    }
  });

  it('honours a stricter confidence threshold', () => {
    const samples = triad(0, 'minor', 4, SAMPLE_RATE);
    expect(estimateKey(samples, SAMPLE_RATE).state).toBe('ok');
    const strict = estimateKey(samples, SAMPLE_RATE, { minConfidence: 0.99 });
    expect(strict.state).toBe('ambiguous-key');
    expect(strict.key).toBeNull();
    expect(strict.candidates[0]).toMatchObject({ tonic: 'C', mode: 'minor' });
  });
});

describe('key profiles', () => {
  it('holds twelve positive weights per mode', () => {
    for (const profile of Object.values(KEY_PROFILES)) {
      for (const weights of [profile.major, profile.minor]) {
        expect(weights).toHaveLength(12);
        for (const weight of weights) expect(weight).toBeGreaterThan(0);
      }
      // The three heaviest degrees of every profile are its tonic triad.
      const heaviest = (weights: number[]) =>
        weights
          .map((weight, index) => ({ weight, index }))
          .sort((first, second) => second.weight - first.weight)
          .slice(0, 3)
          .map((entry) => entry.index)
          .sort((first, second) => first - second);
      expect(heaviest(profile.major)).toEqual([0, 4, 7]);
      expect(heaviest(profile.minor)).toEqual([0, 3, 7]);
    }
  });

  it('ranks a rotated profile as its own key with correlation one and labels the relations', () => {
    const major = KEY_PROFILES['temperley-kostka-payne'].major;
    // Chroma of G major: the profile rotated up seven semitones.
    const chroma = PITCH_CLASSES.map((_, index) => major[(index - 7 + 12) % 12]);
    const ranked = rankKeys(chroma);
    expect(ranked).toHaveLength(24);
    expect(ranked[0]).toMatchObject({ tonic: 'G', mode: 'major', relation: 'best' });
    expect(ranked[0].correlation).toBeCloseTo(1, 9);
    const relationOf = (tonic: string, mode: KeyMode) => ranked.find((entry) => entry.tonic === tonic && entry.mode === mode)?.relation;
    expect(relationOf('E', 'minor')).toBe('relative');
    expect(relationOf('G', 'minor')).toBe('parallel');
    expect(relationOf('D', 'major')).toBe('dominant');
    expect(relationOf('C', 'major')).toBe('subdominant');
    expect(relationOf('F#', 'major')).toBe('other');
    for (let index = 1; index < ranked.length; index += 1) {
      expect(ranked[index].correlation).toBeLessThanOrEqual(ranked[index - 1].correlation);
    }
  });

  it('maps correlation, lead and tonal share to a confidence between zero and one', () => {
    expect(keyConfidence(0.95, 0.6, 1)).toBe(1);
    expect(keyConfidence(0.4, 0.1, 1)).toBe(0);
    expect(keyConfidence(0.9, 0.9, 1)).toBeCloseTo(0.25, 9);
    expect(keyConfidence(0.95, 0.6, 0.3)).toBeCloseTo(0.5, 9);
    expect(keyConfidence(0.8, 0.7, 1)).toBeLessThan(keyConfidence(0.8, 0.6, 1));
  });

  it('analyses at about 11 kHz with frames of about 0.37 s', () => {
    expect(keyAnalysisLayout(44_100)).toEqual({ factor: 4, sampleRate: 11_025, frameSize: 4096, hopSize: 2048 });
    expect(keyAnalysisLayout(48_000)).toEqual({ factor: 4, sampleRate: 12_000, frameSize: 4096, hopSize: 2048 });
    expect(keyAnalysisLayout(22_050).factor).toBe(2);
    expect(keyAnalysisLayout(8000).factor).toBe(1);
  });
});
