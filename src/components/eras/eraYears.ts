import type { MusicDnaData, YearlyEra } from '../../types';

/** The part of an archive the room reads. Every field may be missing in an old or partial import. */
export type EraSource = Partial<Pick<
  MusicDnaData,
  | 'yearly_eras' | 'monthly_activity' | 'daily_plays' | 'snapshot_freshness' | 'sessions' | 'obsessions'
  | 'top_artists' | 'top_tracks' | 'artist_first_listens' | 'artist_genre_catalog'
>>;

export interface YearChange {
  previousYear: number;
  /** Plays of this year divided by plays of the year before it in the archive. */
  ratio: number;
  /** Whole-number percentage, negative when the year is quieter. */
  percent: number;
  /** One of the two years covers fewer months than the other, so the calendar is part of the change. */
  uneven: boolean;
}

export interface EraYear {
  year: number;
  era: YearlyEra;
  /** January to December. `null` means the archive has no record of that month, which is not the same as silence. */
  months: ReadonlyArray<number | null>;
  /** False when the import carries yearly totals only. */
  hasMonths: boolean;
  recordedMonths: number;
  activeMonths: number;
  /** 0 to 11, or null without monthly data. */
  peakMonth: number | null;
  /** ISO day of the first or last record when it cuts this year short, even by a few days. */
  startsOn: string | null;
  endsOn: string | null;
  /** The record opens after January or closes before December. */
  partial: boolean;
  /** Calendar years without any record between the previous year and this one. */
  gapBefore: number;
  change: YearChange | null;
}

const DAY = /^\d{4}-\d{2}-\d{2}/;
const yearOf = (day: string) => Number(day.slice(0, 4));
const monthOf = (day: string) => Number(day.slice(5, 7)) - 1;

/** First and last day the archive can speak about. */
function recordSpan(data: EraSource): { from: string; through: string } | null {
  const declared = data.snapshot_freshness;
  if (declared?.observedFrom && declared.observedThrough && DAY.test(declared.observedFrom) && DAY.test(declared.observedThrough)) {
    return { from: declared.observedFrom.slice(0, 10), through: declared.observedThrough.slice(0, 10) };
  }
  const days = Object.entries(data.daily_plays ?? {}).filter(([day, plays]) => DAY.test(day) && plays > 0).map(([day]) => day.slice(0, 10)).sort();
  return days.length > 0 ? { from: days[0], through: days[days.length - 1] } : null;
}

function monthTable(data: EraSource): Map<number, number[]> {
  const table = new Map<number, number[]>();
  const add = (year: number, month: number, plays: number) => {
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 0 || month > 11 || !(plays > 0)) return;
    const row = table.get(year) ?? Array.from({ length: 12 }, () => 0);
    row[month] += plays;
    table.set(year, row);
  };
  const rows = data.monthly_activity ?? [];
  if (rows.length > 0) {
    for (const row of rows) add(row.year, row.month, row.plays);
  } else {
    for (const [day, plays] of Object.entries(data.daily_plays ?? {})) if (DAY.test(day)) add(yearOf(day), monthOf(day), plays);
  }
  return table;
}

/** Every year with plays, oldest first, with what can honestly be said about it. */
export function buildEraYears(data: EraSource): EraYear[] {
  const eras = (data.yearly_eras ?? []).filter(era => era.plays > 0).sort((a, b) => a.year - b.year);
  const table = monthTable(data);
  const span = recordSpan(data);
  const years: EraYear[] = [];
  for (const era of eras) {
    const row = table.get(era.year);
    const startsOn = span && yearOf(span.from) === era.year && !span.from.endsWith('-01-01') ? span.from : null;
    const endsOn = span && yearOf(span.through) === era.year && !span.through.endsWith('-12-31') ? span.through : null;
    const first = startsOn ? monthOf(startsOn) : 0;
    const last = endsOn ? monthOf(endsOn) : 11;
    const months = Array.from({ length: 12 }, (_, month) => (row && month >= first && month <= last ? row[month] : null));
    const recorded = months.filter((value): value is number => value !== null);
    const peak = Math.max(0, ...recorded);
    const previous = years[years.length - 1];
    const recordedMonths = row ? recorded.length : last - first + 1;
    const ratio = previous ? era.plays / previous.era.plays : 1;
    years.push({
      year: era.year,
      era,
      months,
      hasMonths: Boolean(row),
      recordedMonths,
      activeMonths: recorded.filter(value => value > 0).length,
      peakMonth: peak > 0 ? months.indexOf(peak) : null,
      startsOn,
      endsOn,
      partial: first > 0 || last < 11,
      gapBefore: previous ? era.year - previous.year - 1 : 0,
      change: previous
        ? { previousYear: previous.year, ratio, percent: Math.round((ratio - 1) * 100), uneven: previous.recordedMonths !== recordedMonths }
        : null,
    });
  }
  return years;
}

/** Loudest single month of the whole archive; it sets the one scale every ridge is drawn to. */
export function loudestMonth(years: readonly EraYear[]): number {
  return Math.max(0, ...years.flatMap(year => year.months.map(value => value ?? 0)));
}
