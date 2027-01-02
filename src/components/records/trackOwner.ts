import type { MusicDnaData } from '../../types';

/**
 * `yearly_eras` and `sessions` name the artist and the song that led, and those
 * are two separate facts: the song of the year is often by somebody else. This
 * finds who the archive credits for a song, and says how it knows. It never
 * picks between two artists who both have a song with that title.
 */
export interface TrackOwner {
  artist: string;
  basis: 'same-artist' | 'same-day-loop' | 'only-title-match';
}

const keyOf = (value: string) => value.normalize('NFC').trim().toLowerCase();

export function findTrackOwner(
  data: Pick<MusicDnaData, 'top_tracks' | 'obsessions'>,
  title: string,
  clue: { artist?: string; day?: string } = {},
): TrackOwner | null {
  const wanted = keyOf(title);
  if (!wanted) return null;
  const tracks = data.top_tracks.filter(track => keyOf(track.title) === wanted).map(track => track.artist);
  const loops = data.obsessions.filter(loop => keyOf(loop.track) === wanted);

  const day = clue.day?.slice(0, 10);
  const sameDay = day ? [...new Set(loops.filter(loop => loop.date.slice(0, 10) === day).map(loop => loop.artist))] : [];
  const owners = new Map([...tracks, ...loops.map(loop => loop.artist)].map(artist => [keyOf(artist), artist]));

  const hinted = clue.artist ? owners.get(keyOf(clue.artist)) : undefined;
  if (hinted) return { artist: hinted, basis: 'same-artist' };
  if (sameDay.length === 1) return { artist: sameDay[0], basis: 'same-day-loop' };
  if (owners.size === 1) return { artist: [...owners.values()][0], basis: 'only-title-match' };
  return null;
}

/** Media lookup and the Top room use different keys. Only link indexed songs. */
export function annualSong(data: Pick<MusicDnaData, 'top_tracks' | 'obsessions'>, title: string) {
  const artist = findTrackOwner(data, title)?.artist;
  const row = artist && data.top_tracks.find(t =>
    keyOf(t.artist) === keyOf(artist) && keyOf(t.title) === keyOf(title));
  return {
    artist,
    label: artist ? `${artist} — ${title}` : title,
    mediaKey: artist ? `${keyOf(artist)}|||${keyOf(title)}` : null,
    dossierKey: row ? `${row.artist}::${row.title}` : null,
  };
}
