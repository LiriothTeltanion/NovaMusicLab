import { describe, expect, it } from 'vitest';
import type { PlatformPlay, TopAlbum } from '../../types';
import {
  boxFor,
  buildPlatformsWall,
  dealCovers,
  namesDevice,
  mostHung,
  objectFor,
  screenFor,
  shelfLayout,
  wallSizeFor,
  type PlatformObject,
} from './platformsWall';

const albums = (count: number): TopAlbum[] => Array.from({ length: count }, (_, index) => ({
  artist: `Example Band ${index % 7}`,
  title: `Example Record ${index}`,
  plays: 1000 - index,
}));

const shelf: PlatformPlay[] = [
  { platform: 'Android phone', plays: 39819 },
  { platform: 'Windows desktop', plays: 20602 },
  { platform: 'Smart TV', plays: 2850 },
  { platform: 'Cast', plays: 2181 },
  { platform: 'YouTube import', plays: 2018 },
  { platform: 'PlayStation', plays: 865 },
  { platform: 'Android tablet', plays: 145 },
  { platform: 'Other', plays: 8 },
  { platform: 'Web player', plays: 2 },
];

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

describe('covers dealt by largest remainder', () => {
  it('always adds up to the wall', () => {
    const shares = [[1], [1, 1, 1], [7, 5, 3, 1], [999, 1], [40, 35, 25], [13, 13, 13, 13, 13, 13, 13]];
    for (const plays of shares) {
      for (const size of [100, 50, 20, 10]) {
        expect(sum(dealCovers(plays, size))).toBe(size);
      }
    }
  });

  it('gives no cover to a family below half a cover', () => {
    expect(dealCovers([996, 4], 100)).toEqual([100, 0]);
    expect(dealCovers([995, 5], 100)).toEqual([99, 1]);
  });

  it('deals nothing when there is nothing to share out', () => {
    expect(dealCovers([0, 0], 100)).toEqual([0, 0]);
    expect(dealCovers([], 100)).toEqual([]);
  });
});

describe('wall size', () => {
  it('uses fewer covers that stand for more plays instead of hanging a record twice', () => {
    expect([250, 100, 99, 50, 49, 20, 19, 10].map(wallSizeFor)).toEqual([100, 100, 50, 50, 20, 20, 10, 10]);
    expect([9, 1, 0].map(wallSizeFor)).toEqual([0, 0, 0]);
  });

  it('hangs a repeated listing once', () => {
    const repeated = [...albums(60), ...albums(60)];
    const wall = buildPlatformsWall(shelf, repeated)!;
    expect(wall.size).toBe(50);
    expect(wall.playsPerCover).toBe(2);
    expect(new Set(wall.records.map(record => record.title)).size).toBe(50);
  });

  it('keeps one hundred plain lights when there are too few records', () => {
    const wall = buildPlatformsWall(shelf, albums(4))!;
    expect(wall.records).toEqual([]);
    expect(wall.size).toBe(100);
    expect(wall.playsPerCover).toBe(1);
  });
});

describe('screens', () => {
  const objects: PlatformObject[] = ['phone', 'monitor', 'television', 'cast', 'console', 'tablet', 'browser', 'speaker'];

  it('holds every cover inside the glass, and the glass inside the object', () => {
    for (const object of objects) {
      for (let covers = 1; covers <= 100; covers += 1) {
        const screen = screenFor(covers, object);
        const box = boxFor(object, screen);
        expect(screen.columns * screen.rows).toBeGreaterThanOrEqual(covers);
        expect(screen.columns * (screen.rows - 1)).toBeLessThan(covers);
        expect(screen.width).toBeGreaterThanOrEqual(screen.columns - 1e-9);
        expect(screen.height).toBeGreaterThanOrEqual(screen.rows - 1e-9);
        expect(box.left + screen.width).toBeLessThan(box.width);
        expect(box.top + screen.height).toBeLessThan(box.height);
      }
    }
  });

  it('keeps a phone tall and a television wide at any size', () => {
    for (const covers of [1, 2, 3, 4, 5, 30, 58, 100]) {
      const phone = boxFor('phone', screenFor(covers, 'phone'));
      const television = screenFor(covers, 'television');
      expect(phone.height).toBeGreaterThan(phone.width * 1.5);
      expect(television.width / television.height).toBeCloseTo(16 / 9);
    }
  });
});

describe('the whole wall', () => {
  it('spreads one hundred covers over the devices, largest first', () => {
    const wall = buildPlatformsWall(shelf, albums(100))!;
    expect(wall.devices.map(device => [device.family, device.covers])).toEqual([
      ['Android phone', 58],
      ['Windows desktop', 30],
      ['Smart TV', 4],
      ['Cast', 3],
      ['YouTube import', 3],
      ['PlayStation', 2],
    ]);
    expect(wall.devices.map(device => device.firstCover)).toEqual([0, 58, 88, 92, 95, 98]);
    expect(wall.tooSmall.map(family => family.family)).toEqual(['Android tablet', 'Other', 'Web player']);
    expect(wall.tooSmallBelow).toBe(1);
    expect(wall.counted).toBe(68490);
    expect(wall.families.map(family => family.family)).toEqual(shelf.map(row => row.platform));
    expect(wall.playsPerCover).toBe(1);
  });

  it('never says less than one in a hundred about a family that has more', () => {
    const wall = buildPlatformsWall([
      { platform: 'android', plays: 940 }, { platform: 'windows', plays: 44 }, { platform: 'smart tv', plays: 16 },
    ], albums(20))!;
    expect(wall.tooSmall.map(family => family.family)).toEqual(['Smart TV']);
    expect(wall.tooSmallBelow).toBe(2);
  });

  it('never carries a raw device signature', () => {
    const wall = buildPlatformsWall([
      { platform: 'Android OS 11 API 30 (Xiaomi, Mi 10)', plays: 70 },
      { platform: 'Partner sonos_imx6 Sonos;Play1;RINCON_7828CA', plays: 30 },
    ], albums(100))!;
    expect(wall.devices.map(device => device.family)).toEqual(['Android phone', 'Other']);
    expect(JSON.stringify(wall.devices)).not.toMatch(/Xiaomi|RINCON/);
  });

  it('has no wall without a platform', () => {
    expect(buildPlatformsWall([], albums(100))).toBeNull();
    expect(buildPlatformsWall([{ platform: 'android', plays: 0 }], albums(100))).toBeNull();
  });

  it('puts imports and unknown signatures on a speaker, because they name no device', () => {
    expect(['YouTube import', 'Apple Music', 'ListenBrainz', 'Other'].map(objectFor)).toEqual(Array(4).fill('speaker'));
    expect(['YouTube import', 'Other'].some(namesDevice)).toBe(false);
    expect(['Android phone', 'Cast', 'Web player'].every(namesDevice)).toBe(true);
  });
});

describe('the artist with the most covers', () => {
  const record = (artist: string, title: string): TopAlbum => ({ artist, title, plays: 1 });

  it('counts one artist once, however the name is written', () => {
    const most = mostHung([record('First', 'A'), record('Second', 'B'), record('SECOND ', 'C')]);
    expect(most?.artist).toBe('Second');
    expect(most?.records.map(item => item.title)).toEqual(['B', 'C']);
  });

  it('keeps the one that hangs first on a tie, and has nobody on an empty wall', () => {
    expect(mostHung([record('First', 'A'), record('Second', 'B')])?.artist).toBe('First');
    expect(mostHung([])).toBeNull();
  });
});

describe('where the headline stands', () => {
  const layoutOf = (platforms: PlatformPlay[]) => shelfLayout(buildPlatformsWall(platforms, albums(100))!.devices);

  it('goes beside a device that towers over the others', () => {
    expect(layoutOf(shelf)).toBe('beside');
  });

  it('goes above the shelf when a wide screen leads or two devices are as tall', () => {
    expect(layoutOf([{ platform: 'windows', plays: 60 }, { platform: 'android', plays: 40 }])).toBe('stacked');
    expect(layoutOf([{ platform: 'android', plays: 51 }, { platform: 'iphone', plays: 49 }])).toBe('stacked');
  });

  it('knows when one device stands alone', () => {
    expect(layoutOf([{ platform: 'web player', plays: 3 }])).toBe('solo');
  });
});
