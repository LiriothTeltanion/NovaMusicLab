import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import type { ArtistHeadline, ArtistStory } from './artistStory';

/**
 * Keeps a Latin name in its own direction inside a Hebrew sentence. Plain
 * strings need the Unicode isolates; markup uses <bdi> instead.
 */
export const isolate = (text: string) => `\u2068${text}\u2069`;

export function formatCount(value: number, lang: Lang) {
  // Spanish drops the separator on four digits, so 1067 and 82.661 would not
  // look like the same kind of number side by side.
  return Math.round(value).toLocaleString(localeFor(lang), { useGrouping: 'always' });
}

export function formatShare(share: number, lang: Lang, digits = 0) {
  return share.toLocaleString(localeFor(lang), { style: 'percent', maximumFractionDigits: digits });
}

export function formatDay(date: string, lang: Lang) {
  return new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString(localeFor(lang), {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

export function formatList(items: readonly (string | number)[], lang: Lang) {
  return new Intl.ListFormat(localeFor(lang), { style: 'long', type: 'conjunction' })
    .format(items.map(item => (typeof item === 'number' ? String(item) : isolate(item))));
}

/** Words the computed headline. Each language is written, not translated by slot. */
export function wordArtistHeadline(headline: ArtistHeadline, lang: Lang): string {
  const artist = isolate(headline.artist);
  switch (headline.kind) {
    case 'oneIn':
      return pickLanguage(lang, {
        en: `One in every ${headline.n} plays is ${artist}`,
        es: `Una de cada ${headline.n} escuchas es de ${artist}`,
        he: `אחת מכל ${headline.n} השמעות היא של ${artist}`,
      });
    case 'mostlyOneRecord': {
      const record = isolate(headline.record);
      return pickLanguage(lang, {
        en: `More than half of ${artist} is one record: ${record}`,
        es: `Más de la mitad de ${artist} es un solo disco: ${record}`,
        he: `יותר ממחצית ההשמעות של ${artist} הן מאלבום אחד: ${record}`,
      });
    }
    case 'partOneRecord': {
      const record = isolate(headline.record);
      const share = formatShare(headline.share, lang);
      return pickLanguage(lang, {
        en: `${share} of ${artist} is one record: ${record}`,
        es: `El ${share} de ${artist} es un solo disco: ${record}`,
        he: `${share} מההשמעות של ${artist} הן מאלבום אחד: ${record}`,
      });
    }
    case 'yearsRunning': {
      const years = formatList(headline.years, lang);
      const count = headline.years.length;
      return pickLanguage(lang, {
        en: `${artist} came first ${count} years running: ${years}`,
        es: `${artist} fue lo más escuchado ${count} años seguidos: ${years}`,
        he: count === 2
          ? `${artist} במקום הראשון שנתיים ברצף: ${years}`
          : `${artist} במקום הראשון ${count} שנים ברצף: ${years}`,
      });
    }
    case 'yearsLed': {
      const years = formatList(headline.years, lang);
      return pickLanguage(lang, {
        en: `${artist} came first in ${years}`,
        es: `${artist} fue lo más escuchado en ${years}`,
        he: `${artist} במקום הראשון ${headline.years.length === 1 ? 'בשנת' : 'בשנים'} ${years}`,
      });
    }
    case 'songsInRanking':
      return pickLanguage(lang, {
        en: `${artist} has ${headline.count} songs in the top ${headline.total}`,
        es: `${artist} tiene ${headline.count} canciones entre las ${headline.total} más escuchadas`,
        he: `ל־${artist} יש ${headline.count} שירים בין ${headline.total} המושמעים ביותר`,
      });
    case 'plain':
      return pickLanguage(lang, {
        en: `${artist}, ${formatCount(headline.plays, lang)} plays`,
        es: `${artist}, ${formatCount(headline.plays, lang)} escuchas`,
        he: `${artist}, ${formatCount(headline.plays, lang)} השמעות`,
      });
  }
}

export const factLabels = (lang: Lang) => pickLanguage(lang, {
  en: {
    sound: 'Sound', from: 'From', since: 'Together since', members: 'In the band today',
    record: 'Most played record', song: 'Most played song', led: 'Came first in',
    ranking: 'In the top songs', stuck: 'Stuck on repeat', plays: 'Plays',
  },
  es: {
    sound: 'Sonido', from: 'De', since: 'Juntos desde', members: 'En la banda hoy',
    record: 'Disco más escuchado', song: 'Canción más escuchada', led: 'Fue lo más escuchado en',
    ranking: 'Entre las más escuchadas', stuck: 'En bucle', plays: 'Escuchas',
  },
  he: {
    sound: 'סגנון', from: 'מאיפה', since: 'פועלים מאז', members: 'בהרכב היום',
    record: 'האלבום המושמע ביותר', song: 'השיר המושמע ביותר', led: 'במקום הראשון בשנת',
    ranking: 'בין השירים המובילים', stuck: 'בלופ', plays: 'השמעות',
  },
});

export const playsOf = (plays: number, lang: Lang) => pickLanguage(lang, {
  en: `${formatCount(plays, lang)} plays`,
  es: `${formatCount(plays, lang)} escuchas`,
  he: `${formatCount(plays, lang)} השמעות`,
});

export const songsCount = (count: number, lang: Lang) => pickLanguage(lang, {
  en: count === 1 ? '1 song' : `${count} songs`,
  es: count === 1 ? '1 canción' : `${count} canciones`,
  he: count === 1 ? 'שיר אחד' : `${count} שירים`,
});

/** "31 times on 26 July 2021", with the song named separately. */
export const stuckDayText = (day: NonNullable<ArtistStory['stuckDay']>, lang: Lang) => pickLanguage(lang, {
  en: `${day.count} times on ${formatDay(day.date, lang)}`,
  es: `${day.count} veces el ${formatDay(day.date, lang)}`,
  he: `${day.count} פעמים ב־${formatDay(day.date, lang)}`,
});
