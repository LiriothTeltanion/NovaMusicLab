import type { MusicDnaData, TopArtist, TopTrack } from '../../types';
import { deriveSourceSummary } from '../../utils/analytics';

/** How many artists after the first it takes to match its plays. */
export function supportBehindFirst(artists: readonly TopArtist[]) {
  const [first, ...rest] = artists;
  if (!first) return null;
  let sum = 0;
  const needed = rest.findIndex(artist => {
    sum += artist.plays;
    return sum > first.plays;
  }) + 1;
  // Zero means that everyone else together still has fewer plays.
  return { first, needed, supporters: rest.slice(0, needed || 3) };
}

const UNITS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];

/** Plays per record of a pile, so the tallest pile stays readable. */
export function pileUnit(maxPlays: number, maxRecords = 28) {
  return UNITS.find(unit => maxPlays / unit <= maxRecords) ?? Math.ceil(maxPlays / maxRecords);
}

export type SourceKey = 'lastfm' | 'spotify' | 'youtube' | 'apple' | 'listenbrainz';

/**
 * The addition behind the total: what every service reported, less the plays
 * that two of them reported. Returns null for a single source, and whenever
 * the published numbers do not add up, because a wrong sum explains nothing.
 */
export function sourceAddition(data: MusicDnaData) {
  const summary = deriveSourceSummary(data);
  if (summary.source_type !== 'merged') return null;
  const all: { key: SourceKey; plays: number }[] = [
    { key: 'lastfm', plays: summary.lastfm_plays },
    // Spotify reports events; those under 30 seconds are not counted as plays.
    { key: 'spotify', plays: summary.spotify_plays - summary.spotify_short_plays },
    { key: 'youtube', plays: summary.youtube_plays ?? 0 },
    { key: 'apple', plays: summary.apple_music_plays ?? 0 },
    { key: 'listenbrainz', plays: summary.listenbrainz_plays ?? 0 },
  ];
  const parts = all.filter(part => part.plays > 0);
  const reported = parts.reduce((sum, part) => sum + part.plays, 0);
  const duplicates = summary.cross_source_duplicates ?? 0;
  if (parts.length < 2 || reported - duplicates !== summary.merged_plays) return null;
  return { parts, reported, duplicates, total: summary.merged_plays };
}

export interface GrooveBand {
  track: TopTrack;
  /** Radii on a record of radius 1. The first song plays from the edge in. */
  outer: number;
  inner: number;
}

/** Gives each song a band of grooves as wide as its part of these plays. */
export function grooveBands(tracks: readonly TopTrack[], label = 0.36, edge = 0.97): GrooveBand[] {
  const total = tracks.reduce((sum, track) => sum + track.plays, 0);
  if (total <= 0) return [];
  let outer = edge;
  return tracks.map(track => {
    const inner = outer - (track.plays / total) * (edge - label);
    const band = { track, outer, inner };
    outer = inner;
    return band;
  });
}

/** Plays of each hour of the day, over all weekdays. */
export const playsByHour = (heatmap: readonly (readonly number[])[]) =>
  Array.from({ length: 24 }, (_, hour) => (heatmap[hour] ?? []).reduce((sum, plays) => sum + plays, 0));
