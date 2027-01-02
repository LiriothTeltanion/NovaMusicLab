import type { PlatformPlay, TopAlbum } from '../../types';
import { normalizePlatformBreakdown } from '../../utils/chartIntegrity';
import { artistKey } from './artistFacts';

/**
 * One hundred records spread over the devices that played them. Every length
 * in this file is measured in covers, because every cover is the same size on
 * every device: a screen is big when many plays came out of it.
 */

/** Real objects the shelf can hold. */
export type PlatformObject =
  | 'phone' | 'monitor' | 'television' | 'cast' | 'console' | 'tablet' | 'browser' | 'speaker';

/** Families that name a device. Anything else is a file or an unknown signature. */
const OBJECTS: Record<string, PlatformObject> = {
  'Android phone': 'phone',
  'Apple mobile': 'phone',
  'Windows desktop': 'monitor',
  Mac: 'monitor',
  Linux: 'monitor',
  'Smart TV': 'television',
  Cast: 'cast',
  Roku: 'cast',
  PlayStation: 'console',
  Xbox: 'console',
  'Android tablet': 'tablet',
  'Web player': 'browser',
};

/** Object that stands for a family. Whatever names no device plays through a plain speaker. */
export function objectFor(family: string): PlatformObject {
  return namesDevice(family) ? OBJECTS[family] : 'speaker';
}

/** False for imports such as a YouTube file, which say nothing about the device. */
export function namesDevice(family: string): boolean {
  return Object.hasOwn(OBJECTS, family);
}

/** Wall sizes that keep one cover equal to a whole number of plays in every hundred. */
const WALL_SIZES = [100, 50, 20, 10] as const;

/**
 * How many covers the wall gets. No record is ever hung twice, so an archive
 * with fewer albums gets fewer covers that stand for more plays each. Zero
 * means there are not enough records for a wall.
 */
export function wallSizeFor(albumCount: number): number {
  return WALL_SIZES.find(size => size <= albumCount) ?? 0;
}

/**
 * Shares out the covers by largest remainder, so they always add up to the
 * wall. A family below half a cover gets none and is named in words instead:
 * hanging one for it would claim more than it played. A tie goes to the smaller
 * family, which would otherwise be missing from the shelf.
 */
export function dealCovers(plays: readonly number[], wallSize: number): number[] {
  const total = plays.reduce((sum, value) => sum + value, 0);
  if (!total) return plays.map(() => 0);

  const dealt = plays.map(value => (
    value * wallSize * 2 >= total ? Math.floor((value * wallSize) / total) : 0
  ));
  const nextInLine = plays
    .map((value, index) => ({ index, value, remainder: (value * wallSize) % total }))
    .filter(({ value }) => value * wallSize * 2 >= total)
    .toSorted((left, right) => right.remainder - left.remainder || left.value - right.value);
  const left = wallSize - dealt.reduce((sum, count) => sum + count, 0);
  for (let turn = 0; turn < left && nextInLine.length; turn += 1) {
    dealt[nextInLine[turn % nextInLine.length].index] += 1;
  }
  return dealt;
}

export interface PlatformScreen {
  columns: number;
  rows: number;
  /** Glass around the covers, always in the proportions of the real object. */
  width: number;
  height: number;
}

const SCREEN_RATIO: Record<PlatformObject, number> = {
  phone: 9 / 16,
  tablet: 3 / 4,
  monitor: 4 / 3,
  television: 16 / 9,
  cast: 16 / 9,
  console: 16 / 9,
  browser: 16 / 10,
  speaker: 1,
};

/** The smallest screen of the right proportions that holds this many covers. */
export function screenFor(covers: number, object: PlatformObject): PlatformScreen {
  const ratio = SCREEN_RATIO[object];
  let best: PlatformScreen | null = null;
  for (let columns = 1; columns <= Math.max(1, covers); columns += 1) {
    const rows = Math.max(1, Math.ceil(covers / columns));
    const width = Math.max(columns, rows * ratio);
    const fewerGaps = best && Math.abs(width - best.width) < 1e-9 && columns * rows < best.columns * best.rows;
    if (!best || width < best.width - 1e-9 || fewerGaps) {
      best = { columns, rows, width, height: width / ratio };
    }
  }
  return best!;
}

/** Outer size of a drawing and the corner where its glass starts. */
export interface PlatformBox {
  width: number;
  height: number;
  left: number;
  top: number;
}

/** Frame, stand and accessories each object adds around its glass. */
export function boxFor(object: PlatformObject, { width, height }: PlatformScreen): PlatformBox {
  switch (object) {
    case 'phone': {
      const left = 0.12 + width * 0.022;
      const top = 0.3 + height * 0.04;
      return { left, top, width: width + left * 2, height: height + top * 2 };
    }
    case 'tablet': {
      const frame = 0.28 + width * 0.02;
      return { left: frame, top: frame, width: width + frame * 2, height: height + frame * 2 };
    }
    case 'monitor': {
      const frame = 0.17 + width * 0.015;
      return {
        left: frame,
        top: frame,
        width: width + frame * 2,
        height: height + frame * 2 + 0.16 + monitorNeck(height) + 0.2,
      };
    }
    case 'television':
      return { left: 0.12, top: 0.12, width: width + 0.24, height: height + 0.24 + tvLegs(height) };
    case 'cast':
      return { left: 0.12, top: 0.12, width: width + 0.24 + CAST_PUCK, height: height + 0.24 + tvLegs(height) };
    case 'console':
      return {
        left: 0.37,
        top: 0.12,
        width: width + 0.74 + CONSOLE_PAD,
        height: height + 0.24 + 0.16 + CONSOLE_DECK,
      };
    case 'browser':
      return { left: 0.08, top: BROWSER_BAR, width: width + 0.16, height: height + BROWSER_BAR + 0.08 };
    case 'speaker':
      return {
        left: 0.26,
        top: 0.26,
        width: width + 0.52,
        height: height + 0.26 + 0.2 + speakerCone(width) * 2 + 0.28,
      };
  }
}

/** Length of the post under a monitor. */
export const monitorNeck = (screenHeight: number) => 0.35 + screenHeight * 0.1;
/** Length of the feet under a television. */
export const tvLegs = (screenHeight: number) => 0.34 + screenHeight * 0.03;
/** Radius of the cone under the covers of a speaker. */
export const speakerCone = (screenWidth: number) => Math.min(1.15, screenWidth * 0.36);
/** Width the cast dongle takes beside its screen. */
export const CAST_PUCK = 0.82;
/** Width the controller takes beside the console. */
export const CONSOLE_PAD = 0.95;
export const CONSOLE_DECK = 0.4;
export const BROWSER_BAR = 0.56;

export interface PlatformFamily {
  family: string;
  plays: number;
}

/** One family standing on the shelf with its share of the wall on its screen. */
export interface ShelfDevice extends PlatformFamily {
  object: PlatformObject;
  covers: number;
  /** Place of its first cover on the whole wall. */
  firstCover: number;
  screen: PlatformScreen;
  box: PlatformBox;
}

export interface PlatformsWall {
  /** Covers on the wall. */
  size: number;
  /** Plays in every hundred that one cover stands for. */
  playsPerCover: number;
  /** Records in hanging order. Empty when the archive has too few: the screens then show plain lights. */
  records: TopAlbum[];
  /** Different records the archive lists, hung or not. */
  listed: number;
  /** Every family on record, largest first. */
  families: PlatformFamily[];
  /** Families with at least one cover, largest first. */
  devices: ShelfDevice[];
  /** Families too small for a cover, largest first. */
  tooSmall: PlatformFamily[];
  /** Each of those families holds fewer plays in every hundred than this whole number. */
  tooSmallBelow: number;
  /** Plays that carry a platform: the denominator of everything here. */
  counted: number;
}

/**
 * Records in order, each listing once. Two spellings of one title stay two
 * records, because that is how the archive counts them everywhere else.
 */
function distinctRecords(albums: readonly TopAlbum[]): TopAlbum[] {
  const seen = new Set<string>();
  return albums.filter(album => {
    const key = JSON.stringify([album.artist, album.title]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Builds the whole wall, or null when no play carries a platform. */
export function buildPlatformsWall(
  platforms: readonly PlatformPlay[],
  albums: readonly TopAlbum[],
): PlatformsWall | null {
  const { rows, totalPlays } = normalizePlatformBreakdown(platforms, Number.MAX_SAFE_INTEGER);
  if (!totalPlays) return null;

  const records = distinctRecords(albums);
  const hung = wallSizeFor(records.length);
  const size = hung || WALL_SIZES[0];
  const dealt = dealCovers(rows.map(row => row.plays), size);

  let firstCover = 0;
  const devices: ShelfDevice[] = [];
  const tooSmall: PlatformFamily[] = [];
  rows.forEach((row, index) => {
    const covers = dealt[index];
    if (!covers) {
      tooSmall.push({ family: row.platform, plays: row.plays });
      return;
    }
    const object = objectFor(row.platform);
    const screen = screenFor(covers, object);
    devices.push({
      family: row.platform,
      plays: row.plays,
      object,
      covers,
      firstCover,
      screen,
      box: boxFor(object, screen),
    });
    firstCover += covers;
  });

  return {
    size,
    playsPerCover: WALL_SIZES[0] / size,
    records: records.slice(0, hung),
    listed: records.length,
    families: rows.map(row => ({ family: row.platform, plays: row.plays })),
    devices,
    tooSmall,
    tooSmallBelow: tooSmall.length ? Math.floor((tooSmall[0].plays * 100) / totalPlays) + 1 : 0,
    counted: totalPlays,
  };
}

/** The artist with the most covers on the wall. On a tie, the one that hangs first. */
export function mostHung(records: readonly TopAlbum[]): { artist: string; records: TopAlbum[] } | null {
  const byArtist = new Map<string, TopAlbum[]>();
  for (const record of records) {
    const key = artistKey(record.artist);
    byArtist.set(key, [...(byArtist.get(key) ?? []), record]);
  }
  const [most] = [...byArtist.values()].toSorted((left, right) => right.length - left.length);
  return most ? { artist: most[0].artist, records: most } : null;
}

/** Three switched-off devices for an archive that does not say what it played on. */
export function darkShelf(): ShelfDevice[] {
  const sizes: Array<[PlatformObject, number]> = [['phone', 15], ['monitor', 6], ['speaker', 4]];
  return sizes.map(([object, covers]) => {
    const screen = screenFor(covers, object);
    return { family: object, plays: 0, object, covers: 0, firstCover: 0, screen, box: boxFor(object, screen) };
  });
}

/** Narrowest slot on the shelf, so a name fits under a very small device. */
const NARROWEST_SLOT = 3.5;

/** Width a device takes on the shelf, label included. */
export function slotWidth(device: ShelfDevice): number {
  return Math.max(device.box.width, NARROWEST_SLOT);
}

/**
 * Where the headline goes on a wide page. Beside a device that towers over the
 * others there is free wall for it; otherwise it takes its own line above.
 */
export type ShelfLayout = 'beside' | 'stacked' | 'solo';

export function shelfLayout(devices: readonly ShelfDevice[]): ShelfLayout {
  const [lead, ...others] = devices;
  if (!others.length) return 'solo';
  const nextTallest = Math.max(...others.map(device => device.box.height));
  const towers = lead.box.height >= lead.box.width * 1.3 && lead.box.height >= nextTallest * 1.25;
  return towers ? 'beside' : 'stacked';
}

/** Rounds a length for a style attribute. */
export const short = (value: number) => Math.round(value * 1000) / 1000;
