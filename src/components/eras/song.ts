import { singerOf } from './cast';
import type { EraSource, EraYear } from './eraYears';

/** The most played song of a year and what the archive can add about it. */
export interface EraSong {
  title: string;
  /** Null when the archive cannot tell who it belongs to. */
  singer: string | null;
  /** Plays across the whole archive when the song is in its top list. Never a yearly figure. */
  archivePlays: number | null;
  /** The day of this year on which the song was repeated most. */
  loop: { count: number; date: string } | null;
}

const keyOf = (value: string) => value.normalize('NFC').trim().toLowerCase();

export function songOf(data: EraSource, year: EraYear): EraSong | null {
  const title = year.era.top_track?.trim();
  if (!title) return null;
  const singer = singerOf(data, year);
  if (!singer) return { title, singer, archivePlays: null, loop: null };
  const own = (artist: string, song: string) => keyOf(artist) === keyOf(singer) && keyOf(song) === keyOf(title);
  const loops = (data.obsessions ?? [])
    .filter(row => Number(row.date.slice(0, 4)) === year.year && own(row.artist, row.track))
    .sort((a, b) => b.count - a.count);
  return {
    title,
    singer,
    archivePlays: (data.top_tracks ?? []).find(row => own(row.artist, row.title))?.plays ?? null,
    loop: loops[0] ? { count: loops[0].count, date: loops[0].date.slice(0, 10) } : null,
  };
}

/** Artwork is filed under "artist|||title", both in lower case. */
export const artKey = (artist: string, title: string) => `${keyOf(artist)}|||${keyOf(title)}`;
