import type { ComponentType, SVGProps } from 'react';
import { Check } from 'lucide-react';
import { ChartCanvas } from '../chartKit';
import type { TopAlbum } from '../../types';
import { CoverTile, LevelBar } from './kit';
import type { ShelfStyle } from './platformsShelf';
import { AboutMark, FollowsMark, NoneMark } from './marks';
import { useArrival } from './useArrival';
import './platforms.css';

/** Figures under the wall: one artist's covers, exact bars, event counters and how far each field can be trusted. */

/** Covers taken down from the wall, so they can be read one by one. */
export function TheirCovers({ records, note, playsOf }: {
  records: readonly TopAlbum[];
  note?: string;
  playsOf: (plays: number) => string;
}) {
  const [ref, arrived] = useArrival<HTMLUListElement>();
  return (
    <div>
      {note ? <p className="ev-note">{note}</p> : null}
      <ul ref={ref} data-arrived={arrived} className="platforms-theirs">
        {records.map((record, index) => (
          <li key={record.title} style={{ '--platforms-turn': index } as ShelfStyle}>
            <CoverTile artist={record.artist} title={record.title} size={200} decorative />
            <span>
              <bdi>{record.title}</bdi>
              <small>{playsOf(record.plays)}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface PlatformBar {
  id: string;
  name: string;
  /** Plays and share, already in the reader's language. */
  value: string;
  /** From 0 to 1, on a scale that always ends at every play. */
  ratio: number;
}

/** Bars on one shared scale from nothing to every play, with a mark at the half. */
export function PlatformBars({ bars }: { bars: readonly PlatformBar[] }) {
  const [ref, arrived] = useArrival<HTMLDivElement>();
  return (
    <div ref={ref} data-arrived={arrived}>
      <ChartCanvas className="platforms-bars">
        {bars.map((bar, index) => (
          <div key={bar.id} className="platforms-bars__row" data-lead={index === 0}>
            <span className="platforms-bars__name" dir="auto">{bar.name}</span>
            <span className="platforms-bars__value" dir="auto">{bar.value}</span>
            <span className="platforms-bars__track">
              <span
                className="platforms-bars__fill"
                style={{ '--platforms-ratio': bar.ratio, '--platforms-turn': index } as ShelfStyle}
              />
            </span>
          </div>
        ))}
      </ChartCanvas>
    </div>
  );
}

export interface DeskLine {
  term: string;
  value: string;
  known: boolean;
  note?: string;
  /** Share of the service's events, when the line is one. */
  ratio?: number;
}

/** Event counters as the lines of a desk. Only a real share gets lights. */
export function PlatformsDesk({ lines }: { lines: readonly DeskLine[] }) {
  const [ref, arrived] = useArrival<HTMLDListElement>();
  return (
    <dl ref={ref} data-arrived={arrived} className="platforms-desk">
      {lines.map(line => (
        <div key={line.term} className="platforms-desk__line" data-known={line.known}>
          <dt>{line.term}</dt>
          <dd className="platforms-desk__value"><bdi>{line.value}</bdi></dd>
          {line.ratio === undefined ? null : (
            <dd className="platforms-desk__level"><LevelBar ratio={line.ratio} /></dd>
          )}
          {line.note ? <dd className="platforms-desk__note">{line.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

export type ConfidenceKind = 'exact' | 'estimated' | 'inferred' | 'unavailable';

const STATE_ICONS: Record<ConfidenceKind, ComponentType<SVGProps<SVGSVGElement>>> = {
  exact: Check,
  estimated: AboutMark,
  inferred: FollowsMark,
  unavailable: NoneMark,
};

export interface TrustRow {
  title: string;
  body: string;
  kind: ConfidenceKind;
  state: string;
  why: string;
}

/** What each technical field tells, and whether this archive really has it. */
export function PlatformsTrust({ rows, label }: { rows: readonly TrustRow[]; label: string }) {
  const [ref, arrived] = useArrival<HTMLUListElement>();
  return (
    <ul ref={ref} data-arrived={arrived} className="platforms-trust" aria-label={label}>
      {rows.map((row, index) => {
        const Icon = STATE_ICONS[row.kind];
        return (
          <li key={row.title} data-kind={row.kind} style={{ '--platforms-turn': index } as ShelfStyle}>
            <h3 className="platforms-trust__name">{row.title}</h3>
            <p className="platforms-trust__body">{row.body}</p>
            <p className="platforms-trust__state">
              <Icon aria-hidden="true" />
              <strong>{row.state}</strong>
              <span>{row.why}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
