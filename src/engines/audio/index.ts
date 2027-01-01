/**
 * Audio analysis engine: spectra, loudness, tempo, key and stereo image from
 * decoded samples. Pure, deterministic and offline. See `types.ts` for the
 * contracts and `analyze.ts` for the entry point.
 */
export { AudioInputError, type AudioInputErrorCode } from './errors';
export {
  analyzeAudio,
  transferableBuffers,
  MAX_SAMPLE_RATE,
  MIN_SAMPLE_RATE,
  type AnalyzeAudioOptions,
  type AudioAnalysisFrames,
  type AudioAnalysisResult,
  type AudioAnalysisStage,
  type AudioRunFrames,
} from './analyze';
export {
  boundedAnalysisInput,
  estimateAnalysisBytes,
  planAnalysis,
  planWithinMemory,
  sliceAnalysisInput,
  DEFAULT_MAX_ANALYZED_SECONDS,
  DEFAULT_SEGMENT_SECONDS,
  type AnalysisMemoryEstimate,
  type AnalysisPlan,
  type AnalysisPlanOptions,
  type AnalysisStrategy,
  type PlannedRun,
} from './bounded';
export {
  averageMelPower,
  compareToReference,
  spectralShares,
  SPECTRAL_REGIONS,
  type ComparedValue,
  type ComparisonBasis,
  type ReferenceComparison,
  type SpectralRegionDifference,
  type SpectralRegionId,
  type SpectralRegionShare,
} from './compare';
export { identifyContainer, type AudioContainer, type AudioContainerKind } from './container';
export { foldToStereo, listenToTrack, listeningBuffers, type ListeningStage, type TrackListening } from './listening';
export {
  cutGroove,
  drawTrackPicture,
  stereoScope,
  waveformOutline,
  type GrooveTrace,
  type StereoScope,
  type TrackPicture,
  type WaveformOutline,
} from './picture';
export { decodeWavFrames, encodeWav, readWavFormat, type ByteReader, type WavFormat } from './wav';
export { createFft, hannWindow, type Fft } from './fft';
export { computeStft, forEachStftFrame, defaultFrameSize, type Stft, type StftLayout, type StftOptions } from './stft';
export { createMelFilterBank, hzToMel, melToHz, powerToDb, type MelFilterBank, type MelSpectrogram } from './mel';
export {
  spectralCentroid,
  spectralFlatness,
  spectralFlux,
  spectralRolloff,
  summarizeSeries,
  type DescriptorSummary,
} from './descriptors';
export { runSpectralPass, type SpectralDescriptorFrames, type SpectralPassOptions, type SpectralPassResult } from './spectralPass';
export {
  kWeightingCoefficients,
  kWeightingGainDb,
  measureLoudness,
  shortTermCurve,
  type LoudnessCurve,
  type LoudnessMeasurement,
} from './loudness';
export { measureChannelPeaks, measurePeaks, type PeakMeasurement } from './truePeak';
export {
  estimateTempo,
  fitBeatGrid,
  measureAttacks,
  onsetEnvelope,
  type AttackReading,
  type OnsetRun,
  type TempoEstimate,
  type TempoOptions,
} from './tempo';
export { estimateKey, rankKeys, KEY_PROFILES, PITCH_CLASSES, type KeyEstimate, type KeyOptions, type KeyProfileName } from './key';
export { measureStereo, rateMonoCompatibility, type StereoMeasurement } from './stereo';
export { mixSource, type MixSource, type SignalSource } from './signal';
export { AUDIO_ANALYSIS_SCHEMA, AUDIO_ENGINE } from './types';
export type * from './types';
