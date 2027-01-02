import type { TopArtist } from '../../types';

export interface Station {
  country: string;
  plays: number;
  /** Part of all plays with a known origin, 0 to 1. Also the station's width. */
  share: number;
  /** Where the station begins on the band, 0 to 1. */
  start: number;
  /** Artists of the ranking who come from here, most played first. */
  artists: TopArtist[];
}

/** Lays the countries on one band, each as wide as its part of the plays. */
export function buildStations(
  countries: readonly { country: string; plays: number }[],
  artists: readonly TopArtist[],
): Station[] {
  const total = countries.reduce((sum, row) => sum + row.plays, 0);
  if (total <= 0) return [];
  let start = 0;
  return [...countries].sort((a, b) => b.plays - a.plays).map(({ country, plays }) => {
    const share = plays / total;
    const station = {
      country, plays, share, start,
      artists: artists.filter(artist => artist.country === country).sort((a, b) => b.plays - a.plays),
    };
    start += share;
    return station;
  });
}

/** The station under a point of the band, given from 0 to 1. */
export function stationAt(stations: readonly Station[], position: number): number {
  const index = stations.findIndex(station => position < station.start + station.share);
  return index < 0 ? stations.length - 1 : index;
}
