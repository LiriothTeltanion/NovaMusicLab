import type { ArtistEnrichmentPriority, MusicDnaData, PlaySource, SourceSummary } from '../../types';
import { buildMonthlyActivity } from '../../utils/analytics';

/** How a figure came to be. The words for each kind live in the app's strings. */
export type ConfidenceKind = 'exact' | 'mixed' | 'estimated' | 'inferred' | 'curated' | 'unavailable';

/** How far a metric can be trusted, given where the plays came from. */
export function metricConfidence(id: string, sourceType: PlaySource, hasMonthlyActivity: boolean): ConfidenceKind {
  if (id === 'totalPlays' || id === 'activeDays') return 'exact';
  if (id === 'listeningTime') {
    if (sourceType === 'spotify') return 'exact';
    if (sourceType === 'merged') return 'mixed';
    return 'estimated';
  }
  if (id === 'sessions' || id === 'eras') return 'mixed';
  if (id === 'obsessions' || id === 'genres') return 'inferred';
  if (id === 'countries') return sourceType === 'spotify' || sourceType === 'merged' ? 'mixed' : 'inferred';
  if (id === 'personality') return 'curated';
  if (id === 'matchRate') return sourceType === 'merged' ? 'exact' : hasMonthlyActivity ? 'estimated' : 'unavailable';
  return 'mixed';
}

const SOURCE_BONUS: Partial<Record<PlaySource, number>> = {
  lastfm: 10, spotify: 14, youtube: 8, apple_music: 10, listenbrainz: 12, merged: 24,
};

/** The heuristic completeness score, from 45 to 96. It is not an accuracy probability. */
export function completenessScore(data: MusicDnaData, source: SourceSummary): number {
  let score = 52 + (SOURCE_BONUS[source.source_type] ?? 0);
  if (data.records) score += 6;
  if (data.platform_breakdown?.length) score += 5;
  if (data.monthly_activity?.length && !buildMonthlyActivity(data).estimated) score += 6;
  if (data.top_artists.length && data.top_tracks.length) score += 5;
  if (source.overlap_unique_tracks > 0) score += 4;
  return Math.min(96, Math.max(45, score));
}

/** Keys of the app strings that name each signal. */
export type SignalLabel =
  | 'lastfmLabel' | 'spotifyLabel' | 'youtubeLabel' | 'appleMusicLabel' | 'listenBrainzLabel'
  | 'overlapLabel' | 'skipsLabel' | 'shortPlaysLabel' | 'platformLabel' | 'countryLabel';

export interface Signal {
  label: SignalLabel;
  /** Null when this archive has nothing to count, so no zero stands for a gap. */
  value: number | null;
  kind: ConfidenceKind;
}

/** What each source and field contributed, with how each count was obtained. */
export function readSignals(data: MusicDnaData, source: SourceSummary): Signal[] {
  // A service nobody imported has no count, which is not the same as zero plays.
  const counted = (label: SignalLabel, value: number, kind: ConfidenceKind): Signal => (
    value > 0 ? { label, value, kind } : { label, value: null, kind: 'unavailable' }
  );
  // These can be a true zero as soon as the field exists in the archive.
  const measured = (label: SignalLabel, value: number, exists: boolean): Signal => (
    exists ? { label, value, kind: 'exact' } : { label, value: null, kind: 'unavailable' }
  );

  return [
    counted('lastfmLabel', source.lastfm_plays, 'exact'),
    counted('spotifyLabel', source.spotify_plays, source.source_type === 'lastfm' ? 'estimated' : 'exact'),
    counted('youtubeLabel', source.youtube_plays, 'inferred'),
    // Most archives never touch these two, so they only appear once they count.
    ...(source.apple_music_plays ? [counted('appleMusicLabel', source.apple_music_plays, 'exact')] : []),
    ...(source.listenbrainz_plays ? [counted('listenBrainzLabel', source.listenbrainz_plays, 'exact')] : []),
    measured('overlapLabel', source.overlap_unique_tracks, source.source_type === 'merged'),
    measured('skipsLabel', source.spotify_skips, source.spotify_plays > 0),
    counted('shortPlaysLabel', source.spotify_short_plays, 'estimated'),
    counted('platformLabel', data.platform_breakdown?.length ?? 0, 'exact'),
    counted('countryLabel', data.countries.length, 'inferred'),
  ];
}

/** How many of the four lights a priority turns on. */
export const PRIORITY_LIGHTS: Record<ArtistEnrichmentPriority, number> = {
  critical: 4, high: 3, medium: 2, low: 1,
};
