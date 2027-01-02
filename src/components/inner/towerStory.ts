/** What the archive can prove about one artist or one year, as sentences. No match means no sentence. */
import type { MusicDnaData } from '../../types';
import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import type { CityModel } from './neopolisModel';

const FSI = '\u2068';
const PDI = '\u2069';
/** Keeps Latin names and titles in one piece inside Hebrew sentences. */
export const isolate = (text: string) => `${FSI}${text}${PDI}`;

export const formatCount = (value: number, lang: Lang) => value.toLocaleString(localeFor(lang), { useGrouping: 'always' });

/** One play in every N, or null when that would not say anything. */
export function oneInEvery(share: number | null): number | null {
  if (!share) return null;
  const every = Math.round(1 / share);
  return every >= 2 && every <= 999 ? every : null;
}

const ALBUM_CARRIES = 0.35;
const SONG_CARRIES = 0.12;
const STUCK_IN_A_DAY = 10;
const keyOf = (name: string | undefined) => (name ?? '').normalize('NFC').trim();

function longDate(iso: string, lang: Lang): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toLocaleDateString(localeFor(lang), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function listOf(items: readonly (string | number)[], lang: Lang): string {
  return new Intl.ListFormat(localeFor(lang), { type: 'conjunction' }).format(items.map(String));
}

type StorySource = Partial<Pick<MusicDnaData, 'top_albums' | 'top_tracks' | 'obsessions'>>;

/** Up to two sentences, the most telling first: a record, a year, a song, a stuck day, a share. */
export function towerStory(data: StorySource, model: CityModel, index: number, lang: Lang): string[] {
  const tower = model.towers[index];
  if (!tower) return [];
  const mine = <T extends { artist: string }>(rows: readonly T[] | undefined) => (rows ?? []).filter(row => keyOf(row.artist) === tower.name);
  const count = (value: number) => formatCount(value, lang);
  const sentences: string[] = [];

  const album = mine(data.top_albums).toSorted((a, b) => b.plays - a.plays)[0];
  if (album?.title && album.plays <= tower.plays && album.plays >= tower.plays * ALBUM_CARRIES) {
    sentences.push(pickLanguage(lang, {
      en: `The record “${album.title}” alone is ${count(album.plays)} of those plays.`,
      es: `Solo el disco «${album.title}» suma ${count(album.plays)} de esas reproducciones.`,
      he: `האלבום "${isolate(album.title)}" לבדו אחראי ל־${count(album.plays)} מההשמעות האלה.`,
    }));
  }
  if (tower.yearsLed.length) {
    const years = listOf(tower.yearsLed, lang);
    sentences.push(pickLanguage(lang, {
      en: `The most played artist of ${years}.`,
      es: `Lo más escuchado de ${years}.`,
      he: `האמן המושמע ביותר של ${years}.`,
    }));
  }
  const song = mine(data.top_tracks).toSorted((a, b) => b.plays - a.plays)[0];
  if (song?.title && song.plays <= tower.plays && song.plays >= tower.plays * SONG_CARRIES) {
    sentences.push(pickLanguage(lang, {
      en: `“${song.title}” was played ${count(song.plays)} times.`,
      es: `«${song.title}» sonó ${count(song.plays)} veces.`,
      he: `"${isolate(song.title)}" הושמע ${count(song.plays)} פעמים.`,
    }));
  }
  const stuck = mine(data.obsessions).toSorted((a, b) => b.count - a.count)[0];
  const day = stuck ? longDate(stuck.date, lang) : null;
  if (stuck?.track && day && stuck.count >= STUCK_IN_A_DAY) {
    sentences.push(pickLanguage(lang, {
      en: `On ${day}, “${stuck.track}” played ${count(stuck.count)} times.`,
      es: `El ${day}, «${stuck.track}» sonó ${count(stuck.count)} veces.`,
      he: `ב־${day} הושמע "${isolate(stuck.track)}" ${count(stuck.count)} פעמים.`,
    }));
  }
  const every = oneInEvery(tower.share);
  if (every) {
    sentences.push(pickLanguage(lang, {
      en: `One play in every ${count(every)} of the whole archive.`,
      es: `Una de cada ${count(every)} reproducciones de todo el archivo.`,
      he: `אחת מכל ${count(every)} השמעות בכל הארכיון.`,
    }));
  }
  return sentences.slice(0, 2);
}
