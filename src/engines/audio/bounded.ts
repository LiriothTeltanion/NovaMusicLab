/**
 * Bounded-memory helpers.
 *
 * Decoded audio is the expensive part: four minutes of 44.1 kHz stereo take
 * about 85 MB as 32-bit floats, and a two-hour file would take more than
 * 2.5 GB. A caller therefore decides *before decoding* how much to read:
 *
 * - `planAnalysis` turns a source length into the runs to decode, either one
 *   centred window or evenly spaced segments, never more than
 *   `maxAnalyzedSeconds` in total;
 * - `estimateAnalysisBytes` says what a plan costs in memory;
 * - `planWithinMemory` shrinks the plan until it fits a budget;
 * - `sliceAnalysisInput` builds the engine input from audio that is already
 *   decoded, as views on the same memory (no copy).
 *
 * The engine itself never copies the input: it reads the channels in place
 * and keeps only small per-frame summaries.
 */
import { AudioInputError } from './errors';
import { keyAnalysisLayout } from './key';
import { DEFAULT_MEL_BANDS } from './spectralPass';
import { defaultFrameSize } from './stft';
import type { AudioAnalysisInput, AudioCoverageMode } from './types';

export const DEFAULT_MAX_ANALYZED_SECONDS = 600;
export const DEFAULT_SEGMENT_SECONDS = 30;
/** Shortest run worth analysing: enough for loudness range and a slow tempo. */
export const MIN_SEGMENT_SECONDS = 20;

export type AnalysisStrategy = 'segments' | 'window';

export interface AnalysisPlanOptions {
  /** Upper bound on the audio analysed, in seconds. Default 600 (ten minutes). */
  maxAnalyzedSeconds?: number;
  /** How to shorten a longer source. Default `segments`. */
  strategy?: AnalysisStrategy;
  /** Target length of each sampled segment. Default 30 s. */
  segmentSeconds?: number;
}

export interface PlannedRun {
  startSeconds: number;
  durationSeconds: number;
}

export interface AnalysisPlan {
  mode: AudioCoverageMode;
  sourceDurationSeconds: number;
  runs: PlannedRun[];
  analyzedSeconds: number;
  /** Analysed share of the source in [0, 1]. */
  share: number;
}

/** Decides which parts of a source of known length to decode and analyse. */
export function planAnalysis(sourceDurationSeconds: number, options: AnalysisPlanOptions = {}): AnalysisPlan {
  if (!(sourceDurationSeconds > 0) || !Number.isFinite(sourceDurationSeconds)) {
    throw new AudioInputError('invalid-option', `source duration must be positive, received ${sourceDurationSeconds}`);
  }
  const limit = options.maxAnalyzedSeconds ?? DEFAULT_MAX_ANALYZED_SECONDS;
  if (!(limit > 0)) {
    throw new AudioInputError('invalid-option', `maxAnalyzedSeconds must be positive, received ${limit}`);
  }
  if (sourceDurationSeconds <= limit) {
    return {
      mode: 'full',
      sourceDurationSeconds,
      runs: [{ startSeconds: 0, durationSeconds: sourceDurationSeconds }],
      analyzedSeconds: sourceDurationSeconds,
      share: 1,
    };
  }
  const strategy = options.strategy ?? 'segments';
  const target = Math.max(MIN_SEGMENT_SECONDS, options.segmentSeconds ?? DEFAULT_SEGMENT_SECONDS);
  const count = Math.floor(limit / target);
  if (strategy === 'window' || count < 2) {
    return {
      mode: 'window',
      sourceDurationSeconds,
      runs: [{ startSeconds: (sourceDurationSeconds - limit) / 2, durationSeconds: limit }],
      analyzedSeconds: limit,
      share: limit / sourceDurationSeconds,
    };
  }
  // Evenly spaced, first run at the start and last run at the end.
  const length = limit / count;
  const stride = (sourceDurationSeconds - length) / (count - 1);
  const runs: PlannedRun[] = [];
  for (let index = 0; index < count; index += 1) runs.push({ startSeconds: index * stride, durationSeconds: length });
  return { mode: 'segments', sourceDurationSeconds, runs, analyzedSeconds: limit, share: limit / sourceDurationSeconds };
}

export interface AnalysisMemoryEstimate {
  /** Decoded input the caller holds: seconds x rate x channels x 4 bytes. */
  inputBytes: number;
  /** Largest working set the engine adds while it runs. */
  workingBytes: number;
  totalBytes: number;
}

/** Memory needed to analyse `analyzedSeconds` of audio in one go. */
export function estimateAnalysisBytes(
  analyzedSeconds: number,
  sampleRate: number,
  channelCount: number,
  melBands = DEFAULT_MEL_BANDS,
): AnalysisMemoryEstimate {
  const samples = analyzedSeconds * sampleRate;
  const inputBytes = Math.ceil(samples * channelCount * 4);
  const frameSize = defaultFrameSize(sampleRate);
  const frames = samples / (frameSize >> 2);
  // Mel spectrogram, five descriptor series and the onset envelope, all Float32.
  const spectralBytes = frames * (melBands + 6) * 4;
  const key = keyAnalysisLayout(sampleRate);
  // Decimated mix plus the chromagram.
  const keyBytes = (samples / key.factor) * 4 + (samples / key.factor / key.hopSize) * 12 * 4;
  // Per-block peak table and the 100 ms loudness and stereo steps.
  const meterBytes = (samples / 256) * 4 + analyzedSeconds * 10 * 8 * 4;
  const workingBytes = Math.ceil(spectralBytes + keyBytes + meterBytes);
  return { inputBytes, workingBytes, totalBytes: inputBytes + workingBytes };
}

/**
 * The longest plan that fits `memoryBudgetBytes`. Returns `null` when not even
 * one minimal run fits, so the caller can say so instead of trying.
 */
export function planWithinMemory(
  sourceDurationSeconds: number,
  sampleRate: number,
  channelCount: number,
  memoryBudgetBytes: number,
  options: AnalysisPlanOptions = {},
): AnalysisPlan | null {
  const perSecond = estimateAnalysisBytes(1, sampleRate, channelCount).totalBytes;
  const affordable = Math.floor(memoryBudgetBytes / perSecond);
  if (affordable < Math.min(MIN_SEGMENT_SECONDS, sourceDurationSeconds)) return null;
  const limit = Math.min(options.maxAnalyzedSeconds ?? DEFAULT_MAX_ANALYZED_SECONDS, affordable);
  return planAnalysis(sourceDurationSeconds, { ...options, maxAnalyzedSeconds: limit });
}

/**
 * Engine input for a plan, cut from audio that is already decoded. The runs
 * are `subarray` views: nothing is copied.
 */
export function sliceAnalysisInput(channels: Float32Array[], sampleRate: number, plan: AnalysisPlan): AudioAnalysisInput {
  const length = channels.length > 0 ? channels[0].length : 0;
  const segments = plan.runs.map((run) => {
    const start = Math.min(length, Math.max(0, Math.round(run.startSeconds * sampleRate)));
    const end = Math.min(length, start + Math.round(run.durationSeconds * sampleRate));
    return { startSeconds: start / sampleRate, channels: channels.map((channel) => channel.subarray(start, end)) };
  });
  return { sampleRate, segments, sourceDurationSeconds: length / sampleRate };
}

/** The common case: one decoded buffer, at most `maxAnalyzedSeconds` of it analysed. */
export function boundedAnalysisInput(
  channels: Float32Array[],
  sampleRate: number,
  options: AnalysisPlanOptions = {},
): AudioAnalysisInput {
  const length = channels.length > 0 ? channels[0].length : 0;
  if (length === 0 || !(sampleRate > 0)) {
    return { sampleRate, segments: [{ startSeconds: 0, channels }] };
  }
  return sliceAnalysisInput(channels, sampleRate, planAnalysis(length / sampleRate, options));
}
