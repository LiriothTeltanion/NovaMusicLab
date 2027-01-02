/// <reference types="vite/client" />

/**
 * Listens to one track away from the main thread, then closes. Nothing here
 * can reach the network: it receives samples or a local file, and answers
 * with numbers and the bytes of a picture.
 */
import {
  decodeWavFrames,
  encodeWav,
  foldToStereo,
  listenToTrack,
  listeningBuffers,
  readWavFormat,
  type ByteReader,
} from '../engines/audio';
import { renderDemoTrack } from '../engines/audio/demoTrack';
import {
  MIN_LISTENING_SECONDS,
  type ListeningFailure,
  type ListeningRequest,
  type ListeningResponse,
  type ListeningWork,
} from '../engines/audio/protocol';

interface ListeningWorkerScope {
  postMessage(message: ListeningResponse, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<ListeningRequest>) => void): void;
}

const workerScope = self as unknown as ListeningWorkerScope;
const BLOCK_BYTES = 4 * 1024 * 1024;
const DEMO_SAMPLE_RATE = 44_100;

class ListeningStop extends Error {
  failure: ListeningFailure;
  seconds: number | null;
  limitSeconds: number | null;

  constructor(failure: ListeningFailure, seconds: number | null = null, limitSeconds: number | null = null) {
    super(failure);
    this.failure = failure;
    this.seconds = seconds;
    this.limitSeconds = limitSeconds;
  }
}

function report(work: ListeningWork, share: number): void {
  workerScope.postMessage({ type: 'progress', work, share });
}

async function decodeWav(file: Blob, maxDecodedBytes: number): Promise<{ sampleRate: number; channels: Float32Array[] }> {
  const read: ByteReader = async (start, length) => new Uint8Array(await file.slice(start, start + length).arrayBuffer());
  const format = await readWavFormat(read, file.size);
  if (!format) throw new ListeningStop('unsupported');
  const seconds = format.frameCount / format.sampleRate;
  const limitSeconds = maxDecodedBytes / (format.sampleRate * format.channelCount * 4);
  if (seconds > limitSeconds) throw new ListeningStop('too-long', seconds, limitSeconds);
  const channels = Array.from({ length: format.channelCount }, () => new Float32Array(format.frameCount));
  const framesPerBlock = Math.floor(BLOCK_BYTES / format.blockAlign);
  for (let frame = 0; frame < format.frameCount; frame += framesPerBlock) {
    const count = Math.min(framesPerBlock, format.frameCount - frame);
    const bytes = await read(format.dataOffset + frame * format.blockAlign, count * format.blockAlign);
    decodeWavFrames(bytes, format, channels, frame);
    report('reading', (frame + count) / format.frameCount);
  }
  return { sampleRate: format.sampleRate, channels };
}

function listen(channels: Float32Array[], sampleRate: number, wav: Uint8Array<ArrayBuffer> | null): void {
  const length = channels[0]?.length ?? 0;
  const seconds = sampleRate > 0 ? length / sampleRate : 0;
  if (seconds < MIN_LISTENING_SECONDS) throw new ListeningStop('too-short', seconds);
  const listening = listenToTrack(foldToStereo(channels), sampleRate, report);
  const { integrated } = listening.evidence.loudness;
  if (integrated.kind === 'unavailable' && integrated.reason === 'silence') throw new ListeningStop('silent', seconds);
  const transfer = listeningBuffers(listening) as ArrayBuffer[];
  if (wav) transfer.push(wav.buffer);
  workerScope.postMessage({ type: 'done', listening, sourceChannels: channels.length, wav }, transfer);
}

async function handle(request: ListeningRequest): Promise<void> {
  if (request.type === 'samples') {
    listen(request.channels, request.sampleRate, null);
  } else if (request.type === 'wav') {
    const { channels, sampleRate } = await decodeWav(request.file, request.maxDecodedBytes);
    listen(channels, sampleRate, null);
  } else {
    const channels = renderDemoTrack(DEMO_SAMPLE_RATE, (share) => report('composing', share));
    listen(channels, DEMO_SAMPLE_RATE, encodeWav(channels, DEMO_SAMPLE_RATE));
  }
}

workerScope.addEventListener('message', (event) => {
  handle(event.data).catch((error: unknown) => {
    const stop = error instanceof ListeningStop ? error : new ListeningStop('failed');
    workerScope.postMessage({ type: 'failed', failure: stop.failure, seconds: stop.seconds, limitSeconds: stop.limitSeconds });
  });
});

export {};
