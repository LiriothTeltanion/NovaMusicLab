/**
 * Runs every analysis over decoded audio and assembles the evidence record.
 *
 * The function is pure: it reads the samples it is given and returns plain
 * data. It never touches the network, storage, the clock or a random source,
 * so the same input always yields the same record.
 */
import { summarizeSeries } from './descriptors';
import { AudioInputError } from './errors';
import {
  accumulateKey,
  createKeyAccumulator,
  finishKey,
  CHROMA_WINDOW_SEMITONES,
  HARMONIC_DISCOUNT,
  KEY_LOWEST_MIDI,
  KEY_OCTAVES,
  MIN_TONAL_FRAME_SHARE,
  PEAK_PROMINENCE_DB,
  TONAL_ENERGY_SHARE,
  keyAnalysisLayout,
  type KeyOptions,
  type KeyRun,
} from './key';
import {
  ABSOLUTE_GATE_LUFS,
  RANGE_RELATIVE_GATE_LU,
  RELATIVE_GATE_LU,
  loudnessFromSteps,
  measureLoudnessSteps,
  type LoudnessSteps,
} from './loudness';
import type { MelSpectrogram } from './mel';
import { amplitudeToDb, mixSource } from './signal';
import { runSpectralPass, type SpectralDescriptorFrames, type SpectralPassOptions } from './spectralPass';
import {
  CANCELLING_WINDOW_CORRELATION,
  MONO_CAUTION_NEGATIVE_SHARE,
  MONO_COMPATIBLE_CORRELATION,
  MONO_RISK_CORRELATION,
  MONO_RISK_NEGATIVE_SHARE,
  STEREO_FLOOR_DB,
  accumulateStereo,
  createStereoAccumulator,
  finishStereo,
  rateMonoCompatibility,
} from './stereo';
import {
  COMB_MULTIPLES,
  GRID_SEARCH_SPAN,
  MIN_ATTACK_STRENGTH,
  MIN_GRID_ALIGNMENT,
  MIN_GRID_HIT_SHARE,
  MIN_PULSE_CLARITY,
  MIN_TEMPO_SECONDS,
  ONSET_COMPRESSION,
  SLOW_RISE_SECONDS,
  TEMPO_DEFAULTS,
  estimateTempo,
  fitBeatGrid,
  onsetEnvelope,
  type OnsetRun,
  type TempoOptions,
} from './tempo';
import {
  TRUE_PEAK_KAISER_BETA,
  TRUE_PEAK_OVERSAMPLING,
  TRUE_PEAK_TAPS_PER_PHASE,
  measureChannelPeaks,
} from './truePeak';
import {
  AUDIO_ANALYSIS_SCHEMA,
  AUDIO_ENGINE,
  type AnalysisMix,
  type AudioAlgorithmDescriptor,
  type AudioAlgorithmId,
  type AudioAnalysisEvidenceV1,
  type AudioAnalysisInput,
  type AudioCoverage,
  type AudioLimitation,
  type AudioUnavailableReason,
  type AudioUnit,
  type BeatGridValue,
  type EvidenceValue,
  type KeyValue,
  type MonoCompatibilityRating,
} from './types';

export const MIN_SAMPLE_RATE = 8000;
export const MAX_SAMPLE_RATE = 384_000;
/**
 * Share of the analysis frame by which the onset envelope leads an attack,
 * measured on click tracks; added back to the beat grid.
 */
export const ONSET_LEAD_FRAME_SHARE = 0.17;
/** Programmes shorter than this get a caveat on their loudness range. */
export const SHORT_PROGRAMME_SECONDS = 60;
/** Tuning is reported only when the pitches gather this tightly around one grid. */
export const MIN_TUNING_CONCENTRATION = 0.3;

/** What the analysis is doing, in the order it happens. */
export type AudioAnalysisStage = 'peaks' | 'loudness' | 'stereo' | 'rhythm' | 'key';

export interface AnalyzeAudioOptions {
  tempo?: TempoOptions;
  key?: KeyOptions;
  spectral?: SpectralPassOptions;
  /**
   * Keep the per-frame data a room draws (mel spectrogram, descriptor curves,
   * onset envelope, chromagram). Default `true`; pass `false` when only the
   * evidence record is needed.
   */
  keepFrames?: boolean;
  /** Called when a stage starts, so a caller can say what is being measured. */
  onStage?: (stage: AudioAnalysisStage) => void;
}

/** Per-frame data of one analysed run, ready to draw. */
export interface AudioRunFrames {
  startSeconds: number;
  durationSeconds: number;
  mel: MelSpectrogram;
  descriptors: SpectralDescriptorFrames;
  onsetEnvelope: Float32Array;
}

export interface AudioAnalysisFrames {
  runs: AudioRunFrames[];
  /** `frameCount` rows of 12 pitch classes (C…B) over all runs, not normalised. */
  chromagram: Float32Array;
  chromagramRuns: KeyRun[];
  /** K-weighted energy of every 100 ms step, one entry per run (see `shortTermCurve`). */
  loudnessSteps: LoudnessSteps[];
}

export interface AudioAnalysisResult {
  evidence: AudioAnalysisEvidenceV1;
  /** `null` when `keepFrames` is `false`. */
  frames: AudioAnalysisFrames | null;
}

function validateInput(input: AudioAnalysisInput): 1 | 2 {
  const { sampleRate, segments } = input;
  if (!Number.isFinite(sampleRate) || sampleRate < MIN_SAMPLE_RATE || sampleRate > MAX_SAMPLE_RATE) {
    throw new AudioInputError(
      'invalid-sample-rate',
      `sampleRate must lie between ${MIN_SAMPLE_RATE} and ${MAX_SAMPLE_RATE} Hz, received ${sampleRate}`,
    );
  }
  if (!Array.isArray(segments) || segments.length === 0) {
    throw new AudioInputError('invalid-segment', 'at least one segment is required');
  }
  const channelCount = segments[0].channels.length;
  if (channelCount !== 1 && channelCount !== 2) {
    throw new AudioInputError('invalid-channels', `one or two channels are supported, received ${channelCount}`);
  }
  let previousEnd = 0;
  for (const segment of segments) {
    if (segment.channels.length !== channelCount) {
      throw new AudioInputError('invalid-channels', 'every segment must have the same number of channels');
    }
    const length = segment.channels[0].length;
    if (length === 0 || segment.channels.some((channel) => channel.length !== length)) {
      throw new AudioInputError('invalid-segment', 'channels of a segment must be equally long and not empty');
    }
    if (!Number.isFinite(segment.startSeconds) || segment.startSeconds < 0) {
      throw new AudioInputError('invalid-segment', `segment start must be zero or positive, received ${segment.startSeconds}`);
    }
    if (segment.startSeconds < previousEnd - 1 / sampleRate) {
      throw new AudioInputError('invalid-segment', 'segments must be in order and must not overlap');
    }
    previousEnd = segment.startSeconds + length / sampleRate;
  }
  const duration = input.sourceDurationSeconds;
  if (duration !== undefined && (!Number.isFinite(duration) || duration < previousEnd - 0.01)) {
    throw new AudioInputError('invalid-segment', 'sourceDurationSeconds is shorter than the segments supplied');
  }
  return channelCount;
}

function describeCoverage(input: AudioAnalysisInput, analyzedSeconds: number): AudioCoverage {
  const segments = input.segments.map((segment) => ({
    startSeconds: segment.startSeconds,
    endSeconds: segment.startSeconds + segment.channels[0].length / input.sampleRate,
  }));
  const duration = input.sourceDurationSeconds;
  if (duration === undefined) {
    // Without a source length a single run is taken to be the whole source.
    return { mode: segments.length > 1 ? 'segments' : 'full', share: null, segments };
  }
  const share = duration > 0 ? Math.min(1, analyzedSeconds / duration) : 1;
  if (segments.length > 1) return { mode: 'segments', share, segments };
  const complete = duration - analyzedSeconds <= Math.max(0.05, duration * 0.005);
  return { mode: complete ? 'full' : 'window', share: complete ? 1 : share, segments };
}

/** Analyses decoded audio and returns the evidence record plus the data to draw. */
export function analyzeAudio(input: AudioAnalysisInput, options: AnalyzeAudioOptions = {}): AudioAnalysisResult {
  const channelCount = validateInput(input);
  const { sampleRate, segments } = input;
  const keepFrames = options.keepFrames ?? true;

  let analyzedSamples = 0;
  for (const segment of segments) analyzedSamples += segment.channels[0].length;
  const analyzedSeconds = analyzedSamples / sampleRate;
  const coverage = describeCoverage(input, analyzedSeconds);
  const partial = coverage.mode !== 'full';

  const unavailable = (algorithm: AudioAlgorithmId, unit: AudioUnit, reason: AudioUnavailableReason) =>
    ({ kind: 'unavailable', algorithm, unit, value: null, reason }) as const;
  /** A value computed from every analysed sample: measured, or an extrapolation when coverage is partial. */
  const reading = <T>(algorithm: AudioAlgorithmId, unit: AudioUnit, value: T): EvidenceValue<T> =>
    partial
      ? {
          kind: 'estimated',
          algorithm,
          unit,
          value,
          confidence: coverage.share,
          confidenceBasis: coverage.share === null ? 'none' : 'coverage-share',
        }
      : { kind: 'measured', algorithm, unit, value };

  // Pass 1: meters that read the channels as they are.
  let samplePeak = 0;
  let truePeak = 0;
  const loudnessRuns: LoudnessSteps[] = [];
  const stereoAccumulator = createStereoAccumulator(sampleRate);
  for (const segment of segments) {
    options.onStage?.('peaks');
    for (const channel of segment.channels) {
      const peaks = measureChannelPeaks(channel, truePeak);
      if (peaks.samplePeak > samplePeak) samplePeak = peaks.samplePeak;
      if (peaks.truePeak > truePeak) truePeak = peaks.truePeak;
    }
    options.onStage?.('loudness');
    loudnessRuns.push(measureLoudnessSteps(segment.channels, sampleRate));
    options.onStage?.('stereo');
    if (channelCount === 2) accumulateStereo(stereoAccumulator, segment.channels[0], segment.channels[1]);
  }
  const silent = !(samplePeak > 0);
  const stereoMeasurement = channelCount === 2 ? finishStereo(stereoAccumulator) : null;

  // The mono signal behind tempo, key and timbre. When the two channels cancel
  // each other, their sum is empty, so the left channel is read instead.
  let analysisMix: AnalysisMix = channelCount === 2 ? 'mid' : 'mono';
  if (
    stereoMeasurement &&
    stereoMeasurement.midEnergyDb !== null &&
    stereoMeasurement.sideEnergyDb !== null &&
    stereoMeasurement.midEnergyDb < stereoMeasurement.sideEnergyDb - 20
  ) {
    analysisMix = 'left';
  }

  // Pass 2: spectral work on the analysis mix.
  const keyAccumulator = createKeyAccumulator(options.key);
  const runFrames: AudioRunFrames[] = [];
  const onsetRuns: OnsetRun[] = [];
  const centroidSeries: Float32Array[] = [];
  const rolloffSeries: Float32Array[] = [];
  const flatnessSeries: Float32Array[] = [];
  const fluxSeries: Float32Array[] = [];
  let spectralFrameSize = 0;
  let spectralHopSize = 0;
  let melBands = 0;
  for (const segment of segments) {
    const source = mixSource(segment.channels, analysisMix);
    options.onStage?.('rhythm');
    const pass = runSpectralPass(source, sampleRate, options.spectral);
    spectralFrameSize = pass.layout.frameSize;
    spectralHopSize = pass.layout.hopSize;
    melBands = pass.mel.bandCount;
    const envelope = onsetEnvelope(pass.mel);
    onsetRuns.push({ startSeconds: segment.startSeconds, framesPerSecond: pass.mel.framesPerSecond, envelope });
    centroidSeries.push(pass.descriptors.centroidHz);
    rolloffSeries.push(pass.descriptors.rolloffHz);
    flatnessSeries.push(pass.descriptors.flatness);
    fluxSeries.push(pass.descriptors.flux);
    options.onStage?.('key');
    accumulateKey(keyAccumulator, source, sampleRate, segment.startSeconds);
    if (keepFrames) {
      runFrames.push({
        startSeconds: segment.startSeconds,
        durationSeconds: segment.channels[0].length / sampleRate,
        mel: pass.mel,
        descriptors: pass.descriptors,
        onsetEnvelope: envelope,
      });
    }
  }

  // Loudness.
  const loudness = loudnessFromSteps(loudnessRuns);
  const quiet = (blocks: number): AudioUnavailableReason => (silent ? 'silence' : blocks === 0 ? 'too-short' : 'silence');
  const integrated: EvidenceValue =
    loudness.integratedLufs === null
      ? unavailable('loudness', 'LUFS', quiet(loudness.momentaryBlocks))
      : reading('loudness', 'LUFS', loudness.integratedLufs);
  const range: EvidenceValue =
    loudness.rangeLu === null
      ? unavailable('loudness', 'LU', quiet(loudness.shortTermBlocks))
      : reading('loudness', 'LU', loudness.rangeLu);
  const momentaryMax: EvidenceValue =
    loudness.momentaryMaxLufs === null
      ? unavailable('loudness', 'LUFS', quiet(loudness.momentaryBlocks))
      : reading('loudness', 'LUFS', loudness.momentaryMaxLufs);
  const shortTermMax: EvidenceValue =
    loudness.shortTermMaxLufs === null
      ? unavailable('loudness', 'LUFS', quiet(loudness.shortTermBlocks))
      : reading('loudness', 'LUFS', loudness.shortTermMaxLufs);
  const samplePeakValue: EvidenceValue = silent
    ? unavailable('true-peak', 'dBFS', 'silence')
    : reading('true-peak', 'dBFS', amplitudeToDb(samplePeak));
  const truePeakValue: EvidenceValue = silent
    ? unavailable('true-peak', 'dBTP', 'silence')
    : reading('true-peak', 'dBTP', amplitudeToDb(truePeak));
  const peakToLoudnessRatio: EvidenceValue =
    silent || loudness.integratedLufs === null
      ? unavailable('loudness', 'dB', 'depends-on-unavailable-value')
      : reading('loudness', 'dB', amplitudeToDb(truePeak) - loudness.integratedLufs);

  // Tempo and beat grid.
  const tempoEstimate = silent
    ? { ...estimateTempo([], options.tempo), state: 'silence' as const }
    : estimateTempo(onsetRuns, options.tempo);
  let bpm: EvidenceValue;
  let beatGrid: EvidenceValue<BeatGridValue>;
  if (tempoEstimate.state !== 'ok' || tempoEstimate.bpm === null || tempoEstimate.periodSeconds === null) {
    const reason: AudioUnavailableReason = tempoEstimate.state === 'ok' ? 'no-stable-pulse' : tempoEstimate.state;
    bpm = unavailable('tempo', 'BPM', reason);
    beatGrid = unavailable('beat-grid', 'seconds', 'depends-on-unavailable-value');
  } else {
    let reportedBpm = tempoEstimate.bpm;
    if (onsetRuns.length > 1) {
      beatGrid = unavailable('beat-grid', 'seconds', 'segmented-analysis');
    } else {
      const lead = (ONSET_LEAD_FRAME_SHARE * spectralFrameSize) / sampleRate;
      const fit = fitBeatGrid(onsetRuns[0], tempoEstimate.periodSeconds, lead);
      if (fit) {
        // The grid spans the whole run, so its period is the finer tempo reading.
        reportedBpm = 60 / fit.grid.periodSeconds;
        beatGrid = {
          kind: 'estimated',
          algorithm: 'beat-grid',
          unit: 'seconds',
          value: fit.grid,
          confidence: fit.confidence,
          confidenceBasis: 'heuristic',
        };
      } else {
        beatGrid = unavailable('beat-grid', 'seconds', 'no-stable-pulse');
      }
    }
    bpm = {
      kind: 'estimated',
      algorithm: 'tempo',
      unit: 'BPM',
      value: reportedBpm,
      confidence: tempoEstimate.confidence,
      confidenceBasis: 'calibrated-synthetic',
    };
  }

  // Key and tuning.
  const keyEstimate = finishKey(keyAccumulator);
  let key: EvidenceValue<KeyValue>;
  if (keyEstimate.state === 'ok' && keyEstimate.key) {
    key = {
      kind: 'estimated',
      algorithm: 'key',
      unit: 'key',
      value: keyEstimate.key,
      confidence: keyEstimate.confidence,
      confidenceBasis: 'heuristic',
    };
  } else {
    key = unavailable('key', 'key', silent || keyEstimate.state === 'ok' ? 'silence' : keyEstimate.state);
  }
  let tuning: EvidenceValue;
  if (keyEstimate.tuning && keyEstimate.tonalFrameShare >= MIN_TONAL_FRAME_SHARE) {
    tuning =
      keyEstimate.tuning.concentration >= MIN_TUNING_CONCENTRATION
        ? {
            kind: 'estimated',
            algorithm: 'tuning',
            unit: 'cents',
            value: keyEstimate.tuning.cents,
            confidence: keyEstimate.tuning.concentration,
            confidenceBasis: 'heuristic',
          }
        : unavailable('tuning', 'cents', 'unstable-tuning');
  } else {
    tuning = unavailable('tuning', 'cents', silent || keyEstimate.state === 'silence' ? 'silence' : 'not-tonal');
  }

  // Stereo image.
  const stereoUnavailable = (unit: AudioUnit, reason: AudioUnavailableReason) => unavailable('stereo-image', unit, reason);
  const stereoValue = (unit: AudioUnit, value: number | null, reason: AudioUnavailableReason): EvidenceValue =>
    value === null ? stereoUnavailable(unit, reason) : reading('stereo-image', unit, value);
  let stereo: AudioAnalysisEvidenceV1['stereo'];
  if (!stereoMeasurement) {
    stereo = {
      correlation: stereoUnavailable('correlation', 'mono-source'),
      width: stereoUnavailable('ratio', 'mono-source'),
      midEnergy: stereoUnavailable('dBFS', 'mono-source'),
      sideEnergy: stereoUnavailable('dBFS', 'mono-source'),
      monoFoldDown: stereoUnavailable('dB', 'mono-source'),
      balance: stereoUnavailable('dB', 'mono-source'),
      negativeCorrelationShare: stereoUnavailable('ratio', 'mono-source'),
      monoCompatibility: stereoUnavailable('category', 'mono-source'),
    };
  } else {
    const reason: AudioUnavailableReason = stereoMeasurement.state === 'silent-channel' ? 'silent-channel' : 'silence';
    let monoCompatibility: EvidenceValue<MonoCompatibilityRating>;
    if (stereoMeasurement.correlation === null) {
      monoCompatibility = stereoUnavailable('category', reason);
    } else {
      monoCompatibility = {
        kind: 'estimated',
        algorithm: 'stereo-image',
        unit: 'category',
        value: rateMonoCompatibility(stereoMeasurement.correlation, stereoMeasurement.negativeCorrelationShare),
        confidence: null,
        confidenceBasis: 'none',
      };
    }
    stereo = {
      correlation: stereoValue('correlation', stereoMeasurement.correlation, reason),
      width: stereoValue('ratio', stereoMeasurement.width, reason),
      midEnergy: stereoValue('dBFS', stereoMeasurement.midEnergyDb, reason),
      sideEnergy: stereoValue('dBFS', stereoMeasurement.sideEnergyDb, reason),
      monoFoldDown: stereoValue('dB', stereoMeasurement.monoFoldDownDb, reason),
      balance: stereoValue('dB', stereoMeasurement.balanceDb, reason),
      negativeCorrelationShare: stereoValue('ratio', stereoMeasurement.negativeCorrelationShare, 'silence'),
      monoCompatibility,
    };
  }

  // Timbre: medians over audible frames.
  const timbreValue = (unit: AudioUnit, series: Float32Array[]): EvidenceValue => {
    const summary = summarizeSeries(series);
    return summary === null
      ? unavailable('spectral-descriptors', unit, silent ? 'silence' : 'too-short')
      : reading('spectral-descriptors', unit, summary.median);
  };
  const timbre = {
    centroid: timbreValue('Hz', centroidSeries),
    rolloff: timbreValue('Hz', rolloffSeries),
    flatness: timbreValue('ratio', flatnessSeries),
    flux: timbreValue('ratio', fluxSeries),
  };

  // Limitations.
  const coverageLimits: AudioLimitation[] = [];
  if (partial) coverageLimits.push('partial-coverage');
  if (coverage.mode === 'segments') coverageLimits.push('segment-sampling');
  const mixLimits: AudioLimitation[] = analysisMix === 'left' ? ['analysis-from-single-channel'] : [];
  const loudnessLimits: AudioLimitation[] = ['no-surround-weighting', ...coverageLimits];
  if (channelCount === 1) loudnessLimits.push('mono-measured-as-single-channel');
  if (analyzedSeconds < SHORT_PROGRAMME_SECONDS) loudnessLimits.push('loudness-range-short-programme');

  const tempoOptions = { ...TEMPO_DEFAULTS, ...options.tempo };
  const keyLayout = keyAnalysisLayout(sampleRate);
  const keyOptions = keyAccumulator.options;
  const describe = (
    id: AudioAlgorithmId,
    name: string,
    reference: string,
    parameters: AudioAlgorithmDescriptor['parameters'],
    limitations: AudioLimitation[],
    version = '1.0.0',
  ): AudioAlgorithmDescriptor => ({ id, name, version, reference, parameters, limitations });

  const algorithms: Record<AudioAlgorithmId, AudioAlgorithmDescriptor> = {
    loudness: describe(
      'loudness',
      'K-weighted gated loudness',
      'ITU-R BS.1770-4; EBU R 128; EBU Tech 3342 (loudness range)',
      {
        kWeighting: 'shelf and high-pass biquads derived per sample rate',
        blockSeconds: 0.4,
        blockOverlap: 0.75,
        shortTermSeconds: 3,
        absoluteGateLufs: ABSOLUTE_GATE_LUFS,
        relativeGateLu: RELATIVE_GATE_LU,
        rangeRelativeGateLu: RANGE_RELATIVE_GATE_LU,
        rangePercentiles: '10-95',
        channelWeights: 'left 1, right 1, mono 1',
      },
      loudnessLimits,
    ),
    'true-peak': describe(
      'true-peak',
      'Oversampled true peak',
      'ITU-R BS.1770-4 Annex 2 (method); interpolation filter designed for this engine',
      {
        oversampling: TRUE_PEAK_OVERSAMPLING,
        tapsPerPhase: TRUE_PEAK_TAPS_PER_PHASE,
        window: 'kaiser',
        kaiserBeta: TRUE_PEAK_KAISER_BETA,
      },
      ['true-peak-own-interpolator', ...coverageLimits],
    ),
    tempo: describe(
      'tempo',
      'Spectral-flux autocorrelation tempo',
      'Onset-envelope autocorrelation with a comb over period multiples and accent-based octave resolution',
      {
        frameSize: spectralFrameSize,
        hopSize: spectralHopSize,
        melBands,
        compression: ONSET_COMPRESSION,
        minBpm: tempoOptions.minBpm,
        maxBpm: tempoOptions.maxBpm,
        preferredBpm: tempoOptions.preferredBpm,
        preferenceOctaves: tempoOptions.preferenceOctaves,
        combMultiples: COMB_MULTIPLES,
        minPulseClarity: MIN_PULSE_CLARITY,
        minAttackStrength: MIN_ATTACK_STRENGTH,
        slowRiseSeconds: SLOW_RISE_SECONDS,
        minSeconds: MIN_TEMPO_SECONDS,
      },
      ['constant-tempo-assumed', 'octave-ambiguity-possible', 'tempo-calibrated-on-synthetic-signals', ...mixLimits, ...coverageLimits],
      '1.1.0',
    ),
    'beat-grid': describe(
      'beat-grid',
      'Constant-tempo beat grid',
      'Onset envelope folded at periods around the tempo estimate',
      {
        searchSpan: GRID_SEARCH_SPAN,
        minAlignment: MIN_GRID_ALIGNMENT,
        minHitShare: MIN_GRID_HIT_SHARE,
        onsetLeadFrameShare: ONSET_LEAD_FRAME_SHARE,
        frameSeconds: spectralHopSize / sampleRate,
      },
      ['constant-tempo-assumed', 'beat-grid-frame-resolution', ...mixLimits, ...coverageLimits],
    ),
    key: describe(
      'key',
      'Chroma key-profile correlation',
      'Krumhansl-Schmuckler key finding on a tuned log-frequency chroma of spectral peaks',
      {
        profile: keyOptions.profile,
        minConfidence: keyOptions.minConfidence,
        analysisSampleRate: keyLayout.sampleRate,
        frameSize: keyLayout.frameSize,
        hopSize: keyLayout.hopSize,
        lowestMidi: KEY_LOWEST_MIDI,
        octaves: KEY_OCTAVES,
        peakProminenceDb: PEAK_PROMINENCE_DB,
        tonalEnergyShare: TONAL_ENERGY_SHARE,
        minTonalFrameShare: MIN_TONAL_FRAME_SHARE,
        chromaWindowSemitones: CHROMA_WINDOW_SEMITONES,
        harmonicDiscount: HARMONIC_DISCOUNT,
      },
      ['key-single-global-estimate', 'key-confidence-heuristic', 'key-western-major-minor-only', ...mixLimits, ...coverageLimits],
    ),
    tuning: describe(
      'tuning',
      'Circular-mean tuning offset',
      'Amplitude-weighted circular mean of peak deviations from the equal-tempered grid (A4 = 440 Hz)',
      { referenceHz: 440, minConcentration: MIN_TUNING_CONCENTRATION },
      [...mixLimits, ...coverageLimits],
    ),
    'stereo-image': describe(
      'stereo-image',
      'Mid/side energy and inter-channel correlation',
      'Zero-lag normalised cross-correlation; mid = (L + R) / 2, side = (L - R) / 2',
      {
        windowSeconds: 0.4,
        stepSeconds: 0.1,
        floorDb: STEREO_FLOOR_DB,
        cancellingWindowCorrelation: CANCELLING_WINDOW_CORRELATION,
        compatibleCorrelation: MONO_COMPATIBLE_CORRELATION,
        riskCorrelation: MONO_RISK_CORRELATION,
        cautionNegativeShare: MONO_CAUTION_NEGATIVE_SHARE,
        riskNegativeShare: MONO_RISK_NEGATIVE_SHARE,
      },
      ['stereo-rating-thresholds-conventional', ...coverageLimits],
      '1.1.0',
    ),
    'spectral-descriptors': describe(
      'spectral-descriptors',
      'Spectral centroid, roll-off, flatness and flux',
      'Textbook definitions on Hann-windowed magnitude frames; medians over audible frames',
      {
        frameSize: spectralFrameSize,
        hopSize: spectralHopSize,
        window: 'hann',
        rolloffShare: options.spectral?.rolloffShare ?? 0.85,
        statistic: 'median',
        silenceGateDbfs: -70,
      },
      ['descriptors-on-mono-mix', ...mixLimits, ...coverageLimits],
    ),
    'mel-spectrogram': describe(
      'mel-spectrogram',
      'Mel band power spectrogram',
      'Triangular filters evenly spaced on the HTK mel scale',
      { frameSize: spectralFrameSize, hopSize: spectralHopSize, bands: melBands, scale: 'htk' },
      ['descriptors-on-mono-mix', ...mixLimits],
    ),
  };

  const evidence: AudioAnalysisEvidenceV1 = {
    schema: AUDIO_ANALYSIS_SCHEMA,
    engine: { ...AUDIO_ENGINE },
    provenance: { input: 'decoded-pcm', computation: 'on-device', network: 'none', deterministic: true },
    source: {
      sampleRate,
      channelCount,
      durationSeconds: input.sourceDurationSeconds ?? null,
      analyzedSeconds,
      coverage,
      analysisMix,
    },
    loudness: { integrated, range, momentaryMax, shortTermMax, samplePeak: samplePeakValue, truePeak: truePeakValue, peakToLoudnessRatio },
    tempo: {
      bpm,
      alternatives: bpm.kind === 'unavailable' ? [] : tempoEstimate.alternatives,
      pulseClarity: bpm.kind === 'unavailable' ? null : tempoEstimate.pulseClarity,
      beatGrid,
    },
    key: {
      key,
      tuning,
      candidates: keyEstimate.state === 'ok' || keyEstimate.state === 'ambiguous-key' ? keyEstimate.candidates : [],
      chroma: keyEstimate.tonalFrameShare >= MIN_TONAL_FRAME_SHARE ? keyEstimate.chroma : null,
      tonalFrameShare: keyEstimate.tonalFrameShare,
    },
    stereo,
    timbre,
    algorithms,
    limitations: [...coverageLimits, ...mixLimits],
  };

  return {
    evidence,
    frames: keepFrames
      ? { runs: runFrames, chromagram: keyEstimate.chromagram, chromagramRuns: keyEstimate.runs, loudnessSteps: loudnessRuns }
      : null,
  };
}

/** Buffers of a result that can be transferred out of a worker instead of copied. */
export function transferableBuffers(result: AudioAnalysisResult): ArrayBufferLike[] {
  if (!result.frames) return [];
  const buffers = new Set<ArrayBufferLike>();
  for (const run of result.frames.runs) {
    buffers.add(run.mel.data.buffer);
    buffers.add(run.mel.centerHz.buffer);
    buffers.add(run.onsetEnvelope.buffer);
    for (const series of Object.values(run.descriptors)) buffers.add(series.buffer);
  }
  buffers.add(result.frames.chromagram.buffer);
  for (const run of result.frames.loudnessSteps) buffers.add(run.energies.buffer);
  return [...buffers];
}
