/**
 * ListenBrainz exports a ZIP with one JSON Lines file per month
 * (`listens/2024/3.jsonl`). The general ZIP reader flattens folders, so two
 * months with the same number would collide. Here they are joined into a single
 * list, one month in memory at a time, keeping only what the parser reads.
 */
import { unzip, type UnzipFileInfo } from 'fflate';
import { ZIP_IMPORT_LIMITS, ZipArchiveError } from '../../utils/zipArchive';
import { importAbortError } from './types';

const MONTH_PATH = /(?:^|\/)listens\/(\d{4})\/(\d{1,2})\.jsonl$/i;

export const isListenBrainzMonth = (path: string) => MONTH_PATH.test(path.replaceAll('\\', '/'));

/** One JSON value per line. A damaged line stays as an empty row, so it still counts. */
export function readJsonLines(text: string): unknown[] {
  const rows: unknown[] = [];
  for (const line of text.split('\n')) {
    const value = line.trim();
    if (!value) continue;
    try {
      rows.push(JSON.parse(value));
    } catch {
      rows.push({});
    }
  }
  return rows;
}

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

/** Most of a stored listen is identifiers that the museum never uses. */
function slimListen(row: unknown): unknown {
  if (!isRecord(row) || !isRecord(row.track_metadata)) return row;
  const { artist_name, track_name, release_name, additional_info } = row.track_metadata;
  const info = isRecord(additional_info) ? additional_info : {};
  return {
    listened_at: row.listened_at,
    track_metadata: {
      artist_name,
      track_name,
      release_name,
      additional_info: { duration_ms: info.duration_ms, listening_from: info.listening_from },
    },
  };
}

function inflate(bytes: Uint8Array, wanted: (entry: UnzipFileInfo) => boolean): Promise<Uint8Array[]> {
  return new Promise((resolve, reject) => {
    unzip(bytes, { filter: wanted }, (error, files) => {
      if (error) reject(error);
      else resolve(Object.values(files));
    });
  });
}

/** Returns null for any archive that is not a ListenBrainz export. */
export async function joinListenBrainzMonths(
  archive: File,
  signal?: AbortSignal,
): Promise<{ file: File; months: number } | null> {
  // The general reader says so when an archive is too large or damaged.
  if (archive.size > ZIP_IMPORT_LIMITS.maxCompressedBytes) return null;
  const bytes = new Uint8Array(await archive.arrayBuffer());
  const months: UnzipFileInfo[] = [];
  try {
    await inflate(bytes, entry => {
      if (isListenBrainzMonth(entry.name)) months.push({ ...entry });
      return false;
    });
  } catch {
    return null;
  }
  if (!months.length) return null;

  const order = (path: string) => {
    const [, year, month] = MONTH_PATH.exec(path.replaceAll('\\', '/'))!;
    return Number(year) * 12 + Number(month);
  };
  months.sort((a, b) => order(a.name) - order(b.name));

  const parts: string[] = [];
  let keptBytes = 0;
  for (const month of months) {
    if (signal?.aborted) throw importAbortError();
    const where = { archiveName: archive.name, entryName: month.name };
    if (month.originalSize > ZIP_IMPORT_LIMITS.maxEntryBytes) throw new ZipArchiveError('ENTRY_TOO_LARGE', where);
    if (month.originalSize / Math.max(1, month.size) > ZIP_IMPORT_LIMITS.maxCompressionRatio) {
      throw new ZipArchiveError('COMPRESSION_RATIO_TOO_HIGH', where);
    }
    const [content] = await inflate(bytes, entry => entry.name === month.name);
    for (const row of readJsonLines(new TextDecoder().decode(content))) {
      const listen = JSON.stringify(slimListen(row));
      keptBytes += listen.length;
      parts.push(listen);
    }
    if (keptBytes > ZIP_IMPORT_LIMITS.maxExpandedBytes) throw new ZipArchiveError('EXPANDED_TOO_LARGE', where);
  }
  return {
    file: new File([`[${parts.join(',')}]`], `${archive.name} · listens.json`, { type: 'application/json' }),
    months: months.length,
  };
}
