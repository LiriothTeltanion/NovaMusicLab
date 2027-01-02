import React from 'react';
import { useApp } from '../../context/AppContext';
import ArtistAvatar from '../ArtistAvatar';
import { CoverTile } from './kit';
import { stackLabel, statsWords } from './statsCopy';
import { useCentred } from './statsScroll';
import { STACK_WIDTH, type ShelfYear, type YearShelf } from './statsShelf';
import { formatCount } from './stories';
import { useArrival } from './useArrival';
import './stats.css';

/** Share of a column the records take. The rest is air between two piles. */
const PILE_SHARE = 0.9;
/** Free space above the tallest cover, so its lift on hover is never cut. */
const HEADROOM = 6;

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

/** What stands on a pile: the leader's record, or a plain sleeve with their face. */
function TopRecord({ item }: { item: ShelfYear }) {
  if (item.record) {
    return <CoverTile artist={item.record.artist} title={item.record.title} kind={item.record.kind} size={112} decorative />;
  }
  return (
    <span className="stats-plain">
      <ArtistAvatar name={item.leader} size={60} tooltip={false} decorative />
    </span>
  );
}

function YearPile({ item, tallest }: { item: ShelfYear; tallest: number }) {
  return (
    <span
      className="stats-pile"
      aria-hidden="true"
      style={{ aspectRatio: `100 / ${Math.ceil((tallest + STACK_WIDTH) * PILE_SHARE + HEADROOM)}` }}
    >
      {item.leader && item.plays ? <span className="stats-pile__cover"><TopRecord item={item} /></span> : null}
      {item.height ? (
        <span className="stats-pile__stack" style={{ aspectRatio: `${STACK_WIDTH} / ${item.height}` }}>
          <svg viewBox={`0 0 ${STACK_WIDTH} ${item.height}`}>
            {item.paths.map(path => <path key={path.ink} className="stats-ink" data-ink={path.ink} d={path.d} />)}
            <path className="stats-print" d={item.print} />
          </svg>
        </span>
      ) : null}
    </span>
  );
}

interface YearShelfFigureProps {
  shelf: YearShelf;
  selectedYear: number;
  onSelectYear: (year: number) => void;
}

/**
 * The opening picture: every year as a pile of record spines with the leader's
 * record standing on top. Each pile is a button for the rest of the room.
 *
 * On a phone the shelf slides sideways instead of turning into twelve rows. The
 * month chart right below already lists the years as rows, and a pile next to a
 * taller pile is what makes the loudest year visible at a glance. It opens with
 * that year in the middle, and the piles cut at both edges show there is more.
 */
export default function YearShelfFigure({ shelf, selectedYear, onSelectYear }: YearShelfFigureProps) {
  const { lang } = useApp();
  const words = statsWords(lang);
  const [figureRef, arrived] = useArrival<HTMLDivElement>();
  const centre = shelf.loudest?.year ?? shelf.years.at(-1)?.year ?? null;
  const viewRef = useCentred<HTMLDivElement>(centre);

  return (
    <div ref={figureRef} data-arrived={arrived} className="stats-shelf nova-data-ltr" dir="ltr">
      <div ref={viewRef} className="stats-shelf__view" role="region" aria-label={words.shelf} tabIndex={0}>
        <ol className="stats-shelf__years" style={{ '--stats-years': shelf.years.length } as Vars}>
          {shelf.years.map((item, index) => (
            <li key={item.year} style={{ '--stats-turn': index } as Vars}>
              <button
                type="button"
                className="stats-year"
                aria-pressed={item.year === selectedYear}
                data-centre={item.year === centre}
                onClick={() => onSelectYear(item.year)}
              >
                <span className="sr-only">{stackLabel(item, lang)}</span>
                <YearPile item={item} tallest={shelf.height} />
                <span className="stats-year__board studio-steel" aria-hidden="true" />
                <span className="stats-year__label" aria-hidden="true">
                  <b>{item.year}</b>
                  <span className="stats-year__plays">{formatCount(item.plays, lang)}</span>
                  {item.toDate ? <span className="stats-year__note" dir="auto">{words.soFar}</span> : null}
                  {item.leader ? <span className="stats-year__note" dir="auto">{item.leader}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
