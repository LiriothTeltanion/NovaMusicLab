import { ListeningImportFailure, importAbortError } from './types';
import type { TextReader } from './readTexts';

export const IMPORT_TEXT_READ_CONCURRENCY = 2;

interface TextReadOptions {
  signal: AbortSignal;
  errorMessage: string;
  /** Bytes of one file that have been read so far. */
  onProgress?: (index: number, loaded: number) => void;
}

function readFileAsText(file: File, index: number, options: TextReadOptions): Promise<string> {
  const { signal, errorMessage } = options;
  if (signal.aborted) return Promise.reject(importAbortError());

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    let settled = false;
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', onAbort);
      reader.onload = null;
      reader.onerror = null;
      reader.onabort = null;
      reader.onprogress = null;
      callback();
    };
    const onAbort = () => {
      try {
        if (reader.readyState === FileReader.LOADING) reader.abort();
      } finally {
        finish(() => reject(importAbortError()));
      }
    };

    signal.addEventListener('abort', onAbort, { once: true });
    reader.onprogress = event => options.onProgress?.(index, event.loaded);
    reader.onload = () => finish(() => {
      if (typeof reader.result === 'string') {
        options.onProgress?.(index, file.size);
        resolve(reader.result);
      } else {
        reject(new Error(errorMessage));
      }
    });
    reader.onerror = () => finish(() => reject(new Error(errorMessage)));
    reader.onabort = () => finish(() => reject(importAbortError()));

    try {
      reader.readAsText(file);
    } catch {
      finish(() => reject(new Error(errorMessage)));
    }
    if (signal.aborted) onAbort();
  });
}

/** Reads at most two text files at once and preserves input order. */
export async function readFilesAsTextBounded(
  files: readonly File[],
  options: TextReadOptions,
): Promise<string[]> {
  const results = new Array<string>(files.length);
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < files.length) {
      if (options.signal.aborted) throw importAbortError();
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await readFileAsText(files[index], index, options);
    }
  };

  const workerCount = Math.min(IMPORT_TEXT_READ_CONCURRENCY, files.length);
  await Promise.all(Array.from({ length: workerCount }, worker));
  return results;
}

/** The reader for browsers that run the import on the page itself. */
export function pageTextReader(signal: AbortSignal): TextReader {
  return async (files, report) => {
    const loaded = new Array<number>(files.length).fill(0);
    try {
      return await readFilesAsTextBounded(files, {
        signal,
        errorMessage: 'A file could not be read.',
        onProgress: (index, bytes) => {
          loaded[index] = Math.min(files[index].size, bytes);
          report(
            loaded.reduce((sum, value) => sum + value, 0),
            loaded.filter((value, position) => value >= files[position].size).length,
          );
        },
      });
    } catch (error) {
      if (signal.aborted) throw importAbortError();
      throw new ListeningImportFailure('READ_FAILED', {
        message: error instanceof Error ? error.message : undefined,
      });
    }
  };
}
