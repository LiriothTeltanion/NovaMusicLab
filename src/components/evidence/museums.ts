import type { MusicDnaData, TopArtist } from '../../types';
import { normalizeCatalogName } from '../../utils/catalogName';
import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import type { ArtistOverlapResult } from '../../utils/museumCompare';
import { artistKey } from './artistFacts';
import { readArtistStory, type ArtistStory } from './stories';

/**
 * What the museums room reads from one listening archive, and from two of them
 * face to face: which sleeve stands for a museum, which artists go in the
 * chart and how long each bar is. The sentences live in `museumsHeadlines.ts`.
 */

export type MuseumSide = 'a' | 'b';

/** A record, or a song when the archive keeps no albums, as one museum played it. */
export interface MuseumRecord {
  artist: string;
  title: string;
  kind: 'album' | 'track';
  plays: number;
}

/** Same artist, whatever the accents, case or punctuation each archive wrote. */
export function sameArtist(left: string, right: string): boolean {
  const key = normalizeCatalogName(left);
  // A name made only of symbols normalizes to nothing and would match any other.
  return key ? key === normalizeCatalogName(right) : artistKey(left) === artistKey(right);
}

/** "museum A" in the reader's language, for use inside a sentence. */
export function museumName(side: MuseumSide, lang: Lang): string {
  return pickLanguage(lang, side === 'a'
    ? { en: 'museum A', es: 'museo A', he: 'מוזיאון א׳' }
    : { en: 'museum B', es: 'museo B', he: 'מוזיאון ב׳' });
}

export const otherSide = (side: MuseumSide): MuseumSide => (side === 'a' ? 'b' : 'a');

/** Percent with one decimal at most. A tiny share says so instead of reading 0%. */
export function formatShare(share: number, lang: Lang): string {
  const format = new Intl.NumberFormat(localeFor(lang), { style: 'percent', maximumFractionDigits: 1 });
  return share > 0 && share < 0.0005 ? `<${format.format(0.001)}` : format.format(share);
}

/**
 * The share of names two museums have in common, as the room prints it. The
 * comparison rounds to one decimal, so a handful of names among thousands comes
 * back as zero, and a zero next to "3 names" would be false.
 */
export function formatOverlap(overlapPct: number, sharedCount: number, lang: Lang): string {
  const format = new Intl.NumberFormat(localeFor(lang), { maximumFractionDigits: 1 });
  if (overlapPct > 0 || !sharedCount) return format.format(overlapPct);
  const least = format.format(0.1);
  return pickLanguage(lang, { en: `Less than ${least}`, es: `Menos del ${least}`, he: `פחות מ־${least}` });
}

/** Signed change of museum B against museum A, or a dash when A has nothing to divide by. */
export function formatChange(diffPct: number | null, lang: Lang): string {
  if (diffPct === null || !Number.isFinite(diffPct)) return '—';
  const format = new Intl.NumberFormat(localeFor(lang), {
    style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero', useGrouping: 'always',
  });
  return format.format(diffPct / 100);
}

/* ── One museum ───────────────────────────────────────────────────────────── */

export interface MuseumOpening {
  /** The sleeve that stands for the whole museum: its most played record. */
  record: MuseumRecord | null;
  /** What the archive knows about the artist on that sleeve. */
  story: ArtistStory | null;
}

/**
 * Chooses the sleeve a museum shows to the other one. The sentence above it is
 * always about the same artist, so the picture and the words never disagree.
 */
export function readOpening(data: MusicDnaData): MuseumOpening {
  const album = data.top_albums.find(item => item.title.trim());
  const song = data.top_tracks.find(item => item.title.trim());
  const lead = album ?? song;
  const record: MuseumRecord | null = lead
    ? { artist: lead.artist, title: lead.title, plays: lead.plays, kind: album ? 'album' : 'track' }
    : null;
  const name = record?.artist ?? data.top_artists[0]?.name;
  return { record, story: name ? readArtistStory(data, name) : null };
}

export interface MuseumCompanion {
  story: ArtistStory;
  /** True when the whole archive is this one artist. */
  alone: boolean;
}

/**
 * The next artist worth meeting before a second museum arrives: the most played
 * one, or the runner-up when the sleeve already belongs to the most played.
 */
export function readCompanion(data: MusicDnaData, opening: MuseumOpening): MuseumCompanion | null {
  const onSleeve = opening.record?.artist ?? opening.story?.name;
  const next = data.top_artists.find(artist => !onSleeve || !sameArtist(artist.name, onSleeve));
  if (next) {
    const story = readArtistStory(data, next.name);
    return story ? { story, alone: false } : null;
  }
  const alone = data.top_artists.length === 1 && data.core_metrics.unique_artists <= 1;
  return alone && opening.story ? { story: opening.story, alone } : null;
}

/* ── Artists two museums share ────────────────────────────────────────────── */

export interface WingSide {
  plays: number;
  /** Part of that museum's plays, from 0 to 1. Null when the museum has no total. */
  share: number | null;
  /** Length of the bar, from 0 to 1, on the one scale both sides use. */
  length: number;
  /** The artist's most played record in that museum. */
  record: MuseumRecord | null;
}

export interface WingRow {
  name: string;
  /** Empty when no museum knows it. */
  genre: string;
  country: string;
  a: WingSide;
  b: WingSide;
}

export interface Wings {
  /** What the bars measure. */
  mode: 'plays' | 'share';
  /** The museum with more plays, and how many times more, rounded down. */
  bigger: MuseumSide | null;
  factor: number;
  rows: WingRow[];
}

/** From this difference in size on, bars of plays would only repeat which museum is bigger. */
export const SHARE_FACTOR = 3;

const isKnown = (value: string | undefined): value is string => (
  Boolean(value) && value !== 'Unknown' && value !== 'Unclassified'
);

/** Most played record of each wanted artist. Albums first, songs for whoever has none. */
function recordsByArtist(data: MusicDnaData, wanted: ReadonlySet<string>): Map<string, MuseumRecord> {
  const found = new Map<string, MuseumRecord>();
  for (const kind of ['album', 'track'] as const) {
    for (const item of kind === 'album' ? data.top_albums : data.top_tracks) {
      const key = normalizeCatalogName(item.artist);
      if (!wanted.has(key) || found.has(key) || !item.title.trim()) continue;
      found.set(key, { artist: item.artist, title: item.title, plays: item.plays, kind });
    }
  }
  return found;
}

/** Genre and country of each wanted artist, from whichever museum knows them. */
function factsByArtist(
  museums: readonly MusicDnaData[],
  wanted: ReadonlySet<string>,
): Map<string, { genre: string; country: string }> {
  const found = new Map<string, { genre: string; country: string }>();
  const note = (name: string, genre: string, country: string) => {
    const key = normalizeCatalogName(name);
    if (!wanted.has(key)) return;
    const known = found.get(key);
    found.set(key, {
      genre: known?.genre || (isKnown(genre) ? genre : ''),
      country: known?.country || (isKnown(country) ? country : ''),
    });
  };
  for (const museum of museums) {
    for (const artist of museum.top_artists) note(artist.name, artist.genre, artist.country);
  }
  const complete = () => [...wanted].every(key => found.get(key)?.genre && found.get(key)?.country);
  for (const museum of museums) {
    // The catalogue has thousands of names, so it is only read for what is still missing.
    if (complete()) break;
    for (const artist of museum.artist_genre_catalog ?? []) {
      note(artist.name, artist.automaticGenre, artist.country);
    }
  }
  return found;
}

function shareOf(plays: number, data: MusicDnaData): number | null {
  const total = data.core_metrics.total_plays;
  return total > 0 ? Math.min(1, plays / total) : null;
}

/** What a bar measures on one side of a row. */
export function wingValue(side: WingSide, mode: Wings['mode']): number {
  return mode === 'share' ? side.share ?? 0 : side.plays;
}

/**
 * Shapes the shared artists as a butterfly: one row per artist, one bar to each
 * side, one scale for both. When one museum is several times the size of the
 * other, the bars turn into the part of each museum an artist takes up.
 */
export function readWings(a: MusicDnaData, b: MusicDnaData, overlap: ArtistOverlapResult): Wings {
  const totalA = a.core_metrics.total_plays;
  const totalB = b.core_metrics.total_plays;
  const small = Math.min(totalA, totalB);
  const factor = small > 0 ? Math.max(totalA, totalB) / small : 0;
  const mode = factor >= SHARE_FACTOR ? 'share' : 'plays';

  const wanted = new Set(overlap.shared.map(artist => normalizeCatalogName(artist.name)));
  const facts = factsByArtist([a, b], wanted);
  const recordsA = recordsByArtist(a, wanted);
  const recordsB = recordsByArtist(b, wanted);
  const rows = overlap.shared.map((artist): WingRow => {
    const key = normalizeCatalogName(artist.name);
    return {
      name: artist.name,
      genre: facts.get(key)?.genre ?? '',
      country: facts.get(key)?.country ?? '',
      a: { plays: artist.playsA, share: shareOf(artist.playsA, a), length: 0, record: recordsA.get(key) ?? null },
      b: { plays: artist.playsB, share: shareOf(artist.playsB, b), length: 0, record: recordsB.get(key) ?? null },
    };
  });

  const longest = Math.max(0, ...rows.flatMap(row => [wingValue(row.a, mode), wingValue(row.b, mode)]));
  for (const row of rows) {
    for (const side of [row.a, row.b]) {
      side.length = longest > 0 ? wingValue(side, mode) / longest : 0;
    }
  }

  return {
    mode,
    bigger: totalA === totalB ? null : totalA > totalB ? 'a' : 'b',
    factor: Math.floor(factor),
    rows,
  };
}

/**
 * Shared artists by how much of both museums they fill. An artist huge in one
 * museum and barely heard in the other does not stand for what they share.
 */
export function byCommonGround(rows: readonly WingRow[]): WingRow[] {
  const common = (row: WingRow) => Math.min(row.a.share ?? 0, row.b.share ?? 0);
  return rows.toSorted((left, right) => common(right) - common(left));
}

/* ── The sentence over two museums ────────────────────────────────────────── */

export type PairFinding =
  /** One archive, or both, hold no artists. `heard` is the one that does. */
  | { kind: 'silent'; heard: MuseumSide | null }
  /** The same cover on both sleeves. */
  | { kind: 'same-record'; record: MuseumRecord }
  | { kind: 'same-leader'; name: string }
  | { kind: 'bridge'; name: string; playsA: number; playsB: number }
  /** `leaders` is null when a tie leaves a museum without one clear leader. */
  | { kind: 'apart'; leaders: [string, string] | null; certain: boolean };

/** The first of a list only leads it when the second does not tie. */
function clearFirst<Item extends { plays: number }>(items: readonly Item[]): Item | null {
  const [first, second] = items;
  return first && (!second || first.plays > second.plays) ? first : null;
}

/** Same record or song, however each archive spelled the title. */
export function sameTitle(left: MuseumRecord, right: MuseumRecord): boolean {
  return left.kind === right.kind
    && (normalizeCatalogName(left.title) || left.title) === (normalizeCatalogName(right.title) || right.title);
}

/** The record both museums play more than any other, if there is one. */
function sameRecord(a: MusicDnaData, b: MusicDnaData): MuseumRecord | null {
  const [onA, onB] = [readOpening(a).record, readOpening(b).record];
  if (!onA || !onB || !sameTitle(onA, onB) || !sameArtist(onA.artist, onB.artist)) return null;
  const leads = (data: MusicDnaData) => clearFirst(onA.kind === 'album' ? data.top_albums : data.top_tracks);
  return leads(a) && leads(b) ? onA : null;
}

/** The strongest true thing to say about two museums, in this order. */
export function readPair(
  a: MusicDnaData,
  b: MusicDnaData,
  overlap: ArtistOverlapResult,
  wings: Wings,
): PairFinding {
  const topA = a.top_artists[0]?.name;
  const topB = b.top_artists[0]?.name;
  if (!topA || !topB) return { kind: 'silent', heard: topA ? 'a' : topB ? 'b' : null };
  const record = sameRecord(a, b);
  if (record) return { kind: 'same-record', record };
  if (sameArtist(topA, topB)) return { kind: 'same-leader', name: topA };

  const bridge = byCommonGround(wings.rows)[0];
  if (bridge) return { kind: 'bridge', name: bridge.name, playsA: bridge.a.plays, playsB: bridge.b.plays };

  const leaderA = clearFirst(a.top_artists);
  const leaderB = clearFirst(b.top_artists);
  return {
    kind: 'apart',
    leaders: leaderA && leaderB ? [leaderA.name, leaderB.name] : null,
    // Two partial lists without a name in common may still share one further down.
    certain: overlap.scopeA.complete && overlap.scopeB.complete,
  };
}

/** The artist the headline names, or the one with the most common ground. */
export function meetingRow(finding: PairFinding, wings: Wings): WingRow | null {
  const ranked = byCommonGround(wings.rows);
  const named = finding.kind === 'same-leader' ? finding.name
    : finding.kind === 'same-record' ? finding.record.artist
      : null;
  return (named ? ranked.find(row => sameArtist(row.name, named)) : undefined) ?? ranked[0] ?? null;
}

/** Couples for the middle column: the artist the headline names goes first. */
export function meetingCouples(finding: PairFinding, wings: Wings, limit = 3): WingRow[] {
  const first = meetingRow(finding, wings);
  if (!first) return [];
  return [first, ...byCommonGround(wings.rows).filter(row => row !== first)].slice(0, limit);
}

/**
 * Finds which artist room a name can open. Rooms follow the ranking of the
 * active museum, and a name outside it would open on somebody else.
 */
export function artistRooms(data: MusicDnaData): (name: string) => string | null {
  const keyOf = (name: string) => normalizeCatalogName(name) || artistKey(name);
  const rooms = new Map<string, string>();
  for (const { name } of data.top_artists) {
    if (!rooms.has(keyOf(name))) rooms.set(keyOf(name), name);
  }
  return name => rooms.get(keyOf(name)) ?? null;
}

/** The same artist as each museum wrote the name, with what each archive knows. */
export function storyIn(data: MusicDnaData, name: string): ArtistStory | null {
  const own = data.top_artists.find(artist => sameArtist(artist.name, name));
  return own ? readArtistStory(data, own.name) : null;
}

/* ── Artists only one museum plays ────────────────────────────────────────── */

export interface SoloArtist {
  name: string;
  plays: number;
  genre: string;
  country: string;
  record: MuseumRecord | null;
}

/** The most played artists of one museum that the other does not have. */
export function readSolo(data: MusicDnaData, artists: readonly TopArtist[], limit = 6): SoloArtist[] {
  const first = artists.slice(0, limit);
  const records = recordsByArtist(data, new Set(first.map(artist => normalizeCatalogName(artist.name))));
  return first.map(artist => ({
    name: artist.name,
    plays: artist.plays,
    genre: isKnown(artist.genre) ? artist.genre : '',
    country: isKnown(artist.country) ? artist.country : '',
    record: records.get(normalizeCatalogName(artist.name)) ?? null,
  }));
}
