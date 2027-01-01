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
