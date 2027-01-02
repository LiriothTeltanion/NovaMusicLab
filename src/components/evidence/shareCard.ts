import type { MusicDnaData } from '../../types';
import { artistKey } from './artistFacts';
import { readArtistStory, type ArtistStory } from './stories';

/** One cover on the front of the invitation. */
export interface ShareRecord {
  artist: string;
  title: string;
  plays: number;
}

/** What the public museum prints on the invitation. */
export interface ShareCard {
  /** Most played first. The first one is the large cover and the label of the record. */
  records: ShareRecord[];
  /** What the archive knows about the artist of the first record. */
  story: ArtistStory | null;
}

/** The large cover beside nine small ones: the half of the front that no words cover. */
export const HALF_WALL = 1 + 9;
/** The same half above three more rows of six, which carry the words. */
export const FULL_WALL = HALF_WALL + 18;

/**
 * Colours of the small blocks the front is printed in before its covers arrive.
 * Blues only, scattered so that neighbours differ, and the same every time.
 */
export const BLOCK_HUES: readonly number[] = Array.from({ length: FULL_WALL - 1 }, (_, index) => 186 + ((index * 37) % 55));

/**
 * How many covers the front takes. It is a whole wall, its upper half or none,
 * never a wall with holes in it.
 */
export function wallSize(available: number): number {
  if (available >= FULL_WALL) return FULL_WALL;
  return available >= HALF_WALL ? HALF_WALL : 0;
}

/**
 * Picks the covers for the invitation out of the public museum. A record that
 * is on file twice under another letter case is printed once. Null when there
 * are too few records for a wall, so the sleeve keeps its blocks of colour.
 */
export function readShareCard(data: MusicDnaData): ShareCard | null {
  const seen = new Set<string>();
  const records: ShareRecord[] = [];
  for (const album of (data.top_albums ?? []).toSorted((left, right) => right.plays - left.plays)) {
    const key = `${artistKey(album.artist)}|||${artistKey(album.title)}`;
    if (!album.artist.trim() || !album.title.trim() || !(album.plays > 0) || seen.has(key)) continue;
    seen.add(key);
    records.push({ artist: album.artist, title: album.title, plays: album.plays });
  }

  const size = wallSize(records.length);
  if (size === 0) return null;
  return { records: records.slice(0, size), story: readArtistStory(data, records[0].artist) };
}
