import React from 'react';
import { CoverTile } from './kit';
import ArtistAvatar from '../ArtistAvatar';
import { buildYearLine } from './statsLine';
import type { ShelfYear } from './statsShelf';
import './statsCharts.css';

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

interface YearLineProps {
  years: readonly ShelfYear[];
  values: readonly number[];
  format: (value: number) => string;
}

/**
 * One yearly measure as a thin line with its figures on it. It waits for the
 * nearest `data-arrived` above it to draw itself from left to right.
 *
 * The highest year carries the record of the artist who led it. On a phone only
 * the highest, the lowest and the last figure stay printed: the exact table
 * below has them all.
 */
export default function YearLine({ years, values, format }: YearLineProps) {
  const open = years.at(-1)?.toDate ?? false;
  const line = buildYearLine(values, open);
  const lowest = values.indexOf(Math.min(...values));
  const top = line.top === null ? null : { ...line.points[line.top], year: years[line.top] };

  return (
    <div className="stats-line">
      <div className="stats-line__plot">
        {/* Two boxes that move against each other: the window opens, the line stays put. */}
        <div className="stats-line__window">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="stats-line__field" d={line.field} />
            <path className="stats-line__path" d={line.line} />
            <path className="stats-line__path stats-line__path--open" d={line.tail} />
          </svg>
        </div>
        {line.points.map((point, index) => (
          <span
            key={years[index].year}
            className="stats-line__point"
            data-top={index === line.top}
            data-open={open && index === line.points.length - 1}
            data-always={index === line.top || index === lowest || index === line.points.length - 1}
            style={{ left: `${point.x}%`, bottom: `${point.y}%` }}
          >
            <span className="stats-line__value">{format(values[index])}</span>
          </span>
        ))}
        {top?.year.leader ? (
          <span
            className="stats-line__leader"
            data-side={top.x > 50 ? 'left' : 'right'}
            style={{ '--stats-x': `${top.x}%` } as Vars}
          >
            <span className="stats-line__cover">
              {top.year.record ? (
                <CoverTile artist={top.year.record.artist} title={top.year.record.title} kind={top.year.record.kind} size={112} decorative />
              ) : (
                <span className="stats-plain"><ArtistAvatar name={top.year.leader} size={48} tooltip={false} decorative /></span>
              )}
            </span>
            <span className="stats-line__who">
              <b dir="auto">{top.year.leader}</b>
              <span>{top.year.year}</span>
            </span>
          </span>
        ) : null}
      </div>
      <div className="stats-line__years">
        {years.map(item => (
          <span key={item.year}>
            <span className="stats-line__long">{item.year}</span>
            <span className="stats-line__short">{`\u2019${String(item.year).slice(-2)}`}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
