import { localeFor, pickLanguage, type Lang } from '../../utils/i18n';
import { formatCount, formatDay, isolate, listYears } from './stories';
import type { GenreLeader } from './statsGenres';
import type { MonthGrid, MonthRow, WeekSummary } from './statsMonths';
import type { ShelfYear, YearShelf } from './statsShelf';

/**
 * Sentences of the statistics room. Each one is computed from counts the
 * archive holds, and each has an answer for an archive that lacks them, so the
 * room never prints a zero where a figure is missing.
 */

const firstUpper = (text: string, lang: Lang) => text.charAt(0).toLocaleUpperCase(localeFor(lang)) + text.slice(1);

const joinList = (items: readonly string[], lang: Lang) =>
  new Intl.ListFormat(localeFor(lang), { style: 'long', type: 'conjunction' }).format(items);

/** "October", or "October 2021" when a year is given. */
export function monthName(month: number, lang: Lang, year?: number): string {
  return new Intl.DateTimeFormat(localeFor(lang), {
    month: 'long',
    ...(year === undefined ? {} : { year: 'numeric' as const }),
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year ?? 2024, month, 1)));
}

/** Weekday in full, Monday first like every table of the museum. */
export function weekdayName(index: number, lang: Lang): string {
  return new Intl.DateTimeFormat(localeFor(lang), { weekday: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, 0, 1 + index)));
}

/** One letter per month on a phone, where twelve short names do not fit. */
export function monthInitials(lang: Lang): string[] {
  const format = new Intl.DateTimeFormat(localeFor(lang), { month: 'narrow', timeZone: 'UTC' });
  return Array.from({ length: 12 }, (_, month) => format.format(new Date(Date.UTC(2024, month, 1))));
}

// ── The shelf of years ────────────────────────────────────────────────────────

/** Opens the room: which year was the loudest and who led it. */
export function shelfHeadline(shelf: YearShelf, lang: Lang): string {
  const top = shelf.loudest;
  if (!top) {
    return pickLanguage(lang, {
      en: 'No year has any plays yet',
      es: 'Todavía no hay años con reproducciones',
      he: 'עדיין אין שנים עם השמעות',
    });
  }
  const { year } = top;
  const leader = top.leader ? isolate(top.leader) : '';
  if (shelf.years.length === 1) {
    return pickLanguage(lang, {
      en: `${year} is the only year here${leader ? `, and ${leader} led it` : ''}`,
      es: `${year} es el único año que hay aquí${leader ? `, con ${leader} al frente` : ''}`,
      he: `${year} היא השנה היחידה כאן${leader ? `, ובראשה ${leader}` : ''}`,
    });
  }
  if (top.toDate) {
    return pickLanguage(lang, {
      en: `${year} is already the loudest year${leader ? `, with ${leader} on top` : ''}`,
      es: `${year} ya es el año que más sonó${leader ? `, con ${leader} al frente` : ''}`,
      he: `${year} היא כבר השנה העמוסה ביותר במוזיקה${leader ? `, ובראשה ${leader}` : ''}`,
    });
  }
  return pickLanguage(lang, {
    en: `${year} was the loudest year${leader ? `, and ${leader} led it` : ''}`,
    es: `${year} fue el año que más sonó${leader ? `, con ${leader} al frente` : ''}`,
    he: `${year} הייתה השנה העמוסה ביותר במוזיקה${leader ? `, ובראשה ${leader}` : ''}`,
  });
}

/** What the picked year adds to the headline. Never repeats what the headline says. */
export function pickedSentence(shelf: YearShelf, picked: ShelfYear, archiveEnd: string | null, lang: Lang): string {
  const { loudest, quietest } = shelf;
  const sentences: string[] = [];
  if (loudest && picked.year === loudest.year) {
    if (quietest) {
      const plays = formatCount(quietest.plays, lang);
      sentences.push(pickLanguage(lang, {
        en: `The quietest year was ${quietest.year}, with ${plays}.`,
        es: `El año más callado fue ${quietest.year}, con ${plays}.`,
        he: `השנה השקטה ביותר הייתה ${quietest.year}, עם ${plays}.`,
      }));
    }
  } else if (loudest) {
    if (picked.leader) {
      const leader = isolate(picked.leader);
      sentences.push(pickLanguage(lang, {
        en: `${leader} led that year.`,
        es: `Ese año lo lideró ${leader}.`,
        he: `במקום הראשון: ${leader}.`,
      }));
    }
    const fewer = loudest.plays - picked.plays;
    if (fewer > 0) {
      const gap = formatCount(fewer, lang);
      sentences.push(pickLanguage(lang, {
        en: `It was ${gap} plays below ${loudest.year}.`,
        es: `Sonaron ${gap} reproducciones menos que en ${loudest.year}.`,
        he: `בשנה הזאת היו ${gap} השמעות פחות מאשר ב־${loudest.year}.`,
      }));
    }
  }
  if (picked.toDate && archiveEnd) {
    const day = formatDay(archiveEnd, lang);
    sentences.push(pickLanguage(lang, {
      en: `The archive ends on ${day}, so this year is not complete.`,
      es: `El archivo termina el ${day}, así que este año no está completo.`,
      he: `הארכיון מסתיים ב־${day}, ולכן השנה הזאת עדיין לא שלמה.`,
    }));
  }
  return sentences.join(' ');
}

/** What a stack says to somebody who cannot see it. */
export function stackLabel(item: ShelfYear, lang: Lang): string {
  const plays = formatCount(item.plays, lang);
  const leader = item.leader ? isolate(item.leader) : '';
  const record = item.record ? isolate(item.record.title) : '';
  return pickLanguage(lang, {
    en: `${item.year}: ${plays} plays${item.toDate ? ' so far' : ''}${leader ? `, led by ${leader}` : ''}${record ? `. On top: ${record}` : ''}`,
    es: `${item.year}: ${plays} reproducciones${item.toDate ? ' hasta ahora' : ''}${leader ? `, lideró ${leader}` : ''}${record ? `. Encima: ${record}` : ''}`,
    he: `${item.year}: ${plays} השמעות${item.toDate ? ' עד כה' : ''}${leader ? `, במקום הראשון ${leader}` : ''}${record ? `. למעלה: ${record}` : ''}`,
  });
}

/** How to read the shelf, with the one thing the covers do not claim. */
export function shelfCaption(shelf: YearShelf, lang: Lang): string {
  const unit = formatCount(shelf.unit, lang);
  const plain = shelf.years.some(item => item.leader && !item.record);
  return pickLanguage(lang, {
    en: `Each spine is ${shelf.unit === 1 ? 'one play' : `${unit} plays`}. On top stands the most played record of the artist who led the year, counted over the whole archive, because plays per artist per year are not stored.${plain ? ' A plain sleeve with a face means none of their records is in the top list.' : ''}`,
    es: `Cada lomo ${shelf.unit === 1 ? 'es una reproducción' : `son ${unit} reproducciones`}. Encima va el disco más oído del artista que lideró el año, contado en todo el archivo, porque no se guardan las reproducciones de cada artista por año.${plain ? ' Una funda lisa con una cara quiere decir que ningún disco suyo está en la lista principal.' : ''}`,
    he: `כל פס בערימה הוא ${shelf.unit === 1 ? 'השמעה אחת' : `${unit} השמעות`}. למעלה עומד התקליט המושמע ביותר של האמן שהוביל את השנה, לפי הארכיון כולו, כי השמעות של אמן לפי שנה אינן נשמרות.${plain ? ' עטיפה חלקה עם תמונה אומרת שאף תקליט של האמן לא נמצא ברשימה המובילה.' : ''}`,
  });
}

// ── Months ────────────────────────────────────────────────────────────────────

export function monthsHeadline(grid: MonthGrid, lang: Lang): string {
  if (!grid.loudest) {
    return pickLanguage(lang, {
      en: 'No month has any plays yet',
      es: 'Todavía no hay meses con reproducciones',
      he: 'עדיין אין חודשים עם השמעות',
    });
  }
  if (grid.estimated) {
    return pickLanguage(lang, {
      en: 'This archive only has yearly totals, so its months are an estimate',
      es: 'Este archivo solo trae totales por año, así que sus meses son una estimación',
      he: 'בארכיון הזה יש רק סיכומים שנתיים, ולכן החודשים הם הערכה',
    });
  }
  const month = monthName(grid.loudest.month, lang, grid.loudest.year);
  const plays = formatCount(grid.loudest.plays, lang);
  return pickLanguage(lang, {
    en: `${month} was the loudest month, with ${plays} plays`,
    es: `${firstUpper(month, lang)} fue el mes que más sonó, con ${plays} reproducciones`,
    he: `${month} היה החודש העמוס ביותר, עם ${plays} השמעות`,
  });
}

/** Names the silent months while they still fit in a sentence, and counts them after that. */
export function silentMonths(grid: MonthGrid, lang: Lang): string {
  if (grid.estimated || !grid.silent.length) return '';
  if (grid.silent.length > 3) {
    const count = formatCount(grid.silent.length, lang);
    return pickLanguage(lang, {
      en: `${count} months in between have no plays on record.`,
      es: `Hay ${count} meses en medio sin reproducciones registradas.`,
      he: `ל־${count} חודשים באמצע אין השמעות רשומות.`,
    });
  }
  const names = joinList(grid.silent.map(item => monthName(item.month, lang, item.year)), lang);
  const one = grid.silent.length === 1;
  return pickLanguage(lang, {
    en: `${names} ${one ? 'has' : 'have'} no plays on record.`,
    es: `${firstUpper(names, lang)} no ${one ? 'tiene' : 'tienen'} reproducciones registradas.`,
    he: `אין השמעות רשומות עבור ${names}.`,
  });
}

/** Opens the chosen year: who led it and which month carried it. */
export function yearHeadline(year: number, leader: string, row: MonthRow | undefined, estimated: boolean, lang: Lang): string {
  const name = leader ? isolate(leader) : '';
  const month = !estimated && row?.peak ? monthName(row.peak.month, lang) : '';
  if (name && month) {
    return pickLanguage(lang, {
      en: `${name} led ${year}, and ${month} was its busiest month`,
      es: `${name} lideró ${year}, y su mes más intenso fue ${month}`,
      he: `${name} בראש ${year}, והחודש העמוס ביותר היה ${month}`,
    });
  }
  if (name) {
    return pickLanguage(lang, { en: `${name} led ${year}`, es: `${name} lideró ${year}`, he: `${name} בראש ${year}` });
  }
  if (month) {
    return pickLanguage(lang, {
      en: `${month} was the busiest month of ${year}`,
      es: `${firstUpper(month, lang)} fue el mes más intenso de ${year}`,
      he: `${month} היה החודש העמוס ביותר של ${year}`,
    });
  }
  return pickLanguage(lang, { en: `${year}, month by month`, es: `${year}, mes a mes`, he: `${year}, חודש אחרי חודש` });
}

/** Artists and songs of the chosen year. Zero means the archive did not count them. */
export function yearCounts(artists: number, songs: number, lang: Lang): string {
  if (!(artists > 0) || !(songs > 0)) return '';
  const names = formatCount(artists, lang);
  const titles = formatCount(songs, lang);
  return pickLanguage(lang, {
    en: `${titles} different songs by ${names} artist names played that year.`,
    es: `Ese año sonaron ${titles} canciones distintas de ${names} nombres de artista.`,
    he: `באותה שנה הושמעו ${titles} שירים שונים של ${names} שמות אמנים.`,
  });
}

// ── Genres, week and yearly peaks ─────────────────────────────────────────────

export function genresHeadline(genre: string | null, plays: number, leader: GenreLeader | null, lang: Lang): string {
  if (!genre) {
    return pickLanguage(lang, {
      en: 'No genre is on file for these plays yet',
      es: 'Todavía no hay géneros para estas reproducciones',
      he: 'עדיין אין ז׳אנרים רשומים להשמעות האלה',
    });
  }
  const family = isolate(genre);
  if (leader) {
    const name = isolate(leader.name);
    return pickLanguage(lang, {
      en: `${family} is the most played genre, and ${name} leads it`,
      es: `${family} es el género que más suena, y ${name} quien lo encabeza`,
      he: `${family} הוא הז׳אנר המושמע ביותר, ובראשו ${name}`,
    });
  }
  const count = formatCount(plays, lang);
  return pickLanguage(lang, {
    en: `${family} is the most played genre, with ${count} plays`,
    es: `${family} es el género que más suena, con ${count} reproducciones`,
    he: `${family} הוא הז׳אנר המושמע ביותר, עם ${count} השמעות`,
  });
}

interface GenreTotals {
  totalPlays: number;
  groupedFamilyCount: number;
  groupedPlays: number;
}

/** What the map counts and what it puts together, in the words it always used. */
export function genreMapWords(totals: GenreTotals, lang: Lang) {
  const count = totals.groupedFamilyCount;
  const grouped = pickLanguage(lang, {
    en: `${count} smaller classified ${count === 1 ? 'family' : 'families'}`,
    es: `${count} ${count === 1 ? 'familia clasificada más pequeña' : 'familias clasificadas más pequeñas'}`,
    he: count === 1 ? 'משפחת ז׳אנר מסווגת קטנה יותר' : `${count} משפחות ז׳אנר מסווגות קטנות יותר`,
  });
  const plays = formatCount(totals.groupedPlays, lang);
  const tail = pickLanguage(lang, {
    en: `${grouped} grouped only in this map for readability (${plays} listens). Unclassified remains separate.`,
    es: `${grouped} agrupadas solo en este mapa para facilitar la lectura (${plays} escuchas). “Sin clasificar” permanece separado.`,
    he: `${grouped} מקובצות רק במפה הזאת לשיפור הקריאות (${plays} השמעות). ״לא מסווג״ נשאר נפרד.`,
  });
  const all = formatCount(totals.totalPlays, lang);
  const whole = pickLanguage(lang, {
    en: `Whole archive: ${all} counted listens.`,
    es: `Archivo completo: ${all} escuchas contadas.`,
    he: `כל הארכיון: ${all} השמעות שנספרו.`,
  });
  return {
    grouped,
    summary: count > 0 ? `${whole} ${tail}` : whole,
    small: pickLanguage(lang, {
      en: 'A tile too small for its name shows only its cover or its plays. The exact table lists every genre.',
      es: 'Un recuadro demasiado pequeño para su nombre muestra solo su portada o sus reproducciones. La tabla exacta tiene todos los géneros.',
      he: 'אריח קטן מדי לשם מציג רק עטיפה או מספר השמעות. בטבלה המדויקת מופיעים כל הז׳אנרים.',
    }),
  };
}

export function weekHeadline(week: WeekSummary, lang: Lang): string {
  if (week.top === null) {
    return pickLanguage(lang, {
      en: 'No weekday has any plays yet',
      es: 'Todavía no hay días con reproducciones',
      he: 'עדיין אין ימים עם השמעות',
    });
  }
  const top = weekdayName(week.top, lang);
  if (week.low === null) {
    return pickLanguage(lang, {
      en: 'Every weekday sounds exactly the same',
      es: 'Todos los días de la semana suenan igual',
      he: 'כל ימי השבוע נשמעים בדיוק אותו דבר',
    });
  }
  const low = weekdayName(week.low, lang);
  return pickLanguage(lang, {
    en: `${top} is the loudest day, and ${low} the quietest`,
    es: `El ${top} es el día que más suena, y el ${low} el que menos`,
    he: `${top} הוא היום העמוס ביותר, ו${low} הוא השקט ביותר`,
  });
}

export function weekSentence(week: WeekSummary, lang: Lang): string {
  if (week.top === null || week.low === null) return '';
  const low = weekdayName(week.low, lang);
  const top = weekdayName(week.top, lang);
  const gap = formatCount(week.most - week.totals[week.low], lang);
  return pickLanguage(lang, {
    en: `${low} gets ${gap} fewer plays than ${top}, adding up every week of the archive.`,
    es: `El ${low} tiene ${gap} reproducciones menos que el ${top}, sumando todas las semanas del archivo.`,
    he: `ב${low} יש ${gap} השמעות פחות מאשר ב${top}, בסיכום כל השבועות בארכיון.`,
  });
}

/** Which year won each of the three yearly measures, grouped when one year won several. */
export function peaksHeadline(
  peaks: { plays: number | null; artists: number | null; variety: number | null },
  lang: Lang,
): string {
  const words = pickLanguage(lang, {
    en: { plays: 'the most plays', artists: 'the most artists', variety: 'the most variety' },
    es: { plays: 'sonó más música', artists: 'hubo más artistas', variety: 'hubo más variedad' },
    he: { plays: 'הכי הרבה השמעות', artists: 'הכי הרבה אמנים', variety: 'הכי הרבה גיוון' },
  });
  const byYear = new Map<number, string[]>();
  for (const key of ['plays', 'artists', 'variety'] as const) {
    const year = peaks[key];
    if (year !== null) byYear.set(year, [...(byYear.get(year) ?? []), words[key]]);
  }
  if (!byYear.size) {
    return pickLanguage(lang, {
      en: 'There are no yearly figures to compare yet',
      es: 'Todavía no hay cifras anuales que comparar',
      he: 'עדיין אין נתונים שנתיים להשוואה',
    });
  }
  const phrases = [...byYear].map(([year, won], index) => {
    const list = joinList(won, lang);
    return pickLanguage(lang, {
      en: index ? `${year} ${list}` : `${year} had ${list}`,
      es: `${index ? 'en' : 'En'} ${year} ${list}`,
      he: `ב־${year} ${index ? '' : 'היו '}${list}`,
    });
  });
  if (phrases.length === 1) return phrases[0];
  // A phrase with its own "and" needs a longer pause before the last one.
  const pause = [...byYear.values()].some(won => won.length > 1) ? ',' : '';
  const first = phrases.slice(0, -1).join(', ');
  const last = phrases.at(-1) as string;
  return pickLanguage(lang, {
    en: `${first}, and ${last}`,
    es: `${first}${pause} y ${last}`,
    he: `${first}${pause} ו${last}`,
  });
}

// ── Days, leaders and figures ─────────────────────────────────────────────────

export function dayHeadline(busiest: { day: string; plays: number } | null, lang: Lang): string {
  if (!busiest) {
    return pickLanguage(lang, {
      en: 'Every day of a year, one square each',
      es: 'Cada día de un año, en su propio cuadro',
      he: 'כל יום בשנה, בריבוע משלו',
    });
  }
  const day = formatDay(busiest.day, lang);
  const plays = formatCount(busiest.plays, lang);
  return pickLanguage(lang, {
    en: `${day} was the busiest day, with ${plays} plays`,
    es: `El ${day} fue el día que más sonó, con ${plays} reproducciones`,
    he: `${day} היה היום העמוס ביותר, עם ${plays} השמעות`,
  });
}

/** Who led more than one year, or how many different leaders there were. */
export function leadersHeadline(leaders: ReadonlyArray<{ name: string; years: number[] }>, lang: Lang): string {
  const most = leaders[0]?.years.length ?? 0;
  if (!most) {
    return pickLanguage(lang, {
      en: 'Every year, in numbers',
      es: 'Cada año, en números',
      he: 'כל שנה, במספרים',
    });
  }
  const winners = leaders.filter(item => item.years.length === most);
  const name = isolate(leaders[0].name);
  if (leaders.length === 1 && most === 1) {
    return pickLanguage(lang, {
      en: `One year, and ${name} led it`,
      es: `Un solo año, con ${name} al frente`,
      he: `שנה אחת, ובראשה ${name}`,
    });
  }
  if (most === 1) {
    const count = formatCount(leaders.length, lang);
    return pickLanguage(lang, {
      en: `${count} years, and a different artist led each one`,
      es: `${count} años, y a cada uno lo lideró un artista distinto`,
      he: `${count} שנים, ובכל אחת אמן אחר במקום הראשון`,
    });
  }
  if (winners.length > 1) {
    const names = joinList(winners.map(item => isolate(item.name)), lang);
    return pickLanguage(lang, {
      en: `${names} led ${most} years each`,
      es: `${names} lideraron ${most} años cada uno`,
      he: `${names} במקום הראשון, ${most} שנים לכל אחד`,
    });
  }
  const years = listYears(leaders[0].years, lang);
  const onlyOne = leaders.length === 1 || leaders[1].years.length === 1;
  return onlyOne ? pickLanguage(lang, {
    en: `Only ${name} led more than one year: ${years}`,
    es: `Solo ${name} lideró más de un año: ${years}`,
    he: `רק ${name} במקום הראשון ביותר משנה אחת: ${years}`,
  }) : pickLanguage(lang, {
    en: `${name} led more years than anyone: ${years}`,
    es: `${name} lideró más años que nadie: ${years}`,
    he: `${name} במקום הראשון בהכי הרבה שנים: ${years}`,
  });
}

/** How many plays went to a song that had already played before. */
export function repeatHeadline(totalPlays: number, uniqueTracks: number, lang: Lang): string {
  const repeats = totalPlays - uniqueTracks;
  if (!(totalPlays > 0) || !(uniqueTracks > 0) || repeats < 0) {
    return pickLanguage(lang, {
      en: 'There are no plays to measure yet',
      es: 'Todavía no hay reproducciones que medir',
      he: 'עדיין אין השמעות למדידה',
    });
  }
  const again = formatCount(repeats, lang);
  const all = formatCount(totalPlays, lang);
  return pickLanguage(lang, {
    en: `${again} of ${all} plays went to a song that had played before`,
    es: `${again} de ${all} reproducciones fueron de una canción que ya había sonado`,
    he: `${again} מתוך ${all} השמעות היו של שיר שכבר הושמע קודם`,
  });
}

/** The song behind the repeats, next to its own record. */
export function encoreSentence(song: { title: string; artist: string; plays: number }, lang: Lang): string {
  const title = isolate(song.title);
  const artist = isolate(song.artist);
  const plays = formatCount(song.plays, lang);
  return pickLanguage(lang, {
    en: `No song came back more often than ${title} by ${artist}, with ${plays} plays.`,
    es: `Ninguna canción volvió más veces que ${title}, de ${artist}, con ${plays} reproducciones.`,
    he: `השיר שחזר הכי הרבה הוא ${title} של ${artist}, עם ${plays} השמעות.`,
  });
}

// ── Words around the pictures ─────────────────────────────────────────────────

/** Short labels and accessible names, one record per language. */
export function statsWords(lang: Lang) {
  return pickLanguage(lang, {
    en: {
      shelf: 'Shelf of years, scrolls sideways',
      soFar: 'so far',
      toDate: (day: string) => `Year to date, until ${formatDay(day, lang)}`,
      playsIn: (year: number) => `plays in ${year}`,
      goToMonths: (year: number) => `See ${year} month by month`,
      discs: 'Each disc is a month and its area is its plays. The face is the artist who led the year.',
      outside: (year: number, month: string) => `${year} ${month}: no plays, outside the recorded dates`,
      chooseYear: 'Choose a year',
      monthsOf: (year: number) => `Plays per month in ${year}`,
      busiestHours: (hours: string) => `Busiest part of the day: ${hours}.`,
      record: 'Most played record, whole archive',
      topSong: 'Most played song, whole archive',
      empty: 'When the archive has plays with a date, each year becomes a pile of records here.',
      song: (year: number) => `Most played song of ${year}`,
      wholeArchive: (name: string) => `${isolate(name)} in the whole archive`,
      openRoom: (name: string) => `Open the ${isolate(name)} room`,
      unknownLeader: 'The archive does not say who led this year.',
      covers: (count: string) => `Each cover is the most played record of the artist who sounds most in that genre, among the ${count} most played artists.`,
      noGenres: (count: string) => `All ${count} plays are listed as unclassified.`,
      genreNames: { genre: 'Genre', plays: 'Plays', share: 'Share', artist: 'Most played artist', record: 'Their top record' },
    },
    es: {
      shelf: 'Estante de los años, se desplaza hacia los lados',
      soFar: 'hasta ahora',
      toDate: (day: string) => `Año en curso, hasta el ${formatDay(day, lang)}`,
      playsIn: (year: number) => `reproducciones en ${year}`,
      goToMonths: (year: number) => `Ver ${year} mes a mes`,
      discs: 'Cada disco es un mes y su área son sus reproducciones. La cara es la del artista que lideró el año.',
      outside: (year: number, month: string) => `${year} ${month}: sin reproducciones, fuera de las fechas registradas`,
      chooseYear: 'Elige un año',
      monthsOf: (year: number) => `Reproducciones por mes en ${year}`,
      busiestHours: (hours: string) => `Franja con más música: ${hours}.`,
      record: 'Disco más oído, en todo el archivo',
      topSong: 'Canción más oída, en todo el archivo',
      empty: 'Cuando el archivo tenga reproducciones con fecha, cada año será aquí una pila de discos.',
      song: (year: number) => `Canción más oída de ${year}`,
      wholeArchive: (name: string) => `${isolate(name)} en todo el archivo`,
      openRoom: (name: string) => `Abrir la sala de ${isolate(name)}`,
      unknownLeader: 'El archivo no dice quién lideró este año.',
      covers: (count: string) => `Cada portada es el disco más oído del artista que más suena en ese género, entre los ${count} más escuchados.`,
      noGenres: (count: string) => `Las ${count} reproducciones figuran como sin clasificar.`,
      genreNames: { genre: 'Género', plays: 'Reproducciones', share: 'Parte del total', artist: 'Artista que más suena', record: 'Su disco más oído' },
    },
    he: {
      shelf: 'מדף השנים, נגלל לצדדים',
      soFar: 'עד כה',
      toDate: (day: string) => `מתחילת השנה, עד ${formatDay(day, lang)}`,
      playsIn: (year: number) => `השמעות ב־${year}`,
      goToMonths: (year: number) => `${year} חודש אחרי חודש`,
      discs: 'כל תקליט הוא חודש, והשטח שלו הוא מספר ההשמעות. התמונה היא של האמן שהוביל את השנה.',
      outside: (year: number, month: string) => `${year} ${month}: אין השמעות, מחוץ לתאריכים הרשומים`,
      chooseYear: 'בחירת שנה',
      monthsOf: (year: number) => `השמעות לפי חודש ב־${year}`,
      busiestHours: (hours: string) => `השעות העמוסות ביותר: ${hours}.`,
      record: 'התקליט המושמע ביותר, בכל הארכיון',
      topSong: 'השיר המושמע ביותר, בכל הארכיון',
      empty: 'כשיהיו בארכיון השמעות עם תאריך, כל שנה תהפוך כאן לערימה של תקליטים.',
      song: (year: number) => `השיר המושמע ביותר ב־${year}`,
      wholeArchive: (name: string) => `${isolate(name)} בכל הארכיון`,
      openRoom: (name: string) => `לחדר של ${isolate(name)}`,
      unknownLeader: 'הארכיון אינו אומר מי הוביל את השנה הזאת.',
      covers: (count: string) => `כל עטיפה היא התקליט המושמע ביותר של האמן המוביל בז׳אנר, מתוך ${count} האמנים המושמעים ביותר.`,
      noGenres: (count: string) => `כל ${count} ההשמעות רשומות כלא מסווגות.`,
      genreNames: { genre: 'ז׳אנר', plays: 'השמעות', share: 'חלק מהכול', artist: 'האמן המושמע ביותר', record: 'התקליט המוביל שלו' },
    },
  });
}

export type StatsWords = ReturnType<typeof statsWords>;
