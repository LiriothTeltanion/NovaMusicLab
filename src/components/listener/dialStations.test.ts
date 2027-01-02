import { describe, expect, it } from 'vitest';
import type { TopArtist } from '../../types';
import { buildStations, stationAt } from './dialStations';

const artist = (name: string, country: string, plays: number) => ({ name, country, plays, genre: 'Metalcore' }) as TopArtist;

describe('radio stations', () => {
  const stations = buildStations(
    [{ country: 'Finland', plays: 30 }, { country: 'Sweden', plays: 60 }, { country: 'Japan', plays: 10 }],
    [artist('B', 'Sweden', 5), artist('A', 'Sweden', 9), artist('C', 'Finland', 4)],
  );

  it('gives every country a width equal to its part of the plays', () => {
    expect(stations.map(row => row.country)).toEqual(['Sweden', 'Finland', 'Japan']);
    expect(stations.map(row => row.share)).toEqual([0.6, 0.3, 0.1]);
    expect(stations[2].start + stations[2].share).toBeCloseTo(1, 6);
  });

  it('keeps the ranked artists of each country, most played first', () => {
    expect(stations[0].artists.map(row => row.name)).toEqual(['A', 'B']);
    expect(stations[2].artists).toEqual([]);
  });

  it('finds the station under a point, edges included', () => {
    expect(stationAt(stations, 0)).toBe(0);
    expect(stationAt(stations, 0.7)).toBe(1);
    expect(stationAt(stations, 1)).toBe(2);
  });

  it('builds no station without plays', () => {
    expect(buildStations([], [])).toEqual([]);
  });
});
