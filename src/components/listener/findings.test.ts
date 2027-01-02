import { describe, expect, it } from 'vitest';
import type { MusicDnaData, TopArtist, TopTrack } from '../../types';
import { grooveBands, pileUnit, playsByHour, sourceAddition, supportBehindFirst } from './findings';

const artists = (...plays: number[]) => plays.map((count, index) => ({ name: `A${index}`, plays: count }) as TopArtist);
const withSources = (fields: object) => ({
  core_metrics: { total_plays: 100 },
  source_summary: {
    source_type: 'merged', lastfm_plays: 60, spotify_plays: 90, spotify_short_plays: 20, merged_plays: 100,
    cross_source_duplicates: 30, ...fields,
  },
}) as unknown as MusicDnaData;

describe('findings', () => {
  it('counts the artists needed to pass the first one', () => {
    expect(supportBehindFirst(artists(100, 60, 50, 10))).toMatchObject({ needed: 2, supporters: [{ name: 'A1' }, { name: 'A2' }] });
    expect(supportBehindFirst(artists(100, 10, 5))).toMatchObject({ needed: 0 });
    expect(supportBehindFirst([])).toBeNull();
  });

  it('keeps the tallest pile within its limit', () => {
    expect(pileUnit(2596)).toBe(100);
    expect(pileUnit(12)).toBe(1);
  });

  it('shows the addition only when the published numbers add up', () => {
    expect(sourceAddition(withSources({}))).toMatchObject({ reported: 130, duplicates: 30, total: 100 });
    expect(sourceAddition(withSources({ cross_source_duplicates: 29 }))).toBeNull();
    expect(sourceAddition(withSources({ source_type: 'lastfm' }))).toBeNull();
  });

  it('spends the whole record on the songs, in proportion', () => {
    const bands = grooveBands([{ title: 'x', plays: 30 }, { title: 'y', plays: 10 }] as TopTrack[], 0.4, 1);
    expect(bands[0].outer - bands[0].inner).toBeCloseTo(0.45, 6);
    expect(bands[1].inner).toBeCloseTo(0.4, 6);
    expect(grooveBands([])).toEqual([]);
  });

  it('adds the weekdays of every hour and survives a missing row', () => {
    expect(playsByHour([[1, 2], [3]]).slice(0, 3)).toEqual([3, 3, 0]);
  });
});
