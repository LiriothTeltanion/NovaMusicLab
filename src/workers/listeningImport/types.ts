import type { MusicDnaData } from '../../types';
import type { NovaMusicExport } from '../../utils/datasetStorage';
import type { ParseErrorCode } from '../../utils/parser';
import type { ZipArchiveErrorCode } from '../../utils/zipArchive';

/** Services whose exports carry one row per listen. MusicBee has its own worker. */
export type ListeningSource = 'lastfm' | 'spotify' | 'youtube' | 'apple_music' | 'listenbrainz';

export const LISTENING_SOURCES: readonly ListeningSource[] = [
  'lastfm',
  'apple_music',
  'spotify',
  'youtube',
  'listenbrainz',
];

/**
 * What the import is doing right now. `opening`, `reading` and `checking` can
 * measure themselves; `building` and `connecting` are single computations, so
 * the interface names them instead of inventing a percentage.
 */
export type ImportStage = 'opening' | 'reading' | 'checking' | 'building' | 'connecting';

/** Listens found per week of one local year, week 0 being 1 to 7 January. */
export interface YearRidge {
  year: number;
  weeks: number[];
}

export interface ImportProgress {
  stage: ImportStage;
  filesDone: number;
  filesTotal: number;
  bytesRead: number;
  bytesTotal: number;
  /** Rows looked at so far, across every file. */
  rowsRead: number;
  /** Rows known to exist so far. Grows as files are opened. */
  rowsTotal: number;
  /** The history found so far, so the page can draw it while it is read. */
  ridges: YearRidge[];
  /** What the drop turned out to hold. Null until the archives are open. */
  sorted: SortedFiles | null;
}

/** The files of one drop, by kind, once every archive has been opened. */
export interface SortedFiles {
  archives: { opened: number; recovered: number; empty: string[]; unreadable: string[] };
  counts: { csv: number; json: number; html: number; xml: number };
}

/** Why a row of an export did not become a listen. */
export type RowSkipReason =
  | 'too-few-columns'
  | 'missing-name'
  | 'unreadable-date'
  | 'implausible-date'
  | 'unattributed'
  | 'podcast'
  | 'not-music'
  | 'not-a-listen'
  | 'other';

export type ReceiptFileStatus =
  /** At least one row became a listen. */
  | 'read'
  /** Opened and understood, but no row could be used. */
  | 'no-usable-rows'
  /** A valid file without any listening history in it. */
  | 'no-history'
  | 'invalid-json'
  | 'backup'
  | 'invalid-backup'
  /** A Nova backup restores a whole museum, so nothing else is merged into it. */
  | 'set-aside';

export interface ReceiptFile {
  name: string;
  bytes: number;
  status: ReceiptFileStatus;
  sources: ListeningSource[];
  rowsRead: number;
  rowsAccepted: number;
  skipped: Partial<Record<RowSkipReason, number>>;
}

/**
 * The account of one import. Two sums always close:
 *
 *   rowsRead     = rowsAccepted + every `skipped` reason
 *   rowsAccepted = countedPlays + shortPlays + mergedDuplicates
 */
export interface ImportReceipt {
  schema: 'nova-import-receipt-v1';
  completedAt: string;
  files: ReceiptFile[];
  /** Files inside a ZIP that were never opened: account, payment or unrelated data. */
  unopened: string[];
  unopenedCount: number;
  unsupported: string[];
  emptyArchives: string[];
  unreadableArchives: string[];
  bytesRead: number;
  rowsRead: number;
  rowsAccepted: number;
  acceptedBySource: Record<ListeningSource, number>;
  skipped: Partial<Record<RowSkipReason, number>>;
  /** Spotify plays under 30 seconds: kept for the skip rate, not counted as listens. */
  shortPlays: number;
  /** The same listen reported by two services, kept once. */
  mergedDuplicates: number;
  /** What the museum counts. */
  countedPlays: number;
  uniqueArtists: number;
  /** First and last local day of the counted listens. */
  range: { first: string; last: string } | null;
  ridges: YearRidge[];
  /** Listening sessions found, for the map of connected artists. */
  sessions: number;
  /** Exact copies of a row (a file added twice). The session map counts them once. */
  repeatedRows: number;
  /** False when the row-by-row account and the museum totals disagree. */
  exact: boolean;
}

export interface ListeningImportOutcome extends SortedFiles {
  /** XML libraries found on the way. The MusicBee worker reads them. */
  xmlFiles: File[];
  backup: NovaMusicExport | null;
  invalidBackupCount: number;
  /** Null when the drop held no timeline, only a MusicBee library. */
  data: MusicDnaData | null;
  receipt: ImportReceipt;
  /** Encoded discovery archive, opaque to the main thread. */
  discovery: ArrayBuffer | null;
}

/** Every way an import can stop. The interface turns each one into a sentence. */
export type ImportFailureCode =
  | 'NO_FILES'
  | 'MULTIPLE_XML'
  | 'XML_TOO_LARGE'
  | 'INVALID_BACKUP'
  | 'READ_FAILED'
  /** The browser ended the background task, usually for lack of memory. */
  | 'WORKER_FAILED'
  | 'UNKNOWN'
  | ParseErrorCode
  | ZipArchiveErrorCode;

interface ImportFailureDetail {
  message?: string;
  receipt?: ImportReceipt | null;
  /** The ZIP, and the entry inside it, that broke a safety limit. */
  archiveName?: string | null;
  entryName?: string | null;
}

/** The one error an import rejects with, apart from a cancellation. */
export class ListeningImportFailure extends Error {
  readonly code: ImportFailureCode;
  /** What had been read by then, or null when nothing was. */
  readonly receipt: ImportReceipt | null;
  readonly archiveName: string | null;
  readonly entryName: string | null;

  constructor(code: ImportFailureCode, detail: ImportFailureDetail = {}) {
    super(detail.message ?? code);
    this.name = 'ListeningImportFailure';
    this.code = code;
    this.receipt = detail.receipt ?? null;
    this.archiveName = detail.archiveName ?? null;
    this.entryName = detail.entryName ?? null;
  }
}

export function importAbortError(): Error {
  const error = new Error('Import cancelled.');
  error.name = 'AbortError';
  return error;
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}
