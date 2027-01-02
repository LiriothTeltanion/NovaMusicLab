import type { YearRidge } from './types';

const WEEKS = 53;
const WEEK_MS = 7 * 86_400_000;

/**
 * Counts listens by local year and week while an export is being read. The
 * calendar is the visitor's own, like every other date in their museum.
 */
export class RidgeCounter {
  private readonly years = new Map<number, number[]>();

  add(ts: number): void {
    const date = new Date(ts);
    const year = date.getFullYear();
    // Both ends are wall-clock readings, so a clock change cannot move a day.
    const sinceNewYear = Date.UTC(year, date.getMonth(), date.getDate()) - Date.UTC(year, 0, 1);
    let weeks = this.years.get(year);
    if (!weeks) {
      weeks = new Array<number>(WEEKS).fill(0);
      this.years.set(year, weeks);
    }
    weeks[Math.min(WEEKS - 1, Math.floor(sinceNewYear / WEEK_MS))] += 1;
  }

  /** Oldest year first, with a flat line for every silent year in between. */
  snapshot(): YearRidge[] {
    if (this.years.size === 0) return [];
    const known = [...this.years.keys()];
    const first = Math.min(...known);
    const last = Math.max(...known);
    return Array.from({ length: last - first + 1 }, (_, index) => ({
      year: first + index,
      weeks: [...(this.years.get(first + index) ?? new Array<number>(WEEKS).fill(0))],
    }));
  }
}
