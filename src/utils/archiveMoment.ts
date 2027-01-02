import type { MusicDnaData } from '../types';
import { ANALYSIS_TIME_ZONE } from './dataTrust';

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The clock an archive was listened to on. The flagship exhibition keeps one
 * for every reader, so its 20:55 session is not a 13:55 session in New York.
 * A visitor's import was read with the visitor's own clock, which is what
 * `undefined` means to Intl.
 */
export function archiveTimeZone(data: Pick<MusicDnaData, 'narrative_scope'>): string | undefined {
  return data.narrative_scope === 'flagship' ? ANALYSIS_TIME_ZONE : undefined;
}

/**
 * Formats a day ("2021-07-26") or a moment (an ISO timestamp) of an archive.
 *
 * A bare day is a label, not a moment: `new Date('2021-07-26')` is midnight in
 * UTC, which is still the 25th anywhere in the Americas. Days are therefore
 * printed as they are written, and only moments are placed on a clock. Returns
 * null when the value is neither.
 */
export function formatArchiveMoment(
  value: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
  timeZone?: string,
): string | null {
  const isDay = CALENDAR_DAY.test(value);
  const moment = new Date(isDay ? `${value}T12:00:00Z` : value);
  if (Number.isNaN(moment.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: isDay ? 'UTC' : timeZone }).format(moment);
}
