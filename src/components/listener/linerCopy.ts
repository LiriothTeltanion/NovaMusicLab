import { pickLanguage, type Lang } from '../../utils/i18n';
import { isolate } from './listenerCopy';

/** Words of the liner notes that the shared strings do not have. */
export const linerCopy = (lang: Lang) => pickLanguage(lang, {
  en: {
    chapters: 'Chapters of the essay',
    chapter: (roman: string, title: string) => `${roman}. ${title}`,
    records: 'The records with the most plays in this archive',
    first: (artist: string, year: number | string) => `${isolate(artist)} led ${year}, the first year on file.`,
    archetype: (artists: string) => `${artists} belong to the sounds behind this prompt.`,
    alias: 'An invented record for an invented name.',
    song: (title: string, artist: string) => `${isolate(title)}, by ${isolate(artist)}, is the song played most.`,
    capsules: 'The most played artist of every closed year',
    missing: 'not available',
    thanks: 'The five artists with the most plays',
  },
  es: {
    chapters: 'Capítulos del ensayo',
    chapter: (roman: string, title: string) => `${roman}. ${title}`,
    records: 'Los discos con más escuchas de este archivo',
    first: (artist: string, year: number | string) => `${isolate(artist)} encabezó ${year}, el primer año registrado.`,
    archetype: (artists: string) => `${artists} pertenecen a los sonidos de los que sale este prompt.`,
    alias: 'Un disco inventado para un nombre inventado.',
    song: (title: string, artist: string) => `${isolate(title)}, de ${isolate(artist)}, es la canción más escuchada.`,
    capsules: 'El artista más escuchado de cada año cerrado',
    missing: 'no disponible',
    thanks: 'Los cinco artistas con más escuchas',
  },
  he: {
    chapters: 'פרקי המאמר',
    chapter: (roman: string, title: string) => `${roman}. ${title}`,
    records: 'האלבומים עם הכי הרבה השמעות בארכיון הזה',
    first: (artist: string, year: number | string) => `${isolate(artist)} במקום הראשון בשנת ${year}, השנה הראשונה בארכיון.`,
    archetype: (artists: string) => `${artists} שייכים לצלילים שמהם נבנתה ההצעה הזו.`,
    alias: 'תקליט מומצא לשם מומצא.',
    song: (title: string, artist: string) => `${isolate(title)} של ${isolate(artist)} הוא השיר המושמע ביותר.`,
    capsules: 'האמן המושמע ביותר בכל שנה שנסגרה',
    missing: 'לא זמין',
    thanks: 'חמשת האמנים עם הכי הרבה השמעות',
  },
});
