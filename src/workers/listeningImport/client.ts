import {
  isListeningImportMessage,
  restoreFailure,
  type ListeningImportRequest,
} from './protocol';
import { pageTextReader } from './readOnPage';
import {
  importAbortError,
  ListeningImportFailure,
  type ImportProgress,
  type ListeningImportOutcome,
} from './types';

export interface ListeningImportWorkerLike {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent) => void) | null;
  postMessage: (message: ListeningImportRequest) => void;
  terminate: () => void;
}

export interface ListeningImportClientOptions {
  signal?: AbortSignal;
  onProgress?: (progress: ImportProgress) => void;
  /** Replaces the real worker. When given, support is not probed. */
  workerFactory?: () => ListeningImportWorkerLike;
}

function defaultWorkerFactory(): ListeningImportWorkerLike {
  return new Worker(
    new URL('../listeningImport.worker.ts', import.meta.url),
    { type: 'module', name: 'nova-listening-import' },
  );
}

/**
 * A browser reads `type` from the options only if it knows module workers. An
 * older one would load the script as a classic worker and fail on its imports.
 */
function supportsModuleWorkers(): boolean {
  if (typeof Worker === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
  let supported = false;
  const url = URL.createObjectURL(new Blob([''], { type: 'text/javascript' }));
  try {
    const probe = new Worker(url, {
      get type() {
        supported = true;
        return 'module' as const;
      },
    });
    probe.terminate();
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
  return supported;
}

/** Without a history file or a ZIP there is nothing heavy to move off the page. */
function hasTextToParse(files: readonly File[]): boolean {
  return files.some(file => /\.(csv|json|html?|zip)$/i.test(file.name));
}

/** Resolves to null when the worker never started, so the page can take over. */
function importInWorker(
  files: readonly File[],
  worker: ListeningImportWorkerLike,
  options: ListeningImportClientOptions,
): Promise<ListeningImportOutcome | null> {
  const { signal } = options;
  return new Promise((resolve, reject) => {
    let settled = false;
    let started = false;

    const settle = (callback: () => void) => {
      if (settled) return;
      settled = true;
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      signal?.removeEventListener('abort', handleAbort);
      worker.terminate();
      callback();
    };
    const handleAbort = () => settle(() => reject(importAbortError()));
    const handleBreakdown = () => settle(() => {
      if (started) reject(new ListeningImportFailure('WORKER_FAILED'));
      else resolve(null);
    });

    worker.onmessage = event => {
      const message = event.data;
      if (!isListeningImportMessage(message)) {
        handleBreakdown();
        return;
      }
      if (message.type === 'unsupported') {
        settle(() => resolve(null));
        return;
      }
      started = true;
      if (message.type === 'progress') options.onProgress?.(message.progress);
      else if (message.type === 'done') settle(() => resolve(message.outcome));
      else settle(() => reject(restoreFailure(message.failure)));
    };
    worker.onerror = event => {
      event.preventDefault();
      handleBreakdown();
    };
    worker.onmessageerror = handleBreakdown;
    signal?.addEventListener('abort', handleAbort, { once: true });
    try {
      worker.postMessage({ type: 'import', files: [...files] });
    } catch {
      handleBreakdown();
    }
  });
}

/** The same import, on the page. It yields between steps so progress can paint. */
async function importOnPage(
  files: readonly File[],
  options: ListeningImportClientOptions,
): Promise<ListeningImportOutcome> {
  const { runListeningImport } = await import('./pipeline');
  const signal = options.signal ?? new AbortController().signal;
  return runListeningImport({
    files,
    signal,
    onProgress: options.onProgress,
    readTexts: pageTextReader(signal),
    pause: () => new Promise(resolve => setTimeout(resolve, 0)),
  });
}

/**
 * Reads dropped history files without touching the current museum. Rejects with
 * an `AbortError` when cancelled and a `ListeningImportFailure` otherwise.
 */
export async function importListeningFiles(
  files: readonly File[],
  options: ListeningImportClientOptions = {},
): Promise<ListeningImportOutcome> {
  if (options.signal?.aborted) throw importAbortError();
  if (hasTextToParse(files) && (options.workerFactory || supportsModuleWorkers())) {
    let worker: ListeningImportWorkerLike | null = null;
    try {
      worker = (options.workerFactory ?? defaultWorkerFactory)();
    } catch {
      worker = null;
    }
    const outcome = worker && await importInWorker(files, worker, options);
    if (outcome) return outcome;
  }
  return importOnPage(files, options);
}
