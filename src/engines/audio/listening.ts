/**
 * Everything one pass over a decoded track has to produce for the room: the
 * evidence record, the picture and the curves. Pure, so it runs the same in a
 * worker and in a test.
 */
import { analyzeAudio, transferableBuffers, type AudioAnalysisFrames, type AudioAnalysisStage } from './analyze';
import { spectralShares, type SpectralRegionShare } from './compare';
import { shortTermCurve, type LoudnessCurve } from './loudness';
import {
  cutGroove,
  drawTrackPicture,
  stereoScope,
  waveformOutline,
  type GrooveTrace,
  type StereoScope,
  type TrackPicture,
  type WaveformOutline,
} from './picture';
import type { AudioAnalysisEvidenceV1 } from './types';

export type ListeningStage = AudioAnalysisStage | 'picture';

export interface TrackListening {
  evidence: AudioAnalysisEvidenceV1;
  frames: AudioAnalysisFrames;
  picture: TrackPicture;
  groove: GrooveTrace;
  outline: WaveformOutline;
  /** `null` for a single channel. */
  scope: StereoScope | null;
  /** Short-term loudness over time; `null` under three seconds. */
  loudnessCurve: LoudnessCurve | null;
  balance: SpectralRegionShare[] | null;
}

/** Share of the whole job done when a stage starts, from timings of finished songs. */
const STAGE_START: Record<ListeningStage, number> = {
  peaks: 0,
  loudness: 0.16,
  stereo: 0.28,
  rhythm: 0.34,
  key: 0.58,
  picture: 0.72,
};

/**
 * Folds more than two channels to stereo with the usual -3 dB for centre and
 * surrounds. Order is the browser's: L R C, L R SL SR, or L R C LFE SL SR; the
 * low-frequency channel is left out, as BS.1770 does.
 */
export function foldToStereo(channels: Float32Array[]): Float32Array[] {
  if (channels.length <= 2) return channels;
  const center = channels.length === 4 ? [] : [channels[2]];
  const surrounds = channels.length === 4 ? channels.slice(2) : channels.slice(4);
  return [0, 1].map((side) => {
    const out = Float32Array.from(channels[side]);
    const parts = [...center, ...surrounds.filter((_samples, index) => index % 2 === side)];
    for (const samples of parts) {
      for (let index = 0; index < out.length; index += 1) out[index] += Math.SQRT1_2 * samples[index];
    }
    return out;
  });
}

/** Analyses and draws one decoded track of one or two channels. */
export function listenToTrack(
  channels: Float32Array[],
  sampleRate: number,
  onProgress?: (stage: ListeningStage, share: number) => void,
): TrackListening {
  const { evidence, frames } = analyzeAudio(
    { sampleRate, segments: [{ startSeconds: 0, channels }], sourceDurationSeconds: channels[0].length / sampleRate },
    { onStage: (stage) => onProgress?.(stage, STAGE_START[stage]) },
  );
  if (!frames) throw new Error('the analysis kept no frames');
  onProgress?.('picture', STAGE_START.picture);
  const picture = drawTrackPicture(channels, sampleRate, (share) =>
    onProgress?.('picture', STAGE_START.picture + 0.85 * share * (1 - STAGE_START.picture)),
  );
  return {
    evidence,
    frames,
    picture,
    groove: cutGroove(channels, sampleRate),
    outline: waveformOutline(channels),
    scope: stereoScope(channels),
    loudnessCurve: shortTermCurve(frames.loudnessSteps[0], sampleRate),
    balance: spectralShares(frames),
  };
}

/** Buffers to move, not copy, when a listening leaves its worker. */
export function listeningBuffers(listening: TrackListening): ArrayBufferLike[] {
  const { picture, groove, outline, scope, loudnessCurve } = listening;
  const buffers = new Set(transferableBuffers(listening));
  for (const bytes of [picture.levels, groove.low, groove.mid, groove.high, outline.left, outline.right]) buffers.add(bytes.buffer);
  if (scope) buffers.add(scope.density.buffer);
  if (loudnessCurve) buffers.add(loudnessCurve.values.buffer);
  return [...buffers];
}
