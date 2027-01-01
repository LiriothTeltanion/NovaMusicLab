// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { runSpectralPass } from './spectralPass';
import { defaultFrameSize } from './stft';
import {
  bowedNotes,
  clickTrack,
  drumPattern,
  mixInto,
  pinkNoise,
  scaled,
  silence,
  sine,
  tremoloTone,
  vibratoTone,
  whiteNoise,
  type DrumPatternOptions,
} from './syntheticSignals';
import {
  MIN_ATTACK_STRENGTH,
  envelopeAutocorrelation,
  estimateTempo,
  fitBeatGrid,
  measureAttacks,
  onsetEnvelope,
  type OnsetRun,
  type TempoEstimate,
} from './tempo';

const SAMPLE_RATE = 22_050;
/** Share of the analysis frame by which the envelope leads an attack (see `analyze.ts`). */
const LEAD_SHARE = 0.17;

function onsetRun(samples: Float32Array, sampleRate = SAMPLE_RATE, startSeconds = 0): OnsetRun {
  const pass = runSpectralPass(samples, sampleRate);
  return { startSeconds, framesPerSecond: pass.mel.framesPerSecond, envelope: onsetEnvelope(pass.mel) };
}

function tempoOf(samples: Float32Array, sampleRate = SAMPLE_RATE): TempoEstimate {
  return estimateTempo([onsetRun(samples, sampleRate)]);
}

function alternative(estimate: TempoEstimate, relation: string) {
  return estimate.alternatives.find((entry) => entry.relation === relation);
}

const ROCK: DrumPatternOptions = { kick: [0, 8], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] };
const FOUR_ON_THE_FLOOR: DrumPatternOptions = { kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14] };
const TWO_STEP: DrumPatternOptions = { kick: [0, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] };

describe('onset envelope', () => {
  it('rises at each click and stays at zero in between', () => {
    const { samples, clickTimes } = clickTrack(120, 6, SAMPLE_RATE);
    const run = onsetRun(samples);
    for (const time of clickTimes) {
      const frame = Math.round(time * run.framesPerSecond);
      let peak = 0;
      for (let offset = -4; offset <= 4; offset += 1) peak = Math.max(peak, run.envelope[frame + offset] ?? 0);
      expect(peak).toBeGreaterThan(0);
    }
    const between = Math.round((clickTimes[2] + 0.25) * run.framesPerSecond);
    expect(run.envelope[between]).toBe(0);
    for (const value of run.envelope) expect(value).toBeGreaterThanOrEqual(0);
  });

  it('is flat for a steady tone and for silence', () => {
    const tone = onsetRun(sine(440, 4, SAMPLE_RATE, 0.3));
    let late = 0;
    for (let frame = 20; frame < tone.envelope.length - 20; frame += 1) late = Math.max(late, tone.envelope[frame]);
    expect(late).toBeLessThan(1e-3);
    expect(envelopeAutocorrelation([onsetRun(silence(6, SAMPLE_RATE)).envelope], 200)).toBeNull();
  });
});

describe('tempo of click tracks', () => {
  it.each([60, 70, 80, 90, 100, 110, 120, 128, 140, 150, 160, 174, 180, 190, 200])(
    'reads %i BPM with high confidence',
    (bpm) => {
      const estimate = tempoOf(clickTrack(bpm, 20, SAMPLE_RATE).samples);
      expect(estimate.state).toBe('ok');
      expect(Math.abs((estimate.bpm ?? 0) / bpm - 1)).toBeLessThan(0.005);
      expect(estimate.confidence).toBeGreaterThanOrEqual(0.9);
      expect(estimate.pulseClarity).toBeGreaterThan(0.9);
    },
  );

  it('does not take 174 BPM for 87 BPM, and names 87 as the half-time alternative', () => {
    const estimate = tempoOf(clickTrack(174, 20, SAMPLE_RATE).samples);
    expect(estimate.bpm).toBeGreaterThan(172);
    expect(estimate.bpm).toBeLessThan(176);
    const half = alternative(estimate, 'half');
    expect(half?.bpm).toBeCloseTo(87, 0);
    // Every other click also lines up, so the periodicity alone supports 87 just as well...
    expect(half?.support).toBeGreaterThan(0.9);
    // ...but nothing marks every other click, so that level gets no accent.
    const halfTime = estimate.candidates.find((candidate) => Math.abs(candidate.bpm - 87) < 1);
    expect(halfTime?.accent).toBeLessThan(0.05);
    expect(halfTime?.score).toBeLessThan(0.25 * Math.max(...estimate.candidates.map((candidate) => candidate.score)));
    // No click falls between two clicks: double time has no support.
    expect(alternative(estimate, 'double')).toBeUndefined();
  });

  it('does not double a slow click track either', () => {
    const estimate = tempoOf(clickTrack(60, 24, SAMPLE_RATE).samples);
    expect(estimate.bpm).toBeCloseTo(60, 0);
    expect(alternative(estimate, 'double')?.support).toBeLessThan(0.1);
  });

  it.each([44_100, 48_000])('works at %i Hz', (sampleRate) => {
    for (const bpm of [97, 174]) {
      const estimate = tempoOf(clickTrack(bpm, 15, sampleRate).samples, sampleRate);
      expect(Math.abs((estimate.bpm ?? 0) / bpm - 1)).toBeLessThan(0.005);
    }
  });

  it('survives timing errors of 10 ms and says less when they reach 30 ms', () => {
    const tight = tempoOf(clickTrack(132, 20, SAMPLE_RATE, { jitterSeconds: 0.01, seed: 3 }).samples);
    expect(Math.abs((tight.bpm ?? 0) / 132 - 1)).toBeLessThan(0.01);
    expect(tight.confidence).toBeGreaterThan(0.85);
    const loose = tempoOf(clickTrack(132, 20, SAMPLE_RATE, { jitterSeconds: 0.03, seed: 3 }).samples);
    if (loose.state === 'ok') expect(loose.confidence).toBeLessThan(tight.confidence ?? 0);
    const broken = tempoOf(clickTrack(132, 20, SAMPLE_RATE, { jitterSeconds: 0.12, seed: 3 }).samples);
    expect(broken.state).toBe('no-stable-pulse');
    expect(broken.bpm).toBeNull();
  });
});

describe('tempo of drum patterns', () => {
  it('reads the beat of a rock pattern and offers half and double time', () => {
    const estimate = tempoOf(drumPattern(120, 24, SAMPLE_RATE, ROCK));
    expect(estimate.bpm).toBeCloseTo(120, 0);
    expect(alternative(estimate, 'half')?.bpm).toBeCloseTo(60, 0);
    expect(alternative(estimate, 'double')?.bpm).toBeCloseTo(240, 0);
    expect(alternative(estimate, 'double')?.support).toBeGreaterThan(0.4);
    // Several metrical levels are present, so the reading is less certain than a click track.
    expect(estimate.confidence).toBeLessThan(0.95);
    expect(estimate.confidence).toBeGreaterThan(0.6);
  });

  it('reads four-on-the-floor at 128 BPM', () => {
    expect(tempoOf(drumPattern(128, 24, SAMPLE_RATE, FOUR_ON_THE_FLOOR)).bpm).toBeCloseTo(128, 0);
  });

  it('never reports a wrong octave with high confidence on a 174 BPM two-step', () => {
    const estimate = tempoOf(drumPattern(174, 24, SAMPLE_RATE, TWO_STEP));
    expect(estimate.state).toBe('ok');
    const readings = [estimate.bpm ?? 0, ...estimate.alternatives.map((entry) => entry.bpm)];
    expect(readings.some((bpm) => Math.abs(bpm - 174) < 2)).toBe(true);
    if (Math.abs((estimate.bpm ?? 0) - 174) > 2) expect(estimate.confidence).toBeLessThan(0.6);
  });

  it('does not report a dotted (three against two) reading', () => {
    for (const bpm of [100, 128, 150]) {
      const estimate = tempoOf(drumPattern(bpm, 24, SAMPLE_RATE, ROCK));
      const ratio = (estimate.bpm ?? 0) / bpm;
      expect([0.5, 1, 2].some((factor) => Math.abs(ratio / factor - 1) < 0.02)).toBe(true);
    }
  });
});

describe('signals without a pulse', () => {
  it.each([
    ['white noise', whiteNoise(20, SAMPLE_RATE, 0.1, 31)],
    ['pink noise', pinkNoise(20, SAMPLE_RATE, 0.1, 32)],
    ['short white noise', whiteNoise(6, SAMPLE_RATE, 0.1, 33)],
    ['a steady tone', sine(440, 12, SAMPLE_RATE, 0.3)],
  ])('gives no tempo to %s', (_name, samples) => {
    const estimate = tempoOf(samples);
    expect(estimate.state === 'no-stable-pulse' || estimate.state === 'silence').toBe(true);
    expect(estimate.bpm).toBeNull();
    expect(estimate.confidence).toBeNull();
    expect(estimate.alternatives).toEqual([]);
  });

  it('never assigns a tempo to short noise excerpts', () => {
    let reported = 0;
    for (let seed = 0; seed < 40; seed += 1) {
      const seconds = 5 + (seed % 8);
      const noise = seed % 2 === 0 ? whiteNoise(seconds, SAMPLE_RATE, 0.1, 700 + seed) : pinkNoise(seconds, SAMPLE_RATE, 0.1, 700 + seed);
      if (tempoOf(noise).state === 'ok') reported += 1;
    }
    expect(reported).toBe(0);
  });

  it('says silence for silence and too-short for a few seconds', () => {
    expect(tempoOf(silence(10, SAMPLE_RATE)).state).toBe('silence');
    expect(tempoOf(clickTrack(120, 3, SAMPLE_RATE).samples).state).toBe('too-short');
    expect(estimateTempo([]).state).toBe('too-short');
  });
});

/**
 * All of these repeat, some of them perfectly, and nothing in them is struck.
 * A normalised autocorrelation alone gave them a tempo, often with a
 * confidence near one: 50 Hz hum read as 119 BPM, vibrato as 160.
 */
const RIPPLES: Array<[string, () => Float32Array]> = [
  ['mains hum', () => mixInto(mixInto(sine(50, 20, SAMPLE_RATE, 0.1), sine(100, 20, SAMPLE_RATE, 0.06)), whiteNoise(20, SAMPLE_RATE, 0.002, 4))],
  ['two detuned tones beating 2.2 times a second', () => mixInto(sine(220, 20, SAMPLE_RATE, 0.2), sine(222.2, 20, SAMPLE_RATE, 0.2))],
  ['a tremolo at 4 Hz', () => tremoloTone(57, 4, 0.3, 20, SAMPLE_RATE)],
  ['a tremolo at 6 Hz', () => tremoloTone(52, 6, 0.3, 20, SAMPLE_RATE)],
  ['a vibrato note at 5.3 Hz', () => vibratoTone(62, 5.3, 0.4, 20, SAMPLE_RATE)],
  ['a siren', () => vibratoTone(77, 0.5, 7, 24, SAMPLE_RATE)],
  ['bowed notes that start freely', () => bowedNotes(30, SAMPLE_RATE, 3)],
];

describe('ripples that are not beats', () => {
  it.each(RIPPLES)('gives no tempo to %s', (_name, make) => {
    const estimate = tempoOf(make());
    expect(estimate.state).toBe('no-stable-pulse');
    expect(estimate.bpm).toBeNull();
    expect(estimate.confidence).toBeNull();
  });

  it('gives them no tempo however loud they are played', () => {
    for (const gain of [0.01, 0.1, 4]) {
      expect(tempoOf(scaled(vibratoTone(62, 5.3, 0.4, 20, SAMPLE_RATE), gain)).bpm).toBeNull();
    }
  });

  it('measures strong, short attacks in drums and weak, slow ones in a tremolo', () => {
    const drums = measureAttacks([onsetRun(drumPattern(120, 12, SAMPLE_RATE, ROCK))]);
    const ripple = measureAttacks([onsetRun(tremoloTone(57, 4, 0.3, 12, SAMPLE_RATE))]);
    expect(drums?.strength).toBeGreaterThan(5 * MIN_ATTACK_STRENGTH);
    expect(drums?.riseSeconds).toBeLessThan(0.015);
    expect(ripple?.strength).toBeLessThan(MIN_ATTACK_STRENGTH);
    expect(ripple?.riseSeconds).toBeGreaterThan(drums?.riseSeconds ?? 1);
    expect(measureAttacks([onsetRun(silence(6, SAMPLE_RATE))])).toBeNull();
  });
});

describe('level of the file', () => {
  it('reads the same tempo from a copy 40 dB quieter', () => {
    const drums = drumPattern(126, 20, SAMPLE_RATE, ROCK);
    const loud = tempoOf(drums);
    const quiet = tempoOf(scaled(drums, 0.01));
    expect(Math.abs((loud.bpm ?? 0) - 126)).toBeLessThan(0.7);
    expect(quiet.bpm ?? 0).toBeCloseTo(loud.bpm ?? 1, 1);
    expect(quiet.confidence ?? 0).toBeCloseTo(loud.confidence ?? 1, 1);
  });
});

describe('beat and its double', () => {
  // Busy hi-hats used to win over the beat: 88 came out as 176, 96 as 192.
  it.each([
    [88, TWO_STEP],
    [96, TWO_STEP],
    [88, FOUR_ON_THE_FLOOR],
    [96, FOUR_ON_THE_FLOOR],
    [108, TWO_STEP],
  ])('reads %i BPM under eighth-note hats, not its double', (bpm, pattern) => {
    const estimate = tempoOf(drumPattern(bpm, 24, SAMPLE_RATE, pattern));
    expect(Math.abs((estimate.bpm ?? 0) / bpm - 1)).toBeLessThan(0.02);
  });
});

describe('pooled runs', () => {
  it('reads the tempo from separate segments of the same track', () => {
    const { samples } = clickTrack(140, 60, SAMPLE_RATE);
    const cut = (from: number, to: number) => samples.subarray(from * SAMPLE_RATE, to * SAMPLE_RATE);
    const estimate = estimateTempo([onsetRun(cut(0, 12), SAMPLE_RATE, 0), onsetRun(cut(24, 36), SAMPLE_RATE, 24), onsetRun(cut(48, 60), SAMPLE_RATE, 48)]);
    expect(estimate.state).toBe('ok');
    expect(Math.abs((estimate.bpm ?? 0) / 140 - 1)).toBeLessThan(0.005);
  });
});

describe('beat grid', () => {
  it.each([
    [90, 0.1, 22_050],
    [128, 0.25, 22_050],
    [174, 0.137, 44_100],
    [120, 0.3, 48_000],
  ])('lands on the clicks at %i BPM (first click at %f s, %i Hz)', (bpm, firstClick, sampleRate) => {
    const { samples, clickTimes } = clickTrack(bpm, 20, sampleRate, { firstClickSeconds: firstClick });
    const run = onsetRun(samples, sampleRate);
    const estimate = estimateTempo([run]);
    const frameSeconds = defaultFrameSize(sampleRate) / sampleRate;
    const fit = fitBeatGrid(run, estimate.periodSeconds ?? 0, LEAD_SHARE * frameSeconds);
    expect(fit).not.toBeNull();
    const grid = fit?.grid;
    expect(Math.abs(60 / (grid?.periodSeconds ?? 1) / bpm - 1)).toBeLessThan(0.002);
    expect(grid?.alignment).toBeGreaterThan(5);
    expect(Math.abs((grid?.beatCount ?? 0) - clickTimes.length)).toBeLessThanOrEqual(1);
    // Every click is within 15 ms of a grid line (the envelope has one value every 11.6 ms).
    for (const time of clickTimes) {
      const beats = (time - (grid?.firstBeatSeconds ?? 0)) / (grid?.periodSeconds ?? 1);
      const error = Math.abs(beats - Math.round(beats)) * (grid?.periodSeconds ?? 1);
      expect(error).toBeLessThan(0.015);
    }
    expect(grid?.firstBeatSeconds).toBeGreaterThanOrEqual(0);
    expect(grid?.firstBeatSeconds).toBeLessThan(grid?.periodSeconds ?? 0);
  });

  it('offsets the grid by the start of the run', () => {
    const { samples } = clickTrack(100, 20, SAMPLE_RATE, { firstClickSeconds: 0.2 });
    const base = onsetRun(samples, SAMPLE_RATE, 0);
    const shifted = { ...base, startSeconds: 90 };
    const first = fitBeatGrid(base, 0.6);
    const second = fitBeatGrid(shifted, 0.6);
    expect(second?.grid.firstBeatSeconds).toBeCloseTo((first?.grid.firstBeatSeconds ?? 0) + 90, 6);
  });

  it('refuses to draw a grid on noise or on a wrong period', () => {
    const noise = onsetRun(whiteNoise(20, SAMPLE_RATE, 0.1, 5));
    expect(fitBeatGrid(noise, 0.5)).toBeNull();
    const clicks = onsetRun(clickTrack(120, 20, SAMPLE_RATE).samples);
    expect(fitBeatGrid(clicks, 0.37)).toBeNull();
    expect(fitBeatGrid(clicks, 0)).toBeNull();
  });
});
