/**
 * What kind of audio file this is, read from its first bytes.
 *
 * Two questions have to be answered before decoding. Is the audio encrypted?
 * A protected file fails inside the browser with the same error as a broken
 * one, and "protected" is the useful answer. And at which rate was it
 * recorded? `decodeAudioData` resamples to the rate of its context, so the
 * context has to be created at the file's own rate.
 */
import { fourCc, type ByteReader } from './wav';

export type AudioContainerKind = 'wav' | 'mp3' | 'aac' | 'flac' | 'ogg' | 'mp4' | 'other';

export interface AudioContainer {
  kind: AudioContainerKind;
  /** Rate stated by the file, or `null` when it could not be read. */
  sampleRate: number | null;
  /** The audio is encrypted (DRM): no browser can hand over its samples. */
  isProtected: boolean;
}

const MPEG_RATES = [44_100, 48_000, 32_000];
const AAC_RATES = [96_000, 88_200, 64_000, 48_000, 44_100, 32_000, 24_000, 22_050, 16_000, 12_000, 11_025, 8000, 7350];
/** Purchased-music and audiobook brands that are always encrypted. */
const PROTECTED_BRANDS = ['M4P ', 'aax ', 'aaxc'];
/** Sample entries and boxes that only exist in encrypted MP4 audio. */
const PROTECTED_BOXES = ['drms', 'enca', 'pssh'];
const SAMPLE_ENTRIES = ['mp4a', 'alac', 'fLaC', 'Opus', 'enca', 'drms'];
const MAX_MOOV_BYTES = 4 * 1024 * 1024;

function indexOfText(bytes: Uint8Array, text: string, from = 0): number {
  const codes = Array.from(text, (letter) => letter.charCodeAt(0));
  for (let index = from; index + codes.length <= bytes.length; index += 1) {
    let match = 0;
    while (match < codes.length && bytes[index + match] === codes[match]) match += 1;
    if (match === codes.length) return index;
  }
  return -1;
}

/** MPEG audio or ADTS frame header at `offset`. */
function readSync(bytes: Uint8Array, offset: number): AudioContainer | null {
  if (bytes.length < offset + 4 || bytes[offset] !== 0xff || (bytes[offset + 1] & 0xe0) !== 0xe0) return null;
  const layer = (bytes[offset + 1] >> 1) & 3;
  if (layer === 0) {
    const rate = AAC_RATES[(bytes[offset + 2] >> 2) & 15];
    return (bytes[offset + 1] & 0xf0) === 0xf0 && rate ? { kind: 'aac', sampleRate: rate, isProtected: false } : null;
  }
  const version = (bytes[offset + 1] >> 3) & 3;
  const rate = MPEG_RATES[(bytes[offset + 2] >> 2) & 3];
  if (version === 1 || !rate) return null;
  return { kind: 'mp3', sampleRate: version === 3 ? rate : version === 2 ? rate / 2 : rate / 4, isProtected: false };
}

async function readMp4(read: ByteReader, fileSize: number, brand: string): Promise<AudioContainer> {
  const found: AudioContainer = { kind: 'mp4', sampleRate: null, isProtected: PROTECTED_BRANDS.includes(brand) };
  let position = 0;
  for (let box = 0; box < 64 && position + 8 <= fileSize; box += 1) {
    const header = await read(position, 16);
    if (header.length < 8) break;
    const view = new DataView(header.buffer, header.byteOffset, header.length);
    let size = view.getUint32(0);
    if (size === 1 && header.length >= 16) size = Number(view.getBigUint64(8));
    if (size === 0) size = fileSize - position;
    if (size < 8) break;
    if (fourCc(header, 4) === 'moov') {
      const moov = await read(position, Math.min(size, MAX_MOOV_BYTES));
      if (PROTECTED_BOXES.some((name) => indexOfText(moov, name) >= 0)) found.isProtected = true;
      const table = Math.max(0, indexOfText(moov, 'stsd'));
      for (const name of SAMPLE_ENTRIES) {
        const entry = indexOfText(moov, name, table);
        if (entry < 0 || entry + 32 > moov.length) continue;
        const rate = new DataView(moov.buffer, moov.byteOffset, moov.length).getUint32(entry + 28) >>> 16;
        if (rate >= 8000) {
          found.sampleRate = rate;
          break;
        }
      }
      break;
    }
    position += size;
  }
  return found;
}

/** Identifies a file from its bytes; never trusts its name or declared type. */
export async function identifyContainer(read: ByteReader, fileSize: number): Promise<AudioContainer> {
  const other: AudioContainer = { kind: 'other', sampleRate: null, isProtected: false };
  const head = await read(0, 4096);
  if (head.length < 12) return other;
  const tag = fourCc(head, 0);
  const view = new DataView(head.buffer, head.byteOffset, head.length);
  if (tag === 'RIFF' && fourCc(head, 8) === 'WAVE') return { ...other, kind: 'wav' };
  if (fourCc(head, 4) === 'ftyp') return readMp4(read, fileSize, fourCc(head, 8));
  if (tag === 'fLaC' && head.length >= 21) return { ...other, kind: 'flac', sampleRate: view.getUint32(18) >>> 12 };
  if (tag === 'OggS') {
    const vorbis = indexOfText(head, '\u0001vorbis');
    if (vorbis >= 0 && vorbis + 16 <= head.length) return { ...other, kind: 'ogg', sampleRate: view.getUint32(vorbis + 12, true) };
    return { ...other, kind: 'ogg', sampleRate: indexOfText(head, 'OpusHead') >= 0 ? 48_000 : null };
  }
  if (tag.startsWith('ID3')) {
    // The tag length is stored in seven-bit bytes.
    const size = (head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9];
    const start = 10 + size;
    const frame = await read(start, 2048);
    for (let offset = 0; offset + 4 <= frame.length; offset += 1) {
      const sync = readSync(frame, offset);
      if (sync) return sync;
    }
    return { ...other, kind: 'mp3' };
  }
  return readSync(head, 0) ?? other;
}
