import { ListeningImportFailure } from './types';

/** Small enough to report often, large enough not to slow a big file down. */
const CHUNK_BYTES = 1_048_576;

export type ReadReporter = (bytesRead: number, filesDone: number) => void;

/** Reads every file as text, in order, and reports the bytes it has really read. */
export type TextReader = (files: readonly File[], report: ReadReporter) => Promise<string[]>;

/** Same byte-order-mark rules as `FileReader.readAsText`: UTF-8 unless marked. */
function decoderFor(head: Uint8Array): TextDecoder {
  if (head[0] === 0xff && head[1] === 0xfe) return new TextDecoder('utf-16le');
  if (head[0] === 0xfe && head[1] === 0xff) return new TextDecoder('utf-16be');
  return new TextDecoder('utf-8');
}

export const readTextsInChunks: TextReader = async (files, report) => {
  const texts: string[] = [];
  let bytesRead = 0;
  for (const [index, file] of files.entries()) {
    const parts: string[] = [];
    let decoder: TextDecoder | null = null;
    try {
      for (let offset = 0; offset < file.size; offset += CHUNK_BYTES) {
        const bytes = new Uint8Array(await file.slice(offset, offset + CHUNK_BYTES).arrayBuffer());
        decoder ??= decoderFor(bytes);
        parts.push(decoder.decode(bytes, { stream: true }));
        bytesRead += bytes.byteLength;
        report(bytesRead, index);
      }
    } catch {
      throw new ListeningImportFailure('READ_FAILED', { message: file.name });
    }
    if (decoder) parts.push(decoder.decode());
    texts.push(parts.join(''));
    report(bytesRead, index + 1);
  }
  return texts;
};
