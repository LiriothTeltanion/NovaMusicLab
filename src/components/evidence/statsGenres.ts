import type { MusicDnaData } from '../../types';
import { normalizeGenre } from '../../utils/analytics';
import type { GenreDistributionRow } from '../../utils/chartIntegrity';
import { readLeaderRecord, type LeaderRecord } from './statsShelf';

/**
 * Geometry and covers of the genre map. The tiles are laid out here instead of
 * inside a chart library so that each one can hold a real cover and wrap its
 * name, and so that a name which would not fit is left out by rule.
 */

export interface TileRect {
  /** In the unit of the box that was asked for, from its top left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How far from a square the worst tile of a strip would be. 1 is a square. */
function worstShape(areas: readonly number[], side: number): number {
  const sum = areas.reduce((total, area) => total + area, 0);
  const depth = sum / side;
  return Math.max(...areas.map(area => {
    const length = area / depth;
    return Math.max(length / depth, depth / length);
  }));
}

/**
 * Squarified treemap: strips are filled along the shorter side for as long as
 * their tiles get closer to a square. Areas are exactly proportional to the
 * values, which have to arrive sorted from high to low.
 */
export function layoutTreemap(values: readonly number[], boxWidth: number, boxHeight: number): TileRect[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (!(total > 0) || !(boxWidth > 0) || !(boxHeight > 0)) return [];

  const areas = values.map(value => (value / total) * boxWidth * boxHeight);
  const rects: TileRect[] = [];
  let x = 0;
  let y = 0;
  let width = boxWidth;
  let height = boxHeight;
  let next = 0;

  while (next < areas.length) {
    const side = Math.min(width, height);
    if (!(areas[next] > 0) || !(side > 0)) {
      rects.push({ x, y, width: 0, height: 0 });
      next += 1;
      continue;
    }
    let strip = [areas[next]];
    while (next + strip.length < areas.length) {
      const wider = [...strip, areas[next + strip.length]];
      if (worstShape(wider, side) > worstShape(strip, side)) break;
      strip = wider;
    }

    const depth = strip.reduce((sum, area) => sum + area, 0) / side;
    let along = 0;
    for (const area of strip) {
      const length = area / depth;
      rects.push(width >= height
        ? { x, y: y + along, width: depth, height: length }
        : { x: x + along, y, width: length, height: depth });
      along += length;
    }
    if (width >= height) {
      x += depth;
      width -= depth;
    } else {
      y += depth;
      height -= depth;
    }
    next += strip.length;
  }
  return rects;
}

/** Narrowest column the unnamed plays get beside the map. Under it they go below. */
const MIN_COLUMN = 120;

/**
 * The whole map in pixels. Genres with a name are laid out from the largest
 * down; what has no name of its own (unclassified plays and the grouped tail)
 * keeps its exact area in a strip at the end, instead of sitting among them.
 */
export function layoutGenreMap(
  rows: ReadonlyArray<Pick<GenreDistributionRow, 'kind' | 'plays'>>,
  width: number,
  height: number,
): TileRect[] {
  const order = rows.map((_, index) => index).toSorted((left, right) => rows[right].plays - rows[left].plays);
  const named = order.filter(index => rows[index].kind === 'family');
  const unnamed = order.filter(index => rows[index].kind !== 'family');
  const sum = (indexes: readonly number[]) => indexes.reduce((total, index) => total + rows[index].plays, 0);
  const total = sum(order);
  const rects = rows.map<TileRect>(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  if (!(total > 0)) return rects;

  const share = sum(unnamed) / total;
  // A column narrower than a word would leave both of its tiles without a name.
  const wide = width >= height && width * share >= MIN_COLUMN;
  const first = { x: 0, y: 0, width: wide ? width * (1 - share) : width, height: wide ? height : height * (1 - share) };
  const end = {
    x: wide ? first.width : 0,
    y: wide ? 0 : first.height,
    width: wide ? width * share : width,
    height: wide ? height : height * share,
  };
  for (const [indexes, box] of [[named, first], [unnamed, end]] as const) {
    layoutTreemap(indexes.map(index => rows[index].plays), box.width, box.height).forEach((rect, place) => {
      rects[indexes[place]] = { ...rect, x: box.x + rect.x, y: box.y + rect.y };
    });
  }
  return rects;
}

/** Height of a line as a share of the type size. */
const LINE = 1.25;
const SPACE = 0.3;

/**
 * Width of a letter as a share of the type size, in the bold of the labels and
 * rounded up. Counting letters alone calls "Hammock" and "Unclassified" alike.
 */
function letterWidth(letter: string): number {
  if (/[mwMW@%&]/.test(letter)) return 0.92;
  if (/[iljtfrI1.,:;'\u2019!|()/-]/.test(letter)) return 0.4;
  return /[A-Z]/.test(letter) ? 0.72 : 0.62;
}

const wordWidth = (word: string) => Array.from(word).reduce((sum, letter) => sum + letterWidth(letter), 0);

/**
 * Lines a text needs at a width, or null when one of its words is wider than
 * that. A hyphen is a place to break, as it is in a browser.
 */
export function countLines(text: string, width: number, fontSize: number): number | null {
  const room = width / fontSize;
  let lines = 1;
  let used = 0;
  for (const word of text.replaceAll('-', '- ').split(/\s+/).filter(Boolean)) {
    const needed = wordWidth(word);
    if (needed > room) return null;
    if (used && used + SPACE + needed > room) {
      lines += 1;
      used = needed;
    } else {
      used += (used ? SPACE : 0) + needed;
    }
  }
  return lines;
}

/** Free space between two tiles and inside a label. The sheet repeats both. */
const TILE_GAP = 4;
const LABEL_PAD = 8;
const SMALL_SIZE = 13;
const NAME_SIZES = [22, 18, 14];
const MIN_ART = 44;

export interface TilePlan {
  /** The cover shows, in whatever the label leaves free. */
  art: boolean;
  /** Type size of the genre's name, or null when it would have to be cut. */
  nameSize: number | null;
  /** The plays are printed: under the name, or alone when nothing else fits. */
  count: boolean;
  /** The most played artist is named as well. */
  artist: boolean;
}

/**
 * Decides what a tile prints at its real size. A name that would be cut is not
 * printed at all: a small tile keeps just its cover, and without one just its
 * plays. The exact table below the map always has every name.
 */
export function planTile(
  tile: { name: string; count: string; artist: string; hasCover: boolean },
  rect: Pick<TileRect, 'width' | 'height'>,
): TilePlan {
  const width = rect.width - TILE_GAP - LABEL_PAD * 2;
  const height = rect.height - TILE_GAP;
  const small = SMALL_SIZE * LINE;
  const countFits = countLines(tile.count, width, SMALL_SIZE) === 1;
  const artistFits = Boolean(tile.artist) && countLines(tile.artist, width, SMALL_SIZE) === 1;
  const canArt = tile.hasCover && width >= MIN_ART / 2;

  for (const size of countFits ? NAME_SIZES : []) {
    const lines = countLines(tile.name, width, size);
    if (!lines || lines > (size === 14 ? 4 : 2)) continue;
    const label = lines * size * LINE + small + LABEL_PAD * 1.5;
    const left = height - label;
    // Large type has to earn its place: the cover keeps half of the tile.
    if (left < 0 || (size !== 14 && left < height * 0.5)) continue;
    const art = canArt && left >= MIN_ART;
    return { art, nameSize: size, count: true, artist: artistFits && left - small >= (art ? MIN_ART * 1.4 : 0) };
  }
  const art = canArt && height >= MIN_ART;
  return { art, nameSize: null, count: !art && countFits && height >= small + LABEL_PAD * 1.5, artist: false };
}

export interface GenreLeader {
  name: string;
  plays: number;
  record: LeaderRecord | null;
}

/**
 * True when the archive stores genre families, as every recent one does. Older
 * ones kept the raw words of each artist, and there a family name would claim
 * plays that sit on another tile.
 */
function storesFamilies(genres: MusicDnaData['top_genres']): boolean {
  const families = genres.filter(genre => normalizeGenre(genre.name) === genre.name).length;
  return families * 2 >= genres.length;
}

/**
 * Most played artist of every genre on the map, by the name of its tile. Only
 * the archive's top artists carry a genre, so a genre whose artists are all
 * outside that list has nobody, and the two buckets never have one.
 */
export function readGenreLeaders(
  data: Pick<MusicDnaData, 'top_genres' | 'top_artists' | 'top_albums' | 'top_tracks'>,
  rows: ReadonlyArray<Pick<GenreDistributionRow, 'name' | 'kind'>>,
): Map<string, GenreLeader> {
  const families = storesFamilies(data.top_genres);
  const leaders = new Map<string, GenreLeader>();
  for (const row of rows) {
    if (row.kind !== 'family') continue;
    const artist = data.top_artists.find(item => (families ? normalizeGenre(item.genre) : item.genre) === row.name);
    if (artist) {
      leaders.set(row.name, { name: artist.name, plays: artist.plays, record: readLeaderRecord(data, artist.name) });
    }
  }
  return leaders;
}
