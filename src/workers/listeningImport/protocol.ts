import {
  ListeningImportFailure,
  type ImportFailureCode,
  type ImportProgress,
  type ImportReceipt,
  type ListeningImportOutcome,
} from './types';

export interface ListeningImportRequest {
  type: 'import';
  files: File[];
}

interface SerializedFailure {
  code: ImportFailureCode;
  message: string;
  receipt: ImportReceipt | null;
  archiveName: string | null;
  entryName: string | null;
}

export type ListeningImportMessage =
  | { type: 'progress'; progress: ImportProgress }
  | { type: 'done'; outcome: ListeningImportOutcome }
  | { type: 'failed'; failure: SerializedFailure }
  /** This browser cannot do the job in a worker, so the page should. */
  | { type: 'unsupported' };

export function serializeFailure(error: unknown): SerializedFailure {
  const failure = error instanceof ListeningImportFailure
    ? error
    : new ListeningImportFailure('UNKNOWN', { message: error instanceof Error ? error.message : undefined });
  return {
    code: failure.code,
    message: failure.message,
    receipt: failure.receipt,
    archiveName: failure.archiveName,
    entryName: failure.entryName,
  };
}

export function restoreFailure(failure: SerializedFailure): ListeningImportFailure {
  return new ListeningImportFailure(failure.code, failure);
}

/** A page and a worker from two different deploys must not talk past each other. */
export function isListeningImportMessage(value: unknown): value is ListeningImportMessage {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as Partial<Record<'type' | 'progress' | 'outcome' | 'failure', unknown>>;
  switch (message.type) {
    case 'progress': return typeof message.progress === 'object' && message.progress !== null;
    case 'done': return typeof message.outcome === 'object' && message.outcome !== null;
    case 'failed': return typeof message.failure === 'object' && message.failure !== null;
    case 'unsupported': return true;
    default: return false;
  }
}
