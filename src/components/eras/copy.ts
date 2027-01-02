import type { Lang } from '../../utils/i18n';
import type { CastProof } from './cast';
import type { EraYear } from './eraYears';
import type { EraHeadline } from './headline';

/** Keeps a Latin name whole inside a right-to-left sentence. */
export const isolate = (value: string) => `\u2068${value}\u2069`;

export interface Speller {
  number: (value: number, digits?: number) => string;
  /** 0 to 11, as the language writes it inside a sentence. */
  month: (month: number) => string;
  monthInitial: (month: number) => string;
  /** ISO day, with or without its year. */
  day: (iso: string, withYear?: boolean) => string;
}

export function spellerFor(locale: string): Speller {
  const at = (iso: string) => {
    const [year, month, day] = iso.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  };
  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
  const initialFormat = new Intl.DateTimeFormat(locale, { month: 'narrow', timeZone: 'UTC' });
  const dayFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const fullFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return {
    number: (value, digits = 0) => value.toLocaleString(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 }),
    month: month => monthFormat.format(Date.UTC(2023, month, 15)),
    monthInitial: month => initialFormat.format(Date.UTC(2023, month, 15)),
    day: (iso, withYear = false) => (withYear ? fullFormat : dayFormat).format(at(iso)),
  };
}

const capital = (text: string, locale: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

export interface ErasCopy {
  issue: (year: number) => string;
  headline: (fact: EraHeadline, year: number, spell: Speller) => string;
  /** Against the year before, or why there is no such year. */
  change: (year: EraYear, spell: Speller) => string;
  calendarNote: (year: EraYear, previous: EraYear | undefined, spell: Speller) => string | null;
  peak: (year: EraYear, spell: Speller) => string | null;
  /** Unit and period of the one big number. */
  period: (year: EraYear, spell: Speller) => string;
  chart: (year: number, previous: number | null) => string;
  exact: string;
  monthColumn: string;
  noRecord: string;
  noMonths: string;
  proof: (proof: CastProof, year: number, spell: Speller) => string;
  archivePlays: (plays: string) => string;
  castNote: string;
  photo: string;
  noPhoto: string;
  song: (year: number) => string;
  songBy: (singer: string | null, lead: string) => string;
  songLoop: (count: number, day: string) => string;
  previousIssue: string;
  nextIssue: string;
  turnHint: string;
  coverLabel: (year: number, artist: string, headline: string) => string;
  coverSong: (title: string) => string;
  coverRepeat: (count: number) => string;
  coverHours: (hours: string) => string;
  coverArrival: string;
  evidence: string;
  coverMade: (parts: { artist: string; genre: string | null; year: number; peak: string | null }) => string;
  coverPlate: string;
  coverCode: string;
  weeks: (year: number) => string;
  observed: string;
  calculated: string;
  interpreted: string;
  observedText: string;
  calculatedText: string;
  interpretedText: string;
}

export const ERAS_COPY: Record<Lang, ErasCopy> = {
  en: {
    issue: year => `The ${year} issue`,
    headline: (fact, year, spell) => {
      switch (fact.kind) {
        case 'single': return `${isolate(fact.artist)} leads the only year on record`;
        case 'opening': return `The archive opens with ${isolate(fact.artist)}`;
        case 'return': return fact.silentYears === 1 ? `After a silent year, ${isolate(fact.artist)}` : `After ${fact.silentYears} silent years, ${isolate(fact.artist)}`;
        case 'ahead': return `By ${spell.month(fact.month)}, more music than in all of ${fact.previousYear}`;
        case 'loudest': return 'The loudest year in the archive';
        case 'quietest': return 'The quietest full year in the archive';
        case 'stays': return fact.streak === 2 ? `${isolate(fact.artist)} stays in front a second year` : `${isolate(fact.artist)}, ${fact.streak} years in front`;
        case 'surge': return `${spell.number(fact.times, 1)} times the music of ${fact.previousYear}`;
        case 'drop': return `${fact.percent}% less music than ${fact.previousYear}`;
        case 'handover': return `${isolate(fact.artist)} takes over from ${isolate(fact.previousArtist)}`;
        case 'plain': return `The music of ${year}`;
      }
    },
    change: (year, spell) => {
      if (!year.change) {
        return year.startsOn
          ? `The record starts on ${spell.day(year.startsOn, true)}, so there is no earlier year to compare it with.`
          : 'There is no earlier year to compare it with.';
      }
      const { percent, previousYear } = year.change;
      if (percent === 0) return `Practically the same as in ${previousYear}.`;
      return `${spell.number(Math.abs(percent))}% ${percent > 0 ? 'more' : 'fewer'} than in ${previousYear}.`;
    },
    calendarNote: (year, previous, spell) => {
      if (year.endsOn) return `The record of ${year.year} stops on ${spell.day(year.endsOn)}.`;
      if (previous?.partial && year.change) return `${previous.year} only has ${previous.recordedMonths} months on record, so part of the change is the calendar.`;
      return null;
    },
    peak: (year, spell) => (year.peakMonth === null ? null
      : `${capital(spell.month(year.peakMonth), 'en')} was the loudest month, with ${spell.number(year.months[year.peakMonth] ?? 0)}.`),
    period: (year, spell) => `plays between ${year.startsOn ? spell.day(year.startsOn) : 'January'} and ${year.endsOn ? spell.day(year.endsOn) : 'December'} ${year.year}`,
    proof: (proof, year, spell) => {
      switch (proof.kind) {
        case 'lead': return `The most played artist of ${year}.`;
        case 'song': return `“${isolate(proof.title)}” was the most played song of ${year}.`;
        case 'repeat': return `“${isolate(proof.title)}”, ${proof.count} times on ${spell.day(proof.date)}.`;
        case 'marathon': return `In front of a ${spell.number(proof.minutes / 60, 1)}-hour session on ${spell.day(proof.date)}.`;
        case 'arrival': return `First heard on ${spell.day(proof.date)}.`;
      }
    },
    archivePlays: plays => `${plays} plays across the whole archive`,
    castNote: 'The archive does not keep plays per artist and year, so each name is here for a fact it does keep: the lead of the year, its top song, its longest sessions or its most repeated days.',
    photo: 'Photo',
    noPhoto: 'No reviewed photo yet',
    song: year => `The most played song of ${year}`,
    songBy: (singer, lead) => {
      if (!singer) return 'The archive does not say who it is by.';
      return singer === lead ? `By ${isolate(singer)}, who also leads the year.` : `By ${isolate(singer)}, in a year led by ${isolate(lead)}.`;
    },
    songLoop: (count, day) => `It played ${count} times on ${day}.`,
    previousIssue: 'Previous issue',
    nextIssue: 'Next issue',
    turnHint: 'Drag the cover to turn to another issue',
    coverMade: ({ artist, genre, year, peak }) => [
      genre ? `The place comes from ${genre}, the genre of ${isolate(artist)}.` : 'The archive does not know the genre of this year, so the cover waits by the water.',
      peak ? `The ridge is the twelve months of ${year} and the light falls on ${peak}, the loudest.` : `The archive has no monthly detail for ${year}, so the cover has no ridge.`,
    ].join(' '),
    coverPlate: 'Generated illustration, not a photograph.',
    coverCode: 'Drawn by code from these numbers. No photographs.',
    coverLabel: (year, artist, headline) => `Cover of ${year}: ${isolate(artist)}. ${headline}.`,
    coverSong: title => `“${isolate(title)}”, song of the year`,
    coverRepeat: count => `one song, ${count} times in a day`,
    coverHours: hours => `a ${hours}-hour session`,
    coverArrival: 'heard for the first time',
    exact: 'Exact plays by month',
    monthColumn: 'Month',
    noRecord: 'no record',
    noMonths: 'This archive keeps yearly totals only, so its years stand on level ground.',
    chart: (year, previous) => (previous ? `${year} month by month, with ${previous} as its shadow` : `${year} month by month`),
    evidence: 'How this issue was made',
    observed: 'Observed',
    calculated: 'Calculated',
    interpreted: 'Interpreted',
    observedText: 'Plays, artists, songs, months, sessions and repeated days come straight from the archive.',
    calculatedText: 'The headline compares this year with the one before it. The artist of the top song is found by its exact title, and left out when two artists share it.',
    interpretedText: 'The place on the cover, its colours, the mood and the written reading are editorial choices made from those numbers.',
    weeks: year => `Barcode: one bar per week of ${year}, as thick as its plays`,
  },
  es: {
    issue: year => `El número de ${year}`,
    headline: (fact, year, spell) => {
      switch (fact.kind) {
        case 'single': return `${isolate(fact.artist)}, al frente del único año registrado`;
        case 'opening': return `El archivo se abre con ${isolate(fact.artist)}`;
        case 'return': return fact.silentYears === 1 ? `Tras un año en silencio, ${isolate(fact.artist)}` : `Tras ${fact.silentYears} años en silencio, ${isolate(fact.artist)}`;
        case 'ahead': return `En ${spell.month(fact.month)} ya había más música que en todo ${fact.previousYear}`;
        case 'loudest': return 'El año con más música del archivo';
        case 'quietest': return 'El año completo con menos música';
        case 'stays': return fact.streak === 2 ? `${isolate(fact.artist)} sigue al frente un segundo año` : `${isolate(fact.artist)}, ${fact.streak} años seguidos al frente`;
        case 'surge': return `${spell.number(fact.times, 1)} veces la música de ${fact.previousYear}`;
        case 'drop': return `Un ${fact.percent} % menos de música que en ${fact.previousYear}`;
        case 'handover': return `${isolate(fact.artist)} toma el relevo de ${isolate(fact.previousArtist)}`;
        case 'plain': return `La música de ${year}`;
      }
    },
    change: (year, spell) => {
      if (!year.change) {
        return year.startsOn
          ? `El registro empieza el ${spell.day(year.startsOn, true)}, así que no hay un año anterior con el que compararlo.`
          : 'No hay un año anterior con el que compararlo.';
      }
      const { percent, previousYear } = year.change;
      if (percent === 0) return `Prácticamente las mismas que en ${previousYear}.`;
      return `Un ${spell.number(Math.abs(percent))} % ${percent > 0 ? 'más' : 'menos'} que en ${previousYear}.`;
    },
    calendarNote: (year, previous, spell) => {
      if (year.endsOn) return `El registro de ${year.year} termina el ${spell.day(year.endsOn)}.`;
      if (previous?.partial && year.change) return `${previous.year} solo tiene ${previous.recordedMonths} meses registrados, así que parte del cambio es calendario.`;
      return null;
    },
    peak: (year, spell) => (year.peakMonth === null ? null
      : `${capital(spell.month(year.peakMonth), 'es')} fue el mes con más música: ${spell.number(year.months[year.peakMonth] ?? 0)}.`),
    period: (year, spell) => `reproducciones entre ${year.startsOn ? `el ${spell.day(year.startsOn)}` : 'enero'} y ${year.endsOn ? `el ${spell.day(year.endsOn)}` : 'diciembre'} de ${year.year}`,
    proof: (proof, year, spell) => {
      switch (proof.kind) {
        case 'lead': return `Quien más sonó en ${year}.`;
        case 'song': return `«${isolate(proof.title)}» fue la canción más escuchada de ${year}.`;
        case 'repeat': return `«${isolate(proof.title)}», ${proof.count} veces el ${spell.day(proof.date)}.`;
        case 'marathon': return `Al frente de una sesión de ${spell.number(proof.minutes / 60, 1)} horas el ${spell.day(proof.date)}.`;
        case 'arrival': return `Sonó por primera vez el ${spell.day(proof.date)}.`;
      }
    },
    archivePlays: plays => `${plays} reproducciones en todo el archivo`,
    castNote: 'El archivo no guarda reproducciones por artista y año. Cada nombre está aquí por un dato que sí guarda: quién encabezó el año, su canción más escuchada, sus sesiones más largas o sus días más repetidos.',
    photo: 'Foto',
    noPhoto: 'Todavía sin foto revisada',
    song: year => `La canción más escuchada de ${year}`,
    songBy: (singer, lead) => {
      if (!singer) return 'El archivo no dice de quién es.';
      return singer === lead ? `De ${isolate(singer)}, que también encabeza el año.` : `De ${isolate(singer)}, en un año que encabeza ${isolate(lead)}.`;
    },
    songLoop: (count, day) => `Sonó ${count} veces el ${day}.`,
    previousIssue: 'Número anterior',
    nextIssue: 'Número siguiente',
    turnHint: 'Arrastra la portada para pasar de número',
    coverMade: ({ artist, genre, year, peak }) => [
      genre ? `El lugar sale de ${genre}, el género de ${isolate(artist)}.` : 'El archivo no conoce el género de este año, así que la portada espera junto al agua.',
      peak ? `La cordillera son los doce meses de ${year} y la luz cae en ${peak}, el que más sonó.` : `El archivo no tiene detalle mensual de ${year}, así que la portada va sin cordillera.`,
    ].join(' '),
    coverPlate: 'Ilustración generada, no es una fotografía.',
    coverCode: 'Dibujada con código a partir de estos números. Sin fotografías.',
    coverLabel: (year, artist, headline) => `Portada de ${year}: ${isolate(artist)}. ${headline}.`,
    coverSong: title => `«${isolate(title)}», la canción del año`,
    coverRepeat: count => `una canción, ${count} veces en un día`,
    coverHours: hours => `una sesión de ${hours} horas`,
    coverArrival: 'suena por primera vez',
    exact: 'Reproducciones exactas por mes',
    monthColumn: 'Mes',
    noRecord: 'sin registro',
    noMonths: 'Este archivo solo guarda totales por año, así que sus años se alzan sobre terreno llano.',
    chart: (year, previous) => (previous ? `${year} mes a mes, con ${previous} de sombra` : `${year} mes a mes`),
    evidence: 'Cómo se hizo este número',
    observed: 'Observado',
    calculated: 'Calculado',
    interpreted: 'Interpretado',
    observedText: 'Reproducciones, artistas, canciones, meses, sesiones y días repetidos salen tal cual del archivo.',
    calculatedText: 'El titular compara este año con el anterior. El artista de la canción del año se busca por el título exacto, y se omite cuando dos artistas lo comparten.',
    interpretedText: 'El lugar de la portada, sus colores, el ánimo y la lectura escrita son decisiones editoriales tomadas a partir de esos números.',
    weeks: year => `Código de barras: una barra por semana de ${year}, tan gruesa como sus reproducciones`,
  },
  he: {
    issue: year => `הגיליון של ${year}`,
    headline: (fact, year, spell) => {
      switch (fact.kind) {
        case 'single': return `${isolate(fact.artist)} בראש השנה היחידה שתועדה`;
        case 'opening': return `הארכיון נפתח עם ${isolate(fact.artist)}`;
        case 'return': return fact.silentYears === 1 ? `אחרי שנה של שקט, ${isolate(fact.artist)}` : `אחרי ${fact.silentYears} שנים של שקט, ${isolate(fact.artist)}`;
        case 'ahead': return `עד ${spell.month(fact.month)} נוגנה יותר מוזיקה מאשר בכל ${fact.previousYear}`;
        case 'loudest': return 'השנה עם הכי הרבה מוזיקה בארכיון';
        case 'quietest': return 'השנה המלאה השקטה ביותר בארכיון';
        case 'stays': return fact.streak === 2 ? `${isolate(fact.artist)} בראש שנה שנייה ברציפות` : `${isolate(fact.artist)} בראש ${fact.streak} שנים ברציפות`;
        case 'surge': return `פי ${spell.number(fact.times, 1)} מוזיקה לעומת ${fact.previousYear}`;
        case 'drop': return `${fact.percent}% פחות מוזיקה לעומת ${fact.previousYear}`;
        case 'handover': return `אחרי ${isolate(fact.previousArtist)} מגיע התור של ${isolate(fact.artist)}`;
        case 'plain': return `המוזיקה של ${year}`;
      }
    },
    change: (year, spell) => {
      if (!year.change) {
        return year.startsOn
          ? `התיעוד מתחיל ב־${spell.day(year.startsOn, true)}, ולכן אין שנה קודמת להשוות אליה.`
          : 'אין שנה קודמת להשוות אליה.';
      }
      const { percent, previousYear } = year.change;
      if (percent === 0) return `כמעט בדיוק כמו ב־${previousYear}.`;
      return `${spell.number(Math.abs(percent))}% ${percent > 0 ? 'יותר' : 'פחות'} מאשר ב־${previousYear}.`;
    },
    calendarNote: (year, previous, spell) => {
      if (year.endsOn) return `התיעוד של ${year.year} נעצר ב־${spell.day(year.endsOn)}.`;
      if (previous?.partial && year.change) return `ב־${previous.year} תועדו רק ${previous.recordedMonths} חודשים, ולכן חלק מהשינוי נובע מלוח השנה.`;
      return null;
    },
    peak: (year, spell) => (year.peakMonth === null ? null
      : `${spell.month(year.peakMonth)} היה החודש עם הכי הרבה מוזיקה: ${spell.number(year.months[year.peakMonth] ?? 0)}.`),
    period: (year, spell) => `השמעות בין ${year.startsOn ? spell.day(year.startsOn) : 'ינואר'} ל${year.endsOn ? `־${spell.day(year.endsOn)}` : 'דצמבר'} ${year.year}`,
    proof: (proof, year, spell) => {
      switch (proof.kind) {
        case 'lead': return `ההשמעות הרבות ביותר ב־${year}.`;
        case 'song': return `„${isolate(proof.title)}” היה השיר המושמע ביותר ב־${year}.`;
        case 'repeat': return `„${isolate(proof.title)}”, ${proof.count} פעמים ב־${spell.day(proof.date)}.`;
        case 'marathon': return `בראש האזנה רצופה של ${spell.number(proof.minutes / 60, 1)} שעות ב־${spell.day(proof.date)}.`;
        case 'arrival': return `הושמע לראשונה ב־${spell.day(proof.date)}.`;
      }
    },
    archivePlays: plays => `${plays} השמעות בכל הארכיון`,
    castNote: 'הארכיון אינו שומר השמעות לפי אמן ושנה. כל שם נמצא כאן בזכות נתון שכן נשמר: מי הוביל את השנה, השיר המושמע ביותר בה, ההאזנות הארוכות או הימים החוזרים ביותר.',
    photo: 'צילום',
    noPhoto: 'עדיין אין צילום שנבדק',
    song: year => `השיר המושמע ביותר של ${year}`,
    songBy: (singer, lead) => {
      if (!singer) return 'הארכיון אינו אומר של מי השיר.';
      return singer === lead ? `מאת ${isolate(singer)}, השם שגם מוביל את השנה.` : `מאת ${isolate(singer)}, בשנה שבראשה ${isolate(lead)}.`;
    },
    songLoop: (count, day) => `הושמע ${count} פעמים ב־${day}.`,
    previousIssue: 'הגיליון הקודם',
    nextIssue: 'הגיליון הבא',
    turnHint: 'אפשר לגרור את השער כדי לעבור לגיליון אחר',
    coverMade: ({ artist, genre, year, peak }) => [
      genre ? `המקום נגזר מהסגנון ${isolate(genre)} של ${isolate(artist)}.` : 'הארכיון אינו מכיר את הסגנון של השנה הזאת, ולכן השער ממתין על שפת המים.',
      peak ? `הרכס הוא שנים־עשר החודשים של ${year}, והאור נופל על ${peak}, החודש המושמע ביותר.` : `לארכיון אין פירוט חודשי ל־${year}, ולכן השער בלי רכס.`,
    ].join(' '),
    coverPlate: 'איור שנוצר במחשב, לא תצלום.',
    coverCode: 'צויר בקוד מתוך המספרים האלה, בלי תצלומים.',
    coverLabel: (year, artist, headline) => `השער של ${year}: ${isolate(artist)}. ${headline}.`,
    coverSong: title => `„${isolate(title)}”, שיר השנה`,
    coverRepeat: count => `שיר אחד, ${count} פעמים ביום`,
    coverHours: hours => `האזנה של ${hours} שעות`,
    coverArrival: 'הושמע לראשונה',
    exact: 'מספר ההשמעות המדויק בכל חודש',
    monthColumn: 'חודש',
    noRecord: 'אין תיעוד',
    noMonths: 'הארכיון הזה שומר רק סיכום לכל שנה, ולכן השנים ניצבות על קרקע ישרה.',
    chart: (year, previous) => (previous ? `${year} חודש אחר חודש, ו־${previous} כצל` : `${year} חודש אחר חודש`),
    evidence: 'איך נעשה הגיליון הזה',
    observed: 'נצפה',
    calculated: 'חושב',
    interpreted: 'פורש',
    observedText: 'השמעות, אמנים, שירים, חודשים, האזנות רצופות וימים חוזרים מגיעים ישירות מהארכיון.',
    calculatedText: 'הכותרת משווה את השנה לזו שלפניה. האמן של שיר השנה נמצא לפי הכותר המדויק, ואינו מוצג כאשר שני אמנים חולקים אותו.',
    interpretedText: 'המקום שעל השער, הצבעים, מצב הרוח והקריאה הכתובה הם בחירות עריכה שנעשו מתוך המספרים האלה.',
    weeks: year => `ברקוד: פס אחד לכל שבוע של ${year}, בעובי ההשמעות שלו`,
  },
};
