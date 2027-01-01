// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { analyzeAudio } from './analyze';
import { boundedAnalysisInput, estimateAnalysisBytes } from './bounded';
import { chordProgression, drumPattern, mixInto, whiteNoise } from './syntheticSignals';

/**
 * The budget is deliberately loose: it catches an accidental quadratic step,
 * not a slow continuous-integration machine. A typical run analyses the four
 * minutes in one to two seconds.
 */
const ANALYSIS_BUDGET_MS = 20_000;
const SAMPLE_RATE = 44_100;
const SECONDS = 240;

function fourMinuteTrack(): Float32Array[] {
  const chords: number[][] = [];
  const cadence = [
    [45, 48, 52],
    [50, 53, 57],
    [52, 56, 59],
    [45, 48, 52],
  ];
  while (chords.length * 2 < SECONDS) chords.push(...cadence);
  const base = drumPattern(128, SECONDS, SAMPLE_RATE, { kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14] });
  mixInto(base, chordProgression(chords, 2, SAMPLE_RATE, { amplitude: 0.05 }));
  const left = Float32Array.from(base);
  const right = Float32Array.from(base);
  mixInto(left, whiteNoise(SECONDS, SAMPLE_RATE, 0.01, 1));
  mixInto(right, whiteNoise(SECONDS, SAMPLE_RATE, 0.01, 2));
  return [left, right];
}

describe('performance on four minutes of 44.1 kHz stereo', () => {
  const channels = fourMinuteTrack();

  it('analyses the whole track well inside the budget and reads it correctly', () => {
    const input = { sampleRate: SAMPLE_RATE, segments: [{ startSeconds: 0, channels }], sourceDurationSeconds: SECONDS };
    const start = performance.now();
    const { evidence, frames } = analyzeAudio(input);
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(ANALYSIS_BUDGET_MS);

    expect(evidence.source.coverage.mode).toBe('full');
    expect(evidence.tempo.bpm).toMatchObject({ kind: 'estimated', value: expect.closeTo(128, 0) });
    expect(evidence.key.key).toMatchObject({ kind: 'estimated', value: { tonic: 'A', mode: 'minor' } });
    expect(evidence.loudness.integrated.kind).toBe('measured');
    expect(evidence.stereo.correlation).toMatchObject({ kind: 'measured', value: expect.closeTo(1, 1) });

    // What the engine keeps is a small fraction of what it was given.
    let kept = frames?.chromagram.byteLength ?? 0;
    for (const run of frames?.runs ?? []) {
      kept += run.mel.data.byteLength + run.onsetEnvelope.byteLength;
      for (const series of Object.values(run.descriptors)) kept += series.byteLength;
    }
    const given = channels[0].byteLength + channels[1].byteLength;
    expect(kept).toBeLessThan(0.1 * given);
    expect(kept).toBeLessThan(estimateAnalysisBytes(SECONDS, SAMPLE_RATE, 2).workingBytes);
  });

  it('costs proportionally less when only sampled segments are analysed', () => {
    const input = boundedAnalysisInput(channels, SAMPLE_RATE, { maxAnalyzedSeconds: 60, segmentSeconds: 20 });
    expect(input.segments).toHaveLength(3);
    const start = performance.now();
    const { evidence } = analyzeAudio(input, { keepFrames: false });
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(ANALYSIS_BUDGET_MS / 2);
    expect(evidence.source.coverage).toMatchObject({ mode: 'segments', share: expect.closeTo(0.25, 6) });
    expect(evidence.tempo.bpm).toMatchObject({ kind: 'estimated', value: expect.closeTo(128, 0) });
    expect(evidence.key.key).toMatchObject({ value: { tonic: 'A', mode: 'minor' } });
  });
});
