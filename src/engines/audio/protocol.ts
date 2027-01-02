/** Messages between the room and the analysis worker. */
import type { ListeningStage, TrackListening } from './listening';

/** Under this nothing can be measured: one 400 ms loudness block does not fit. */
export const MIN_LISTENING_SECONDS = 0.4;

export type ListeningRequest =
  /** A PCM WAV: the worker reads and decodes the file itself. */
  | { type: 'wav'; file: Blob; maxDecodedBytes: number }
  /** Audio the browser already decoded, one array per channel. */
  | { type: 'samples'; sampleRate: number; channels: Float32Array[] }
  /** The piece written in code. */
  | { type: 'demo' };

export type ListeningWork = 'reading' | 'composing' | ListeningStage;

export type ListeningFailure = 'unsupported' | 'too-long' | 'too-short' | 'silent' | 'failed';

export interface ListeningDone {
  type: 'done';
  listening: TrackListening;
  /** Channels in the file, before folding to stereo. */
  sourceChannels: number;
  /** Playable copy, only for audio that did not come from a file. */
  wav: Uint8Array<ArrayBuffer> | null;
}

export type ListeningResponse =
  | { type: 'progress'; work: ListeningWork; share: number }
  | ListeningDone
  /** `seconds` is the length of the file and `limitSeconds` the longest one like it that fits, when that is the problem. */
  | { type: 'failed'; failure: ListeningFailure; seconds: number | null; limitSeconds: number | null };
