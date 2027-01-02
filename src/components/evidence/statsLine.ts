/** Geometry of the yearly line: straight from year to year, always from zero. */

export interface LinePoint {
  /** Percent of the width, from the left. */
  x: number;
  /** Percent of the height, from the base line. */
  y: number;
}

export interface YearLine {
  points: LinePoint[];
  /** Closed years, in a 100 by 100 box whose y grows downwards. */
  line: string;
  /** Last stretch towards a year that is not over, drawn apart. Empty without one. */
  tail: string;
  field: string;
  /** Index of the highest value, or null when every value is zero. */
  top: number | null;
}

const trim = (value: number) => Math.round(value * 100) / 100;
const draw = (points: readonly LinePoint[]) => points
  .map((point, index) => `${index ? 'L' : 'M'}${trim(point.x)} ${trim(100 - point.y)}`)
  .join(' ');

/** Places one value per year in the middle of its own column. */
export function buildYearLine(values: readonly number[], lastIsOpen = false): YearLine {
  const safe = values.map(value => (Number.isFinite(value) && value > 0 ? value : 0));
  const most = Math.max(0, ...safe);
  const points = safe.map((value, index) => ({
    x: ((index + 0.5) / safe.length) * 100,
    y: most ? (value / most) * 100 : 0,
  }));
  const closed = lastIsOpen ? points.slice(0, -1) : points;
  const first = points[0];
  const last = points.at(-1);

  return {
    points,
    line: closed.length > 1 ? draw(closed) : '',
    tail: lastIsOpen && points.length > 1 ? draw(points.slice(-2)) : '',
    field: first && last && points.length > 1 ? `${draw(points)} L${trim(last.x)} 100 L${trim(first.x)} 100 Z` : '',
    top: most ? safe.indexOf(most) : null,
  };
}
