/**
 * Takes a local file to the analysis worker and brings the reading back.
 *
 * A PCM WAV goes to the worker as it is. Every other format needs the
 * browser's own decoder, which exists only on the main thread but works in the
 * background; the decoded channels are then moved to the worker, not copied.
 * Before decoding, the length is checked: a 100 MB file can hold two hours of
 * music, which would take gigabytes once decoded.
 */
import { identifyContainer, type AudioContainerKind, type TrackListening } from '../../engines/audio';
import type { ListeningFailure, ListeningRequest, ListeningResponse, ListeningWork } from '../../engines/audio/protocol';

/** Decoded audio the room is willing to hold: about 17 minutes of 44.1 kHz stereo. */
export const MAX_DECODED_BYTES = 360 * 1024 * 1024;
/** The same limit on devices that report 4 GB of memory or less. */
export const SMALL_DEVICE_DECODED_BYTES = 220 * 1024 * 1024;
const FALLBACK_SAMPLE_RATE = 48_000;
const PROBE_TIMEOUT_MS = 8000;

export type ListenWork = 'opening' | 'decoding' | ListeningWork;
export type ListenErrorCode = ListeningFailure | 'protected' | 'no-worker';

export interface ListenProgress {
  work: ListenWork;
  /** Share of the whole job, 0..1. */
  share: number;
}

export interface ListenResult {
  listening: TrackListening;
  container: AudioContainerKind | 'generated';
  sourceChannels: number;
  /** `true` when the browser had to resample because the file does not state its rate. */
  resampled: boolean;
  /** Playable audio of a generated piece; files play from their own preview. */
  wav: Blob | null;
}

export class ListenError extends Error {
  code: ListenErrorCode;
  /** Length of the file, when that is the problem. */
  seconds: number | null;
  /** Longest file of this kind the room can hold, in seconds. */
  limitSeconds: number | null;

  constructor(code: ListenErrorCode, seconds: number | null = null, limitSeconds: number | null = null) {
    super(`audio analysis stopped: ${code}`);
    this.name = 'ListenError';
    this.code = code;
    this.seconds = seconds;
    this.limitSeconds = limitSeconds;
  }
}

/** What the client needs from a worker, so a test can stand in for it. */
export interface ListenWorker {
  postMessage(message: ListeningRequest, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<ListeningResponse>) => void): void;
  addEventListener(type: 'error', listener: (event: ErrorEvent) => void): void;
  terminate(): void;
}

export interface ListenOptions {
  signal?: AbortSignal;
  onProgress?: (progress: ListenProgress) => void;
  workerFactory?: () => ListenWorker;
  decode?: (bytes: ArrayBuffer, sampleRate: number) => Promise<AudioBuffer>;
  probeSeconds?: (file: Blob) => Promise<number | null>;
  maxDecodedBytes?: number;
}

function createWorker(): ListenWorker {
  return new Worker(new URL('../../workers/audioAnalysis.worker.ts', import.meta.url), { type: 'module', name: 'nova-audio-analysis' });
}

function decodedBudget(): number {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return memory !== undefined && memory <= 4 ? SMALL_DEVICE_DECODED_BYTES : MAX_DECODED_BYTES;
}

function abortError(): DOMException {
  return new DOMException('The analysis was cancelled.', 'AbortError');
}

/** Resolves with `job`, or rejects as soon as the signal aborts; the browser's decoder itself cannot be stopped. */
function untilAborted<T>(job: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return job;
  return new Promise<T>((resolve, reject) => {
    const stop = () => reject(abortError());
    if (signal.aborted) {
      stop();
      return;
    }
    signal.addEventListener('abort', stop, { once: true });
    job.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

/** Length of a file from its headers, without decoding it. `null` when the browser does not say. */
export function probeSeconds(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const finish = (seconds: number | null) => {
      window.clearTimeout(timer);
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(seconds);
    };
    const timer = window.setTimeout(() => finish(null), PROBE_TIMEOUT_MS);
    audio.preload = 'metadata';
    audio.addEventListener('loadedmetadata', () => finish(Number.isFinite(audio.duration) ? audio.duration : null), { once: true });
    audio.addEventListener('error', () => finish(null), { once: true });
    audio.src = url;
  });
}

async function decodeInBrowser(bytes: ArrayBuffer, sampleRate: number): Promise<AudioBuffer> {
  let context: OfflineAudioContext;
  try {
    context = new OfflineAudioContext(1, 1, sampleRate);
  } catch {
    context = new OfflineAudioContext(1, 1, FALLBACK_SAMPLE_RATE);
  }
  return context.decodeAudioData(bytes);
}

function ask(
  request: ListeningRequest,
  transfer: Transferable[],
  firstShare: number,
  options: ListenOptions,
): Promise<Extract<ListeningResponse, { type: 'done' }>> {
  const { signal, onProgress, workerFactory = createWorker } = options;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    let worker: ListenWorker;
    try {
      worker = workerFactory();
    } catch {
      reject(new ListenError('no-worker'));
      return;
    }
    const settle = (finish: () => void) => {
      signal?.removeEventListener('abort', stop);
      worker.terminate();
      finish();
    };
    const stop = () => settle(() => reject(abortError()));
    signal?.addEventListener('abort', stop, { once: true });
    worker.addEventListener('message', ({ data }) => {
      if (data.type === 'progress') {
        // Reading or composing takes the first stretch, measuring the rest.
        const preparing = data.work === 'reading' || data.work === 'composing';
        const from = preparing ? 0 : firstShare;
        onProgress?.({ work: data.work, share: from + data.share * ((preparing ? firstShare : 1) - from) });
      } else if (data.type === 'done') settle(() => resolve(data));
      else settle(() => reject(new ListenError(data.failure, data.seconds, data.limitSeconds)));
    });
    worker.addEventListener('error', () => settle(() => reject(new ListenError('failed'))));
    worker.postMessage(request, transfer);
  });
}

/** Listens to a local file. Rejects with `ListenError`, or with an `AbortError` when cancelled. */
export async function listenToFile(file: File, options: ListenOptions = {}): Promise<ListenResult> {
  const { signal, onProgress } = options;
  const budget = options.maxDecodedBytes ?? decodedBudget();
  if (!options.workerFactory && typeof Worker === 'undefined') throw new ListenError('no-worker');
  onProgress?.({ work: 'opening', share: 0 });
  const container = await untilAborted(
    identifyContainer(async (start, length) => new Uint8Array(await file.slice(start, start + length).arrayBuffer()), file.size),
    signal,
  );
  if (container.isProtected) throw new ListenError('protected');

  if (container.kind === 'wav') {
    try {
      const done = await ask({ type: 'wav', file, maxDecodedBytes: budget }, [], 0.3, options);
      return { listening: done.listening, container: 'wav', sourceChannels: done.sourceChannels, resampled: false, wav: null };
    } catch (error) {
      // A compressed WAV: the browser may still know it.
      if (!(error instanceof ListenError) || error.code !== 'unsupported') throw error;
    }
  }

  const sampleRate = container.sampleRate ?? FALLBACK_SAMPLE_RATE;
  const seconds = await untilAborted((options.probeSeconds ?? probeSeconds)(file), signal);
  const limitSeconds = budget / (sampleRate * 2 * 4);
  if (seconds !== null && seconds > limitSeconds) throw new ListenError('too-long', seconds, limitSeconds);

  onProgress?.({ work: 'decoding', share: 0.05 });
  let audio: AudioBuffer;
  try {
    audio = await untilAborted(file.arrayBuffer().then((bytes) => (options.decode ?? decodeInBrowser)(bytes, sampleRate)), signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ListenError('unsupported');
  }
  const channels = Array.from({ length: audio.numberOfChannels }, (_unused, channel) => audio.getChannelData(channel));
  const request: ListeningRequest = { type: 'samples', sampleRate: audio.sampleRate, channels };
  const done = await ask(request, channels.map((samples) => samples.buffer as ArrayBuffer), 0.35, options);
  return {
    listening: done.listening,
    container: container.kind,
    sourceChannels: done.sourceChannels,
    resampled: container.sampleRate === null || audio.sampleRate !== container.sampleRate,
    wav: null,
  };
}

/** Writes the synthetic piece in the worker and listens to it like to any other track. */
export async function listenToDemo(options: ListenOptions = {}): Promise<ListenResult> {
  if (!options.workerFactory && typeof Worker === 'undefined') throw new ListenError('no-worker');
  const done = await ask({ type: 'demo' }, [], 0.45, options);
  return {
    listening: done.listening,
    container: 'generated',
    sourceChannels: done.sourceChannels,
    resampled: false,
    wav: done.wav ? new Blob([done.wav], { type: 'audio/wav' }) : null,
  };
}
