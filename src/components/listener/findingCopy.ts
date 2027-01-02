import { pickLanguage, type Lang } from '../../utils/i18n';
import type { SourceKey } from './findings';
import { formatCount, formatShare, isolate, playsOf } from './listenerCopy';

export const SOURCE_NAMES: Record<SourceKey, string> = {
  lastfm: 'Last.fm', spotify: 'Spotify', youtube: 'YouTube', apple: 'Apple Music', listenbrainz: 'ListenBrainz',
};

const clock = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

/** Words of the four findings. */
export const findingCopy = (lang: Lang) => pickLanguage(lang, {
  en: {
    support: (first: string, others: readonly string[], needed: number) => (needed === 0
      ? `${isolate(first)} outplays the rest of the ranking together`
      : needed === 2
        ? `${isolate(others[0])} and ${isolate(others[1])} together outplay ${isolate(first)}`
        : `It takes ${needed} more artists to outplay ${isolate(first)}`),
    pile: (unit: number) => (unit === 1 ? 'Each record in a pile is one play.' : `Each record in a pile is ${formatCount(unit, lang)} plays.`),
    sources: (duplicates: number) => `${formatCount(duplicates, lang)} plays came in twice and count once`,
    sourcesSingle: 'One source, so there is nothing to cross-check',
    mix: 'Plays reported by each service',
    duplicates: 'Reported twice, counted once',
    counted: 'Counted in this archive',
    song: (title: string, artist: string, plays: number) => `The song played most is ${isolate(title)}, by ${isolate(artist)}: ${formatCount(plays, lang)} times`,
    record: 'The record has one band of grooves per song. The wider the band, the more plays.',
    night: (share: number) => `${formatShare(share, lang)} of the plays fall between midnight and six`,
    hours: (hour: number, plays: number) => `The busiest hour starts at ${clock(hour)}, with ${playsOf(plays, lang)}.`,
    dial: 'Plays by hour of the day, on a 24-hour clock',
    nightKey: 'Midnight to six',
  },
  es: {
    support: (first: string, others: readonly string[], needed: number) => (needed === 0
      ? `${isolate(first)} suena más que todo el resto del ranking junto`
      : needed === 2
        ? `${isolate(others[0])} y ${isolate(others[1])} juntos suenan más que ${isolate(first)}`
        : `Hacen falta ${needed} artistas más para superar a ${isolate(first)}`),
    pile: (unit: number) => (unit === 1 ? 'Cada disco de una pila es una escucha.' : `Cada disco de una pila son ${formatCount(unit, lang)} escuchas.`),
    sources: (duplicates: number) => `${formatCount(duplicates, lang)} escuchas llegaron dos veces y cuentan una`,
    sourcesSingle: 'Hay una sola fuente, así que no hay nada que contrastar',
    mix: 'Escuchas que informa cada servicio',
    duplicates: 'Llegaron dos veces, cuentan una',
    counted: 'Contadas en este archivo',
    song: (title: string, artist: string, plays: number) => `La canción más escuchada es ${isolate(title)}, de ${isolate(artist)}: ${formatCount(plays, lang)} veces`,
    record: 'El disco tiene una banda de surcos por canción. Cuanto más ancha, más escuchas.',
    night: (share: number) => `El ${formatShare(share, lang)} de las escuchas cae entre medianoche y las seis`,
    hours: (hour: number, plays: number) => `La hora con más música empieza a las ${clock(hour)}, con ${playsOf(plays, lang)}.`,
    dial: 'Escuchas por hora del día, en un reloj de 24 horas',
    nightKey: 'De medianoche a las seis',
  },
  he: {
    support: (first: string, others: readonly string[], needed: number) => (needed === 0
      ? `ל־${isolate(first)} יש יותר השמעות מלכל שאר הדירוג יחד`
      : needed === 2
        ? `ל־${isolate(others[0])} ול־${isolate(others[1])} יחד יש יותר השמעות מאשר ל־${isolate(first)}`
        : `צריך עוד ${needed} אמנים כדי לעבור את ההשמעות של ${isolate(first)}`),
    pile: (unit: number) => (unit === 1 ? 'כל תקליט בערימה הוא השמעה אחת.' : `כל תקליט בערימה הוא ${formatCount(unit, lang)} השמעות.`),
    sources: (duplicates: number) => `${formatCount(duplicates, lang)} השמעות הגיעו פעמיים ונספרו פעם אחת`,
    sourcesSingle: 'יש מקור אחד בלבד, ולכן אין מה להצליב',
    mix: 'השמעות לפי כל שירות',
    duplicates: 'הגיעו פעמיים, נספרו פעם אחת',
    counted: 'נספרו בארכיון הזה',
    song: (title: string, artist: string, plays: number) => `השיר המושמע ביותר הוא ${isolate(title)} של ${isolate(artist)}: ${formatCount(plays, lang)} פעמים`,
    record: 'לכל שיר יש בתקליט רצועת חריצים משלו. ככל שהרצועה רחבה יותר, יש יותר השמעות.',
    night: (share: number) => `${formatShare(share, lang)} מההשמעות הן בין חצות לשש בבוקר`,
    hours: (hour: number, plays: number) => `השעה העמוסה ביותר מתחילה ב־${clock(hour)}, עם ${playsOf(plays, lang)}.`,
    dial: 'השמעות לפי שעה ביממה, על שעון של 24 שעות',
    nightKey: 'מחצות עד שש',
  },
});
