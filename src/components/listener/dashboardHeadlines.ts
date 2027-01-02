import { pickLanguage, type Lang } from '../../utils/i18n';
import { formatCount, formatDay, formatShare } from './listenerCopy';

/** Splits hours per active day into the words people use for a length of time. */
function perDay(hours: number, activeDays: number) {
  const minutes = activeDays > 0 ? Math.round((hours * 60) / activeDays) : 0;
  return { h: Math.floor(minutes / 60), m: minutes % 60, minutes };
}

function timeInWords({ h, m }: { h: number; m: number }, lang: Lang) {
  return pickLanguage(lang, {
    en: [h > 0 && `${h} ${h === 1 ? 'hour' : 'hours'}`, m > 0 && `${m} ${m === 1 ? 'minute' : 'minutes'}`]
      .filter(Boolean).join(' '),
    es: [h > 0 && `${h} ${h === 1 ? 'hora' : 'horas'}`, m > 0 && `${m} ${m === 1 ? 'minuto' : 'minutos'}`]
      .filter(Boolean).join(' y '),
    he: [
      h > 0 && (h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`),
      m > 0 && (m === 1 ? 'דקה' : `${m} דקות`),
    ].filter(Boolean).join(h > 0 && m > 1 ? ' ו־' : ' ו'),
  });
}

/**
 * The finding that opens each spread of the dashboard. Every sentence is
 * computed from the loaded archive, and each has a plain version for an
 * archive that cannot support it.
 */
export function dashboardHeadlines(lang: Lang) {
  return {
    taste: (artists: number, share: number) => (artists > 0 && share > 0
      ? pickLanguage(lang, {
        en: artists === 1
          ? `One artist holds ${formatShare(share, lang)} of the archive`
          : `${artists} artists hold ${formatShare(share, lang)} of the archive`,
        es: artists === 1
          ? `Un artista reúne el ${formatShare(share, lang)} del archivo`
          : `${artists} artistas reúnen el ${formatShare(share, lang)} del archivo`,
        he: artists === 1
          ? `אמן אחד מחזיק ${formatShare(share, lang)} מהארכיון`
          : `${artists} אמנים מחזיקים ${formatShare(share, lang)} מהארכיון`,
      })
      : pickLanguage(lang, {
        en: 'The ranking starts with the first plays',
        es: 'El ranking empieza con las primeras escuchas',
        he: 'הדירוג מתחיל בהשמעות הראשונות',
      })),

    presence: (hours: number, activeDays: number) => {
      const time = perDay(hours, activeDays);
      return time.minutes > 0
        ? pickLanguage(lang, {
          en: `${timeInWords(time, lang)} of music on every active day`,
          es: `${timeInWords(time, lang)} de música por cada día activo`,
          he: `${timeInWords(time, lang)} של מוזיקה בכל יום פעיל`,
        })
        : pickLanguage(lang, {
          en: 'The size of the archive',
          es: 'El tamaño del archivo',
          he: 'גודל הארכיון',
        });
    },

    rhythm: (peakHour: string, hasPlays: boolean) => (hasPlays
      ? pickLanguage(lang, {
        en: `The busiest hour starts at ${peakHour}`,
        es: `La hora con más música empieza a las ${peakHour}`,
        he: `השעה העמוסה ביותר מתחילה ב־${peakHour}`,
      })
      : pickLanguage(lang, {
        en: 'This archive does not say at what time it was played',
        es: 'Este archivo no dice a qué hora se escuchó',
        he: 'הארכיון הזה לא מציין באיזו שעה הושמעה המוזיקה',
      })),

    arc: (year: number | undefined, plays: number) => (year && plays > 0
      ? pickLanguage(lang, {
        en: `${year} was the loudest year: ${formatCount(plays, lang)} plays`,
        es: `${year} fue el año más intenso: ${formatCount(plays, lang)} escuchas`,
        he: `${year} הייתה שנת השיא: ${formatCount(plays, lang)} השמעות`,
      })
      : pickLanguage(lang, {
        en: 'One year at a time',
        es: 'Un año cada vez',
        he: 'שנה אחר שנה',
      })),

    records: (plays: number, date: string | undefined) => {
      if (plays <= 0) {
        return pickLanguage(lang, {
          en: 'The longest stretches of listening',
          es: 'Los tramos de escucha más largos',
          he: 'רצפי ההאזנה הארוכים ביותר',
        });
      }
      const count = formatCount(plays, lang);
      if (!date) {
        return pickLanguage(lang, {
          en: `${count} plays fit in one day`,
          es: `${count} escuchas caben en un día`,
          he: `${count} השמעות ביום אחד`,
        });
      }
      const day = formatDay(date, lang);
      return pickLanguage(lang, {
        en: `${count} plays fit in one day: ${day}`,
        es: `${count} escuchas caben en un día: el ${day}`,
        he: `${count} השמעות ביום אחד: ${day}`,
      });
    },
  };
}
