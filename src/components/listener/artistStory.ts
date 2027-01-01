import type { MusicDnaData, TopAlbum, TopArtist, TopTrack } from '../../types';
import listenerFacts from './listenerFacts.json';

/** One open photograph, never shown without its author and licence. */
export interface ArtistPhoto {
  url: string;
  by: string;
  license: string;
  source: string;
}

export interface ArtistFacts {
  /** Year the group formed. Absent for solo artists. */
  since?: number;
  city?: string;
  members?: string[];
  photo?: ArtistPhoto;
}

/** Everything the archive and the reviewed facts can say about one artist. */
export interface ArtistStory {
  name: string;
  rank: number;
  plays: number;
  genre: string;
  country: string;
  /** "One play in every N". Null when the archive total is missing. */
  oneIn: number | null;
  /** Share of the whole archive, 0 to 1. */
  archiveShare: number;
  /** Most played record, with its share of this artist's plays. */
  record: { title: string; plays: number; share: number } | null;
  song: { title: string; plays: number; share: number } | null;
  songsInRanking: number;
  recordsInRanking: number;
  yearsLed: number[];
  stuckDay: { track: string; date: string; count: number } | null;
  facts: ArtistFacts;
}

/** The single strongest true sentence about an artist, before it is worded. */
export type ArtistHeadline =
  | { kind: 'oneIn'; artist: string; n: number }
  | { kind: 'mostlyOneRecord'; artist: string; record: string }
  | { kind: 'yearsRunning'; artist: string; years: number[] }
  | { kind: 'partOneRecord'; artist: string; record: string; share: number }
  | { kind: 'yearsLed'; artist: string; years: number[] }
  | { kind: 'songsInRanking'; artist: string; count: number; total: number }
  | { kind: 'plain'; artist: string; plays: number };

const FACTS = listenerFacts as Record<string, ArtistFacts>;
const ONE_IN_LIMIT = 100;

/** Same spelling rule as the bundled artwork and photo indexes. */
export const artistKey = (name: string) => name.normalize('NFC').trim().toLowerCase();

const sameArtist = (a: string, b: string) => artistKey(a) === artistKey(b);

const shareOf = (part: number, whole: number) => (whole > 0 ? Math.min(1, part / whole) : 0);

export function getArtistFacts(name: string): ArtistFacts {
  return FACTS[artistKey(name)] ?? {};
}

function mostPlayed<T extends TopAlbum | TopTrack>(rows: readonly T[], artist: TopArtist) {
  const own = rows.filter(row => sameArtist(row.artist, artist.name));
  const lead = own.reduce<T | null>((best, row) => (!best || row.plays > best.plays ? row : best), null);
  return {
    count: own.length,
    // A record cannot hold more plays than its artist. If the two rankings
    // disagree, stay silent instead of printing a share above 100%.
    lead: lead && lead.plays > 0 && lead.plays <= artist.plays
      ? { title: lead.title, plays: lead.plays, share: shareOf(lead.plays, artist.plays) }
      : null,
  };
}

export function buildArtistStory(data: MusicDnaData, name: string): ArtistStory | null {
  const index = data.top_artists.findIndex(row => sameArtist(row.name, name));
  if (index < 0) return null;
  const artist = data.top_artists[index];
  const records = mostPlayed(data.top_albums ?? [], artist);
  const songs = mostPlayed(data.top_tracks ?? [], artist);
  const totalPlays = data.core_metrics.total_plays;
  const stuckDay = (data.obsessions ?? [])
    .filter(row => sameArtist(row.artist, artist.name))
    .reduce<ArtistStory['stuckDay']>(
      (best, row) => (!best || row.count > best.count ? { track: row.track, date: row.date, count: row.count } : best),
      null,
    );

  return {
    name: artist.name,
    rank: index + 1,
    plays: artist.plays,
    genre: artist.genre,
    country: artist.country,
    oneIn: totalPlays > 0 && artist.plays > 0 ? Math.round(totalPlays / artist.plays) : null,
    archiveShare: shareOf(artist.plays, totalPlays),
    record: records.lead,
    song: songs.lead,
    songsInRanking: songs.count,
    recordsInRanking: records.count,
    yearsLed: (data.yearly_eras ?? [])
      .filter(era => sameArtist(era.top_artist, artist.name))
      .map(era => era.year)
      .sort((a, b) => a - b),
    stuckDay,
    facts: getArtistFacts(artist.name),
  };
}

const areConsecutive = (years: readonly number[]) =>
  years.every((year, index) => index === 0 || year === years[index - 1] + 1);

/**
 * Chooses the headline an editor would: first the plainest measure of weight
 * for the leader, then the record that explains the artist, then the years
 * they led. Every branch is a comparison the visitor can check on the page.
 */
export function pickArtistHeadline(story: ArtistStory, rankingSize: number): ArtistHeadline {
  const artist = story.name;
  if (story.rank === 1 && story.oneIn && story.oneIn > 1 && story.oneIn <= ONE_IN_LIMIT) {
    return { kind: 'oneIn', artist, n: story.oneIn };
  }
  if (story.record && story.record.share > 0.5) {
    return { kind: 'mostlyOneRecord', artist, record: story.record.title };
  }
  if (story.yearsLed.length >= 2 && areConsecutive(story.yearsLed)) {
    return { kind: 'yearsRunning', artist, years: story.yearsLed };
  }
  if (story.record && story.record.share >= 0.25) {
    return { kind: 'partOneRecord', artist, record: story.record.title, share: story.record.share };
  }
  if (story.yearsLed.length > 0) return { kind: 'yearsLed', artist, years: story.yearsLed };
  if (story.songsInRanking >= 3) {
    return { kind: 'songsInRanking', artist, count: story.songsInRanking, total: rankingSize };
  }
  return { kind: 'plain', artist, plays: story.plays };
}
