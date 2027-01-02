import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { getWeekdayNames } from '../../utils/analytics';
import { localeFor } from '../../utils/i18n';
import type { WeekSummary } from './statsMonths';
import { formatCount } from './stories';
import { useArrival } from './useArrival';
import './statsCharts.css';

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

/**
 * Seven faders of a mixing desk, one per weekday. A fader at the bottom of its
 * slot would be a silent day and the loudest day is pushed all the way up, so
 * the distance between two caps is the distance between two counts.
 */
export default function WeekDesk({ week }: { week: WeekSummary }) {
  const { lang, t } = useApp();
  const days = useMemo(() => getWeekdayNames(localeFor(lang)), [lang]);
  const [ref, arrived] = useArrival<HTMLOListElement>(0.35);

  return (
    <div className="stats-desk-box">
      <ol
        ref={ref}
        data-testid="weekday-comparison"
        data-arrived={arrived}
        className="stats-desk nova-data-ltr"
        dir="ltr"
        aria-label={t.statsDeepDive.weekdayPatternTitle}
      >
        {week.totals.map((plays, index) => (
          <li
            key={days[index]}
            data-top={index === week.top}
            aria-label={`${days[index]}: ${formatCount(plays, lang)} ${t.statsDeepDive.plays}`}
            style={{ '--stats-level': week.most ? plays / week.most : 0, '--stats-day': index } as Vars}
          >
            <span className="stats-desk__day"><bdi dir="auto">{days[index]}</bdi></span>
            <span className="stats-desk__slot" aria-hidden="true">
              <span className="stats-desk__travel"><span className="stats-desk__cap" /></span>
            </span>
            <span className="stats-desk__value">{formatCount(plays, lang)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
