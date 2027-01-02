import { pickLanguage, type Lang } from '../../utils/i18n';
import { formatCount, isolate, joinList, monthName } from './roomText';

interface CapsuleHeadline {
  artist: string;
  year: number;
  rank: number | null;
  /** How many artists the published ranking holds. */
  rankingSize: number;
  faded: boolean;
}

/** Every sentence of the room that is computed from the archive. */
export function timeCapsuleCopy(lang: Lang) {
  const t = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const n = (value: number) => formatCount(value, lang);

  return {
    rackLabel: t('Choose a year', 'Elige un año', 'בחירת שנה'),
    capsuleName: (year: number, artist: string) => `${year}, ${isolate(artist)}`,

    headline: ({ artist, year, rank, rankingSize, faded }: CapsuleHeadline) => {
      const name = isolate(artist);
      if (rank === null) {
        return t(
          `${name} led ${year} and is now outside the top ${rankingSize}`,
          `${name} lideró ${year} y hoy está fuera de los ${rankingSize} primeros`,
          `${year} הייתה השנה של ${name}. היום: מחוץ ל־${rankingSize} הראשונים`,
        );
      }
      return faded
        ? t(
          `${name} led ${year} and now ranks number ${rank}`,
          `${name} lideró ${year} y hoy es el número ${rank}`,
          `${year} הייתה השנה של ${name}. היום: מקום ${rank}`,
        )
        : t(
          `${name} led ${year} and still ranks number ${rank}`,
          `${name} lideró ${year} y sigue en el número ${rank}`,
          `${year} הייתה השנה של ${name}, ועדיין במקום ${rank}`,
        );
    },

    playsThatYear: (year: number) => t(
      `plays in ${year}`,
      `reproducciones en ${year}`,
      `השמעות בשנת ${year}`,
    ),
    yearMeaning: (artists: number, tracks: number) => t(
      `${n(tracks)} different songs by ${n(artists)} artists. The position counts the whole archive, not only that year.`,
      `${n(tracks)} canciones distintas de ${n(artists)} artistas. La posición cuenta todo el archivo, no solo ese año.`,
      `${n(tracks)} שירים שונים של ${n(artists)} אמנים. הדירוג סופר את כל הארכיון, לא רק את אותה שנה.`,
    ),

    /** What the record shows, in words, for everyone and not only for screen readers. */
    recordCaption: (year: number, peak: number | null, plays: number, missing: number[]) => {
      if (peak === null) {
        return t(
          `The archive has no monthly count for ${year}.`,
          `El archivo no guarda el recuento por meses de ${year}.`,
          `בארכיון אין ספירה חודשית לשנת ${year}.`,
        );
      }
      const month = monthName(peak, lang);
      const gap = missing.length === 0 ? '' : ` ${t(
        `There is no data for ${joinList(missing.map(m => monthName(m, lang)), lang)}.`,
        `No hay datos de ${joinList(missing.map(m => monthName(m, lang)), lang)}.`,
        `אין נתונים עבור ${joinList(missing.map(m => monthName(m, lang)), lang)}.`,
      )}`;
      return t(
        `Each cut is a month of ${year}. The loudest was ${month}, with ${n(plays)} plays.`,
        `Cada corte es un mes de ${year}. El más intenso fue ${month}, con ${n(plays)} reproducciones.`,
        `כל חריץ הוא חודש בשנת ${year}. העמוס ביותר: ${month}, עם ${n(plays)} השמעות.`,
      ) + gap;
    },
    recordChart: (year: number, months: ReadonlyArray<number | null>) => {
      const known = months
        .map((plays, month) => (plays === null ? null : `${monthName(month, lang)} ${n(plays)}`))
        .filter((entry): entry is string => entry !== null);
      return `${t(`Plays by month in ${year}`, `Reproducciones por mes en ${year}`, `השמעות לפי חודש בשנת ${year}`)}: ${known.join(', ')}`;
    },
    sleeveIs: (title: string, mostPlayed: boolean) => (mostPlayed
      ? t(
        `On the sleeve: ${isolate(title)}, their most played record in this archive.`,
        `En la funda: ${isolate(title)}, su disco más escuchado en este archivo.`,
        `על העטיפה: ${isolate(title)}, האלבום המושמע ביותר שלהם בארכיון הזה.`,
      )
      : t(
        `On the sleeve: ${isolate(title)}.`,
        `En la funda: ${isolate(title)}.`,
        `על העטיפה: ${isolate(title)}.`,
      )),

    artistHeadline: (artist: string, oneIn: number | null) => (oneIn === null
      ? isolate(artist)
      : t(
        `One in every ${n(oneIn)} plays is ${isolate(artist)}`,
        `Una de cada ${n(oneIn)} reproducciones es de ${isolate(artist)}`,
        `אחת מכל ${n(oneIn)} השמעות היא של ${isolate(artist)}`,
      )),
    openAtlas: (artist: string) => t(
      `Open ${isolate(artist)} in the Atlas`,
      `Abrir ${isolate(artist)} en el Atlas`,
      `פתיחת ${isolate(artist)} באטלס`,
    ),
    songsTitle: (artist: string) => t(
      `Songs by ${isolate(artist)} that stayed`,
      `Canciones de ${isolate(artist)} que se quedaron`,
      `שירים של ${isolate(artist)} שנשארו`,
    ),
    songPlays: (plays: number) => t(`${n(plays)} plays`, `${n(plays)} reproducciones`, `${n(plays)} השמעות`),

    listHeadline: (still: number, total: number) => (still === 0
      ? t(
        'No capsule holds an artist who is still in the top ten',
        'Ninguna cápsula guarda a un artista que siga entre los diez primeros',
        'באף קפסולה אין אמן שעדיין בעשירייה הראשונה',
      )
      : t(
        `${still} of ${total} capsules ${still === 1 ? 'holds' : 'hold'} an artist who is still in the top ten`,
        `${still} de ${total} cápsulas ${still === 1 ? 'guarda' : 'guardan'} a un artista que sigue entre los diez primeros`,
        `ב־${still} מתוך ${total} הקפסולות נמצא אמן שעדיין בעשירייה הראשונה`,
      )),
    songBy: (artist: string | null) => (artist === null
      ? t('the archive does not say by whom', 'el archivo no dice de quién es', 'הארכיון לא מציין של מי')
      : t(`by ${isolate(artist)}`, `de ${isolate(artist)}`, `מאת ${isolate(artist)}`)),
    openDossier: t('Open dossier', 'Abrir expediente', 'פתיחת התיק'),
    /** Said after the button text, for readers who do not see the row. */
    dossierOf: (artist: string, title: string) => t(
      `: ${artist} — ${title} in All-Time Top`,
      `: ${artist} — ${title} en Top Histórico`,
      `: ${isolate(artist)} — ${isolate(title)} בדירוג של כל הזמנים`,
    ),
    newTab: t('opens in a new tab', 'abre en una pestaña nueva', 'נפתח בכרטיסייה חדשה'),
  };
}
