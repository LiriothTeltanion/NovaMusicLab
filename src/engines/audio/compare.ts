/**
 * Mix against reference: the differences a producer checks before a release.
 *
 * Every figure is a plain difference between two evidence records (mix minus
 * reference). A difference exists only when both sides have the value; when
 * one side is unavailable the difference is `null`, never a guess, and
 * `basis` tells whether both sides were measured or at least one was an
 * estimate.
 */
import type { AudioAnalysisFrames, AudioAnalysisResult } from './analyze';
import type { MelSpectrogram } from './mel';
import type { EvidenceValue, KeyRelation, TempoRelation } from './types';

export type ComparisonBasis = 'measured' | 'estimated' | 'unavailable';

export interface ComparedValue {
  /** Mix minus reference; `null` when either side is unavailable. */
  difference: number | null;
  mix: number | null;
  reference: number | null;
  basis: ComparisonBasis;
}

export type SpectralRegionId = 'sub' | 'bass' | 'low-mid' | 'mid' | 'presence' | 'air';

/** Conventional mixing regions; the upper edge of each, in Hz. */
export const SPECTRAL_REGIONS: Array<{ id: SpectralRegionId; fromHz: number; toHz: number }> = [
  { id: 'sub', fromHz: 20, toHz: 60 },
  { id: 'bass', fromHz: 60, toHz: 250 },
  { id: 'low-mid', fromHz: 250, toHz: 500 },
  { id: 'mid', fromHz: 500, toHz: 2000 },
  { id: 'presence', fromHz: 2000, toHz: 6000 },
  { id: 'air', fromHz: 6000, toHz: 20_000 },
];

export interface SpectralRegionDifference {
  id: SpectralRegionId;
  fromHz: number;
  toHz: number;
  /**
   * Share of the region in the mix relative to its share in the reference, in
   * dB. Positive: the mix has more of this region once both are level-matched.
   */
  differenceDb: number;
}

export interface ReferenceComparison {
  /** Gain to apply to the mix so its integrated loudness matches the reference, in dB. */
  gainToMatchDb: number | null;
  integratedLoudness: ComparedValue;
  loudnessRange: ComparedValue;
  truePeak: ComparedValue;
  peakToLoudnessRatio: ComparedValue;
  stereoWidth: ComparedValue;
  stereoCorrelation: ComparedValue;
  spectralCentroid: ComparedValue;
  tuning: ComparedValue;
  tempo: {
    /** Mix tempo divided by reference tempo; `null` when either is unavailable. */
    ratio: number | null;
    /** `same` within 2 %, or the simple ratio the two tempi form. */
    relation: 'same' | TempoRelation | 'different' | null;
  };
  /** Relation of the mix key to the reference key; `null` when either has no key. */
  keyRelation: KeyRelation | null;
  /** Level-matched tonal balance by region; `null` without per-frame data on both sides. */
  spectralBalance: SpectralRegionDifference[] | null;
}

function compare(mix: EvidenceValue, reference: EvidenceValue): ComparedValue {
  if (mix.kind === 'unavailable' || reference.kind === 'unavailable') {
    return {
      difference: null,
      mix: mix.kind === 'unavailable' ? null : mix.value,
      reference: reference.kind === 'unavailable' ? null : reference.value,
      basis: 'unavailable',
    };
  }
  return {
    difference: mix.value - reference.value,
    mix: mix.value,
    reference: reference.value,
    basis: mix.kind === 'measured' && reference.kind === 'measured' ? 'measured' : 'estimated',
  };
}

/** Mean band power over the audible frames of every run; `null` when nothing is audible. */
export function averageMelPower(frames: AudioAnalysisFrames): { centerHz: Float64Array; power: Float64Array } | null {
  if (frames.runs.length === 0) return null;
  const first: MelSpectrogram = frames.runs[0].mel;
  const power = new Float64Array(first.bandCount);
  let audible = 0;
  for (const run of frames.runs) {
    if (run.mel.bandCount !== first.bandCount) return null;
    const { data, bandCount, frameCount } = run.mel;
    for (let frame = 0; frame < frameCount; frame += 1) {
      if (!(run.descriptors.levelDb[frame] > -70)) continue;
      audible += 1;
      const offset = frame * bandCount;
      for (let band = 0; band < bandCount; band += 1) power[band] += data[offset + band];
    }
  }
  if (audible === 0) return null;
  for (let band = 0; band < power.length; band += 1) power[band] /= audible;
  return { centerHz: first.centerHz, power };
}

function regionShares(average: { centerHz: Float64Array; power: Float64Array }): number[] | null {
  let total = 0;
  const sums = SPECTRAL_REGIONS.map(() => 0);
  for (let band = 0; band < average.power.length; band += 1) {
    const hz = average.centerHz[band];
    const region = SPECTRAL_REGIONS.findIndex((entry) => hz >= entry.fromHz && hz < entry.toHz);
    if (region < 0) continue;
    sums[region] += average.power[band];
    total += average.power[band];
  }
  return total > 0 ? sums.map((sum) => sum / total) : null;
}

export interface SpectralRegionShare {
  id: SpectralRegionId;
  fromHz: number;
  toHz: number;
  /** Share of the audible energy between 20 Hz and 20 kHz that falls in this region, 0..1. */
  share: number;
}

/** Tonal balance of one track: where its energy sits, by region. `null` when nothing is audible. */
export function spectralShares(frames: AudioAnalysisFrames): SpectralRegionShare[] | null {
  const average = averageMelPower(frames);
  const shares = average ? regionShares(average) : null;
  return shares ? SPECTRAL_REGIONS.map((region, index) => ({ ...region, share: shares[index] })) : null;
}

function tempoRelation(ratio: number): 'same' | TempoRelation | 'different' {
  const near = (target: number) => Math.abs(ratio / target - 1) <= 0.02;
  if (near(1)) return 'same';
  if (near(0.5)) return 'half';
  if (near(2)) return 'double';
  if (near(1 / 3)) return 'third';
  if (near(3)) return 'triple';
  return 'different';
}

function keyRelation(
  mix: { tonicIndex: number; mode: 'major' | 'minor' },
  reference: { tonicIndex: number; mode: 'major' | 'minor' },
): KeyRelation {
  if (mix.tonicIndex === reference.tonicIndex) return mix.mode === reference.mode ? 'best' : 'parallel';
  const interval = (mix.tonicIndex - reference.tonicIndex + 12) % 12;
  if (mix.mode !== reference.mode) {
    if (reference.mode === 'major' && interval === 9) return 'relative';
    if (reference.mode === 'minor' && interval === 3) return 'relative';
    return 'other';
  }
  if (interval === 7) return 'dominant';
  if (interval === 5) return 'subdominant';
  return 'other';
}

/**
 * Differences between a mix and a reference track. `keyRelation` uses `best`
 * to mean "the same key".
 */
export function compareToReference(mix: AudioAnalysisResult, reference: AudioAnalysisResult): ReferenceComparison {
  const mixEvidence = mix.evidence;
  const referenceEvidence = reference.evidence;
  const integratedLoudness = compare(mixEvidence.loudness.integrated, referenceEvidence.loudness.integrated);

  const mixTempo = mixEvidence.tempo.bpm;
  const referenceTempo = referenceEvidence.tempo.bpm;
  const tempoRatio =
    mixTempo.kind !== 'unavailable' && referenceTempo.kind !== 'unavailable' && referenceTempo.value > 0
      ? mixTempo.value / referenceTempo.value
      : null;

  const mixKey = mixEvidence.key.key;
  const referenceKey = referenceEvidence.key.key;

  let spectralBalance: SpectralRegionDifference[] | null = null;
  if (mix.frames && reference.frames) {
    const mixAverage = averageMelPower(mix.frames);
    const referenceAverage = averageMelPower(reference.frames);
    const sameBands =
      mixAverage !== null &&
      referenceAverage !== null &&
      mixAverage.centerHz.length === referenceAverage.centerHz.length &&
      mixAverage.centerHz.every((hz, band) => Math.abs(hz / referenceAverage.centerHz[band] - 1) < 0.005);
    if (mixAverage && referenceAverage && sameBands) {
      const mixShares = regionShares(mixAverage);
      const referenceShares = regionShares(referenceAverage);
      if (mixShares && referenceShares) {
        spectralBalance = [];
        SPECTRAL_REGIONS.forEach((region, index) => {
          // A region that is empty on either side has no meaningful ratio.
          if (mixShares[index] > 0 && referenceShares[index] > 0) {
            spectralBalance?.push({ ...region, differenceDb: 10 * Math.log10(mixShares[index] / referenceShares[index]) });
          }
        });
      }
    }
  }

  return {
    gainToMatchDb: integratedLoudness.difference === null ? null : -integratedLoudness.difference,
    integratedLoudness,
    loudnessRange: compare(mixEvidence.loudness.range, referenceEvidence.loudness.range),
    truePeak: compare(mixEvidence.loudness.truePeak, referenceEvidence.loudness.truePeak),
    peakToLoudnessRatio: compare(mixEvidence.loudness.peakToLoudnessRatio, referenceEvidence.loudness.peakToLoudnessRatio),
    stereoWidth: compare(mixEvidence.stereo.width, referenceEvidence.stereo.width),
    stereoCorrelation: compare(mixEvidence.stereo.correlation, referenceEvidence.stereo.correlation),
    spectralCentroid: compare(mixEvidence.timbre.centroid, referenceEvidence.timbre.centroid),
    tuning: compare(mixEvidence.key.tuning, referenceEvidence.key.tuning),
    tempo: { ratio: tempoRatio, relation: tempoRatio === null ? null : tempoRelation(tempoRatio) },
    keyRelation:
      mixKey.kind !== 'unavailable' && referenceKey.kind !== 'unavailable' ? keyRelation(mixKey.value, referenceKey.value) : null,
    spectralBalance,
  };
}
