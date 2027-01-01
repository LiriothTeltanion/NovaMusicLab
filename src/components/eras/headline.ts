import type { EraYear } from './eraYears';

/**
 * What changed in a year, as data. The words live in `copy.ts`; this file only
 * decides which statement the archive can prove, strongest first.
 */
export type EraHeadline =
  | { kind: 'single'; artist: string }
  | { kind: 'opening'; artist: string }
  | { kind: 'return'; silentYears: number; artist: string }
  | { kind: 'ahead'; month: number; previousYear: number }
  | { kind: 'loudest' }
  | { kind: 'quietest' }
  | { kind: 'stays'; artist: string; streak: number }
  | { kind: 'surge'; times: number; previousYear: number }
  | { kind: 'drop'; percent: number; previousYear: number }
  | { kind: 'handover'; artist: string; previousArtist: string }
  | { kind: 'plain' };

const SURGE = 1.75;
const DROP = 0.65;

const sameName = (a: string, b: string) => a.normalize('NFC').trim().toLowerCase() === b.normalize('NFC').trim().toLowerCase();

/** The month in which the running total of an unfinished year went past the whole year before. */
function monthAhead(year: EraYear, previousPlays: number): number | null {
  if (!year.hasMonths) return null;
  let total = 0;
  for (let month = 0; month < 12; month += 1) {
    total += year.months[month] ?? 0;
    if (total > previousPlays) return month;
  }
  return null;
}

export function headlineFor(years: readonly EraYear[], index: number): EraHeadline {
  const year = years[index];
  const artist = year?.era.top_artist?.trim();
  if (!year || !artist) return { kind: 'plain' };
  if (years.length === 1) return { kind: 'single', artist };
  const previous = years[index - 1];
  if (!previous || !year.change) return { kind: 'opening', artist };
  if (year.gapBefore > 0) return { kind: 'return', silentYears: year.gapBefore, artist };

  const unfinished = year.partial && year.endsOn !== null;
  if (unfinished && !previous.partial) {
    const month = monthAhead(year, previous.era.plays);
    if (month !== null) return { kind: 'ahead', month, previousYear: previous.year };
  }

  const comparable = years.length >= 3;
  const plays = years.map(item => item.era.plays);
  if (comparable && year.era.plays === Math.max(...plays) && plays.filter(value => value === year.era.plays).length === 1) return { kind: 'loudest' };
  const complete = years.filter(item => !item.partial).map(item => item.era.plays);
  if (comparable && !year.partial && complete.length >= 3 && year.era.plays === Math.min(...complete)
    && complete.filter(value => value === year.era.plays).length === 1) return { kind: 'quietest' };

  let streak = 1;
  for (let at = index - 1; at >= 0; at -= 1) {
    if (!sameName(years[at].era.top_artist ?? '', artist) || years[at + 1].gapBefore > 0) break;
    streak += 1;
  }
  if (streak > 1) return { kind: 'stays', artist, streak };
  // An unfinished year is not called quieter: its months are still missing.
  if (year.change.ratio >= SURGE) return { kind: 'surge', times: Math.round(year.change.ratio * 10) / 10, previousYear: previous.year };
  if (year.change.ratio <= DROP && !unfinished) return { kind: 'drop', percent: Math.abs(year.change.percent), previousYear: previous.year };
  const previousArtist = previous.era.top_artist?.trim();
  return previousArtist ? { kind: 'handover', artist, previousArtist } : { kind: 'plain' };
}
