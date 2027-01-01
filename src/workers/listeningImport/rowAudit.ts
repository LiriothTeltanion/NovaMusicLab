/**
 * Row-by-row account of a listening export.
 *
 * `parser.ts` decides what the museum counts and stays the only authority for
 * it. It answers with totals, though, and a receipt has to say which rows were
 * left out and why, while the map of connected artists needs each listen in
 * order. This module reads the same rows with the same rules and keeps both.
 * The import compares the two accounts and says so if they ever disagree
 * (`ImportReceipt.exact`); `rowAudit.test.ts` holds them together.
 */
import artistMetaJson from '../../data/artist_meta.json';
import { canonicalArtistName } from '../../utils/artistIdentity';
import type { ListeningSource, RowSkipReason } from './types';

export interface AuditedPlay {
  ts: number;
  artist: string;
  track: string;
  album: string;
  source: ListeningSource;
  msPlayed: number;
  skipped: boolean | undefined;
  /** True when the row names the device or app it was played on. */
  hasPlatform: boolean;
}

export interface FileAudit {
  rowsRead: number;
  plays: AuditedPlay[];
  skipped: Partial<Record<RowSkipReason, number>>;
  /** False when the file holds nothing that looks like a listening history. */
  recognized: boolean;
}

type RowOutcome = AuditedPlay | RowSkipReason;

/** Follows a file while it is read, so a page can show real progress. */
export interface AuditObserver {
  /** Rows expected, before they are visited. May be corrected once, at the end. */
  onRowsFound?: (rows: number) => void;
  /** Rows visited since the last call. */
  onRowsRead?: (rows: number) => void;
  onPlay?: (play: AuditedPlay) => void;
}

const REPORT_EVERY_ROWS = 2_000;
const MIN_VALID_YEAR = 2002;

function maxValidYear(): number {
  return new Date().getFullYear() + 1;
}

function isPlausibleYear(year: number): boolean {
  return year >= MIN_VALID_YEAR && year <= maxValidYear();
}

class Ledger {
  rowsRead = 0;
  readonly plays: AuditedPlay[] = [];
  readonly skipped: Partial<Record<RowSkipReason, number>> = {};
  private announced = 0;
  private unreported = 0;
  private readonly observer: AuditObserver;

  constructor(observer: AuditObserver) {
    this.observer = observer;
  }

  expect(rows: number): void {
    this.announced += rows;
    this.observer.onRowsFound?.(rows);
  }

  add(outcome: RowOutcome): void {
    this.rowsRead += 1;
    if (typeof outcome === 'string') {
      this.skipped[outcome] = (this.skipped[outcome] ?? 0) + 1;
    } else {
      this.plays.push(outcome);
      this.observer.onPlay?.(outcome);
    }
    this.unreported += 1;
    if (this.unreported >= REPORT_EVERY_ROWS) this.flush();
  }

  close(recognized: boolean): FileAudit {
    this.flush();
    if (this.announced !== this.rowsRead) this.expect(this.rowsRead - this.announced);
    return { rowsRead: this.rowsRead, plays: this.plays, skipped: this.skipped, recognized };
  }

  private flush(): void {
    if (this.unreported > 0) this.observer.onRowsRead?.(this.unreported);
    this.unreported = 0;
  }
}

// ── CSV: Last.fm and Apple Music ────────────────────────────────────────────

const QUOTE = 34;
const COMMA = 44;
const LINE_FEED = 10;
const CARRIAGE_RETURN = 13;

/** Visits every non-empty row of a quoted CSV, without building the whole table. */
export function forEachCsvRow(text: string, visit: (row: string[], index: number) => void): void {
  let row: string[] = [];
  let cell = '';
  let segmentStart = 0;
  let inQuotes = false;
  let rowIndex = 0;

  const endCell = (end: number) => {
    row.push(cell + text.slice(segmentStart, end));
    cell = '';
  };
  const endRow = () => {
    if (row.some(value => value.trim())) {
      visit(row, rowIndex);
      rowIndex += 1;
    }
    row = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code === QUOTE) {
      cell += text.slice(segmentStart, index);
      if (inQuotes && text.charCodeAt(index + 1) === QUOTE) {
        cell += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      segmentStart = index + 1;
    } else if (!inQuotes && code === COMMA) {
      endCell(index);
      segmentStart = index + 1;
    } else if (!inQuotes && (code === LINE_FEED || code === CARRIAGE_RETURN)) {
      endCell(index);
      if (code === CARRIAGE_RETURN && text.charCodeAt(index + 1) === LINE_FEED) index += 1;
      segmentStart = index + 1;
      endRow();
    }
  }
  endCell(text.length);
  endRow();
}

const LASTFM_HEADER: ReadonlyArray<ReadonlySet<string>> = [
  new Set(['artist', 'artist name']),
  new Set(['album', 'album name']),
  new Set(['track', 'track name', 'song', 'song name']),
  new Set(['date', 'timestamp', 'time', 'played at', 'scrobbled at']),
];

function isLastfmHeader(cells: readonly string[]): boolean {
  return LASTFM_HEADER.every((names, index) => names.has(
    (cells[index] ?? '').replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s_-]+/g, ' '),
  ));
}

const MONTHS: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8,
  sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10,
  dec: 11, december: 11,
};

type DateReading = number | 'unreadable-date' | 'implausible-date';

function readInstant(date: Date): DateReading {
  const ts = date.getTime();
  if (Number.isNaN(ts)) return 'unreadable-date';
  return isPlausibleYear(date.getFullYear()) ? ts : 'implausible-date';
}

function readLastfmDate(input: string): DateReading {
  const text = input.trim();
  if (/^\d+$/.test(text)) return 'unreadable-date';
  // Last.fm writes "DD Mon YYYY HH:MM" in UTC.
  const match = /^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})\s+(\d{1,2}):(\d{2})$/.exec(text);
  if (!match) return readInstant(new Date(text));
  const [, day, monthName, year, hour, minute] = match;
  if (!isPlausibleYear(Number(year))) return 'implausible-date';
  const monthKey = monthName.toLowerCase();
  if (!Object.hasOwn(MONTHS, monthKey)) return 'unreadable-date';
  const ts = Date.UTC(Number(year), MONTHS[monthKey], Number(day), Number(hour), Number(minute));
  return Number.isNaN(ts) ? 'unreadable-date' : ts;
}

function lastfmRow(cells: readonly string[]): RowOutcome {
  if (cells.length < 4) return 'too-few-columns';
  const artist = cells[0].trim();
  const album = cells[1].trim();
  const track = cells[2].trim();
  if (!artist || !track) return 'missing-name';
  const ts = readLastfmDate(cells.slice(3).map(cell => cell.trim()).join(','));
  if (typeof ts === 'string') return ts;
  return { ts, artist, track, album, source: 'lastfm', msPlayed: 0, skipped: undefined, hasPlatform: false };
}

const APPLE_HEADER_SIGNALS = [
  'track description',
  'apple id number',
  'media duration in milliseconds',
  'play duration milliseconds',
  'container description',
];

function isAppleHeader(header: readonly string[]): boolean {
  const joined = header.join(',');
  return APPLE_HEADER_SIGNALS.filter(signal => joined.includes(signal)).length >= 2;
}

interface AppleColumns {
  track: number;
  artist: number;
  album: number;
  timestamp: number;
  playMs: number;
  mediaMs: number;
  endReason: number;
}

function appleColumns(header: readonly string[]): AppleColumns {
  const find = (...names: string[]) => {
    for (const name of names) {
      const index = header.indexOf(name);
      if (index !== -1) return index;
    }
    return -1;
  };
  return {
    track: find('track description', 'song name', 'track name', 'title'),
    artist: find('artist name', 'artist'),
    album: find('container description', 'album name', 'container name'),
    timestamp: find('event start timestamp', 'event received timestamp', 'date played', 'timestamp', 'date'),
    playMs: find('play duration milliseconds', 'play duration in millis', 'play duration ms'),
    mediaMs: find('media duration in milliseconds', 'media duration ms'),
    endReason: find('end reason type'),
  };
}

function cleanTrackTitle(title: string): string {
  return title
    .replace(/\s*[[(](official\s+)?(music\s+)?(video|audio|visualizer|lyrics?|lyric video|hd|4k|live session)[\])]/ig, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitDashed(title: string): { artist: string; track: string } | null {
  const parts = title.replace(/[–—]/g, '-').split(/\s+-\s+/);
  if (parts.length < 2) return null;
  const artist = parts[0].trim();
  const track = cleanTrackTitle(parts.slice(1).join(' - '));
  return artist && track ? { artist, track } : null;
}

function appleRow(row: readonly string[], columns: AppleColumns): RowOutcome {
  const cell = (index: number) => (index === -1 ? '' : (row[index] ?? '').trim());
  const rawTrack = cell(columns.track);
  const rawTimestamp = cell(columns.timestamp);
  if (!rawTrack) return 'missing-name';
  if (!rawTimestamp) return 'unreadable-date';

  let artist = cell(columns.artist);
  let track = cleanTrackTitle(rawTrack);
  if (!artist) {
    const split = splitDashed(rawTrack);
    if (!split) return 'unattributed';
    artist = split.artist;
    track = split.track;
  }
  if (!track) return 'missing-name';

  const ts = readInstant(new Date(rawTimestamp));
  if (typeof ts === 'string') return ts;
  const playMs = Number(cell(columns.playMs)) || 0;
  const mediaMs = Number(cell(columns.mediaMs)) || 0;
  return {
    ts,
    artist,
    track,
    album: cell(columns.album),
    source: 'apple_music',
    msPlayed: playMs > 0 ? playMs : Math.max(0, mediaMs),
    skipped: cell(columns.endReason).toLowerCase().includes('skip'),
    hasPlatform: true,
  };
}

function countLines(text: string): number {
  let lines = text ? 1 : 0;
  for (let at = text.indexOf('\n'); at !== -1; at = text.indexOf('\n', at + 1)) lines += 1;
  return lines;
}

export function auditCsv(text: string, observer: AuditObserver = {}): FileAudit {
  const ledger = new Ledger(observer);
  ledger.expect(countLines(text));
  let apple: AppleColumns | null = null;
  forEachCsvRow(text, (row, index) => {
    if (index === 0) {
      const header = row.map(cell => cell.trim().toLowerCase());
      if (isAppleHeader(header)) {
        apple = appleColumns(header);
        return;
      }
      if (row.length >= 4 && isLastfmHeader(row)) return;
    }
    if (apple) {
      ledger.add(apple.track === -1 || apple.timestamp === -1 ? 'too-few-columns' : appleRow(row, apple));
    } else {
      ledger.add(lastfmRow(row));
    }
  });
  return ledger.close(ledger.rowsRead > 0);
}

// ── JSON: Spotify, ListenBrainz and YouTube Takeout ─────────────────────────

type LooseRecord = Record<string, unknown>;

function isRecord(value: unknown): value is LooseRecord {
  return typeof value === 'object' && value !== null;
}

function rowsOf(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) return parsed;
  if (!isRecord(parsed)) return null;
  if (Array.isArray(parsed.listens)) return parsed.listens;
  const payload = parsed.payload;
  return isRecord(payload) && Array.isArray(payload.listens) ? payload.listens : null;
}

function spotifyRow(item: LooseRecord): RowOutcome | null {
  const stamp = item.ts || item.endTime;
  const artist = item.master_metadata_album_artist_name || item.artistName;
  const track = item.master_metadata_track_name || item.trackName;
  const looksLikeSpotify = Boolean(stamp)
    || 'master_metadata_track_name' in item
    || 'trackName' in item;
  if (!looksLikeSpotify) return null;
  if (!artist || !track) return item.episode_name || item.audiobook_title ? 'podcast' : 'missing-name';
  if (!stamp) return 'unreadable-date';
  const ts = readInstant(new Date(stamp as string));
  if (typeof ts === 'string') return ts;
  return {
    ts,
    artist: String(artist).trim(),
    track: String(track).trim(),
    album: String(item.master_metadata_album_album_name || item.albumName || '').trim(),
    source: 'spotify',
    msPlayed: Number(item.ms_played ?? item.msPlayed ?? 0) || 0,
    skipped: Boolean(item.skipped),
    hasPlatform: Boolean(item.platform) && item.platform !== 'Unknown',
  };
}

function listenBrainzRow(item: LooseRecord): RowOutcome | null {
  const meta = item.track_metadata;
  if (typeof item.listened_at !== 'number' || !isRecord(meta)) return null;
  if (!meta.artist_name || !meta.track_name) return 'missing-name';
  const ts = new Date(item.listened_at * 1000).getTime();
  if (Number.isNaN(ts)) return 'unreadable-date';
  const info = isRecord(meta.additional_info) ? meta.additional_info : {};
  return {
    ts,
    artist: String(meta.artist_name).trim(),
    track: String(meta.track_name).trim(),
    album: String(meta.release_name || '').trim(),
    source: 'listenbrainz',
    msPlayed: typeof info.duration_ms === 'number' ? info.duration_ms : 0,
    skipped: undefined,
    hasPlatform: info.listening_from !== 'Unknown' && info.listening_from !== '',
  };
}

const HTML_ENTITIES: Record<string, string> = {
  '&nbsp;': '\u00a0',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
};

function decodeEntities(value: string): string {
  return value.replace(/&(nbsp|amp|quot|#39|apos|lt|gt);/g, entity => HTML_ENTITIES[entity] ?? entity);
}

const TAKEOUT_MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7,
  sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
  ene: 0, abr: 3, ago: 7, dic: 11,
};

function readTakeoutDate(input: unknown): DateReading {
  if (typeof input !== 'string' || !input) return 'unreadable-date';
  const text = decodeEntities(input).replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^\d+$/.test(text)) return 'unreadable-date';
  const localized = /^(\d{1,2})\s+([a-z\u00e1\u00e9\u00ed\u00f3\u00fa\u00fc]{3,5})\.?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/i
    .exec(text);
  if (localized) {
    const [, day, monthName, year, hourText, minute, second, ampm] = localized;
    const monthKey = monthName.toLowerCase().replace(/\./g, '');
    if (Object.hasOwn(TAKEOUT_MONTHS, monthKey)) {
      if (!isPlausibleYear(Number(year))) return 'implausible-date';
      let hour = Number(hourText);
      if (ampm) {
        const afternoon = /^p/i.test(ampm);
        if (afternoon && hour < 12) hour += 12;
        if (!afternoon && hour === 12) hour = 0;
      }
      const local = new Date(
        Number(year), TAKEOUT_MONTHS[monthKey], Number(day), hour, Number(minute), Number(second ?? 0),
      );
      return Number.isNaN(local.getTime()) ? 'unreadable-date' : local.getTime();
    }
  }
  return readInstant(new Date(text));
}

const WATCH_PREFIX = /^(watched|listened to|visto|has visto|escuchaste)\b/i;
const MUSIC_MARKER = /[[(](official\s+)?(music\s+)?(video|audio|visualizer|lyric)/i;

/** Same attribution rule as the parser: a documentary is never counted as a song. */
function attributeVideo(title: string, channelName: string): { artist: string; track: string } | null {
  const channel = decodeEntities(channelName).trim();
  const parts = title.replace(/[–—]/g, '-').split(/\s+-\s+/);

  if (/\s-\s*Topic$/i.test(channel)) {
    const artist = channel.replace(/\s+-\s*Topic$/i, '').trim();
    if (!artist || /^youtube( music)?$/i.test(artist)) return null;
    const track = cleanTrackTitle(
      parts.length >= 2 && parts[0].trim().toLowerCase() === artist.toLowerCase()
        ? parts.slice(1).join(' - ')
        : title,
    );
    return track ? { artist, track } : null;
  }

  if (parts.length < 2) return null;
  const artist = parts[0].trim();
  const track = cleanTrackTitle(parts.slice(1).join(' - '));
  if (!artist || !track || /^youtube( music)?$/i.test(artist)) return null;
  const known = Object.hasOwn(artistMetaJson, artist.normalize('NFC').trim().toLowerCase());
  const official = /vevo$/i.test(channel.replace(/\s+/g, '')) || MUSIC_MARKER.test(title);
  return known || official ? { artist, track } : null;
}

function videoRow(rawTitle: string, channel: string, stamp: unknown, platform: string): RowOutcome {
  if (!rawTitle) return 'missing-name';
  const title = decodeEntities(rawTitle)
    .replace(/^(watched|listened to|visto|has visto|escuchaste)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const music = title ? attributeVideo(title, channel) : null;
  if (!music) return 'not-music';
  const ts = readTakeoutDate(stamp);
  if (typeof ts === 'string') return ts;
  return {
    ts,
    ...music,
    album: '',
    source: 'youtube',
    msPlayed: 0,
    skipped: undefined,
    hasPlatform: platform !== 'Unknown',
  };
}

function takeoutRow(item: LooseRecord): RowOutcome | null {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const title = text(item.title);
  const header = text(item.header);
  const products = Array.isArray(item.products) ? item.products.join(' ') : '';
  const fromYoutube = /youtube/i.test(`${header} ${text(item.titleUrl)} ${products}`) || WATCH_PREFIX.test(title);
  if (!fromYoutube) return null;
  const subtitles: unknown[] = Array.isArray(item.subtitles) ? item.subtitles : [];
  const named = subtitles.find(entry => isRecord(entry) && typeof entry.name === 'string' && entry.name.trim());
  const channel = isRecord(named) ? String(named.name).trim() : 'YouTube';
  return videoRow(title, channel, item.time || item.timestamp, header || 'YouTube');
}

function jsonRow(item: unknown): RowOutcome {
  if (!isRecord(item)) return 'not-a-listen';
  const spotify = spotifyRow(item);
  if (spotify !== null && typeof spotify !== 'string') return spotify;
  const other = listenBrainzRow(item) ?? takeoutRow(item);
  return other ?? spotify ?? 'not-a-listen';
}

/** Takes parsed JSON, so the caller can tell a broken file from an empty one. */
export function auditJson(parsed: unknown, observer: AuditObserver = {}): FileAudit {
  const ledger = new Ledger(observer);
  const rows = rowsOf(parsed);
  if (!rows) return ledger.close(false);
  ledger.expect(rows.length);
  for (const item of rows) ledger.add(jsonRow(item));
  const recognized = ledger.plays.length > 0
    || Object.keys(ledger.skipped).some(reason => reason !== 'not-a-listen');
  return ledger.close(recognized);
}

// ── HTML: YouTube Takeout ───────────────────────────────────────────────────

function htmlToLines(html: string): string[] {
  return html
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (_, inner: string) => inner.replace(/<[^>]+>/g, ' '))
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|tr|td|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function auditHtml(text: string, observer: AuditObserver = {}): FileAudit {
  const ledger = new Ledger(observer);
  const lines = htmlToLines(text);
  const isDate = (line: string | undefined) => typeof readTakeoutDate(line) === 'number';
  const titles: number[] = [];
  lines.forEach((line, index) => { if (WATCH_PREFIX.test(line)) titles.push(index); });
  ledger.expect(titles.length);
  for (const index of titles) {
    const next = lines[index + 1];
    const channel = next && !isDate(next) ? next : 'YouTube';
    const stamp = [next, lines[index + 2], lines[index + 3]].find(isDate);
    ledger.add(videoRow(lines[index], channel, stamp, 'YouTube Takeout HTML'));
  }
  return ledger.close(titles.length > 0);
}

// ── From accepted rows to counted listens ───────────────────────────────────

const MIN_COUNTED_SPOTIFY_MS = 30_000;
const CROSS_SOURCE_WINDOW_MS = 10 * 60 * 1000;

function isCountable(play: AuditedPlay): boolean {
  return play.source !== 'spotify' || play.msPlayed <= 0 || play.msPlayed >= MIN_COUNTED_SPOTIFY_MS;
}

function richness(play: AuditedPlay): number {
  return (play.msPlayed > 0 ? 2 : 0) + (play.hasPlatform ? 1 : 0);
}

/** One listen reported by two services within ten minutes is kept once. */
function mergeAcrossSources(plays: AuditedPlay[]): { plays: AuditedPlay[]; merged: number } {
  if (new Set(plays.map(play => play.source)).size < 2) return { plays, merged: 0 };
  const groups = new Map<string, AuditedPlay[]>();
  for (const play of plays) {
    const key = `${play.artist.trim()}|||${play.track.trim()}`.toLowerCase();
    const group = groups.get(key);
    if (group) group.push(play);
    else groups.set(key, [play]);
  }
  const kept: AuditedPlay[] = [];
  let merged = 0;
  for (const group of groups.values()) {
    group.sort((a, b) => a.ts - b.ts);
    const groupKept: AuditedPlay[] = [];
    for (const play of group) {
      const previous = groupKept[groupKept.length - 1];
      if (previous && play.source !== previous.source && play.ts - previous.ts <= CROSS_SOURCE_WINDOW_MS) {
        if (richness(play) > richness(previous)) groupKept[groupKept.length - 1] = play;
        merged += 1;
      } else {
        groupKept.push(play);
      }
    }
    for (const play of groupKept) kept.push(play);
  }
  return { plays: kept, merged };
}

export interface CountedListens {
  plays: AuditedPlay[];
  shortPlays: number;
  merged: number;
}

/** Applies the museum's own counting rules to the accepted rows, in file order. */
export function countListens(accepted: readonly AuditedPlay[]): CountedListens {
  const named = accepted.map(play => {
    const artist = canonicalArtistName(play.artist);
    return artist === play.artist ? play : { ...play, artist };
  });
  const countable = named.filter(isCountable);
  // A file that only holds short plays is still somebody's history.
  const base = countable.length ? countable : named;
  const { plays, merged } = mergeAcrossSources(base);
  return { plays, shortPlays: named.length - base.length, merged };
}
