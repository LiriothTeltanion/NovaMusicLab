import type { HeroHorizonSeries, HeroRange } from './heroHorizonSeries';

/** Which month (or year) the landscape is pointing at, shared without re-rendering the page. */
export interface TerrainFocusStore {
  subscribe(listener: () => void): () => void;
  /** Index in `series.points`: hovered first, then chosen with the slider, then the loudest one. */
  get(): number | null;
  hover(index: number | null): void;
  pick(index: number): void;
}

export function createTerrainFocusStore(initial: number | null): TerrainFocusStore {
  const listeners = new Set<() => void>();
  let hovered: number | null = null;
  let picked: number | null = null;
  const get = () => hovered ?? picked ?? initial;
  const change = (apply: () => void) => {
    const before = get();
    apply();
    if (get() !== before) listeners.forEach(listener => listener());
  };
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get,
    hover: index => change(() => { hovered = index; }),
    pick: index => change(() => { picked = index; hovered = null; }),
  };
}

export function peakIndex(series: HeroHorizonSeries): number | null {
  const index = series.peak ? series.points.indexOf(series.peak) : -1;
  return index < 0 ? null : index;
}

/** Position of a point in the landscape: range = year counted from the oldest, slot = month. */
export function placeOf(series: HeroHorizonSeries, ranges: readonly HeroRange[], index: number | null) {
  const point = index === null ? undefined : series.points[index];
  if (!point) return null;
  const range = ranges.findIndex(item => item.year === point.year);
  return range < 0 ? null : { range, slot: point.month ?? 0 };
}

export function indexAt(series: HeroHorizonSeries, ranges: readonly HeroRange[], range: number, slot: number): number | null {
  const year = ranges[range]?.year;
  const index = series.points.findIndex(point => point.year === year && (point.month ?? 0) === slot);
  return index < 0 ? null : index;
}

export interface StillRidge { year: number; line: string; area: string; nearness: number }

export const STILL_WIDTH = 1000;
export const STILL_HEIGHT = 400;

/** The same landscape as flat ridgelines, for the first paint and for devices without a GPU. */
export function buildStillRidges(ranges: readonly HeroRange[]): StillRidge[] {
  const peak = Math.max(1, ...ranges.flatMap(range => range.plays.map(plays => plays ?? 0)));
  return ranges.map((range, index) => {
    const nearness = ranges.length > 1 ? index / (ranges.length - 1) : 1;
    const base = 84 + 250 * nearness ** 1.35;
    const amplitude = 74 + 46 * nearness;
    const heights = range.plays.length > 1 ? range.plays : [0, range.plays[0], 0];
    const points = heights.map((plays, slot) => {
      const x = (slot / (heights.length - 1)) * STILL_WIDTH;
      const y = base - amplitude * ((plays ?? 0) / peak) ** 0.82;
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    });
    const line = `M${points.join('L')}`;
    return { year: range.year, line, area: `${line}L${STILL_WIDTH} ${STILL_HEIGHT}L0 ${STILL_HEIGHT}Z`, nearness };
  });
}
