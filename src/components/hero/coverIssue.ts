import type { MusicDnaData } from '../../types';

/** Everything the cover spread says about one artist. Each field is read from the archive, never estimated. */
export interface CoverStory {
  name: string;
  plays: number;
  genre: string | null;
  topTrack: { title: string; plays: number } | null;
  topAlbum: { title: string; plays: number } | null;
  /** Years in which this artist was the most played one. */
  yearsLed: number[];
}

export type CoverHeadline =
  | { kind: 'alone'; artist: string }
  | { kind: 'split'; artist: string; trackArtist: string }
  | { kind: 'double'; artist: string }
  | { kind: 'lead'; artist: string; next: string };

export interface CoverIssue {
  stories: CoverStory[];
  headline: CoverHeadline | null;
  plays: number;
  /** Share of the whole archive, 0..100, or null when the total is unknown. */
  share: number | null;
}

type CoverSource = Partial<Pick<MusicDnaData, 'top_artists' | 'top_tracks' | 'top_albums' | 'yearly_eras' | 'core_metrics'>>;

const keyOf = (name: string) => name.normalize('NFC').trim().toLowerCase();

export function buildCoverIssue(data: CoverSource | null | undefined, limit = 8): CoverIssue {
  const artists = (data?.top_artists ?? []).filter(artist => artist.plays > 0 && artist.name.trim()).slice(0, limit);
  const stories = artists.map<CoverStory>(artist => {
    const key = keyOf(artist.name);
    const track = (data?.top_tracks ?? []).find(item => keyOf(item.artist) === key);
    const album = (data?.top_albums ?? []).find(item => keyOf(item.artist) === key);
    return {
      name: artist.name,
      plays: artist.plays,
      genre: artist.genre?.trim() || null,
      topTrack: track ? { title: track.title, plays: track.plays } : null,
      topAlbum: album ? { title: album.title, plays: album.plays } : null,
      yearsLed: (data?.yearly_eras ?? [])
        .filter(era => era.plays > 0 && keyOf(era.top_artist ?? '') === key)
        .map(era => era.year)
        .sort((a, b) => a - b),
    };
  });
  const plays = stories.reduce((sum, story) => sum + story.plays, 0);
  const total = data?.core_metrics?.total_plays ?? 0;
  return { stories, headline: headlineFor(stories, data?.top_tracks?.[0]?.artist), plays, share: total >= plays && plays > 0 ? (plays / total) * 100 : null };
}

function headlineFor(stories: readonly CoverStory[], trackArtist: string | undefined): CoverHeadline | null {
  const [first, second] = stories;
  if (!first) return null;
  if (!second) return { kind: 'alone', artist: first.name };
  if (trackArtist && keyOf(trackArtist) !== keyOf(first.name)) return { kind: 'split', artist: first.name, trackArtist };
  if (trackArtist) return { kind: 'double', artist: first.name };
  return { kind: 'lead', artist: first.name, next: second.name };
}
