/**
 * Reads PCM WAV files without the browser's decoder.
 *
 * `decodeAudioData` only exists on the main thread and resamples to the rate
 * of its audio context. A WAV needs neither: its samples can be read inside
 * the worker, block by block, at their own rate, which keeps a long file out
 * of the main thread and the true peak untouched by a resampler.
 */
export interface WavFormat {
  sampleRate: number;
  channelCount: number;
  bitsPerSample: 8 | 16 | 24 | 32 | 64;
  encoding: 'integer' | 'float';
  blockAlign: number;
  /** Position of the first sample in the file. */
  dataOffset: number;
  frameCount: number;
}

/** Reads `length` bytes from `start`; may return fewer at the end of the file. */
export type ByteReader = (start: number, length: number) => Promise<Uint8Array>;

const PCM = 1;
const IEEE_FLOAT = 3;
const EXTENSIBLE = 0xfffe;
const MAX_CHUNKS = 64;

export function fourCc(bytes: Uint8Array, offset: number): string {
  let text = '';
  for (let index = 0; index < 4; index += 1) text += String.fromCharCode(bytes[offset + index] ?? 0);
  return text;
}

/**
 * Walks the chunks of a WAV file. Returns `null` when the file is not a WAV or
 * holds an encoding this reader does not know, so the caller can fall back to
 * the browser.
 */
export async function readWavFormat(read: ByteReader, fileSize: number): Promise<WavFormat | null> {
  const head = await read(0, 12);
  if (head.length < 12 || fourCc(head, 0) !== 'RIFF' || fourCc(head, 8) !== 'WAVE') return null;
  let position = 12;
  let format: Omit<WavFormat, 'dataOffset' | 'frameCount'> | null = null;
  for (let chunk = 0; chunk < MAX_CHUNKS && position + 8 <= fileSize; chunk += 1) {
    const header = await read(position, 8);
    if (header.length < 8) return null;
    const id = fourCc(header, 0);
    const size = new DataView(header.buffer, header.byteOffset, 8).getUint32(4, true);
    const body = position + 8;
    if (id === 'fmt ') {
      const bytes = await read(body, Math.min(size, 40));
      if (bytes.length < 16) return null;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
      let tag = view.getUint16(0, true);
      if (tag === EXTENSIBLE && bytes.length >= 26) tag = view.getUint16(24, true);
      const bits = view.getUint16(14, true);
      const readable = tag === PCM ? [8, 16, 24, 32].includes(bits) : tag === IEEE_FLOAT && [32, 64].includes(bits);
      const channelCount = view.getUint16(2, true);
      const blockAlign = view.getUint16(12, true);
      if (!readable || channelCount < 1 || blockAlign !== (channelCount * bits) / 8) return null;
      format = {
        sampleRate: view.getUint32(4, true),
        channelCount,
        bitsPerSample: bits as WavFormat['bitsPerSample'],
        encoding: tag === PCM ? 'integer' : 'float',
        blockAlign,
      };
    } else if (id === 'data') {
      if (!format) return null;
      // Streamed and damaged files declare more than they hold.
      const available = Math.min(size === 0xffffffff ? fileSize : size, fileSize - body);
      return { ...format, dataOffset: body, frameCount: Math.floor(Math.max(0, available) / format.blockAlign) };
    }
    position = body + size + (size % 2);
  }
  return null;
}

/** Decodes whole frames from `bytes` into `out` (one array per kept channel), starting at `outOffset`. */
export function decodeWavFrames(bytes: Uint8Array, format: WavFormat, out: Float32Array[], outOffset: number): number {
  const { bitsPerSample, blockAlign, encoding } = format;
  const frames = Math.floor(bytes.length / blockAlign);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const width = bitsPerSample / 8;
  for (let channel = 0; channel < out.length; channel += 1) {
    const target = out[channel];
    let position = channel * width;
    for (let frame = 0; frame < frames; frame += 1, position += blockAlign) {
      let value: number;
      if (encoding === 'float') value = bitsPerSample === 64 ? view.getFloat64(position, true) : view.getFloat32(position, true);
      else if (bitsPerSample === 16) value = view.getInt16(position, true) / 32768;
      else if (bitsPerSample === 24) value = ((view.getInt8(position + 2) << 16) | view.getUint16(position, true)) / 8388608;
      else if (bitsPerSample === 32) value = view.getInt32(position, true) / 2147483648;
      else value = (view.getUint8(position) - 128) / 128;
      target[outOffset + frame] = value;
    }
  }
  return frames;
}

/** 16-bit PCM WAV of planar channels, for playing generated audio. */
export function encodeWav(channels: Float32Array[], sampleRate: number): Uint8Array<ArrayBuffer> {
  const frames = channels[0].length;
  const blockAlign = channels.length * 2;
  const bytes = new Uint8Array(44 + frames * blockAlign);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) bytes[offset + index] = value.charCodeAt(index);
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + frames * blockAlign, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, PCM, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, frames * blockAlign, true);
  let position = 44;
  for (let frame = 0; frame < frames; frame += 1) {
    for (const channel of channels) {
      view.setInt16(position, Math.round(Math.max(-1, Math.min(1, channel[frame])) * 32767), true);
      position += 2;
    }
  }
  return bytes;
}
