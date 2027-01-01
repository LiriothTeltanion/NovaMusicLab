import { useMemo } from 'react';
import type { YearRidge } from '../../workers/listeningImport/types';

const LAST_WEEK = 52;
/** How far a ridge may climb over the year above it. */
const CLIMB = 1.7;

/** A smooth line through the middle of every pair of neighbouring weeks. */
function ridgePath(weeks: readonly number[], peak: number, ground: number, lift: number): string {
  const height = (week: number) => (ground - ((weeks[week] ?? 0) / peak) * lift).toFixed(1);
  let path = `M0 ${height(0)}`;
  for (let week = 1; week < LAST_WEEK; week += 1) {
    const middle = (Number(height(week)) + Number(height(week + 1))) / 2;
    path += `Q${week} ${height(week)} ${week + 0.5} ${middle.toFixed(1)}`;
  }
  return `${path}L${LAST_WEEK} ${height(LAST_WEEK)}`;
}

interface YearRidgesProps {
  ridges: readonly YearRidge[];
}

/**
 * One line per year, January to December. It is a drawing: whoever places it
 * also gives the same figures as text.
 */
export default function YearRidges({ ridges }: YearRidgesProps) {
  const step = ridges.length > 14 ? 17 : 24;
  const lift = step * CLIMB;
  const height = Math.ceil(lift + ridges.length * step);
  const lines = useMemo(() => {
    const peak = Math.max(1, ...ridges.flatMap(({ weeks }) => weeks));
    return ridges.map(({ year, weeks }, row) => {
      const ground = lift + (row + 1) * step - 2;
      const line = ridgePath(weeks, peak, ground, lift + step - 4);
      return { year, line, area: `${line}L${LAST_WEEK} ${ground}L0 ${ground}Z` };
    });
  }, [lift, ridges, step]);
  if (!ridges.length) return null;

  return (
    <div className="import-ridges" dir="ltr" aria-hidden="true">
      <div className="import-ridges__years" style={{ paddingBlockStart: lift }}>
        {ridges.map(({ year }) => <span key={year} style={{ blockSize: step }}>{year}</span>)}
      </div>
      <svg viewBox={`0 0 ${LAST_WEEK} ${height}`} height={height} preserveAspectRatio="none" focusable="false">
        {lines.map(({ year, line, area }) => (
          <g key={year}>
            <path className="import-ridges__ground" d={area} />
            <path className="import-ridges__line" d={line} vectorEffect="non-scaling-stroke" />
          </g>
        ))}
      </svg>
    </div>
  );
}
