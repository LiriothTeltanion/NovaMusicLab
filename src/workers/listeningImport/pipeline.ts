/**
 * The whole listening import, from dropped files to a finished museum, its
 * receipt and the session map. It runs in `listeningImport.worker.ts`; browsers
 * without module workers run the very same code on the page.
 *
 * It only reads. Nothing is stored or replaced here, so stopping at any point
 * leaves the current museum exactly as it was.
 */
import {
  archiveFingerprint,
  buildListeningGraph,
  DISCOVERY_ARCHIVE_SCHEMA,
  encodeDiscoveryArchive,
  type ListeningGraphBuildResult,
} from '../../engines/discovery';
import type { MusicDnaData } from '../../types';
import { parseExport, type NovaMusicExport } from '../../utils/datasetStorage';
import { MAX_MUSICBEE_XML_BYTES } from '../../utils/musicBeeSnapshot';
import { getOfflineArtistKnowledge } from '../../utils/offlineArtistKnowledge';
import { ParseError, parseMusicSources } from '../../utils/parser';
import { expandZipArchives, ZipArchiveError } from '../../utils/zipArchive';
import { baseName, listArchiveEntries } from './archiveEntries';
import { isListenBrainzMonth, joinListenBrainzMonths, readJsonLines } from './listenBrainzExport';
import type { TextReader } from './readTexts';
import {
  auditCsv,
  auditHtml,
  auditJson,
  countListens,
  type AuditedPlay,
  type AuditObserver,
  type FileAudit,
} from './rowAudit';
import {
  importAbortError,
  isAbortError,
  LISTENING_SOURCES,
  ListeningImportFailure,
  type ImportProgress,
  type ImportReceipt,
  type ImportStage,
  type ListeningImportOutcome,
  type ListeningSource,
  type ReceiptFile,
  type RowSkipReason,
} from './types';
import { RidgeCounter } from './yearRidges';

const BACKUP_SNIFF_LENGTH = 300;
const PROGRESS_INTERVAL_MS = 90;
const MAX_LISTED_NAMES = 24;
/** The graph keeps the artists and songs that can appear on a map or a playlist. */
const MAX_GRAPH_ARTISTS = 6_000;
const MAX_GRAPH_TRACKS = 6_000;

export interface ListeningImportOptions {
  files: readonly File[];
  readTexts: TextReader;
  onProgress?: (progress: ImportProgress) => void;
  signal?: AbortSignal;
  /** Lets the page paint between steps when there is no worker. */
  pause?: () => Promise<unknown>;
  /** Zone for days and dayparts. Defaults to the one the browser is in. */
  timeZone?: string;
}

function extensionOf(file: File): string {
  const dot = file.name.lastIndexOf('.');
  return dot === -1 ? '' : file.name.slice(dot + 1).toLowerCase();
}

function browserTimeZone(): string {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function addTo<Key extends string>(target: Partial<Record<Key, number>>, key: Key, amount: number): void {
  if (amount !== 0) target[key] = (target[key] ?? 0) + amount;
}

function emptyBySource(): Record<ListeningSource, number> {
  return { lastfm: 0, apple_music: 0, spotify: 0, youtube: 0, listenbrainz: 0 };
}

function emptyReceipt(): ImportReceipt {
  return {
    schema: 'nova-import-receipt-v1',
    completedAt: '',
    files: [],
    unopened: [],
    unopenedCount: 0,
    unsupported: [],
    emptyArchives: [],
    unreadableArchives: [],
    bytesRead: 0,
    rowsRead: 0,
    rowsAccepted: 0,
    acceptedBySource: emptyBySource(),
    skipped: {},
    shortPlays: 0,
    mergedDuplicates: 0,
    countedPlays: 0,
    uniqueArtists: 0,
    range: null,
    ridges: [],
    sessions: 0,
    repeatedRows: 0,
    exact: true,
  };
}

/** Broad buckets say "not classified yet", so they must not link two artists. */
const VAGUE_TAGS = new Set(['', 'alternative', 'miscellaneous', 'other', 'unclassified', 'unknown', 'seen live']);

function styleTags(data: MusicDnaData, artists: ReadonlySet<string>): Array<[string, string[]]> {
  const catalogue = new Map((data.artist_genre_catalog ?? []).map(entry => [entry.name, entry.automaticGenre]));
  const result: Array<[string, string[]]> = [];
  for (const artist of artists) {
    const knowledge = getOfflineArtistKnowledge(artist);
    const labels = [
      ...(catalogue.get(artist) ?? '').split('/'),
      ...(knowledge?.curated?.tags ?? []),
      ...(knowledge?.musicbrainz?.tags ?? []),
    ];
    const tags = [...new Set(labels.map(label => label.trim().toLowerCase()))].filter(tag => !VAGUE_TAGS.has(tag));
    if (tags.length) result.push([artist, tags.slice(0, 8)]);
  }
  return result;
}

export async function runListeningImport(options: ListeningImportOptions): Promise<ListeningImportOutcome> {
  const { readTexts, signal } = options;
  const receipt = emptyReceipt();
  const progress: ImportProgress = {
    stage: 'opening',
    filesDone: 0,
    filesTotal: options.files.length,
    bytesRead: 0,
    bytesTotal: 0,
    rowsRead: 0,
    rowsTotal: 0,
    ridges: [],
    sorted: null,
  };
  const ridges = new RidgeCounter();
  let lastReport = Number.NEGATIVE_INFINITY;
  const report = (force = false) => {
    const now = performance.now();
    if (!force && now - lastReport < PROGRESS_INTERVAL_MS) return;
    lastReport = now;
    options.onProgress?.({ ...progress, ridges: ridges.snapshot() });
  };
  const enter = async (stage: ImportStage) => {
    progress.stage = stage;
    report(true);
    await options.pause?.();
    if (signal?.aborted) throw importAbortError();
  };

  try {
    // ── ZIP archives become the history files inside them ──────────────────
    let files = [...options.files];
    const archives = files.filter(file => extensionOf(file) === 'zip');
    let recovered = 0;
    if (archives.length) {
      progress.bytesTotal = archives.reduce((sum, file) => sum + file.size, 0);
      await enter('opening');
      const listenBrainz = new Set<File>();
      for (const [position, file] of files.entries()) {
        if (extensionOf(file) !== 'zip') continue;
        const joined = await joinListenBrainzMonths(file, signal);
        if (!joined) continue;
        listenBrainz.add(file);
        recovered += joined.months;
        files[position] = joined.file;
      }
      const loose = new Set(files);
      const expansion = await expandZipArchives(files, { signal });
      const opened = new Set(expansion.files.filter(file => !loose.has(file)).map(file => file.name));
      recovered += opened.size;
      receipt.emptyArchives = expansion.emptyArchives;
      receipt.unreadableArchives = expansion.unreadableArchives;
      const unopened = [
        ...await listArchiveEntries([...listenBrainz], isListenBrainzMonth, signal),
        ...await listArchiveEntries(
          archives.filter(file => !listenBrainz.has(file) && !expansion.unreadableArchives.includes(file.name)),
          path => opened.has(baseName(path)),
          signal,
        ),
      ];
      receipt.unopened = unopened.slice(0, MAX_LISTED_NAMES);
      receipt.unopenedCount = unopened.length;
      files = expansion.files;
    }

    const csvFiles = files.filter(file => extensionOf(file) === 'csv');
    const jsonFiles = files.filter(file => ['json', 'jsonl'].includes(extensionOf(file)));
    const htmlFiles = files.filter(file => ['html', 'htm'].includes(extensionOf(file)));
    const xmlFiles = files.filter(file => extensionOf(file) === 'xml');
    const textFiles = [...csvFiles, ...jsonFiles, ...htmlFiles];
    receipt.unsupported = files
      .filter(file => !textFiles.includes(file) && !xmlFiles.includes(file))
      .map(file => file.name);
    if (!textFiles.length && !xmlFiles.length) throw new ListeningImportFailure('NO_FILES');
    if (xmlFiles.length > 1) throw new ListeningImportFailure('MULTIPLE_XML');
    if (xmlFiles[0] && xmlFiles[0].size > MAX_MUSICBEE_XML_BYTES) throw new ListeningImportFailure('XML_TOO_LARGE');

    const outcome: ListeningImportOutcome = {
      archives: {
        opened: archives.length,
        recovered,
        empty: receipt.emptyArchives,
        unreadable: receipt.unreadableArchives,
      },
      counts: { csv: csvFiles.length, json: jsonFiles.length, html: htmlFiles.length, xml: xmlFiles.length },
      xmlFiles,
      backup: null,
      invalidBackupCount: 0,
      data: null,
      receipt,
      discovery: null,
    };
    if (!textFiles.length) return outcome;

    // ── Bytes ──────────────────────────────────────────────────────────────
    progress.sorted = { archives: outcome.archives, counts: outcome.counts };
    progress.filesTotal = textFiles.length;
    progress.bytesTotal = textFiles.reduce((sum, file) => sum + file.size, 0);
    await enter('reading');
    const texts = await readTexts(textFiles, (bytesRead, filesDone) => {
      progress.bytesRead = bytesRead;
      progress.filesDone = filesDone;
      report();
    });
    receipt.bytesRead = progress.bytesTotal;

    // ── Rows ───────────────────────────────────────────────────────────────
    progress.filesDone = 0;
    await enter('checking');
    const csvTexts: string[] = [];
    const jsonTexts: string[] = [];
    const htmlTexts: string[] = [];
    const accepted: AuditedPlay[] = [];
    const observer: AuditObserver = {
      onRowsFound: rows => { progress.rowsTotal += rows; },
      onRowsRead: rows => {
        progress.rowsRead += rows;
        report();
      },
      onPlay: play => ridges.add(play.ts),
    };
    const account = (file: File, audit: FileAudit): ReceiptFile => {
      for (const play of audit.plays) accepted.push(play);
      const entry: ReceiptFile = {
        name: file.name,
        bytes: file.size,
        status: audit.plays.length ? 'read' : audit.recognized ? 'no-usable-rows' : 'no-history',
        sources: LISTENING_SOURCES.filter(source => audit.plays.some(play => play.source === source)),
        rowsRead: audit.rowsRead,
        rowsAccepted: audit.plays.length,
        skipped: audit.skipped,
      };
      receipt.files.push(entry);
      return entry;
    };
    const note = (file: File, status: ReceiptFile['status']) => {
      receipt.files.push({
        name: file.name, bytes: file.size, status, sources: [], rowsRead: 0, rowsAccepted: 0, skipped: {},
      });
    };
    const settle = async () => {
      progress.filesDone += 1;
      await options.pause?.();
      if (signal?.aborted) throw importAbortError();
    };

    let backup: NovaMusicExport | null = null;
    for (const [index, file] of textFiles.entries()) {
      const text = texts[index];
      if (backup) {
        note(file, 'set-aside');
      } else if (index < csvFiles.length) {
        csvTexts.push(text);
        account(file, auditCsv(text, observer));
      } else if (index < csvFiles.length + jsonFiles.length) {
        const isLines = extensionOf(file) === 'jsonl';
        let parsed: unknown;
        let readable = true;
        try {
          parsed = isLines ? readJsonLines(text) : JSON.parse(text);
        } catch {
          readable = false;
        }
        // The marker is only a cheap hint. A file counts as a backup when its
        // root is a Nova envelope, and it is used only if that validates.
        const marked = text.slice(0, BACKUP_SNIFF_LENGTH).includes('"nova_music_export"');
        const isEnvelope = marked && (!readable || (
          typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
          && Object.hasOwn(parsed, 'nova_music_export')
        ));
        if (isEnvelope) {
          backup = readable ? parseExport(parsed) : null;
          if (!backup) outcome.invalidBackupCount += 1;
          note(file, backup ? 'backup' : 'invalid-backup');
        } else if (readable) {
          jsonTexts.push(isLines ? JSON.stringify(parsed) : text);
          account(file, auditJson(parsed, observer));
        } else {
          // One damaged download must not cost the visitor the other files.
          note(file, 'invalid-json');
        }
      } else {
        htmlTexts.push(text);
        account(file, auditHtml(text, observer));
      }
      await settle();
    }

    if (backup) {
      // A backup is a finished museum: whatever came with it is not merged in.
      for (const file of receipt.files) {
        if (file.status !== 'backup' && file.status !== 'invalid-backup') file.status = 'set-aside';
      }
      receipt.countedPlays = backup.data.core_metrics.total_plays;
      receipt.uniqueArtists = backup.data.core_metrics.unique_artists;
      receipt.completedAt = new Date().toISOString();
      outcome.backup = backup;
      return outcome;
    }

    for (const file of receipt.files) {
      receipt.rowsRead += file.rowsRead;
      receipt.rowsAccepted += file.rowsAccepted;
      for (const [reason, count] of Object.entries(file.skipped)) {
        addTo(receipt.skipped, reason as RowSkipReason, count);
      }
    }
    for (const play of accepted) receipt.acceptedBySource[play.source] += 1;

    const hasBrokenJson = receipt.files.some(file => file.status === 'invalid-json');
    if (!csvTexts.length && !jsonTexts.length && !htmlTexts.length) {
      if (xmlFiles.length) return outcome;
      throw new ListeningImportFailure(hasBrokenJson ? 'INVALID_JSON' : 'INVALID_BACKUP');
    }

    // ── Totals: the parser is the only authority ───────────────────────────
    await enter('building');
    let data: MusicDnaData;
    try {
      data = parseMusicSources({ csvTexts, spotifyJsonTexts: jsonTexts, youtubeHtmlTexts: htmlTexts });
    } catch (error) {
      // "No valid rows" would hide the real reason when a file was damaged.
      if (error instanceof ParseError && error.code === 'NO_VALID_ROWS') {
        if (hasBrokenJson) throw new ListeningImportFailure('INVALID_JSON');
        if (outcome.invalidBackupCount > 0) throw new ListeningImportFailure('INVALID_BACKUP');
      }
      throw error;
    }
    outcome.data = data;

    const listens = countListens(accepted);
    reconcile(receipt, data, listens.shortPlays, listens.merged);
    const counted = new RidgeCounter();
    for (const play of listens.plays) counted.add(play.ts);
    receipt.ridges = counted.snapshot();

    // ── Who plays with whom ────────────────────────────────────────────────
    await enter('connecting');
    const timeZone = options.timeZone ?? browserTimeZone();
    let built: ListeningGraphBuildResult | null = null;
    try {
      built = buildListeningGraph(
        listens.plays.map(play => ({
          ts: play.ts,
          artist: play.artist,
          track: play.track,
          album: play.album,
          msPlayed: play.msPlayed > 0 ? play.msPlayed : undefined,
          skipped: play.skipped,
        })),
        { analysisTimeZone: timeZone, maxArtists: MAX_GRAPH_ARTISTS, maxTracks: MAX_GRAPH_TRACKS },
      );
    } catch {
      // The museum does not depend on the map: it opens without one and says so.
      built = null;
    }
    if (built) {
      receipt.sessions = built.report.sessions;
      receipt.repeatedRows = built.report.duplicateRows;
      outcome.discovery = encodeDiscoveryArchive({
        schema: DISCOVERY_ARCHIVE_SCHEMA,
        fingerprint: archiveFingerprint(data),
        graph: built.graph,
        tags: styleTags(data, new Set(built.graph.artists.map(artist => artist.key))),
      });
    }
    receipt.range = data.snapshot_freshness?.observedFrom && data.snapshot_freshness.observedThrough
      ? { first: data.snapshot_freshness.observedFrom, last: data.snapshot_freshness.observedThrough }
      : built?.graph.range ? { first: built.graph.range.firstPlayed, last: built.graph.range.lastPlayed } : null;
    receipt.completedAt = new Date().toISOString();
    return outcome;
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw toFailure(error, receipt.files.length ? receipt : null);
  }
}

function toFailure(error: unknown, receipt: ImportReceipt | null): ListeningImportFailure {
  if (error instanceof ListeningImportFailure) {
    return new ListeningImportFailure(error.code, { ...error, message: error.message, receipt });
  }
  if (error instanceof ParseError) {
    return new ListeningImportFailure(error.code, { message: error.message, receipt });
  }
  if (error instanceof ZipArchiveError) {
    return new ListeningImportFailure(error.code, {
      message: error.message,
      receipt,
      archiveName: error.archiveName,
      entryName: error.entryName,
    });
  }
  return new ListeningImportFailure('UNKNOWN', {
    message: error instanceof Error ? error.message : undefined,
    receipt,
  });
}

/**
 * Settles the row account against the museum's own totals. They agree row for
 * row today; if the parser's rules ever move ahead of `rowAudit.ts`, the
 * museum wins and the receipt admits that its breakdown is approximate.
 */
function reconcile(receipt: ImportReceipt, data: MusicDnaData, shortPlays: number, merged: number): void {
  const summary = data.source_summary;
  const counted = data.core_metrics.total_plays;
  const parserAccepted: Record<ListeningSource, number> = {
    lastfm: summary?.lastfm_plays ?? 0,
    apple_music: summary?.apple_music_plays ?? 0,
    spotify: summary?.spotify_plays ?? 0,
    youtube: summary?.youtube_plays ?? 0,
    listenbrainz: summary?.listenbrainz_plays ?? 0,
  };
  const acceptedTotal = LISTENING_SOURCES.reduce((sum, source) => sum + parserAccepted[source], 0);
  const mergedTotal = summary?.cross_source_duplicates ?? merged;

  receipt.exact = LISTENING_SOURCES.every(source => parserAccepted[source] === receipt.acceptedBySource[source])
    && mergedTotal === merged
    && acceptedTotal - mergedTotal - shortPlays === counted;
  if (!receipt.exact) {
    addTo(receipt.skipped, 'other', receipt.rowsAccepted - acceptedTotal);
    if ((receipt.skipped.other ?? 0) <= 0) delete receipt.skipped.other;
  }
  receipt.acceptedBySource = parserAccepted;
  receipt.rowsAccepted = acceptedTotal;
  receipt.mergedDuplicates = mergedTotal;
  receipt.shortPlays = Math.max(0, acceptedTotal - mergedTotal - counted);
  receipt.countedPlays = counted;
  receipt.uniqueArtists = data.core_metrics.unique_artists;
}
