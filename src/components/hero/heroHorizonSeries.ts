import type { MonthlyActivity, YearlyEra } from '../../types';

/**
 * The real series behind the landing landscape.
 *
 * Only observed counts are used. The estimated monthly breakdown that
 * `buildMonthlyActivity` synthesises from yearly totals is deliberately NOT
 * read here: mountains drawn from invented months would look like evidence.
 * The fallback order is therefore:
 *   1. observed plays per month (`monthly_activity`), gaps filled with zero
 *      because a month the archive never saw a play in really had none;
 *   2. observed plays per year (`yearly_eras`), same rule for missing years;
 *   3. nothing: an empty series, which the landscape shows as a calm sea.
 */
export type HeroHorizonUnit = 'month' | 'year';

export interface HeroHorizonPoint {
  year: number;
  /** 0-11 for monthly points, absent for yearly points. */
  month?: number;
  plays: number;
}

export interface HeroHorizonSeries {
  unit: HeroHorizonUnit | null;
  points: HeroHorizonPoint[];
  /** Highest point (first occurrence on a tie), or null when nothing was played. */
  peak: HeroHorizonPoint | null;
  /** Sum of every point. */
  total: number;
}

/** One mountain range: a year, with the months the archive actually covers. */
export interface HeroRange {
  year: number;
  /** Plays per slot, twelve for monthly data. `null` marks months outside the archive's span. */
  plays: (number | null)[];
}

interface HorizonSource {
  monthly_activity?: readonly MonthlyActivity[] | null;
  yearly_eras?: readonly Pick<YearlyEra, 'year' | 'plays'>[] | null;
}

const EMPTY_SERIES: HeroHorizonSeries = { unit: null, points: [], peak: null, total: 0 };

function playsOf(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function isYear(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function finish(unit: HeroHorizonUnit, points: HeroHorizonPoint[]): HeroHorizonSeries {
  let total = 0;
  let peak: HeroHorizonPoint | null = null;
  for (const point of points) {
    total += point.plays;
    if (point.plays > 0 && (!peak || point.plays > peak.plays)) peak = point;
  }
  return total > 0 ? { unit, points, peak, total } : EMPTY_SERIES;
}

/** Sums rows by key and returns every key between the first and the last one that was played. */
function filledRange(entries: Iterable<readonly [number, number]>): [number, number][] {
  const sums = new Map<number, number>();
  for (const [key, plays] of entries) sums.set(key, (sums.get(key) ?? 0) + plays);
  const played = [...sums].filter(([, plays]) => plays > 0).map(([key]) => key);
  if (played.length === 0) return [];
  const start = Math.min(...played);
  const end = Math.max(...played);
  return Array.from({ length: end - start + 1 }, (_, index) => [start + index, sums.get(start + index) ?? 0]);
}

function monthlyPoints(rows: readonly MonthlyActivity[]): HeroHorizonPoint[] {
  const entries: [number, number][] = [];
  for (const row of rows) {
    if (!isYear(row?.year) || !Number.isInteger(row.month) || row.month < 0 || row.month > 11) continue;
    entries.push([row.year * 12 + row.month, playsOf(row.plays)]);
  }
  return filledRange(entries).map(([key, plays]) => ({ year: Math.floor(key / 12), month: key % 12, plays }));
}

function yearlyPoints(rows: readonly Pick<YearlyEra, 'year' | 'plays'>[]): HeroHorizonPoint[] {
  const entries: [number, number][] = [];
  for (const row of rows) if (isYear(row?.year)) entries.push([row.year, playsOf(row.plays)]);
  return filledRange(entries).map(([year, plays]) => ({ year, plays }));
}

export function buildHeroHorizonSeries(source: HorizonSource | null | undefined): HeroHorizonSeries {
  const monthly = monthlyPoints(source?.monthly_activity ?? []);
  if (monthly.length > 0) return finish('month', monthly);
  return finish('year', yearlyPoints(source?.yearly_eras ?? []));
}

/**
 * Splits the series into mountain ranges, oldest first. Yearly data has a single
 * number per year, so each range keeps one slot instead of inventing months.
 */
export function buildHeroRanges(series: HeroHorizonSeries): HeroRange[] {
  const ranges = new Map<number, HeroRange>();
  for (const point of series.points) {
    let range = ranges.get(point.year);
    if (!range) {
      range = { year: point.year, plays: series.unit === 'month' ? Array<number | null>(12).fill(null) : [null] };
      ranges.set(point.year, range);
    }
    range.plays[point.month ?? 0] = point.plays;
  }
  return [...ranges.values()].sort((a, b) => a.year - b.year);
}
