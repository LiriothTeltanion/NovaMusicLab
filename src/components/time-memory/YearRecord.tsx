import { type CSSProperties } from 'react';
import { useApp } from '../../context/AppContext';
import { loudestMonth } from './roomFacts';
import { monthName } from './roomText';
import { monthGroovePath, monthLabelPosition } from './yearRecordPath';
import './time-memory.css';

interface YearRecordProps {
  year: number;
  /** January first. `null` marks a month without data, which is not a zero. */
  months: ReadonlyArray<number | null>;
  /** The whole chart in words. */
  label: string;
}

/**
 * A record whose grooves are the twelve months of a year. The loudest month is
 * the only one lit, because it is the one fact the picture has to give away.
 */
export default function YearRecord({ year, months, label }: YearRecordProps) {
  const { lang } = useApp();
  const peak = loudestMonth(months);
  const top = peak === null ? 0 : months[peak] ?? 0;

  return (
    <div className="tm-record" role="img" aria-label={label}>
      <svg className="tm-record__grooves" viewBox="0 0 200 200" aria-hidden="true">
        {months.map((plays, month) => (plays === null || top === 0 ? null : (
          <path
            key={month}
            className={month === peak ? 'tm-record__month tm-record__month--peak' : 'tm-record__month'}
            d={monthGroovePath(month, plays / top)}
            style={{ '--tm-order': month } as CSSProperties}
          />
        )))}
      </svg>
      {months.map((plays, month) => {
        const { x, y } = monthLabelPosition(month);
        return (
          <span
            key={month}
            aria-hidden="true"
            className="tm-record__name"
            data-state={month === peak ? 'peak' : plays === null ? 'missing' : 'known'}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            {monthName(month, lang, 'short').replace('.', '')}
          </span>
        );
      })}
      <span className="tm-record__label studio-steel" aria-hidden="true">{year}</span>
    </div>
  );
}
