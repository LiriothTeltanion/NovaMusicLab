import { localeFor, type Lang } from '../../utils/i18n';
import type { YearRidge } from '../../workers/listeningImport/types';

const FIRST_STRONG_ISOLATE = '\u2068';
const POP_ISOLATE = '\u2069';

/** Lets a name keep its own direction inside a sentence in any language. */
export function isolate(text: string): string {
  return `${FIRST_STRONG_ISOLATE}${text}${POP_ISOLATE}`;
}

export function formatCount(value: number, lang: Lang): string {
  return value.toLocaleString(localeFor(lang), { useGrouping: 'always' });
}

const BYTE_UNITS = [
  ['gigabyte', 1e9],
  ['megabyte', 1e6],
  ['kilobyte', 1e3],
  ['byte', 1],
] as const;

/** Decimal units, like the size a phone or a computer shows for the same file. */
export function formatBytes(bytes: number, lang: Lang): string {
  const [unit, size] = BYTE_UNITS.find(([, least]) => bytes >= least) ?? BYTE_UNITS[3];
  const value = bytes / size;
  return new Intl.NumberFormat(localeFor(lang), {
    style: 'unit',
    unit,
    maximumFractionDigits: value < 100 ? 1 : 0,
  }).format(value);
}

/** `2015-03-01` names a calendar day, so it is read and written without a zone. */
function calendarDay(day: string): Date {
  return new Date(`${day.slice(0, 10)}T00:00:00Z`);
}

export function formatMonth(day: string, lang: Lang): string {
  return new Intl.DateTimeFormat(localeFor(lang), { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(calendarDay(day));
}

export function formatDay(day: string, lang: Lang): string {
  return new Intl.DateTimeFormat(localeFor(lang), { dateStyle: 'long', timeZone: 'UTC' })
    .format(calendarDay(day));
}

/** An instant, in the visitor's own clock. */
export function formatMoment(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(localeFor(lang), { dateStyle: 'long', timeStyle: 'short' })
    .format(new Date(iso));
}

export interface BusiestWeek {
  /** First day of the week, as `YYYY-MM-DD`. */
  from: string;
  plays: number;
}

/** Week 0 of a ridge is 1 to 7 January. */
export function busiestWeek(ridges: readonly YearRidge[]): BusiestWeek | null {
  let best = { year: 0, week: 0, plays: 0 };
  for (const { year, weeks } of ridges) {
    for (const [week, plays] of weeks.entries()) {
      if (plays > best.plays) best = { year, week, plays };
    }
  }
  if (best.plays === 0) return null;
  return {
    from: new Date(Date.UTC(best.year, 0, 1 + best.week * 7)).toISOString().slice(0, 10),
    plays: best.plays,
  };
}
