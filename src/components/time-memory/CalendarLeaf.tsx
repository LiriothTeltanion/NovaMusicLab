import { useState } from 'react';
import { existsInYear, formatCalendarDay, monthDayKey, type CalendarDay } from '../../utils/onThisDay';
import { monthName } from './roomText';
import { useApp } from '../../context/AppContext';
import { localeFor } from '../../utils/i18n';

interface CalendarLeafProps {
  day: CalendarDay;
  /** Year whose weekday is printed at the foot of the leaf. */
  year: number;
  /** Which way the calendar was turned to get here. */
  turn: 'forward' | 'back';
  headingId: string;
}

interface LeafFaceProps {
  day: CalendarDay;
  year: number;
  className?: string;
}

function LeafFace({ day, year, className = '' }: LeafFaceProps) {
  const { lang } = useApp();
  const weekday = existsInYear(year, day)
    ? new Intl.DateTimeFormat(localeFor(lang), { weekday: 'long', timeZone: 'UTC' })
      .format(new Date(Date.UTC(year, day.month - 1, day.day)))
    : null;

  return (
    <span className={`otd-leaf__face ${className}`.trim()} aria-hidden="true">
      <span className="otd-leaf__month">{monthName(day.month - 1, lang)}</span>
      <span className="otd-leaf__day">{day.day}</span>
      <span className="otd-leaf__weekday">{weekday ? `${weekday} ${year}` : year}</span>
    </span>
  );
}

/**
 * Desk calendar on steel rings. Going forward lifts the old leaf over the
 * rings; going back lets the earlier leaf fall on top, as on a real one.
 */
export default function CalendarLeaf({ day, year, turn, headingId }: CalendarLeafProps) {
  const { lang } = useApp();
  const [shown, setShown] = useState({ day, previous: null as CalendarDay | null });
  if (monthDayKey(shown.day) !== monthDayKey(day)) setShown({ day, previous: shown.day });
  const { previous } = shown;

  return (
    <div className="otd-leaf" data-turn={previous ? turn : undefined}>
      <h2 id={headingId} className="otd-leaf__heading">
        <span className="sr-only">{formatCalendarDay(day, localeFor(lang))}</span>
        <LeafFace key={monthDayKey(day)} day={day} year={year} className="otd-leaf__face--now" />
      </h2>
      {previous ? (
        <LeafFace
          key={`${monthDayKey(previous)}-${monthDayKey(day)}`}
          day={previous}
          year={year}
          className="otd-leaf__face--before"
        />
      ) : null}
      <span className="otd-leaf__rings" aria-hidden="true">
        <span className="studio-steel" />
        <span className="studio-steel" />
      </span>
    </div>
  );
}
