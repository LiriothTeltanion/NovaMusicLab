import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StudioSpread } from '../studio';
import { CoverTile } from './kit';
import { checkLabel, checkSource, outOf, recordCopy, recordHeadline } from './qualityCopy';
import { grooveRadius, RECORD, weakestFact, type Check, type CheckId } from './qualityReport';
import { formatCount } from './stories';
import { useArrival } from './useArrival';
import './quality.css';

/** The cover pressed on the label of the record. */
export interface RecordLabel {
  artist: string;
  title: string;
  kind: 'album' | 'track';
}

interface QualityRecordProps {
  checks: readonly Check[];
  cover: RecordLabel | null;
  /** The groove the headline talks about. It is the only one in cyan. */
  focus: CheckId | null;
  /** The groove the visitor points at in the list, if any. */
  pointed: CheckId | null;
  description: string;
}

const CENTER = RECORD.size / 2;
const percent = (units: number) => `${(units / RECORD.size) * 100}%`;

/**
 * One record whose grooves are the checks. Each lit arc starts at twelve
 * o'clock and runs clockwise for as long as its share of the whole.
 *
 * The arcs never move. They sit in a window that slides over the record while
 * its content slides back by the same distance, so only the edge of the light
 * travels, with the lamp on top of it.
 */
function QualityRecord({ checks, cover, focus, pointed, description }: QualityRecordProps) {
  const [ref, arrived] = useArrival<HTMLDivElement>(0.35);
  const radii = checks.map((_, index) => grooveRadius(index, checks.length));
  const viewBox = `0 0 ${RECORD.size} ${RECORD.size}`;

  return (
    <div
      ref={ref}
      data-arrived={arrived}
      className="qual-record nova-data-ltr"
      role="img"
      aria-label={description}
    >
      <span className="ev-disc qual-record__disc" />
      <svg className="qual-record__layer" viewBox={viewBox} aria-hidden="true">
        {checks.map((check, index) => (
          <circle key={check.id} className="qual-record__groove" cx={CENTER} cy={CENTER} r={radii[index]} />
        ))}
      </svg>

      <span className="qual-record__light">
        <span className="qual-record__window">
          <svg className="qual-record__arcs" viewBox={viewBox} aria-hidden="true">
            {checks.map((check, index) => (check.ratio > 0 ? (
              <circle
                key={check.id}
                className="qual-record__arc"
                data-check={check.id}
                data-focus={check.id === focus}
                data-dim={pointed !== null && pointed !== check.id}
                cx={CENTER}
                cy={CENTER}
                r={radii[index]}
                pathLength={100}
                strokeDasharray={`${check.ratio * 100} 100`}
                transform={`rotate(-90 ${CENTER} ${CENTER})`}
              />
            ) : null))}
          </svg>
        </span>
      </span>

      <span className="qual-record__shade"><span className="qual-record__lamp" /></span>

      {/* A steel rule lies just before twelve o'clock and numbers the grooves. */}
      <span className="qual-record__rule" />
      {checks.map((check, index) => (
        <span key={check.id} className="qual-record__number" style={{ top: percent(CENTER - radii[index]) }}>
          {index + 1}
        </span>
      ))}

      <span
        className="qual-record__label"
        style={{ top: percent(CENTER - RECORD.label), left: percent(CENTER - RECORD.label), width: percent(RECORD.label * 2) }}
      >
        {cover ? (
          <CoverTile artist={cover.artist} title={cover.title} kind={cover.kind} size={240} decorative />
        ) : null}
      </span>
    </div>
  );
}

interface CheckListProps {
  checks: readonly Check[];
  focus: CheckId | null;
  /** Said in words beside the groove in cyan. */
  focusNote: string;
  /** Adds where each check looks. */
  detailed: boolean;
  onPoint: (id: CheckId | null) => void;
}

/** The same grooves as an ordered list with their exact figures. */
function CheckList({ checks, focus, focusNote, detailed, onPoint }: CheckListProps) {
  const { lang } = useApp();
  return (
    <ol className="qual-checks" role="list" onPointerLeave={() => onPoint(null)}>
      {checks.map((check, index) => (
        <li key={check.id} className="qual-checks__row" data-focus={check.id === focus} onPointerEnter={() => onPoint(check.id)}>
          <span className="qual-checks__tab" aria-hidden="true">{index + 1}</span>
          <span className="qual-checks__name">
            {checkLabel(check.id, lang)}
            {check.id === focus ? <small>{focusNote}</small> : null}
            {detailed ? <small>{checkSource(check.id, lang)}</small> : null}
          </span>
          <span className="qual-checks__value">{outOf(check.have, check.total, lang)}</span>
        </li>
      ))}
    </ol>
  );
}

interface RecordSpreadProps {
  checks: readonly Check[];
  cover: RecordLabel | null;
  /** Every play of the archive, to say how much of it these artists hold. */
  totalPlays: number;
  /** Day the catalog was made, already written out. */
  catalogDay: string | null;
  detailed: boolean;
}

/** The catalog as one record: what is known is lit, what is missing stays dark. */
export function RecordSpread({ checks, cover, totalPlays, catalogDay, detailed }: RecordSpreadProps) {
  const { lang } = useApp();
  const [pointed, setPointed] = useState<CheckId | null>(null);
  const copy = recordCopy(lang);
  const weakest = weakestFact(checks);
  const held = checks.find(check => check.id === 'plays')?.total ?? 0;
  const artists = checks.find(check => check.id === 'artists');
  const focus = weakest?.id ?? null;
  const notes = [
    ...(held < totalPlays ? [copy.scope(artists?.total ?? 0, formatCount(held, lang), formatCount(totalPlays, lang))] : []),
    ...(catalogDay ? [copy.dated(catalogDay)] : []),
  ];

  return (
    <StudioSpread
      className="ev-quiet"
      mediaSide="start"
      headline={recordHeadline(weakest, artists?.have ?? 0, lang)}
      media={(
        <figure className="qual-lamp">
          <QualityRecord
            checks={checks}
            cover={cover}
            focus={focus}
            pointed={pointed}
            description={copy.figure(checks.length)}
          />
          {cover ? (
            <figcaption className="ev-note">{copy[cover.kind](cover.title, cover.artist)}</figcaption>
          ) : null}
        </figure>
      )}
    >
      <p className="studio-body">{copy.body}</p>
      <CheckList checks={checks} focus={focus} focusNote={copy.most} detailed={detailed} onPoint={setPointed} />
      {notes.length ? <p className="ev-note">{notes.join(' ')}</p> : null}
    </StudioSpread>
  );
}
