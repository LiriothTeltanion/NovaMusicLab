import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { getMonthNames } from '../../utils/analytics';
import { localeFor } from '../../utils/i18n';
import { statsWords } from './statsCopy';
import type { MonthRow } from './statsMonths';
import { formatCount } from './stories';
import { useArrival } from './useArrival';
import './statsMonths.css';

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

/**
 * The chosen year as twelve thin bars with the figure on each one, so nothing
 * waits behind a pointer. Where twelve columns would squeeze the figures, the
 * same list turns into twelve rows. Changing the year moves the bars.
 */
export default function MonthBars({ row, estimated }: { row: MonthRow; estimated: boolean }) {
  const { lang, t } = useApp();
  const words = statsWords(lang);
  const names = useMemo(() => getMonthNames(localeFor(lang)), [lang]);
  const [ref, arrived] = useArrival<HTMLOListElement>();
  const most = row.peak?.plays ?? 0;

  return (
    <div className="stats-bars-box">
      <ol
        ref={ref}
        data-arrived={arrived}
        data-estimated={estimated}
        className="stats-bars nova-data-ltr"
        dir="ltr"
        aria-label={words.monthsOf(row.year)}
      >
        {row.months.map(cell => (
          <li
            key={cell.month}
            data-top={cell.plays > 0 && cell.plays === most}
            style={{ '--stats-value': most ? cell.plays / most : 0, '--stats-month': cell.month } as Vars}
          >
            <span className="stats-bars__name">{names[cell.month]}</span>
            <span className="stats-bars__track" aria-hidden="true"><span className="stats-bars__bar" /></span>
            {cell.state === 'outside' ? (
              <span className="sr-only">{words.outside(row.year, names[cell.month])}</span>
            ) : (
              <span className="stats-bars__value">
                {formatCount(cell.plays, lang)}
                <span className="sr-only"> {t.statsDeepDive.plays}</span>
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
