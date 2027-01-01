// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { analyzeAudio, transferableBuffers, type AudioAnalysisResult } from './analyze';
import {
  boundedAnalysisInput,
  estimateAnalysisBytes,
  planAnalysis,
  planWithinMemory,
  sliceAnalysisInput,
} from './bounded';
import { compareToReference } from './compare';
import { AudioInputError } from './errors';
import { STEREO_FLOOR_DB } from './stereo';
import { chordProgression, clickTrack, mixInto, pinkNoise, scaled, silence, sine, whiteNoise } from './syntheticSignals';
import { AUDIO_ANALYSIS_SCHEMA, type AudioAnalysisEvidenceV1, type AudioAnalysisInput, type EvidenceValue } from './types';

const SAMPLE_RATE = 22_050;

const A_MINOR = [
  [45, 48, 52],
  [50, 53, 57],
  [52, 56, 59],
  [45, 48, 52],
];

/** Sixteen seconds of an A minor cadence with a click on every beat at 120 BPM. */
function song(seconds = 16, sampleRate = SAMPLE_RATE): Float32Array {
  const chords: number[][] = [];
  while (chords.length * 2 < seconds) chords.push(...A_MINOR);
  const music = chordProgression(chords, 2, sampleRate).subarray(0, Math.round(seconds * sampleRate));
  const out = Float32Array.from(music);
  mixInto(out, clickTrack(120, seconds, sampleRate, { amplitude: 0.4 }).samples);
  return out;
}

function whole(channels: Float32Array[], sampleRate = SAMPLE_RATE): AudioAnalysisInput {
  return { sampleRate, segments: [{ startSeconds: 0, channels }], sourceDurationSeconds: channels[0].length / sampleRate };
}

/** Every labelled value inside an evidence record, with its path. */
function collectValues(node: unknown, path = 'evidence', found: Array<{ path: string; value: EvidenceValue<unknown> }> = []) {
  if (node === null || typeof node !== 'object') return found;
  const record = node as Record<string, unknown>;
  if (typeof record.kind === 'string' && typeof record.algorithm === 'string') {
    found.push({ path, value: record as unknown as EvidenceValue<unknown> });
    return found;
  }
  for (const [key, child] of Object.entries(record)) collectValues(child, `${path}.${key}`, found);
  return found;
}

function assertNoStrayNumbers(node: unknown, path = 'evidence'): void {
  if (typeof node === 'number') {
    expect(Number.isFinite(node), `${path} must be a finite number`).toBe(true);
    return;
  }
  if (node === null || typeof node !== 'object') return;
  for (const [key, child] of Object.entries(node as Record<string, unknown>)) assertNoStrayNumbers(child, `${path}.${key}`);
}

function value<T>(entry: EvidenceValue<T>): T | null {
  return entry.kind === 'unavailable' ? null : entry.value;
}

describe('evidence record', () => {
  const tone = song();
  const result = analyzeAudio(whole([tone, tone]));
  const evidence = result.evidence;

  it('identifies itself and where the numbers come from', () => {
    expect(evidence.schema).toBe(AUDIO_ANALYSIS_SCHEMA);
    expect(evidence.engine).toEqual({ name: 'nova-audio-core', version: '2.1.0' });
    expect(evidence.provenance).toEqual({ input: 'decoded-pcm', computation: 'on-device', network: 'none', deterministic: true });
    expect(evidence.source).toMatchObject({ sampleRate: SAMPLE_RATE, channelCount: 2, durationSeconds: 16, analysisMix: 'mid' });
    expect(evidence.source.analyzedSeconds).toBeCloseTo(16, 6);
    expect(evidence.source.coverage).toEqual({ mode: 'full', share: 1, segments: [{ startSeconds: 0, endSeconds: 16 }] });
  });

  it('labels every number as measured, estimated or unavailable, with a documented algorithm', () => {
    const values = collectValues(evidence);
    // 7 loudness + 2 tempo + 2 key + 8 stereo + 4 timbre.
    expect(values).toHaveLength(23);
    for (const { path, value: entry } of values) {
      expect(['measured', 'estimated', 'unavailable'], path).toContain(entry.kind);
      const algorithm = evidence.algorithms[entry.algorithm];
      expect(algorithm, `${path} names an algorithm`).toBeDefined();
      expect(typeof entry.unit, path).toBe('string');
      if (entry.kind === 'measured') {
        expect(entry.value, path).not.toBeNull();
        expect('confidence' in entry, path).toBe(false);
      } else if (entry.kind === 'estimated') {
        expect(entry.value, path).not.toBeNull();
        expect(entry.confidence === null || (entry.confidence >= 0 && entry.confidence <= 1), path).toBe(true);
        expect(['calibrated-synthetic', 'heuristic', 'coverage-share', 'none'], path).toContain(entry.confidenceBasis);
        if (entry.confidence === null) expect(entry.confidenceBasis, path).toBe('none');
      } else {
        expect(entry.value, path).toBeNull();
        expect(typeof entry.reason, path).toBe('string');
      }
    }
  });

  it('documents name, version, reference, parameters and limitations for every algorithm', () => {
    const ids = Object.keys(evidence.algorithms).sort();
    expect(ids).toEqual(
      ['beat-grid', 'key', 'loudness', 'mel-spectrogram', 'spectral-descriptors', 'stereo-image', 'tempo', 'true-peak', 'tuning'].sort(),
    );
    for (const [id, algorithm] of Object.entries(evidence.algorithms)) {
      expect(algorithm.id).toBe(id);
      expect(algorithm.name.length).toBeGreaterThan(5);
      expect(algorithm.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(algorithm.reference.length).toBeGreaterThan(10);
      expect(Object.keys(algorithm.parameters).length).toBeGreaterThan(0);
      expect(Array.isArray(algorithm.limitations)).toBe(true);
    }
    expect(evidence.algorithms.loudness.reference).toContain('BS.1770');
    expect(evidence.algorithms.tempo.limitations).toContain('tempo-calibrated-on-synthetic-signals');
    expect(evidence.algorithms.key.limitations).toContain('key-confidence-heuristic');
    expect(evidence.algorithms['true-peak'].parameters.oversampling).toBe(4);
    expect(evidence.algorithms.loudness.limitations).toContain('loudness-range-short-programme');
  });

  it('measures what can be measured and estimates what is inferred', () => {
    expect(evidence.loudness.integrated.kind).toBe('measured');
    expect(evidence.loudness.truePeak.kind).toBe('measured');
    expect(evidence.stereo.correlation.kind).toBe('measured');
    expect(evidence.timbre.centroid.kind).toBe('measured');
    expect(evidence.tempo.bpm.kind).toBe('estimated');
    expect(evidence.key.key.kind).toBe('estimated');
    expect(evidence.tempo.bpm).toMatchObject({ confidenceBasis: 'calibrated-synthetic' });
    expect(evidence.key.key).toMatchObject({ confidenceBasis: 'heuristic' });
    expect(evidence.stereo.monoCompatibility).toMatchObject({ kind: 'estimated', value: 'compatible', confidence: null });
  });

  it('reads the tempo, the key, the grid and the loudness of the test song', () => {
    expect(value(evidence.tempo.bpm)).toBeCloseTo(120, 0);
    expect(value(evidence.key.key)).toEqual({ tonicIndex: 9, tonic: 'A', mode: 'minor' });
    expect(Math.abs(value(evidence.key.tuning) ?? 99)).toBeLessThan(3);
    const grid = value(evidence.tempo.beatGrid);
    expect(grid?.periodSeconds).toBeCloseTo(0.5, 2);
    expect(Math.abs((grid?.firstBeatSeconds ?? 9) - 0.1)).toBeLessThan(0.015);
    expect(value(evidence.loudness.integrated)).toBeLessThan(-5);
    expect(value(evidence.loudness.integrated)).toBeGreaterThan(-40);
    expect(value(evidence.loudness.truePeak) ?? 0).toBeGreaterThanOrEqual(value(evidence.loudness.samplePeak) ?? 0);
    expect(value(evidence.loudness.peakToLoudnessRatio)).toBeCloseTo(
      (value(evidence.loudness.truePeak) ?? 0) - (value(evidence.loudness.integrated) ?? 0),
      9,
    );
    expect(value(evidence.stereo.correlation)).toBeCloseTo(1, 6);
    expect(evidence.key.chroma?.reduce((total, share) => total + share, 0)).toBeCloseTo(1, 9);
  });

  it('is deterministic and survives JSON and structured cloning unchanged', () => {
    const again = analyzeAudio(whole([tone, tone])).evidence;
    expect(again).toEqual(evidence);
    expect(JSON.parse(JSON.stringify(evidence))).toEqual(evidence);
    expect(structuredClone(evidence)).toEqual(evidence);
    assertNoStrayNumbers(evidence);
  });

  it('returns the data a room draws, in transferable buffers', () => {
    const frames = result.frames;
    expect(frames?.runs).toHaveLength(1);
    const run = frames?.runs[0];
    expect(run?.mel.data.length).toBe((run?.mel.frameCount ?? 0) * (run?.mel.bandCount ?? 0));
    expect(run?.onsetEnvelope.length).toBe(run?.mel.frameCount);
    expect(run?.descriptors.centroidHz.length).toBe(run?.mel.frameCount);
    expect(frames?.chromagram.length).toBe((frames?.chromagramRuns[0].frameCount ?? 0) * 12);
    const buffers = transferableBuffers(result);
    expect(buffers.length).toBeGreaterThanOrEqual(8);
    expect(new Set(buffers).size).toBe(buffers.length);
    const lean = analyzeAudio(whole([tone, tone]), { keepFrames: false });
    expect(lean.frames).toBeNull();
    expect(transferableBuffers(lean)).toEqual([]);
    expect(lean.evidence).toEqual(evidence);
  });

  it('passes options through and records them', () => {
    const custom = analyzeAudio(whole([tone]), {
      spectral: { melBands: 128 },
      key: { profile: 'krumhansl-kessler', minConfidence: 0.5 },
      tempo: { minBpm: 60, maxBpm: 200 },
    });
    expect(custom.frames?.runs[0].mel.bandCount).toBe(128);
    expect(custom.evidence.algorithms.key.parameters).toMatchObject({ profile: 'krumhansl-kessler', minConfidence: 0.5 });
    expect(custom.evidence.algorithms.tempo.parameters).toMatchObject({ minBpm: 60, maxBpm: 200 });
    expect(custom.evidence.algorithms['mel-spectrogram'].parameters.bands).toBe(128);
  });
});

describe('honest unavailability', () => {
  it('reports nothing but reasons for silence', () => {
    const quiet = silence(12, SAMPLE_RATE);
    const { evidence } = analyzeAudio(whole([quiet, quiet]));
    for (const { path, value: entry } of collectValues(evidence)) {
      expect(entry.kind, path).toBe('unavailable');
      expect(entry.value, path).toBeNull();
    }
    expect(evidence.loudness.integrated).toMatchObject({ reason: 'silence' });
    expect(evidence.tempo.bpm).toMatchObject({ reason: 'silence' });
    expect(evidence.key.key).toMatchObject({ reason: 'silence' });
    expect(evidence.stereo.correlation).toMatchObject({ reason: 'silence' });
    expect(evidence.timbre.centroid).toMatchObject({ reason: 'silence' });
    expect(evidence.tempo.alternatives).toEqual([]);
    expect(evidence.tempo.pulseClarity).toBeNull();
    expect(evidence.key.candidates).toEqual([]);
    expect(evidence.key.chroma).toBeNull();
  });

  it.each([
    ['white noise', whiteNoise(20, SAMPLE_RATE, 0.1, 51)],
    ['pink noise', pinkNoise(20, SAMPLE_RATE, 0.1, 52)],
  ])('gives %s loudness and timbre but no key, no tuning, no tempo and no grid', (_name, noise) => {
    const { evidence } = analyzeAudio(whole([noise]));
    expect(evidence.key.key).toMatchObject({ kind: 'unavailable', value: null, reason: 'not-tonal' });
    expect(evidence.key.tuning).toMatchObject({ kind: 'unavailable', reason: 'not-tonal' });
    expect(evidence.key.candidates).toEqual([]);
    expect(evidence.key.chroma).toBeNull();
    expect(evidence.tempo.bpm).toMatchObject({ kind: 'unavailable', reason: 'no-stable-pulse' });
    expect(evidence.tempo.beatGrid).toMatchObject({ kind: 'unavailable', reason: 'depends-on-unavailable-value' });
    expect(evidence.loudness.integrated.kind).toBe('measured');
    expect(evidence.timbre.flatness.kind).toBe('measured');
  });

  it('marks every stereo value of a mono source as not applicable', () => {
    const { evidence } = analyzeAudio(whole([song(12)]));
    expect(evidence.source.channelCount).toBe(1);
    expect(evidence.source.analysisMix).toBe('mono');
    for (const entry of Object.values(evidence.stereo)) expect(entry).toMatchObject({ kind: 'unavailable', reason: 'mono-source' });
    expect(evidence.algorithms.loudness.limitations).toContain('mono-measured-as-single-channel');
  });

  it('says too-short when the excerpt cannot carry a reading', () => {
    const { evidence } = analyzeAudio(whole([sine(440, 0.3, SAMPLE_RATE, 0.5)]));
    expect(evidence.loudness.integrated).toMatchObject({ kind: 'unavailable', reason: 'too-short' });
    expect(evidence.loudness.range).toMatchObject({ kind: 'unavailable', reason: 'too-short' });
    expect(evidence.tempo.bpm).toMatchObject({ kind: 'unavailable', reason: 'too-short' });
    expect(evidence.loudness.samplePeak.kind).toBe('measured');
  });

  it('keeps one silent channel from producing a correlation', () => {
    const tone = song(12);
    const { evidence } = analyzeAudio(whole([tone, silence(12, SAMPLE_RATE)]));
    expect(evidence.stereo.correlation).toMatchObject({ kind: 'unavailable', reason: 'silent-channel' });
    expect(evidence.stereo.balance).toMatchObject({ kind: 'unavailable', reason: 'silent-channel' });
    expect(evidence.stereo.monoCompatibility).toMatchObject({ kind: 'unavailable', reason: 'silent-channel' });
    expect(evidence.stereo.width.kind).toBe('measured');
  });
});

describe('inverted-phase stereo', () => {
  const tone = song();
  const { evidence } = analyzeAudio(whole([tone, scaled(tone, -1)]));

  it('measures correlation -1, full width and a mono sum that cancels', () => {
    expect(value(evidence.stereo.correlation)).toBeCloseTo(-1, 9);
    expect(value(evidence.stereo.width)).toBeCloseTo(1, 9);
    expect(value(evidence.stereo.monoFoldDown)).toBe(STEREO_FLOOR_DB);
    expect(value(evidence.stereo.negativeCorrelationShare)).toBe(1);
    expect(value(evidence.stereo.monoCompatibility)).toBe('cancellation-risk');
  });

  it('still reads tempo and key, from one channel, and says so', () => {
    expect(evidence.source.analysisMix).toBe('left');
    expect(evidence.limitations).toContain('analysis-from-single-channel');
    expect(evidence.algorithms.tempo.limitations).toContain('analysis-from-single-channel');
    expect(value(evidence.tempo.bpm)).toBeCloseTo(120, 0);
    expect(value(evidence.key.key)).toMatchObject({ tonic: 'A', mode: 'minor' });
  });

  it('measures the same loudness as the in-phase version (channels add in power)', () => {
    const inPhase = analyzeAudio(whole([tone, tone])).evidence;
    expect(value(evidence.loudness.integrated)).toBeCloseTo(value(inPhase.loudness.integrated) ?? 0, 6);
  });
});

describe('partial coverage', () => {
  const sampleRate = SAMPLE_RATE;
  const track = song(90);

  it('turns measurements into estimates that carry the analysed share', () => {
    const input = boundedAnalysisInput([track], sampleRate, { maxAnalyzedSeconds: 45, strategy: 'window' });
    const { evidence } = analyzeAudio(input);
    expect(evidence.source.coverage.mode).toBe('window');
    expect(evidence.source.coverage.share).toBeCloseTo(0.5, 6);
    expect(evidence.source.coverage.segments).toEqual([{ startSeconds: expect.closeTo(22.5, 3), endSeconds: expect.closeTo(67.5, 3) }]);
    expect(evidence.loudness.integrated).toMatchObject({ kind: 'estimated', confidence: expect.closeTo(0.5, 6), confidenceBasis: 'coverage-share' });
    expect(evidence.loudness.truePeak.kind).toBe('estimated');
    expect(evidence.timbre.centroid.kind).toBe('estimated');
    expect(evidence.limitations).toContain('partial-coverage');
    // A window is one contiguous run, so the beat grid exists and sits in source time.
    const grid = value(evidence.tempo.beatGrid);
    expect(grid?.firstBeatSeconds).toBeGreaterThanOrEqual(22.5);
    expect(grid?.firstBeatSeconds).toBeLessThan(23.1);
    const beats = ((grid?.firstBeatSeconds ?? 0) - 0.1) / 0.5;
    expect(Math.abs(beats - Math.round(beats)) * 0.5).toBeLessThan(0.015);
  });

  it('pools sampled segments and declines a beat grid across them', () => {
    const input = boundedAnalysisInput([track], sampleRate, { maxAnalyzedSeconds: 60, segmentSeconds: 20 });
    expect(input.segments).toHaveLength(3);
    const { evidence, frames } = analyzeAudio(input);
    expect(evidence.source.coverage.mode).toBe('segments');
    expect(evidence.source.coverage.share).toBeCloseTo(60 / 90, 6);
    expect(evidence.limitations).toEqual(['partial-coverage', 'segment-sampling']);
    expect(value(evidence.tempo.bpm)).toBeCloseTo(120, 0);
    expect(value(evidence.key.key)).toMatchObject({ tonic: 'A', mode: 'minor' });
    expect(evidence.tempo.beatGrid).toMatchObject({ kind: 'unavailable', reason: 'segmented-analysis' });
    expect(frames?.runs.map((run) => Math.round(run.startSeconds))).toEqual([0, 35, 70]);
    // The whole track is homogeneous, so the sampled loudness matches the full reading closely.
    const full = analyzeAudio(whole([track]), { keepFrames: false }).evidence;
    expect(Math.abs((value(evidence.loudness.integrated) ?? 0) - (value(full.loudness.integrated) ?? 9))).toBeLessThan(0.3);
  });

  it('cannot give a share when the source length is unknown', () => {
    const cut = (from: number, to: number) => track.subarray(from * sampleRate, to * sampleRate);
    const { evidence } = analyzeAudio({
      sampleRate,
      segments: [
        { startSeconds: 0, channels: [cut(0, 20)] },
        { startSeconds: 40, channels: [cut(40, 60)] },
      ],
    });
    expect(evidence.source.durationSeconds).toBeNull();
    expect(evidence.source.coverage.share).toBeNull();
    expect(evidence.loudness.integrated).toMatchObject({ kind: 'estimated', confidence: null, confidenceBasis: 'none' });
  });
});

describe('input validation', () => {
  const tone = sine(440, 1, SAMPLE_RATE, 0.5);

  it.each([
    ['a sample rate out of range', { sampleRate: 100, segments: [{ startSeconds: 0, channels: [tone] }] }, 'invalid-sample-rate'],
    ['a non-finite sample rate', { sampleRate: Number.NaN, segments: [{ startSeconds: 0, channels: [tone] }] }, 'invalid-sample-rate'],
    ['no segment', { sampleRate: SAMPLE_RATE, segments: [] }, 'invalid-segment'],
    ['three channels', { sampleRate: SAMPLE_RATE, segments: [{ startSeconds: 0, channels: [tone, tone, tone] }] }, 'invalid-channels'],
    ['no channel', { sampleRate: SAMPLE_RATE, segments: [{ startSeconds: 0, channels: [] }] }, 'invalid-channels'],
    [
      'channels of different length',
      { sampleRate: SAMPLE_RATE, segments: [{ startSeconds: 0, channels: [tone, tone.subarray(0, 100)] }] },
      'invalid-segment',
    ],
    ['an empty segment', { sampleRate: SAMPLE_RATE, segments: [{ startSeconds: 0, channels: [new Float32Array(0)] }] }, 'invalid-segment'],
    [
      'overlapping segments',
      {
        sampleRate: SAMPLE_RATE,
        segments: [
          { startSeconds: 0, channels: [tone] },
          { startSeconds: 0.5, channels: [tone] },
        ],
      },
      'invalid-segment',
    ],
    [
      'a mix of mono and stereo segments',
      {
        sampleRate: SAMPLE_RATE,
        segments: [
          { startSeconds: 0, channels: [tone] },
          { startSeconds: 2, channels: [tone, tone] },
        ],
      },
      'invalid-channels',
    ],
    [
      'a source shorter than its segments',
      { sampleRate: SAMPLE_RATE, segments: [{ startSeconds: 0, channels: [tone] }], sourceDurationSeconds: 0.5 },
      'invalid-segment',
    ],
    ['a negative start', { sampleRate: SAMPLE_RATE, segments: [{ startSeconds: -1, channels: [tone] }] }, 'invalid-segment'],
  ] as Array<[string, AudioAnalysisInput, string]>)('rejects %s with a stable code', (_name, input, code) => {
    try {
      analyzeAudio(input);
      expect.unreachable('the input must be rejected');
    } catch (error) {
      expect(error).toBeInstanceOf(AudioInputError);
      expect((error as AudioInputError).code).toBe(code);
    }
  });

  it('rejects samples that are not finite', () => {
    const broken = Float32Array.from(tone);
    broken[10] = Number.NaN;
    expect(() => analyzeAudio({ sampleRate: SAMPLE_RATE, segments: [{ startSeconds: 0, channels: [broken] }] })).toThrow(AudioInputError);
  });
});

describe('bounded memory helpers', () => {
  it('analyses everything when the source fits the limit', () => {
    expect(planAnalysis(240)).toEqual({
      mode: 'full',
      sourceDurationSeconds: 240,
      runs: [{ startSeconds: 0, durationSeconds: 240 }],
      analyzedSeconds: 240,
      share: 1,
    });
  });

  it('samples evenly spaced segments from a long source, first at the start and last at the end', () => {
    const plan = planAnalysis(3600);
    expect(plan.mode).toBe('segments');
    expect(plan.analyzedSeconds).toBe(600);
    expect(plan.share).toBeCloseTo(1 / 6, 9);
    expect(plan.runs).toHaveLength(20);
    expect(plan.runs[0]).toEqual({ startSeconds: 0, durationSeconds: 30 });
    expect(plan.runs[19].startSeconds + plan.runs[19].durationSeconds).toBeCloseTo(3600, 6);
    for (let index = 1; index < plan.runs.length; index += 1) {
      expect(plan.runs[index].startSeconds).toBeGreaterThanOrEqual(plan.runs[index - 1].startSeconds + 30);
    }
  });

  it('takes one centred window when asked, or when the limit is too small for two segments', () => {
    expect(planAnalysis(1000, { strategy: 'window', maxAnalyzedSeconds: 300 }).runs).toEqual([{ startSeconds: 350, durationSeconds: 300 }]);
    expect(planAnalysis(1000, { maxAnalyzedSeconds: 50 }).mode).toBe('window');
    expect(planAnalysis(1000, { maxAnalyzedSeconds: 120, segmentSeconds: 60 }).runs).toHaveLength(2);
  });

  it('rejects impossible plans', () => {
    expect(() => planAnalysis(0)).toThrow(AudioInputError);
    expect(() => planAnalysis(Number.POSITIVE_INFINITY)).toThrow(AudioInputError);
    expect(() => planAnalysis(100, { maxAnalyzedSeconds: 0 })).toThrow(AudioInputError);
  });

  it('estimates memory: decoded input dominates, working memory stays a small share', () => {
    const estimate = estimateAnalysisBytes(240, 44_100, 2);
    expect(estimate.inputBytes).toBe(240 * 44_100 * 2 * 4);
    expect(estimate.totalBytes).toBe(estimate.inputBytes + estimate.workingBytes);
    expect(estimate.workingBytes).toBeLessThan(0.25 * estimate.inputBytes);
    expect(estimate.workingBytes).toBeGreaterThan(5_000_000);
    // Twice the audio costs twice the memory.
    expect(estimateAnalysisBytes(480, 44_100, 2).totalBytes).toBeCloseTo(2 * estimate.totalBytes, -3);
  });

  it('shrinks the plan to a memory budget and says when nothing fits', () => {
    const twoHours = 7200;
    const plan = planWithinMemory(twoHours, 44_100, 2, 64 * 1024 * 1024);
    expect(plan).not.toBeNull();
    expect(estimateAnalysisBytes(plan?.analyzedSeconds ?? 0, 44_100, 2).totalBytes).toBeLessThanOrEqual(64 * 1024 * 1024);
    expect(plan?.analyzedSeconds).toBeGreaterThan(120);
    expect(plan?.mode).toBe('segments');
    expect(planWithinMemory(twoHours, 44_100, 2, 1024 * 1024)).toBeNull();
    // A generous budget never exceeds the ten-minute default.
    expect(planWithinMemory(twoHours, 44_100, 2, 8 * 1024 * 1024 * 1024)?.analyzedSeconds).toBe(600);
  });

  it('slices decoded audio as views on the same memory', () => {
    const left = whiteNoise(100, 8000, 0.1, 1);
    const right = whiteNoise(100, 8000, 0.1, 2);
    const plan = planAnalysis(100, { maxAnalyzedSeconds: 40, segmentSeconds: 20 });
    const input = sliceAnalysisInput([left, right], 8000, plan);
    expect(input.sourceDurationSeconds).toBe(100);
    expect(input.segments).toHaveLength(2);
    expect(input.segments[0].channels[0].buffer).toBe(left.buffer);
    expect(input.segments[1].channels[1].buffer).toBe(right.buffer);
    expect(input.segments[1].startSeconds).toBe(80);
    expect(input.segments[1].channels[0].length).toBe(20 * 8000);
    expect(input.segments[1].channels[0][0]).toBe(left[80 * 8000]);
  });
});

describe('mix against reference', () => {
  function analysed(samples: Float32Array[], sampleRate = SAMPLE_RATE): AudioAnalysisResult {
    return analyzeAudio(whole(samples, sampleRate));
  }
  const reference = song(16);
  const referenceResult = analysed([reference, reference]);

  it('says how many decibels the mix needs to match the reference', () => {
    const quieter = scaled(reference, 0.5);
    const comparison = compareToReference(analysed([quieter, quieter]), referenceResult);
    expect(comparison.integratedLoudness.difference).toBeCloseTo(-6.02, 1);
    expect(comparison.gainToMatchDb).toBeCloseTo(6.02, 1);
    expect(comparison.truePeak.difference).toBeCloseTo(-6.02, 1);
    expect(comparison.peakToLoudnessRatio.difference).toBeCloseTo(0, 1);
    expect(comparison.integratedLoudness.basis).toBe('measured');
    expect(comparison.tempo).toEqual({ ratio: expect.closeTo(1, 2), relation: 'same' });
    expect(comparison.keyRelation).toBe('best');
    // The same recording at another level has the same tonal balance.
    for (const region of comparison.spectralBalance ?? []) expect(Math.abs(region.differenceDb)).toBeLessThan(0.1);
  });

  it('shows a mix that is brighter than its reference', () => {
    const bright = Float32Array.from(reference);
    mixInto(bright, whiteNoise(16, SAMPLE_RATE, 0.05, 9));
    const comparison = compareToReference(analysed([bright, bright]), referenceResult);
    const byId = Object.fromEntries((comparison.spectralBalance ?? []).map((region) => [region.id, region.differenceDb]));
    expect(byId.presence).toBeGreaterThan(3);
    expect(byId.bass).toBeLessThan(0);
    expect(comparison.spectralCentroid.difference).toBeGreaterThan(0);
  });

  it('shows width, tempo and key relations', () => {
    const wide = analysed([reference, whiteNoise(16, SAMPLE_RATE, 0.05, 10)]);
    const comparison = compareToReference(wide, referenceResult);
    expect(comparison.stereoWidth.difference).toBeGreaterThan(0.2);
    expect(comparison.stereoCorrelation.difference).toBeLessThan(-0.5);

    const halfTime = clickTrack(60, 16, SAMPLE_RATE, { amplitude: 0.4 }).samples;
    const cMajor = chordProgression(
      [
        [48, 52, 55],
        [53, 57, 60],
        [55, 59, 62],
        [48, 52, 55],
        [48, 52, 55],
        [53, 57, 60],
        [55, 59, 62],
        [48, 52, 55],
      ],
      2,
      SAMPLE_RATE,
    );
    mixInto(halfTime, cMajor);
    const other = compareToReference(analysed([halfTime, halfTime]), referenceResult);
    expect(other.tempo.relation).toBe('half');
    expect(other.keyRelation).toBe('relative');
  });

  it('never invents a difference when one side has no value', () => {
    const noise = whiteNoise(16, SAMPLE_RATE, 0.1, 11);
    const comparison = compareToReference(analysed([noise]), referenceResult);
    expect(comparison.tempo).toEqual({ ratio: null, relation: null });
    expect(comparison.keyRelation).toBeNull();
    expect(comparison.stereoWidth).toMatchObject({ difference: null, mix: null, basis: 'unavailable' });
    expect(comparison.tuning.difference).toBeNull();
    expect(comparison.integratedLoudness.difference).not.toBeNull();
    const withoutFrames = compareToReference(analyzeAudio(whole([reference]), { keepFrames: false }), referenceResult);
    expect(withoutFrames.spectralBalance).toBeNull();
  });
});

describe('evidence typing', () => {
  it('narrows by kind', () => {
    const evidence: AudioAnalysisEvidenceV1 = analyzeAudio(whole([sine(440, 6, SAMPLE_RATE, 0.25)])).evidence;
    const integrated = evidence.loudness.integrated;
    if (integrated.kind === 'measured') {
      // A 440 Hz sine of amplitude 0.25 on one channel: -0.691 + 10·log10(0.25² / 2) + gain at 440 Hz.
      expect(integrated.value).toBeLessThan(-14);
      expect(integrated.value).toBeGreaterThan(-16.5);
    } else {
      expect.unreachable('a steady tone has a measurable loudness');
    }
    expect(evidence.tempo.bpm.kind).toBe('unavailable');
  });
});
