import type { MusicDnaData, YearlyEra } from '../../types';
import { findTrackOwner } from '../records/trackOwner';
import { hashSeed } from '../../utils/seededRandom';
import { artistKey } from './artistFacts';

/**
 * Data and geometry of the shelf of years: one stack of record spines per
 * year, as tall as its plays, with a record standing on top. Nothing here
 * touches the page, so every number the shelf draws can be checked by a test.
 */

/** Spines of the tallest stack, at most. Above this they stop reading as records. */
const MAX_SPINES = 52;
/** Box of one stack: every measure below is in hundredths of its width. */
export const STACK_WIDTH = 100;
/** Height one full spine takes, its shadow line included. */
export const SPINE_PITCH = 7;
const SPINE_GAP = 1;
/** How far a spine may sit from the edge of the pile, as a hand leaves it. */
const MAX_NUDGE = 5;
/** Cool inks a spine can be printed in. The sheet gives each number its colour. */
export const SPINE_INKS = 6;

const ROUND_STEPS = [1, 2, 2.5, 5, 10];

/**
 * Plays that one spine stands for: the smallest round number that keeps the
 * loudest year inside the shelf. Always a whole number of plays.
 */
export function spineUnit(loudest: number, maxSpines = MAX_SPINES): number {
  if (!Number.isFinite(loudest) || loudest <= maxSpines) return 1;
  const atLeast = loudest / maxSpines;
  const power = 10 ** Math.floor(Math.log10(atLeast));
  const step = ROUND_STEPS.find(candidate => candidate * power >= atLeast && Number.isInteger(candidate * power));
  return (step ?? 10) * power;
}

export interface Spine {
  x: number;
  y: number;
  width: number;
  height: number;
  ink: number;
}

/** Height of a stack in the units of its box, exactly proportional to the plays. */
export function stackHeight(plays: number, unit: number): number {
  return unit > 0 && plays > 0 ? (plays / unit) * SPINE_PITCH : 0;
}

/**
 * Spines of one year from the shelf up. Each full spine is `unit` plays and the
 * one on top is only as thick as the plays left over, so the height is exact.
 * Inks and nudges come from the year, so the pile looks the same every visit.
 */
export function buildSpines(year: number, plays: number, unit: number): Spine[] {
  const total = stackHeight(plays, unit);
  const count = Math.ceil(total / SPINE_PITCH - 1e-9);
  let previousInk = -1;

  return Array.from({ length: count }, (_, index) => {
    const seed = hashSeed(`${year}:${index}`);
    const bottom = total - index * SPINE_PITCH;
    const thickness = Math.min(SPINE_PITCH, bottom);
    const nudge = (seed >>> 8) % (MAX_NUDGE + 1);
    const short = (seed >>> 14) % (MAX_NUDGE + 1);
    // Two neighbours in the same ink would read as one thick record.
    const ink = seed % SPINE_INKS === previousInk ? (previousInk + 1) % SPINE_INKS : seed % SPINE_INKS;
    previousInk = ink;
    return {
      x: nudge,
      y: bottom - thickness,
      width: STACK_WIDTH - nudge - short,
      height: Math.max(thickness - SPINE_GAP, Math.min(thickness, 0.8)),
      ink,
    };
  });
}

const trim = (value: number) => Math.round(value * 100) / 100;

/** One path per ink, so a shelf of hundreds of spines stays a few dozen shapes. */
export function spinePaths(spines: readonly Spine[]): Array<{ ink: number; d: string }> {
  return Array.from({ length: SPINE_INKS }, (_, ink) => ({
    ink,
    d: spines
      .filter(spine => spine.ink === ink)
      .map(spine => `M${trim(spine.x)} ${trim(spine.y)}h${trim(spine.width)}v${trim(spine.height)}h${trim(-spine.width)}z`)
      .join(''),
  })).filter(path => path.d);
}

/** Short printed lines on the full spines: without them a pile reads as a ruler. */
export function spinePrint(year: number, spines: readonly Spine[]): string {
  return spines
    .filter(spine => spine.height > SPINE_PITCH - SPINE_GAP - 0.01)
    .map((spine, index) => {
      const seed = hashSeed(`${index}:${year}`);
      const from = spine.x + 8 + (seed % 9);
      const length = 14 + ((seed >>> 6) % 26);
      return `M${trim(from)} ${trim(spine.y + spine.height / 2)}h${length}`;
    })
    .join('');
}

/** The record that stands for an artist, and which list of the archive it comes from. */
export interface LeaderRecord {
  artist: string;
  title: string;
  kind: 'album' | 'track';
  plays: number;
}

/**
 * Most played record of an artist in the whole archive. Without one in the top
 * list their most played song stands in, and without that there is none: the
 * shelf then shows a plain sleeve instead of guessing a title.
 */
export function readLeaderRecord(
  data: Pick<MusicDnaData, 'top_albums' | 'top_tracks'>,
  artist: string,
): LeaderRecord | null {
  const key = artistKey(artist);
  if (!key) return null;
  const album = data.top_albums.find(item => artistKey(item.artist) === key);
  if (album) return { artist: album.artist, title: album.title, kind: 'album', plays: album.plays };
  const track = data.top_tracks.find(item => artistKey(item.artist) === key);
  return track ? { artist: track.artist, title: track.title, kind: 'track', plays: track.plays } : null;
}

/** The song of a year. `artist` is null when the archive cannot say whose it is. */
export interface YearSong {
  title: string;
  artist: string | null;
}

/** `top_artist` and `top_track` are two separate facts, so the song gets its own owner. */
export function readYearSong(
  data: Pick<MusicDnaData, 'top_tracks' | 'obsessions'>,
  era: Pick<YearlyEra, 'top_artist' | 'top_track'>,
): YearSong | null {
  const title = era.top_track?.trim();
  if (!title) return null;
  return { title, artist: findTrackOwner(data, title, { artist: era.top_artist })?.artist ?? null };
}

/** The song with the most plays of the archive, when it played more than once. */
export function readEncore(data: Pick<MusicDnaData, 'top_tracks'>): MusicDnaData['top_tracks'][number] | null {
  const most = Math.max(0, ...data.top_tracks.map(track => track.plays));
  const song = data.top_tracks.find(track => track.plays === most);
  return song?.title && song.artist && most > 1 ? song : null;
}

export interface ShelfYear {
  year: number;
  plays: number;
  /** Most played artist of the year, or an empty string when the archive has none. */
  leader: string;
  record: LeaderRecord | null;
  song: YearSong | null;
  /** The last year, still open on the day the archive ends. */
  toDate: boolean;
  /** Plays as a share of the loudest year, from 0 to 1. */
  ratio: number;
  /** Height of the stack in the units of its box. */
  height: number;
  paths: Array<{ ink: number; d: string }>;
  print: string;
}

export interface YearShelf {
  years: ShelfYear[];
  /** Plays each spine stands for. */
  unit: number;
  loudest: ShelfYear | null;
  /** Fewest plays among the years that are already over. Null with fewer than two. */
  quietest: ShelfYear | null;
  /** Height of the tallest stack, which sets the height of the shelf. */
  height: number;
}

/** Years of the archive from the first to the last, whatever order they arrived in. */
export function orderedEras(data: Pick<MusicDnaData, 'yearly_eras'>): YearlyEra[] {
  return data.yearly_eras
    .filter(era => Number.isFinite(era.year) && Number.isFinite(era.plays))
    .toSorted((left, right) => left.year - right.year);
}

/** Everything the shelf draws, in calendar order. Years without plays keep their place. */
export function buildYearShelf(data: MusicDnaData, partialYear: number | null = null): YearShelf {
  const eras = orderedEras(data);
  const most = Math.max(0, ...eras.map(era => era.plays));
  const unit = spineUnit(most);

  const years = eras.map<ShelfYear>(era => {
    const plays = Math.max(0, era.plays);
    const leader = era.top_artist?.trim() ?? '';
    const spines = buildSpines(era.year, plays, unit);
    return {
      year: era.year,
      plays,
      leader,
      record: leader ? readLeaderRecord(data, leader) : null,
      song: readYearSong(data, era),
      toDate: era.year === partialYear,
      ratio: most ? plays / most : 0,
      height: stackHeight(plays, unit),
      paths: spinePaths(spines),
      print: spinePrint(era.year, spines),
    };
  });

  const closed = years.filter(item => item.plays > 0 && !item.toDate);
  const loudest = most ? years.find(item => item.plays === most) ?? null : null;
  const quietest = closed.length > 1
    ? closed.reduce((low, item) => (item.plays < low.plays ? item : low))
    : null;

  return {
    years,
    unit,
    loudest,
    quietest: quietest && quietest.year !== loudest?.year ? quietest : null,
    height: stackHeight(most, unit),
  };
}

/** Artists who led the most years, with those years. Empty when nobody is named. */
export function readLeadership(years: readonly ShelfYear[]): Array<{ name: string; years: number[] }> {
  const led = new Map<string, { name: string; years: number[] }>();
  for (const item of years) {
    if (!item.leader || !item.plays) continue;
    const key = artistKey(item.leader);
    const entry = led.get(key) ?? { name: item.leader, years: [] };
    entry.years.push(item.year);
    led.set(key, entry);
  }
  return [...led.values()].toSorted((left, right) => right.years.length - left.years.length);
}
