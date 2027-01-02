import { localeFor, type Lang } from '../../utils/i18n';

/** Keeps a Latin band name in one piece inside a Hebrew sentence, and the reverse. */
export function isolate(text: string): string {
  return `\u2068${text}\u2069`;
}

export function formatCount(value: number, lang: Lang): string {
  return Math.round(value).toLocaleString(localeFor(lang));
}

export function monthName(month: number, lang: Lang, style: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(localeFor(lang), { month: style, timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, month, 1)));
}

/** "2018, 2020 and 2021" in the grammar of the interface language. */
export function joinList(items: readonly string[], lang: Lang): string {
  return new Intl.ListFormat(localeFor(lang), { style: 'long', type: 'conjunction' }).format(items);
}

/** "7 hr 38 min" from a number of minutes, in the units of the interface language. */
export function formatDuration(minutes: number, lang: Lang): string {
  const whole = Math.round(minutes);
  const part = (value: number, unit: 'hour' | 'minute') => new Intl.NumberFormat(localeFor(lang), {
    style: 'unit', unit, unitDisplay: 'short',
  }).format(value);
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) return part(rest, 'minute');
  return rest === 0 ? part(hours, 'hour') : `${part(hours, 'hour')} ${part(rest, 'minute')}`;
}
