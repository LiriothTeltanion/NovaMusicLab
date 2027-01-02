import type { ArtistEnrichmentQueueItem, SnapshotFreshness, TopArtist } from '../../types';
import { dateKeyInTimeZone } from '../../utils/dataTrust';
import type { OfflineArtistKnowledge } from '../../utils/offlineArtistKnowledge';

/**
 * What the quality room reads before it draws anything: which artist opens the
 * room, which checks become grooves and in what order the dates happened.
 * Nothing here knows about a language, and the catalog itself is handed in
 * as a lookup, so these functions never load it.
 */

/** The parts of a catalog file this room checks. */
export type ArtistFile = Pick<
  OfflineArtistKnowledge,
  'musicbrainz' | 'curated' | 'wikidata' | 'bandMembers' | 'releaseGroups'
>;
export type FileLookup = (name: string) => ArtistFile | undefined;

/** What a complete file holds besides the name. */
export const FILE_FACTS = ['records', 'description', 'members', 'wikidata', 'site', 'photo'] as const;
export type FileFact = (typeof FILE_FACTS)[number];

/** True when the file says who plays what, whichever source said it. */
const holdsMembers = (file: ArtistFile) => Boolean(
  file.bandMembers?.length
  || file.wikidata?.members?.length
  || file.wikidata?.occupations?.length
  || file.wikidata?.instruments?.length,
);

const HOLDS: Record<FileFact, (file: ArtistFile) => boolean> = {
  records: file => file.releaseGroups.length > 0,
  description: file => Boolean(file.curated?.description || file.wikidata?.description),
  members: holdsMembers,
  wikidata: file => Boolean(file.wikidata?.id),
  site: file => Boolean(file.wikidata?.officialWebsites?.length),
  photo: file => Boolean(file.wikidata?.images?.length),
};

/** One artist of the archive read against the catalog. */
export interface ArtistReading extends TopArtist {
  rank: number;
  /** True when the catalog recognises the artist at all. */
  known: boolean;
  missing: FileFact[];
}

/** Reads every artist of the archive, in order of plays. */
export function readArtists(artists: readonly TopArtist[], lookup: FileLookup): ArtistReading[] {
  return artists.map((artist, index) => {
    const file = lookup(artist.name);
    const known = Boolean(file?.musicbrainz || file?.curated);
    return {
      ...artist,
      rank: index + 1,
      known,
      missing: file && known ? FILE_FACTS.filter(fact => !HOLDS[fact](file)) : [...FILE_FACTS],
    };
  });
}

/* ── The checks ───────────────────────────────────────────────────────────── */

export type CheckId = 'plays' | 'artists' | FileFact;

export interface Check {
  id: CheckId;
  have: number;
  total: number;
  /** Lit part of the groove, from 0 to 1. */
  ratio: number;
}

const sumPlays = (readings: readonly ArtistReading[]) => (
  readings.reduce((sum, reading) => sum + reading.plays, 0)
);

const check = (id: CheckId, have: number, total: number): Check => ({
  id,
  have,
  total,
  ratio: total > 0 ? have / total : 0,
});

/**
 * Every check of the record, outermost groove first. Plays and artists always
 * lead; the facts inside the files follow from the most to the least complete,
 * so the light retreats towards the label.
 */
export function readChecks(readings: readonly ArtistReading[]): Check[] {
  if (!readings.length) return [];
  const known = readings.filter(reading => reading.known);
  const facts = FILE_FACTS
    .map(fact => check(
      fact,
      readings.filter(reading => !reading.missing.includes(fact)).length,
      readings.length,
    ))
    .toSorted((left, right) => right.have - left.have);

  return [
    check('plays', sumPlays(known), sumPlays(readings)),
    check('artists', known.length, readings.length),
    ...facts,
  ];
}

/** The fact most files lack, or null when nothing is missing or nobody is known. */
export function weakestFact(checks: readonly Check[]): { id: FileFact; missing: number; total: number } | null {
  const known = checks.find(item => item.id === 'artists')?.have ?? 0;
  const last = checks.at(-1);
  if (!last || known === 0 || last.have >= last.total) return null;
  const fact = FILE_FACTS.find(id => id === last.id);
  return fact ? { id: fact, missing: last.total - last.have, total: last.total } : null;
}

/* ── Who opens the room ───────────────────────────────────────────────────── */

/** One large sleeve, four small ones and a caption fill the wall. */
export const SLEEVE_LIMIT = 5;

/** Sleeves with nothing printed on them. */
export interface BareSleeves {
  known: number;
  total: number;
  /** All blank sleeves of this kind. */
  count: number;
  sleeves: ArtistReading[];
  /** The ones that do not fit on the wall. */
  others: ArtistReading[];
}

export type Opening =
  /** No artist to check. */
  | { kind: 'empty' }
  /** The catalog has never heard of these artists. */
  | ({ kind: 'unknown' } & BareSleeves)
  /** The catalog recognises these artists and holds none of the facts. */
  | ({ kind: 'blank' } & BareSleeves)
  /** Every file says something, and this artist's still says the least. */
  | { kind: 'gaps'; total: number; count: number; lead: ArtistReading }
  /** Nothing is missing. */
  | { kind: 'complete'; total: number; lead: ArtistReading };

/** Chooses who opens the room: the most played artist with the emptiest kind of file. */
export function readOpening(readings: readonly ArtistReading[]): Opening {
  const total = readings.length;
  if (!total) return { kind: 'empty' };
  const known = readings.filter(reading => reading.known).length;

  const unknown = readings.filter(reading => !reading.known);
  const nameOnly = readings.filter(reading => reading.missing.length === FILE_FACTS.length);
  const bare = unknown.length ? unknown : nameOnly;
  if (bare.length) {
    return {
      kind: unknown.length ? 'unknown' : 'blank',
      known,
      total,
      count: bare.length,
      sleeves: bare.slice(0, SLEEVE_LIMIT),
      others: bare.slice(SLEEVE_LIMIT),
    };
  }

  const open = readings.filter(reading => reading.missing.length > 0);
  if (!open.length) return { kind: 'complete', total, lead: readings[0] };
  // Sorting is stable, so artists with equal gaps keep their order of plays.
  const [lead] = open.toSorted((left, right) => right.missing.length - left.missing.length);
  return { kind: 'gaps', total, count: open.length, lead };
}

/**
 * The review queue without gaps the museum has already closed. The queue only
 * looks at Wikidata, while a line-up may come from MusicBrainz and an open
 * photo from Commons. "Missing" printed beside either of them would be untrue.
 */
export function readQueue(
  queue: readonly ArtistEnrichmentQueueItem[],
  lookup: FileLookup,
  hasOpenPhoto: (name: string) => boolean,
): ArtistEnrichmentQueueItem[] {
  return queue
    .map(item => {
      const file = lookup(item.name);
      return {
        ...item,
        gaps: item.gaps.filter(gap => !(
          (gap === 'missing_member_or_role' && file && holdsMembers(file))
          || (gap === 'missing_image' && hasOpenPhoto(item.name))
        )),
      };
    })
    .filter(item => item.gaps.length > 0);
}

/* ── The record ───────────────────────────────────────────────────────────── */

/** Measures of the drawing, in the units of its square view box. */
export const RECORD = { size: 400, outer: 183, inner: 79, label: 58 } as const;

/** Radius of a groove, counted from the rim inwards. */
export function grooveRadius(index: number, count: number): number {
  if (count <= 1) return RECORD.outer;
  return RECORD.outer - ((RECORD.outer - RECORD.inner) / (count - 1)) * index;
}

/* ── The dates ────────────────────────────────────────────────────────────── */

export type DateStopId = 'listening' | 'archive' | 'enrichment' | 'pulse';

export interface DateStop {
  id: DateStopId;
  /** Calendar day in the time zone of the analysis. */
  day: string;
  /** Whole days since the stop before it. Null on the first one. */
  daysLater: number | null;
}

const DAY_MS = 86_400_000;

/** Calendar day of a stored date or timestamp, or null when it cannot be read. */
function dayOf(value: string | null, timeZone: string): string | null {
  const time = value ? Date.parse(value) : Number.NaN;
  if (!value || !Number.isFinite(time)) return null;
  // A bare day is already a calendar day: shifting it could move it to another.
  return value.length === 10 ? value : dateKeyInTimeZone(new Date(time), timeZone);
}

/** The dated layers of the archive in the order they happened, oldest first. */
export function readDateStops(freshness: SnapshotFreshness, timeZone: string): DateStop[] {
  const stored: Array<[DateStopId, string | null]> = [
    ['listening', freshness.observedThrough],
    ['pulse', freshness.recentPulseSyncedAt],
    ['enrichment', freshness.enrichmentGeneratedAt],
    ['archive', freshness.datasetGeneratedAt],
  ];
  const dated = stored
    .flatMap(([id, value]) => {
      const day = dayOf(value, timeZone);
      return day ? [{ id, day }] : [];
    })
    .toSorted((left, right) => left.day.localeCompare(right.day));

  return dated.map((stop, index) => ({
    ...stop,
    daysLater: index
      ? Math.round((Date.parse(stop.day) - Date.parse(dated[index - 1].day)) / DAY_MS)
      : null,
  }));
}
