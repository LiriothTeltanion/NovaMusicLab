/**
 * Row validation for untrusted listening exports.
 *
 * A row is never trusted: only own properties are read, numbers must be
 * finite, timestamps must be unambiguous and inside a plausible range, and
 * names are cleaned before they become keys. A bad row is counted, not thrown.
 */
import { DiscoveryInputError } from './errors';
import { civilFromDays, daysFromCivil, DAY_MS } from './timeZone';
import type {
  ListeningEventInput,
  ListeningIngestReport,
  ListeningRowRejection,
  NormalizedListeningEvent,
} from './types';

/** Last.fm launched in 2002: nothing earlier can be a real scrobble. */
export const DEFAULT_EARLIEST_TIMESTAMP = Date.UTC(2002, 0, 1);
/** Hard ceiling that also bounds the work a hostile timestamp can cause. */
export const DEFAULT_LATEST_TIMESTAMP = Date.UTC(2100, 0, 1);

const MAX_RAW_TEXT_LENGTH = 4096;
const MAX_NAME_LENGTH = 512;

// Control characters and explicit bidirectional overrides have no place in a
// name: they break keys and can disguise text in a right-to-left interface.
const UNSAFE_NAME_CHARACTERS = /[\p{Cc}‪-‮⁦-⁩]/gu;

const ISO_INSTANT_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?(?:([Zz])|([+-])(\d{2}):?(\d{2}))$/;

export interface EventNormalizerOptions {
  earliestTimestamp?: number;
  latestTimestamp?: number;
  canonicalizeArtist?: (name: string) => string;
}

export interface EventNormalizer {
  /** Returns a clean event, or the reason the row was rejected. */
  normalize(row: unknown): NormalizedListeningEvent | ListeningRowRejection;
  report(): ListeningIngestReport;
}

/** Cleans a name. Returns null when nothing usable is left. */
export function cleanName(value: string): string | null {
  const cleaned = value.normalize('NFC').replace(UNSAFE_NAME_CHARACTERS, '').trim();
  return cleaned === '' ? null : cleaned;
}

/** Parses an ISO 8601 instant that carries `Z` or a numeric offset. */
export function parseIsoInstant(value: string): number | null {
  if (value.length > 40) return null;
  const match = ISO_INSTANT_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  const millisecond = match[7] === undefined ? 0 : Math.floor(Number(`0.${match[7]}`) * 1000);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;

  const dayNumber = daysFromCivil(year, month, day);
  // Reject impossible dates such as February 30 instead of rolling them over.
  const roundTrip = civilFromDays(dayNumber);
  if (roundTrip.month !== month || roundTrip.day !== day) return null;

  let offsetMinutes = 0;
  if (match[8] === undefined) {
    const offsetHours = Number(match[10]);
    const offsetRest = Number(match[11]);
    if (offsetHours > 14 || offsetRest > 59) return null;
    offsetMinutes = (match[9] === '-' ? -1 : 1) * (offsetHours * 60 + offsetRest);
  }
  return dayNumber * DAY_MS + hour * 3_600_000 + minute * 60_000 + second * 1000 + millisecond - offsetMinutes * 60_000;
}

function readTimestamp(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return parseIsoInstant(value.trim());
  if (Object.prototype.toString.call(value) === '[object Date]') {
    const time = (value as Date).getTime();
    return Number.isFinite(time) ? time : null;
  }
  return null;
}

function emptyRejections(): Record<ListeningRowRejection, number> {
  return {
    'not-an-object': 0,
    'unreadable-row': 0,
    'invalid-timestamp': 0,
    'timestamp-out-of-range': 0,
    'invalid-artist': 0,
    'oversized-text': 0,
  };
}

function resolveBound(value: number | undefined, fallback: number, label: string): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new DiscoveryInputError('invalid-option', `${label} must be a finite number of milliseconds.`);
  }
  return value;
}

export function createEventNormalizer(options: EventNormalizerOptions = {}): EventNormalizer {
  const earliest = Math.max(0, resolveBound(options.earliestTimestamp, DEFAULT_EARLIEST_TIMESTAMP, 'earliestTimestamp'));
  const latest = Math.min(
    DEFAULT_LATEST_TIMESTAMP,
    resolveBound(options.latestTimestamp, DEFAULT_LATEST_TIMESTAMP, 'latestTimestamp'),
  );
  const canonicalize = typeof options.canonicalizeArtist === 'function' ? options.canonicalizeArtist : null;

  // Most rows repeat a name already seen, so each spelling is cleaned once.
  // `null` marks an unusable name, `false` an oversized one.
  const artistCache = new Map<string, string | null | false>();
  const textCache = new Map<string, string | null>();
  const rejected = emptyRejections();
  let received = 0;
  let accepted = 0;
  let withoutTrack = 0;
  let discardedOptionalValues = 0;

  function resolveArtist(raw: string): string | null | false {
    const cached = artistCache.get(raw);
    if (cached !== undefined) return cached;
    let resolved: string | null | false;
    if (raw.length > MAX_RAW_TEXT_LENGTH) {
      resolved = false;
    } else {
      let name = cleanName(raw);
      if (name !== null && canonicalize) {
        let canonical: unknown;
        try {
          canonical = canonicalize(name);
        } catch {
          canonical = undefined;
        }
        if (typeof canonical === 'string' && canonical.length <= MAX_RAW_TEXT_LENGTH) {
          name = cleanName(canonical) ?? name;
        }
      }
      resolved = name === null ? null : name.length > MAX_NAME_LENGTH ? false : name;
    }
    artistCache.set(raw, resolved);
    return resolved;
  }

  function resolveOptionalText(raw: unknown): string | null {
    if (raw === undefined || raw === null) return null;
    if (typeof raw !== 'string') {
      discardedOptionalValues += 1;
      return null;
    }
    let resolved = textCache.get(raw);
    if (resolved === undefined) {
      resolved = null;
      if (raw.length <= MAX_RAW_TEXT_LENGTH) {
        const cleaned = cleanName(raw);
        resolved = cleaned !== null && cleaned.length <= MAX_NAME_LENGTH ? cleaned : null;
      }
      textCache.set(raw, resolved);
    }
    if (resolved === null && raw.trim() !== '') discardedOptionalValues += 1;
    return resolved;
  }

  function reject(reason: ListeningRowRejection): ListeningRowRejection {
    rejected[reason] += 1;
    return reason;
  }

  function own(row: object, key: string): unknown {
    return Object.hasOwn(row, key) ? (row as Record<string, unknown>)[key] : undefined;
  }

  function normalize(row: unknown): NormalizedListeningEvent | ListeningRowRejection {
    received += 1;
    if (typeof row !== 'object' || row === null || Array.isArray(row)) return reject('not-an-object');

    let rawTs: unknown;
    let rawArtist: unknown;
    let rawTrack: unknown;
    let rawAlbum: unknown;
    let rawDuration: unknown;
    let rawSkipped: unknown;
    try {
      rawTs = own(row, 'ts');
      rawArtist = own(row, 'artist');
      rawTrack = own(row, 'track');
      rawAlbum = own(row, 'album');
      rawDuration = own(row, 'msPlayed') ?? own(row, 'ms_played');
      rawSkipped = own(row, 'skipped');
    } catch {
      return reject('unreadable-row');
    }

    const ts = readTimestamp(rawTs);
    if (ts === null) return reject('invalid-timestamp');
    if (ts < earliest || ts > latest) return reject('timestamp-out-of-range');

    if (typeof rawArtist !== 'string') return reject('invalid-artist');
    const artist = resolveArtist(rawArtist);
    if (artist === false) return reject('oversized-text');
    if (artist === null) return reject('invalid-artist');

    const track = resolveOptionalText(rawTrack);
    const album = resolveOptionalText(rawAlbum);

    let msPlayed: number | null = null;
    if (rawDuration !== undefined && rawDuration !== null) {
      if (typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration >= 0 && rawDuration <= DAY_MS) {
        msPlayed = rawDuration;
      } else {
        discardedOptionalValues += 1;
      }
    }

    let skipped: boolean | null = null;
    if (rawSkipped !== undefined && rawSkipped !== null) {
      if (typeof rawSkipped === 'boolean') skipped = rawSkipped;
      else discardedOptionalValues += 1;
    }

    accepted += 1;
    if (track === null) withoutTrack += 1;
    return { ts, artist, track, album, msPlayed, skipped };
  }

  return {
    normalize,
    report: () => ({ received, accepted, rejected: { ...rejected }, withoutTrack, discardedOptionalValues }),
  };
}

/**
 * Validates rows one by one. Rejected rows are counted in the report and left
 * out; the order of the accepted events follows the input.
 */
export function normalizeListeningEvents(
  rows: ReadonlyArray<ListeningEventInput>,
  options: EventNormalizerOptions = {},
): { events: NormalizedListeningEvent[]; report: ListeningIngestReport } {
  if (!Array.isArray(rows)) {
    throw new DiscoveryInputError('invalid-events', 'Listening events must be an array of rows.');
  }
  const normalizer = createEventNormalizer(options);
  const events: NormalizedListeningEvent[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    const result = normalizer.normalize(rows[index]);
    if (typeof result !== 'string') events.push(result);
  }
  return { events, report: normalizer.report() };
}
