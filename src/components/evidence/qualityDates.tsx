import type React from 'react';
import { useApp } from '../../context/AppContext';
import { daysLater } from './qualityCopy';
import type { DateStop, DateStopId } from './qualityReport';
import { useArrival } from './useArrival';
import './quality.css';

interface DateRailProps {
  /** At least one. Mount the rail only once there is a date to show. */
  stops: readonly DateStop[];
  labels: Record<DateStopId, string>;
  /** The date of each stop as the visitor reads it. */
  dates: Record<DateStopId, string>;
}

/**
 * The dated layers on one rail, oldest first and always from left to right.
 * Years of listening and a few days of processing cannot share a scale, so the
 * distance between two stops is written on the rail instead of drawn.
 */
export function DateRail({ stops, labels, dates }: DateRailProps) {
  const { lang } = useApp();
  const [ref, arrived] = useArrival<HTMLOListElement>(0.3);

  return (
    <ol
      ref={ref}
      role="list"
      data-arrived={arrived}
      className="qual-rail nova-data-ltr"
      style={{ '--qual-stops': stops.length } as React.CSSProperties}
    >
      {stops.map((stop, index) => (
        <li key={stop.id} className="qual-rail__stop" style={{ '--qual-step': index } as React.CSSProperties}>
          <span className="qual-rail__dot" aria-hidden="true" />
          <span className="qual-rail__label" dir="auto">{labels[stop.id]}</span>
          <span className="qual-rail__date"><bdi dir="auto">{dates[stop.id]}</bdi></span>
          {stop.daysLater === null ? null : (
            <span className="qual-rail__later" dir="auto">{daysLater(stop.daysLater, lang)}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
