import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { getMonthNames } from '../../utils/analytics';
import { localeFor, pickLanguage } from '../../utils/i18n';
import ArtistAvatar from '../ArtistAvatar';
import { monthInitials, statsWords } from './statsCopy';
import type { MonthGrid } from './statsMonths';
import type { ShelfYear } from './statsShelf';
import { formatCount } from './stories';
import { useArrival } from './useArrival';
import './statsMonths.css';

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

interface MonthDiscsProps {
  grid: MonthGrid;
  years: readonly ShelfYear[];
  label: string;
  selectedYear: number;
  onSelectYear: (year: number) => void;
}

/**
 * Twelve discs per year, as large as the music each month held. Every year is a
 * single button, so a keyboard crosses the chart in one stop per year and a
 * screen reader gets the twelve figures as the description of that stop.
 */
export default function MonthDiscs({ grid, years, label, selectedYear, onSelectYear }: MonthDiscsProps) {
  const { lang, t } = useApp();
  const words = statsWords(lang);
  const names = useMemo(() => getMonthNames(localeFor(lang)), [lang]);
  const initials = useMemo(() => monthInitials(lang), [lang]);
  const [ref, arrived] = useArrival<HTMLDivElement>(0.2);

  return (
    <div
      ref={ref}
      data-arrived={arrived}
      data-estimated={grid.estimated}
      className="stats-months nova-data-ltr"
      dir="ltr"
      role="group"
      aria-label={label}
    >
      <div className="stats-months__line stats-months__head" aria-hidden="true">
        {names.map((name, month) => (
          <span key={name} style={{ gridColumn: month + 3 }}>
            <span className="stats-months__long">{name}</span>
            <span className="stats-months__short">{initials[month]}</span>
          </span>
        ))}
      </div>
      {grid.rows.map((row, turn) => {
        const leader = years.find(item => item.year === row.year)?.leader;
        const titles = row.months.map(cell => (cell.state === 'outside'
          ? words.outside(row.year, names[cell.month])
          : t.statsDeepDive.monthCellTitle(row.year, names[cell.month], formatCount(cell.plays, lang))));
        const descriptionId = `monthly-activity-${row.year}`;

        return (
          <button
            key={row.year}
            type="button"
            className="stats-months__line stats-months__row"
            style={{ '--stats-turn': turn } as Vars}
            aria-pressed={selectedYear === row.year}
            aria-label={pickLanguage(lang, {
              en: `Show ${row.year} monthly breakdown`,
              es: `Ver desglose mensual de ${row.year}`,
              he: `הצגת הפירוט החודשי של ${row.year}`,
            })}
            aria-describedby={descriptionId}
            onClick={() => onSelectYear(row.year)}
          >
            <span className="stats-months__face" aria-hidden="true">
              {leader ? <ArtistAvatar name={leader} size={32} tooltip={false} decorative /> : null}
            </span>
            <span className="stats-months__year">{row.year}</span>
            {row.months.map(cell => (
              <span
                key={cell.month}
                className="stats-disc"
                data-state={cell.state}
                data-top={grid.loudest?.year === row.year && grid.loudest.month === cell.month && !grid.estimated}
                style={{ '--stats-size': cell.size, '--stats-month': cell.month } as Vars}
                title={titles[cell.month]}
                aria-hidden="true"
              />
            ))}
            <span id={descriptionId} className="sr-only">{titles.join('. ')}</span>
          </button>
        );
      })}
    </div>
  );
}

/** What a small and a large disc mean, in the words the room always used. */
export function DiscLegend() {
  const { t } = useApp();
  return (
    <p className="stats-legend ev-note">
      <span>{t.statsDeepDive.less}</span>
      {[0.28, 0.5, 0.74, 1].map(size => (
        <span key={size} className="stats-disc" data-state="played" style={{ '--stats-size': size } as Vars} aria-hidden="true" />
      ))}
      <span>{t.statsDeepDive.more}</span>
    </p>
  );
}
