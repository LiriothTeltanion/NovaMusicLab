import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import type { YearStory } from './yearKeepsakes';
import { formatCount, isolate, monthName } from './roomText';

export type PosterLayout = 'cover' | 'grooves' | 'sheet';

export function wrappedCopy(lang: Lang) {
  const t = (en: string, es: string, he: string) => pickLanguage(lang, { en, es, he });
  const n = (value: number) => formatCount(value, lang);
  const date = (key: string) => new Date(`${key}T00:00:00Z`)
    .toLocaleDateString(localeFor(lang), { day: 'numeric', month: 'long', timeZone: 'UTC' });

  return {
    yearHeadline: (year: number, story: YearStory): string => {
      switch (story.kind) {
        case 'loudest':
          return t(`No year played more than ${year}`, `Ningún año sonó más que ${year}`, `באף שנה לא הושמעה יותר מוזיקה מאשר ב־${year}`);
        case 'open':
          return t(
            `${year} is still open: this archive ends on ${date(story.until)}`,
            `${year} sigue abierto: este archivo termina el ${date(story.until)}`,
            `${year} עדיין פתוחה: הארכיון הזה מסתיים ב־${date(story.until)}`,
          );
        case 'first':
          return t(`This archive begins in ${year}`, `Este archivo empieza en ${year}`, `הארכיון הזה מתחיל ב־${year}`);
        case 'after-partial':
          return t(
            `${year} is the first full year of this archive`,
            `${year} es el primer año completo de este archivo`,
            `${year} היא השנה המלאה הראשונה בארכיון הזה`,
          );
        case 'change': {
          const { previous, percent } = story;
          if (percent === 0) {
            return t(
              `${year} played as much as ${previous}`,
              `${year} sonó tanto como ${previous}`,
              `ב־${year} הושמעה מוזיקה כמו ב־${previous}`,
            );
          }
          const share = `${n(Math.abs(percent))}%`;
          return percent > 0
            ? t(
              `${year} played ${share} more than ${previous}`,
              `${year} sonó un ${share} más que ${previous}`,
              `ב־${year} הושמעה ${share} יותר מוזיקה מאשר ב־${previous}`,
            )
            : t(
              `${year} played ${share} less than ${previous}`,
              `${year} sonó un ${share} menos que ${previous}`,
              `ב־${year} הושמעה ${share} פחות מוזיקה מאשר ב־${previous}`,
            );
        }
        default:
          return t(`${year} on one poster`, `${year} en un solo cartel`, `${year} על כרזה אחת`);
      }
    },

    wall: t('Choose a year', 'Elige un año', 'בחירת שנה'),
    layout: t('Poster design', 'Diseño del cartel', 'עיצוב הכרזה'),
    layouts: {
      cover: t('Cover', 'Portada', 'עטיפה'),
      grooves: t('Grooves', 'Surcos', 'חריצים'),
      sheet: t('Contact sheet', 'Hoja de contactos', 'גיליון עטיפות'),
    } satisfies Record<PosterLayout, string>,
    layoutMeaning: {
      cover: t(
        'The most played record by the artist of the year.',
        'El disco más escuchado del artista del año.',
        'האלבום המושמע ביותר של אמן השנה.',
      ),
      grooves: t(
        'Each cut is a month; the loudest one is lit.',
        'Cada corte es un mes; el más intenso va encendido.',
        'כל חריץ הוא חודש, והעמוס ביותר מואר.',
      ),
      sheet: t(
        'Records the year kept: its leader, its loops and its long sessions.',
        'Discos que guardó el año: su líder, sus loops y sus sesiones largas.',
        'תקליטים שהשנה שמרה: האמן המוביל, הלופים והסשנים הארוכים.',
      ),
    } satisfies Record<PosterLayout, string>,
    sheetMissing: (year: number) => t(
      `${year} does not keep enough dated records for a contact sheet.`,
      `${year} no guarda discos con fecha suficientes para una hoja de contactos.`,
      `ב־${year} אין מספיק תקליטים עם תאריך לגיליון עטיפות.`,
    ),
    songBy: (artist: string) => t(`by ${isolate(artist)}`, `de ${isolate(artist)}`, `מאת ${isolate(artist)}`),
    monthsChart: (year: number, months: ReadonlyArray<number | null>) => {
      const known = months
        .map((plays, month) => (plays === null ? null : `${monthName(month, lang)} ${n(plays)}`))
        .filter((entry): entry is string => entry !== null);
      return `${t(`Plays by month in ${year}`, `Reproducciones por mes en ${year}`, `השמעות לפי חודש בשנת ${year}`)}: ${known.join(', ')}`;
    },

    artistHeadline: (artist: string, yearsLed: number[], year: number) => (yearsLed.length > 1
      ? t(
        `${isolate(artist)} led ${yearsLed.length} years, and ${year} is one of them`,
        `${isolate(artist)} lideró ${yearsLed.length} años, y ${year} es uno de ellos`,
        `${isolate(artist)} בראש ${yearsLed.length === 2 ? 'שנתיים' : `${yearsLed.length} שנים`}, ו־${year} היא אחת מהן`,
      )
      : t(
        `${year} is the only year ${isolate(artist)} led`,
        `${year} es el único año que lideró ${isolate(artist)}`,
        `${year} היא השנה היחידה עם ${isolate(artist)} בראש`,
      )),
    openAtlas: (artist: string) => t(
      `Open ${isolate(artist)} in the Atlas`,
      `Abrir ${isolate(artist)} en el Atlas`,
      `פתיחת ${isolate(artist)} באטלס`,
    ),

    loopsHeadline: (loops: number, year: number) => (loops === 1
      ? t(`One song went on a loop in ${year}`, `Una canción entró en bucle en ${year}`, `שיר אחד נכנס ללופ ב־${year}`)
      : t(
        `${loops} songs went on a loop in ${year}`,
        `${loops} canciones entraron en bucle en ${year}`,
        `${loops} שירים נכנסו ללופ ב־${year}`,
      )),
    loopsBody: t(
      'Single days from the archive’s curated list of 50 repeat peaks.',
      'Días sueltos de la lista curada de 50 picos de repetición del archivo.',
      'ימים בודדים מתוך הרשימה הנבחרת של 50 שיאי החזרה בארכיון.',
    ),
    loopOn: (count: number, day: string) => t(
      `${n(count)} times on ${date(day)}`,
      `${n(count)} veces el ${date(day)}`,
      `${n(count)} פעמים ב־${date(day)}`,
    ),

    monthHeadline: (month: number, plays: number, year: number) => t(
      `${monthName(month, lang)} was the loudest month of ${year}, with ${n(plays)} plays`,
      `El mes más intenso de ${year} fue ${monthName(month, lang)}, con ${n(plays)} reproducciones`,
      `החודש העמוס ביותר ב־${year} היה ${monthName(month, lang)}, עם ${n(plays)} השמעות`,
    ),
  };
}
