import type { MusicDnaData, YearlyEra } from '../../types';
import { buildMonthlyActivity, getWeekdayTotals } from '../../utils/analytics';

/**
 * Months, weekdays and yearly peaks of the statistics room, shaped once so the
 * sentences and the drawings always speak about the same numbers.
 */

/**
 * `silent` is a month inside the recorded dates without a single play.
 * `outside` is a month the archive never reached, which is not the same thing.
 */
export type MonthState = 'played' | 'silent' | 'outside';

export interface MonthCell {
  /** From 0 for January to 11 for December. */
  month: number;
  plays: number;
  state: MonthState;
  /** Diameter of the month's disc, from 0 to 1. Its area is what follows the plays. */
  size: number;
}

export interface MonthRow {
  year: number;
  months: MonthCell[];
  /** Month with the most plays, or null for a year without any. */
  peak: MonthCell | null;
}

export interface MonthGrid {
  /** True when the archive only holds yearly totals and the months are a guess. */
  estimated: boolean;
  rows: MonthRow[];
  most: number;
  loudest: { year: number; month: number; plays: number } | null;
  silent: Array<{ year: number; month: number }>;
}

const monthIndex = (year: number, month: number) => year * 12 + month;

/** First and last month with a recorded day, or null when days are not stored. */
function recordedSpan(daily: MusicDnaData['daily_plays']): { from: number; to: number } | null {
  let from = Infinity;
  let to = -Infinity;
  for (const day of Object.keys(daily ?? {})) {
    const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(day);
    if (!match) continue;
    const index = monthIndex(Number(match[1]), Number(match[2]) - 1);
    from = Math.min(from, index);
    to = Math.max(to, index);
  }
  return Number.isFinite(from) ? { from, to } : null;
}

/** Twelve months for every year of the archive, in calendar order. */
export function buildMonthGrid(data: MusicDnaData): MonthGrid {
  const activity = buildMonthlyActivity(data);
  const span = activity.estimated ? null : recordedSpan(data.daily_plays);
  const plays = new Map<number, number>();
  for (const row of activity.rows) {
    const index = monthIndex(row.year, row.month);
    if (!plays.has(index)) plays.set(index, Math.max(0, row.plays) || 0);
  }

  const years = [...new Set(data.yearly_eras.map(era => era.year))].toSorted((left, right) => left - right);
  const inYears = years.flatMap(year => Array.from({ length: 12 }, (_, month) => plays.get(monthIndex(year, month)) ?? 0));
  const most = Math.max(0, ...inYears);

  const rows = years.map<MonthRow>(year => {
    const months = Array.from({ length: 12 }, (_, month): MonthCell => {
      const index = monthIndex(year, month);
      const count = plays.get(index) ?? 0;
      const outside = count === 0 && span !== null && (index < span.from || index > span.to);
      return {
        month,
        plays: count,
        state: count > 0 ? 'played' : outside ? 'outside' : 'silent',
        size: most ? Math.sqrt(count / most) : 0,
      };
    });
    const peak = months.reduce((best, cell) => (cell.plays > best.plays ? cell : best));
    return { year, months, peak: peak.plays > 0 ? peak : null };
  });

  const loudestRow = rows.find(row => row.peak?.plays === most && most > 0);
  return {
    estimated: activity.estimated,
    rows,
    most,
    loudest: loudestRow?.peak ? { year: loudestRow.year, month: loudestRow.peak.month, plays: most } : null,
    // Without recorded days an empty month cannot be told from a missing one.
    silent: span
      ? rows.flatMap(row => row.months.filter(cell => cell.state === 'silent').map(cell => ({ year: row.year, month: cell.month })))
      : [],
  };
}

export interface WeekSummary {
  /** Plays per weekday, Monday first. */
  totals: number[];
  most: number;
  /** Index of the day with the most and with the fewest plays. Null without plays. */
  top: number | null;
  low: number | null;
}

/** The week of the archive. Ties keep the earlier day. */
export function readWeek(heatmap: MusicDnaData['heatmap']): WeekSummary {
  const totals = getWeekdayTotals(heatmap ?? []);
  const most = Math.max(...totals);
  if (!(most > 0)) return { totals, most: 0, top: null, low: null };
  const least = Math.min(...totals);
  return { totals, most, top: totals.indexOf(most), low: least < most ? totals.indexOf(least) : null };
}

export type YearMetric = 'plays' | 'artistas' | 'diversidad';

/** The value a metric reads from a year. The keys are the ones the CSV always used. */
export function yearMetricValue(era: YearlyEra, metric: YearMetric): number {
  if (metric === 'plays') return era.plays;
  return metric === 'artistas' ? era.unique_artists : era.diversity_index;
}

/** Year with the highest value of a metric, or null when nothing is above zero. */
export function peakYearOf(eras: readonly YearlyEra[], metric: YearMetric): YearlyEra | null {
  const best = eras.reduce<YearlyEra | null>(
    (high, era) => (!high || yearMetricValue(era, metric) > yearMetricValue(high, metric) ? era : high),
    null,
  );
  return best && yearMetricValue(best, metric) > 0 ? best : null;
}

/** The busiest day on record, read from the days themselves when they are stored. */
export function readBusiestDay(data: Pick<MusicDnaData, 'daily_plays' | 'records'>): { day: string; plays: number } | null {
  const days = Object.entries(data.daily_plays ?? {}).filter(([, plays]) => plays > 0);
  if (days.length) {
    const [day, plays] = days.reduce((best, entry) => (entry[1] > best[1] ? entry : best));
    return { day, plays };
  }
  const { max_day_date: day, max_day_plays: plays } = data.records ?? {};
  return day && plays && /^\d{4}-\d{2}-\d{2}/.test(day) ? { day, plays } : null;
}
