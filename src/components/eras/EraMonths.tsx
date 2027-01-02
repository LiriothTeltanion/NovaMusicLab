import type { CSSProperties } from 'react';
import type { ErasCopy, Speller } from './copy';
import type { EraYear } from './eraYears';

interface EraMonthsProps {
  year: EraYear;
  previous: EraYear | undefined;
  copy: ErasCopy;
  spell: Speller;
}

const MONTHS = Array.from({ length: 12 }, (_, month) => month);

/** Twelve months as bars, the year before as an empty outline, and the exact figures one press away. */
export default function EraMonths({ year, previous, copy, spell }: EraMonthsProps) {
  if (!year.hasMonths) return <p className="era-months__none">{copy.noMonths}</p>;
  const before = previous?.hasMonths ? previous : undefined;
  const loudest = Math.max(1, ...[...year.months, ...(before?.months ?? [])].map(plays => plays ?? 0));
  const share = (plays: number | null | undefined) => ((plays ?? 0) / loudest).toFixed(4);
  const written = (plays: number | null | undefined) => (plays === null || plays === undefined ? copy.noRecord : spell.number(plays));
  const title = copy.chart(year.year, before?.year ?? null);

  return (
    <figure className="era-months">
      <figcaption>{title}</figcaption>
      <div className="era-months__plot" aria-hidden="true">
        {MONTHS.map(month => (
          <div
            key={month}
            className="era-month"
            data-peak={month === year.peakMonth || undefined}
            data-silent={year.months[month] === null || undefined}
            style={{ '--now': share(year.months[month]), '--then': share(before?.months[month]) } as CSSProperties}
          >
            <div className="era-month__bar">
              {before && before.months[month] !== null && <i className="era-month__then" />}
              <i className="era-month__now" />
              {month === year.peakMonth && <span className="era-month__plays">{written(year.months[month])}</span>}
            </div>
            <span className="era-month__name">{spell.monthInitial(month)}</span>
          </div>
        ))}
      </div>
      <details className="era-months__exact">
        <summary>{copy.exact}</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{copy.monthColumn}</th>
              <th scope="col"><bdi>{year.year}</bdi></th>
              {before && <th scope="col"><bdi>{before.year}</bdi></th>}
            </tr>
          </thead>
          <tbody>
            {MONTHS.map(month => (
              <tr key={month}>
                <th scope="row">{spell.month(month)}</th>
                <td>{written(year.months[month])}</td>
                {before && <td>{written(before.months[month])}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
