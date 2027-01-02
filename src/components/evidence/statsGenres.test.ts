import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import { countLines, layoutGenreMap, layoutTreemap, planTile, readGenreLeaders, type TileRect } from './statsGenres';

const PLAYS = [8312, 6265, 5908, 5345, 4439, 4302, 4013, 3759, 2933, 2920, 2916, 2860, 2711, 2351, 2074];

const overlaps = (left: TileRect, right: TileRect) => left.x + left.width > right.x + 0.01
  && right.x + right.width > left.x + 0.01
  && left.y + left.height > right.y + 0.01
  && right.y + right.height > left.y + 0.01;

describe('layoutTreemap', () => {
  it('gives each value exactly its share of the box, without overlaps', () => {
    const rects = layoutTreemap(PLAYS, 1000, 480);
    const total = PLAYS.reduce((sum, value) => sum + value, 0);
    rects.forEach((rect, index) => {
      expect(rect.width * rect.height).toBeCloseTo((PLAYS[index] / total) * 480_000, 3);
      expect(rect.x + rect.width).toBeLessThanOrEqual(1000.001);
      expect(rect.y + rect.height).toBeLessThanOrEqual(480.001);
      expect(rects.slice(index + 1).some(other => overlaps(rect, other))).toBe(false);
    });
  });

  it('keeps tiles close to a square', () => {
    const worst = layoutTreemap(PLAYS, 340, 680).map(rect => Math.max(rect.width / rect.height, rect.height / rect.width));
    expect(Math.max(...worst)).toBeLessThan(3);
  });

  it('draws nothing for nothing', () => {
    expect(layoutTreemap([], 100, 100)).toEqual([]);
    expect(layoutTreemap([5], 0, 100)).toEqual([]);
  });
});

describe('layoutGenreMap', () => {
  const rows = [
    { kind: 'family' as const, plays: 500 },
    { kind: 'unclassified' as const, plays: 300 },
    { kind: 'family' as const, plays: 100 },
    { kind: 'grouped' as const, plays: 100 },
  ];

  it('keeps plays without a genre name in their own strip, at their exact size', () => {
    const rects = layoutGenreMap(rows, 1000, 500);
    expect(rects.map(rect => Math.round(rect.width * rect.height))).toEqual([250_000, 150_000, 50_000, 50_000]);
    expect(rects[1].x).toBeCloseTo(600);
    expect(rects[3].x).toBeCloseTo(600);
  });

  it('puts that strip below on a narrow screen', () => {
    const rects = layoutGenreMap(rows, 328, 680);
    expect(rects[1].y).toBeCloseTo(680 * 0.6);
    expect(rects[3].y).toBeCloseTo(680 * 0.6);
  });

  it('survives rows without plays', () => {
    expect(layoutGenreMap([{ kind: 'family', plays: 0 }], 300, 300)).toEqual([{ x: 0, y: 0, width: 0, height: 0 }]);
  });
});

describe('labels of a tile', () => {
  const tile = { name: 'Progressive Metal', count: '2,933', artist: 'TesseracT', hasCover: true };

  it('survives a genre without plays', () => {
    expect(layoutTreemap([5, 0], 100, 100)[1]).toMatchObject({ width: 0, height: 0 });
  });

  it('never cuts a word', () => {
    expect(countLines('Progressive Metal', 60, 14)).toBeNull();
    expect(countLines('Progressive Metal', 110, 14)).toBe(2);
    expect(countLines('Post-Hardcore', 80, 14)).toBe(2);
  });

  it('prints the name, the cover and the artist where there is room', () => {
    expect(planTile(tile, { width: 220, height: 240 })).toEqual({ art: true, nameSize: 22, count: true, artist: true });
    expect(planTile(tile, { width: 120, height: 130 })).toMatchObject({ art: true, nameSize: 14 });
  });

  it('keeps just the cover when the name does not fit', () => {
    expect(planTile(tile, { width: 76, height: 76 })).toEqual({ art: true, nameSize: null, count: false, artist: false });
  });

  it('borrows no cover for a genre without one', () => {
    expect(planTile({ ...tile, hasCover: false }, { width: 220, height: 240 })).toMatchObject({ art: false, nameSize: 22 });
    expect(planTile({ ...tile, hasCover: false }, { width: 76, height: 76 })).toEqual({ art: false, nameSize: null, count: true, artist: false });
    expect(planTile({ ...tile, hasCover: false }, { width: 30, height: 30 })).toEqual({ art: false, nameSize: null, count: false, artist: false });
  });
});

describe('readGenreLeaders', () => {
  const artists = [
    { name: 'Santa Cruz', plays: 955, genre: 'Hard Rock / Glam Metal', country: '' },
    { name: 'Treat', plays: 300, genre: 'Hard Rock', country: '' },
  ];
  const albums = [{ artist: 'Santa Cruz', title: 'Bad Blood Rising', plays: 354 }];
  const data = (genres: string[]) => ({
    top_genres: genres.map(name => ({ name, plays: 10 })), top_artists: artists, top_albums: albums, top_tracks: [],
  }) as unknown as MusicDnaData;

  it('groups artists the way the map does', () => {
    const leaders = readGenreLeaders(data(['Hard Rock', 'Metalcore']), [
      { name: 'Hard Rock', kind: 'family' }, { name: 'Metalcore', kind: 'family' }, { name: 'Other', kind: 'grouped' },
    ]);
    expect(leaders.get('Hard Rock')).toMatchObject({ name: 'Santa Cruz', record: { title: 'Bad Blood Rising' } });
    expect(leaders.has('Metalcore')).toBe(false);
    expect(leaders.has('Other')).toBe(false);
  });

  it('keeps raw words apart in an older archive', () => {
    const leaders = readGenreLeaders(data(['Hard Rock / Glam Metal', 'Pop Rock / Nostalgia', 'Hard Rock']), [
      { name: 'Hard Rock / Glam Metal', kind: 'family' }, { name: 'Hard Rock', kind: 'family' },
    ]);
    expect(leaders.get('Hard Rock / Glam Metal')?.name).toBe('Santa Cruz');
    expect(leaders.get('Hard Rock')?.name).toBe('Treat');
  });
});
