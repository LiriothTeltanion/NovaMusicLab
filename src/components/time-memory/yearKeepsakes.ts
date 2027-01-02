import type { MusicDnaData, Obsession, YearlyEra } from '../../types';
import { artistFacts, artistSleeve, nameKey, trackKey } from './roomFacts';

export interface SheetCover {
  artist: string;
  title: string;
  kind: 'album' | 'track';
}

/** Songs that looped in one year, each on its strongest day, strongest first. */
export function loopsOfYear(data: MusicDnaData, year: number): Obsession[] {
  const songs = new Map<string, Obsession>();
  for (const loop of data.obsessions ?? []) {
    if (!loop.date.startsWith(`${year}-`)) continue;
    const key = trackKey(loop.artist, loop.track);
    const known = songs.get(key);
    if (!known || loop.count > known.count) songs.set(key, loop);
  }
  return [...songs.values()].sort((a, b) => b.count - a.count);
}

const SHEET_SIZES = [9, 6, 4];

/**
 * Covers that belong to a year by a date: its leader, its loops and its long
 * sessions. Returns nothing when they cannot fill a sheet, because padding it
 * with records from other years would be a lie.
 */
export function contactSheet(data: MusicDnaData, era: YearlyEra): SheetCover[] {
  const covers = new Map<string, SheetCover>();
  const add = (cover: SheetCover) => {
    const key = trackKey(cover.artist, cover.title);
    if (!covers.has(key)) covers.set(key, cover);
  };
  const addArtist = (artist: string) => {
    const facts = artistFacts(data, artist);
    const sleeve = artistSleeve(facts, era.year);
    if (sleeve.basis !== 'none') add({ artist: facts.name, title: sleeve.title, kind: sleeve.kind });
  };

  addArtist(era.top_artist);
  const artistsShown = new Set([nameKey(era.top_artist)]);
  for (const loop of loopsOfYear(data, era.year)) {
    add({ artist: loop.artist, title: loop.track, kind: 'track' });
    artistsShown.add(nameKey(loop.artist));
  }
  for (const session of data.sessions ?? []) {
    if (!session.start.startsWith(`${era.year}-`) || artistsShown.has(nameKey(session.top_artist))) continue;
    addArtist(session.top_artist);
    artistsShown.add(nameKey(session.top_artist));
  }

  const size = SHEET_SIZES.find(wanted => covers.size >= wanted);
  return size ? [...covers.values()].slice(0, size) : [];
}

export type YearStory =
  | { kind: 'loudest' }
  | { kind: 'open'; until: string }
  | { kind: 'first' }
  | { kind: 'after-partial'; previous: number }
  | { kind: 'change'; previous: number; percent: number }
  | { kind: 'alone' };

/** The one thing worth saying about a year, without comparing unequal years. */
export function yearStory(data: MusicDnaData, era: YearlyEra): YearStory {
  const eras = data.yearly_eras;
  const from = data.snapshot_freshness?.observedFrom ?? null;
  const through = data.snapshot_freshness?.observedThrough ?? null;
  const firstYear = Math.min(...eras.map(entry => entry.year));

  if (eras.every(entry => entry.plays <= era.plays)) return { kind: 'loudest' };
  if (through?.startsWith(`${era.year}-`) && !through.endsWith('-12-31')) {
    return { kind: 'open', until: through.slice(0, 10) };
  }
  if (era.year === firstYear) return { kind: 'first' };

  const previous = eras.find(entry => entry.year === era.year - 1);
  if (!previous || previous.plays === 0) return { kind: 'alone' };
  if (from?.startsWith(`${previous.year}-`) && !from.slice(0, 10).endsWith('-01-01')) {
    return { kind: 'after-partial', previous: previous.year };
  }
  return {
    kind: 'change',
    previous: previous.year,
    percent: Math.round((era.plays / previous.plays - 1) * 100),
  };
}
