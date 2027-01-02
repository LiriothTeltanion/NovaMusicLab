import type { MusicDnaData, Obsession, TopAlbum, TopTrack } from '../../types';
import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import { artistKey } from './artistFacts';

/**
 * Sentences the evidence rooms print above a picture. Every claim comes from a
 * count the archive holds: nothing here guesses a reason, a feeling or a
 * per-year figure for an artist, because the archive has none.
 */

/** Keeps a Latin name readable inside Hebrew and the other way round. */
export function isolate(name: string): string {
  return `\u2068${name}\u2069`;
}

/** Grouped digits in every language, including four-digit Spanish numbers. */
export function formatCount(value: number, lang: Lang): string {
  return Math.round(value).toLocaleString(localeFor(lang), { useGrouping: 'always' });
}

/** Whole percent, rounded down so a sentence never claims more than the data. Multiplies first: 29 of 100 is 29, not 28. */
export function floorPercent(part: number, whole: number): number {
  return whole > 0 ? Math.floor((part * 100) / whole) : 0;
}

export interface ArtistStory {
  name: string;
  plays: number;
  rank: number;
  genre: string;
  country: string;
  /** One play in every N belongs to this artist. Null when it is rarer than one in 200. */
  oneIn: number | null;
  /** Years in which this artist was the most played. */
  yearsLed: number[];
  record: TopAlbum | null;
  /** Share of the artist's plays that sit on that record, rounded down. */
  recordShare: number;
  song: TopTrack | null;
  songShare: number;
  /** How many of the archive's most-played songs are theirs. */
  songsInTop: number;
  /** The day one song repeated the most. */
  stuckDay: Obsession | null;
}

/** Collects what the archive can say about one artist, or null when it is outside the top list. */
export function readArtistStory(data: MusicDnaData, name: string): ArtistStory | null {
  const key = artistKey(name);
  const index = data.top_artists.findIndex(artist => artistKey(artist.name) === key);
  if (index < 0) return null;

  const artist = data.top_artists[index];
  const record = data.top_albums.find(album => artistKey(album.artist) === key) ?? null;
  const songs = data.top_tracks.filter(track => artistKey(track.artist) === key);
  const song = songs[0] ?? null;
  const total = data.core_metrics.total_plays;
  const ratio = artist.plays > 0 ? Math.round(total / artist.plays) : 0;
  const stuckDay = data.obsessions
    .filter(day => artistKey(day.artist) === key)
    .toSorted((left, right) => right.count - left.count)[0] ?? null;

  return {
    name: artist.name,
    plays: artist.plays,
    rank: index + 1,
    genre: artist.genre,
    country: artist.country,
    oneIn: ratio >= 2 && ratio <= 200 ? ratio : null,
    yearsLed: data.yearly_eras
      .filter(era => artistKey(era.top_artist) === key)
      .map(era => era.year),
    record,
    recordShare: record ? Math.min(100, floorPercent(record.plays, artist.plays)) : 0,
    song,
    songShare: song ? Math.min(100, floorPercent(song.plays, artist.plays)) : 0,
    songsInTop: songs.length,
    stuckDay,
  };
}

/** "2021", "2024 and 2025" or "2018, 2020 and 2022", in the reader's language. */
export function listYears(years: readonly number[], lang: Lang): string {
  return new Intl.ListFormat(localeFor(lang), { style: 'long', type: 'conjunction' })
    .format(years.map(String));
}

/** Calendar day without a time-zone shift. */
export function formatDay(isoDay: string, lang: Lang): string {
  return new Date(`${isoDay.slice(0, 10)}T00:00:00Z`).toLocaleDateString(localeFor(lang), {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

/**
 * The strongest true sentence about an artist, in this order: one record
 * carries them, they led a year, one song carries them, one day got stuck on
 * them, and finally how often they come up. Always answers something.
 */
export function artistHeadline(story: ArtistStory, lang: Lang): string {
  const name = isolate(story.name);
  if (story.record && story.recordShare >= 40) {
    const record = isolate(story.record.title);
    return pickLanguage(lang, {
      en: `${story.recordShare}% of all ${name} plays come from one record, ${record}`,
      es: `El ${story.recordShare} % de lo que sonó de ${name} sale de un solo disco, ${record}`,
      he: `${story.recordShare}% מכל ההשמעות של ${name} מגיעות מאלבום אחד, ${record}`,
    });
  }
  if (story.yearsLed.length) {
    const years = listYears(story.yearsLed, lang);
    return pickLanguage(lang, {
      en: `Nobody was played more than ${name} in ${years}`,
      es: `En ${years} nadie sonó más que ${name}`,
      he: `ב־${years} אף אחד לא הושמע יותר מ־${name}`,
    });
  }
  if (story.song && story.songShare >= 25) {
    const song = isolate(story.song.title);
    return pickLanguage(lang, {
      en: `${story.songShare}% of all ${name} plays are one song, ${song}`,
      es: `El ${story.songShare} % de lo que sonó de ${name} es una sola canción, ${song}`,
      he: `${story.songShare}% מכל ההשמעות של ${name} הן שיר אחד, ${song}`,
    });
  }
  if (story.stuckDay && story.stuckDay.count >= 15) {
    const song = isolate(story.stuckDay.track);
    const day = formatDay(story.stuckDay.date, lang);
    return pickLanguage(lang, {
      en: `On ${day}, ${song} by ${name} played ${story.stuckDay.count} times`,
      es: `El ${day}, ${song} de ${name} sonó ${story.stuckDay.count} veces`,
      he: `ב־${day} השיר ${song} של ${name} הושמע ${story.stuckDay.count} פעמים`,
    });
  }
  if (story.oneIn) {
    return pickLanguage(lang, {
      en: `About one play in every ${story.oneIn} is ${name}`,
      es: `Cerca de una de cada ${story.oneIn} reproducciones es de ${name}`,
      he: `בערך אחת מכל ${story.oneIn} השמעות היא של ${name}`,
    });
  }
  return pickLanguage(lang, {
    en: `${name}, played ${formatCount(story.plays, lang)} times`,
    es: `${name}, ${formatCount(story.plays, lang)} reproducciones`,
    he: `${name}, ${formatCount(story.plays, lang)} השמעות`,
  });
}
