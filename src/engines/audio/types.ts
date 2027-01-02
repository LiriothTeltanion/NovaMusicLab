/**
 * Audio analysis contracts.
 *
 * Everything in this folder is pure and deterministic: no network, no storage,
 * no random source, no clock and no Web Audio objects. The caller decodes a
 * file on the device and hands over planar `Float32Array` samples plus their
 * sample rate; the same samples always yield the same result.
 *
 * Every number in `AudioAnalysisEvidenceV1` is labelled:
 *
 * - `measured`    computed from every analysed sample with a documented
 *                 standard or closed-form method;
 * - `estimated`   an inference (tempo, key) or a value extrapolated from a
 *                 partial reading of the source; carries a confidence;
 * - `unavailable` the signal cannot support the claim; carries a reason and
 *                 never a plausible default.
 */

export const AUDIO_ANALYSIS_SCHEMA = 'AudioAnalysisEvidenceV1' as const;

export const AUDIO_ENGINE = { name: 'nova-audio-core', version: '2.1.0' } as const;

export type AudioEvidenceKind = 'measured' | 'estimated' | 'unavailable';

export type AudioAlgorithmId =
  | 'loudness'
  | 'true-peak'
  | 'tempo'
  | 'beat-grid'
  | 'key'
  | 'tuning'
  | 'stereo-image'
  | 'spectral-descriptors'
  | 'mel-spectrogram';

export type AudioUnit =
  | 'LUFS'
  | 'LU'
  | 'dBFS'
  | 'dBTP'
  | 'dB'
  | 'BPM'
  | 'Hz'
  | 'cents'
  | 'ratio'
  | 'correlation'
  | 'seconds'
  | 'key'
  | 'category';

/** Stable reason codes a room translates. Never shown raw. */
export type AudioUnavailableReason =
  | 'silence'
  | 'too-short'
  | 'mono-source'
  | 'silent-channel'
  | 'no-stable-pulse'
  | 'not-tonal'
  | 'ambiguous-key'
  | 'unstable-tuning'
  | 'segmented-analysis'
  | 'depends-on-unavailable-value';

/** Stable limitation codes a room translates. Never shown raw. */
export type AudioLimitation =
  | 'partial-coverage'
  | 'segment-sampling'
  | 'mono-measured-as-single-channel'
  | 'no-surround-weighting'
  | 'true-peak-own-interpolator'
  | 'loudness-range-short-programme'
  | 'constant-tempo-assumed'
  | 'octave-ambiguity-possible'
  | 'tempo-calibrated-on-synthetic-signals'
  | 'beat-grid-frame-resolution'
  | 'key-single-global-estimate'
  | 'key-confidence-heuristic'
  | 'key-western-major-minor-only'
  | 'descriptors-on-mono-mix'
  | 'analysis-from-single-channel'
  | 'stereo-rating-thresholds-conventional';

/** How a confidence figure was obtained. */
export type AudioConfidenceBasis =
  /** Mapped from a measured statistic with thresholds fitted on synthetic signals. */
  | 'calibrated-synthetic'
  /** A documented heuristic in [0, 1]; not a probability. */
  | 'heuristic'
  /** The share of the source that was analysed. */
  | 'coverage-share'
  /** No figure can be given (for example the source length is unknown). */
  | 'none';

export type AudioParameterValue = number | string | boolean;

export interface AudioAlgorithmDescriptor {
  id: AudioAlgorithmId;
  name: string;
  version: string;
  /** The standard or method the implementation follows. */
  reference: string;
  parameters: Record<string, AudioParameterValue>;
  limitations: AudioLimitation[];
}

interface EvidenceBase {
  algorithm: AudioAlgorithmId;
  unit: AudioUnit;
}

export interface MeasuredValue<T> extends EvidenceBase {
  kind: 'measured';
  value: T;
}

export interface EstimatedValue<T> extends EvidenceBase {
  kind: 'estimated';
  value: T;
  /** In [0, 1], or `null` when no figure can be given. */
  confidence: number | null;
  confidenceBasis: AudioConfidenceBasis;
}

export interface UnavailableValue extends EvidenceBase {
  kind: 'unavailable';
  value: null;
  reason: AudioUnavailableReason;
}

export type EvidenceValue<T = number> = MeasuredValue<T> | EstimatedValue<T> | UnavailableValue;

/** One contiguous run of decoded audio. Channels are planar and equally long. */
export interface AudioSegmentInput {
  /** Position of the first sample inside the source, in seconds. */
  startSeconds: number;
  /** One channel (mono) or two channels (left, right). */
  channels: Float32Array[];
}

export interface AudioAnalysisInput {
  sampleRate: number;
  segments: AudioSegmentInput[];
  /** Full length of the source when the caller knows it; enables coverage. */
  sourceDurationSeconds?: number;
}

export type AudioCoverageMode = 'full' | 'window' | 'segments';

export interface AudioCoverage {
  mode: AudioCoverageMode;
  /** Analysed share of the source in [0, 1]; `null` when its length is unknown. */
  share: number | null;
  segments: Array<{ startSeconds: number; endSeconds: number }>;
}

export type AnalysisMix = 'mono' | 'mid' | 'left' | 'right';

export type PitchClassName = 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F' | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B';

export type KeyMode = 'major' | 'minor';

export interface KeyValue {
  /** 0 = C … 11 = B. */
  tonicIndex: number;
  tonic: PitchClassName;
  mode: KeyMode;
}

export type KeyRelation = 'best' | 'relative' | 'parallel' | 'dominant' | 'subdominant' | 'other';

export interface KeyCandidate extends KeyValue {
  /** Pearson correlation between the chroma and the rotated profile. */
  correlation: number;
  /** Relation to the best candidate. */
  relation: KeyRelation;
}

export type TempoRelation = 'half' | 'double' | 'third' | 'triple';

export interface TempoAlternative {
  bpm: number;
  relation: TempoRelation;
  /** Normalised autocorrelation of the onset envelope at this period, 0..1. */
  support: number;
}

/** A constant-tempo grid: beat k falls at `firstBeatSeconds + k * periodSeconds`. */
export interface BeatGridValue {
  firstBeatSeconds: number;
  periodSeconds: number;
  beatCount: number;
  /** Mean onset strength on the grid divided by the mean onset strength. */
  alignment: number;
}

export type MonoCompatibilityRating = 'compatible' | 'caution' | 'cancellation-risk';

export interface AudioAnalysisEvidenceV1 {
  schema: typeof AUDIO_ANALYSIS_SCHEMA;
  engine: { name: string; version: string };
  /** Where the numbers come from. The engine never reads or sends anything. */
  provenance: {
    input: 'decoded-pcm';
    computation: 'on-device';
    network: 'none';
    deterministic: true;
  };
  source: {
    sampleRate: number;
    channelCount: 1 | 2;
    /** Full source length when the caller supplied it. */
    durationSeconds: number | null;
    analyzedSeconds: number;
    coverage: AudioCoverage;
    /** Signal used for tempo, key and spectral descriptors. */
    analysisMix: AnalysisMix;
  };
  loudness: {
    integrated: EvidenceValue;
    range: EvidenceValue;
    momentaryMax: EvidenceValue;
    shortTermMax: EvidenceValue;
    samplePeak: EvidenceValue;
    truePeak: EvidenceValue;
    peakToLoudnessRatio: EvidenceValue;
  };
  tempo: {
    bpm: EvidenceValue;
    /** Half, double and triplet readings that the pulse also supports. */
    alternatives: TempoAlternative[];
    /**
     * Mean normalised autocorrelation of the onset envelope over the chosen
     * period and its multiples, 0..1; `null` without a pulse.
     */
    pulseClarity: number | null;
    beatGrid: EvidenceValue<BeatGridValue>;
  };
  key: {
    key: EvidenceValue<KeyValue>;
    tuning: EvidenceValue;
    /** Best three readings, also filled when `key` is unavailable for ambiguity. */
    candidates: KeyCandidate[];
    /** Pitch-class salience C…B normalised to sum 1; `null` without tonal content. */
    chroma: number[] | null;
    /** Share of audible frames whose spectral peaks held a meaningful part of the energy. */
    tonalFrameShare: number;
  };
  stereo: {
    correlation: EvidenceValue;
    /** Side energy divided by mid plus side energy: 0 mono, 1 fully out of phase. */
    width: EvidenceValue;
    midEnergy: EvidenceValue;
    sideEnergy: EvidenceValue;
    /** Level change when both channels are summed to mono (floored at -120 dB). */
    monoFoldDown: EvidenceValue;
    /** Left level minus right level. */
    balance: EvidenceValue;
    /** Share of audible 400 ms windows that cancel: 6 dB or more lost in mono. */
    negativeCorrelationShare: EvidenceValue;
    /** Conventional phase-meter reading of the two values above; a label, not a measurement. */
    monoCompatibility: EvidenceValue<MonoCompatibilityRating>;
  };
  /** Medians over the audible frames of the analysis mix. */
  timbre: {
    centroid: EvidenceValue;
    rolloff: EvidenceValue;
    flatness: EvidenceValue;
    flux: EvidenceValue;
  };
  algorithms: Record<AudioAlgorithmId, AudioAlgorithmDescriptor>;
  /** Limitations that apply to the whole reading. */
  limitations: AudioLimitation[];
}
