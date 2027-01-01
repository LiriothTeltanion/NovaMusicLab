import { hashSeed } from '../../utils/seededRandom';
import type { EraYear } from './eraYears';

/** Cover units: 1000 wide by 1500 tall. */
export const COVER_WIDTH = 1000;
export const COVER_HEIGHT = 1500;
/** Where silence lies on a cover, and how high the archive's loudest month reaches above it. */
export const RIDGE_BASE = 1150;
export const RIDGE_TALL = 270;

export interface RidgePaths {
  /** The recorded months as an open line. Empty without monthly data. */
  crest: string;
  /** The same line closed down to the foot of the cover. */
  body: string;
  /** Quieter copies of the line further down the slope. */
  echoes: string[];
  /** Stretches of the year the archive cannot speak about, in cover units. */
  missing: Array<readonly [from: number, to: number]>;
  peak: { x: number; y: number } | null;
}

const EMPTY: RidgePaths = { crest: '', body: '', echoes: [], missing: [], peak: null };

/** Repeatable value noise on a line, -1..1. */
function roughness(position: number): number {
  const cell = Math.floor(position);
  const t = position - cell;
  const at = (index: number) => (hashSeed(`ridge${index}`) % 2048) / 1024 - 1;
  const ease = t * t * (3 - 2 * t);
  return at(cell) + (at(cell + 1) - at(cell)) * ease;
}

/**
 * Monotone cubic through the given points: it never invents a peak higher or a
 * valley deeper than the months themselves.
 */
export function monotoneCurve(points: ReadonlyArray<readonly [x: number, y: number]>): (x: number) => number {
  const count = points.length;
  if (count === 0) return () => 0;
  if (count === 1) return () => points[0][1];
  const slope = points.slice(1).map((point, index) => (point[1] - points[index][1]) / (point[0] - points[index][0]));
  const tangent = points.map((_, index) => {
    if (index === 0) return slope[0];
    if (index === count - 1) return slope[count - 2];
    const [a, b] = [slope[index - 1], slope[index]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return x => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[count - 1][0]) return points[count - 1][1];
    let index = 0;
    while (index < count - 2 && x > points[index + 1][0]) index += 1;
    const [x0, y0] = points[index];
    const [x1, y1] = points[index + 1];
    const h = x1 - x0;
    const t = (x - x0) / h;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * tangent[index] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * tangent[index + 1];
  };
}

/**
 * The twelve months of a year as a mountain. A cover ends at the same height
 * the next one starts, so covers placed side by side join into one range.
 */
export function ridgeOf(year: EraYear, previous: EraYear | undefined, next: EraYear | undefined, loudest: number): RidgePaths {
  if (!year.hasMonths || loudest <= 0) return EMPTY;
  const first = year.months.findIndex(value => value !== null);
  if (first < 0) return EMPTY;
  const last = 11 - [...year.months].reverse().findIndex(value => value !== null);
  const step = COVER_WIDTH / 12;
  const at = (month: number) => year.months[month] ?? 0;
  const before = previous?.year === year.year - 1 ? previous.months[11] : null;
  const after = next?.year === year.year + 1 ? next.months[0] : null;
  const nodes: Array<readonly [number, number]> = [];
  nodes.push([first * step, first === 0 ? ((before ?? at(0)) + at(0)) / 2 : 0]);
  for (let month = first; month <= last; month += 1) nodes.push([(month + 0.5) * step, at(month)]);
  nodes.push([(last + 1) * step, last === 11 ? (at(11) + (after ?? at(11))) / 2 : 0]);
  const curve = monotoneCurve(nodes);

  const points: Array<readonly [number, number]> = [];
  for (let x = nodes[0][0]; x < nodes[nodes.length - 1][0]; x += 10.4) points.push([x, curve(x)]);
  points.push([nodes[nodes.length - 1][0], curve(nodes[nodes.length - 1][0])]);
  const yOf = (x: number, plays: number) => {
    // Stone is rough between months and exact in the middle of each one.
    const global = year.year * 12 + x / step;
    const rough = Math.abs(Math.sin(global * Math.PI * 2)) * roughness(global * 5.3) * 0.11;
    return RIDGE_BASE - (plays / loudest) * RIDGE_TALL * (1 + rough);
  };
  const write = (list: ReadonlyArray<readonly [number, number]>) => list.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const line = points.map(([x, plays]) => [x, yOf(x, plays)] as const);
  const [left, right] = [line[0][0], line[line.length - 1][0]];
  const echoes = Array.from({ length: 6 }, (_, index) => {
    const keep = 1 - (index + 1) * 0.145;
    const drop = (index + 1) * 17;
    return write(points.filter((_point, at_) => at_ % 2 === 0 || at_ === points.length - 1)
      .map(([x, plays]) => [x, RIDGE_BASE + drop - (plays / loudest) * RIDGE_TALL * keep] as const));
  });
  const missing: Array<readonly [number, number]> = [];
  if (first > 0) missing.push([0, first * step]);
  if (last < 11) missing.push([(last + 1) * step, COVER_WIDTH]);
  const peakX = year.peakMonth === null ? null : (year.peakMonth + 0.5) * step;
  return {
    crest: write(line),
    body: `${write(line)}L${right.toFixed(1)} ${COVER_HEIGHT}L${left.toFixed(1)} ${COVER_HEIGHT}Z`,
    echoes,
    missing,
    peak: peakX === null || year.peakMonth === null ? null : { x: peakX, y: RIDGE_BASE - (at(year.peakMonth) / loudest) * RIDGE_TALL },
  };
}

/** Plays per week of a calendar year, 53 slots, from the daily record. */
export function weeksOf(daily: Record<string, number> | undefined, year: number): number[] {
  const weeks = Array.from({ length: 53 }, () => 0);
  const start = Date.UTC(year, 0, 1);
  for (const [day, plays] of Object.entries(daily ?? {})) {
    if (!day.startsWith(`${year}-`) || !(plays > 0)) continue;
    const week = Math.floor((Date.UTC(year, Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) - start) / 604_800_000);
    if (week >= 0 && week < 53) weeks[week] += plays;
  }
  return weeks;
}

export interface FittedName {
  lines: string[];
  /** Font size in the same units as the box. */
  size: number;
}

/** A name may break at spaces, and after the comma of names such as "nothing,nowhere.". */
function piecesOf(name: string): Array<{ text: string; space: boolean }> {
  return name.trim().split(/\s+/).flatMap((word, index) => {
    const parts = word.length > 11 ? word.split(/(?<=[,/-])(?=\S)/) : [word];
    return parts.map((text, part) => ({ text, space: index > 0 && part === 0 }));
  });
}

/** Breaks a name into the lines that let it be set as large as possible. */
export function fitName(
  name: string,
  widthOf: (text: string) => number,
  box: { width: number; height: number; leading: number; largest: number; maxLines?: number },
): FittedName {
  const pieces = piecesOf(name);
  let best: FittedName = { lines: [name.trim()], size: 0 };
  const lineOf = (from: number, to: number) => pieces.slice(from, to).map((piece, index) => `${index > 0 && piece.space ? ' ' : ''}${piece.text}`).join('');
  const tryBreaks = (from: number, lines: string[]) => {
    if (from === pieces.length) {
      const widest = Math.max(...lines.map(widthOf), 0.01);
      const size = Math.min(box.largest, box.width / widest, box.height / (lines.length * box.leading));
      if (size > best.size * 1.04) best = { lines, size };
      return;
    }
    if (lines.length >= (box.maxLines ?? 3)) return;
    for (let to = from + 1; to <= pieces.length; to += 1) tryBreaks(to, [...lines, lineOf(from, to)]);
  };
  // A handful of words at most: names with more are set as one fitted line.
  if (pieces.length <= 7) tryBreaks(0, []);
  if (best.size === 0) best = { lines: [name.trim()], size: Math.min(box.largest, box.width / Math.max(0.01, widthOf(name))) };
  return best;
}
