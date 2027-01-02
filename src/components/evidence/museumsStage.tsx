import React, { useId, useRef, useState } from 'react';
import { AlertCircle, Loader2, Upload } from 'lucide-react';
import type { MusicDnaData } from '../../types';
import { useApp } from '../../context/AppContext';
import ArtistAvatar from '../ArtistAvatar';
import { StudioNumber } from '../studio';
import { CoverTile } from './kit';
import type { MuseumOpening, MuseumRecord, MuseumSide, WingRow } from './museums';
import type { MuseumsCopy } from './museumsCopy';
import { formatCount } from './stories';
import { useArrival } from './useArrival';
import './museums.css';

/** Kinds of export the comparison reads, the same ones the importer takes. */
const ACCEPTED_FILES = '.csv,.json,.html,.htm,.zip';
/** Spanish drops the separator on four digits, which looks like a typo next to 82.661. */
const GROUPED: Intl.NumberFormatOptions = { useGrouping: 'always' };

/** Cover of a record, or the artist's name on colour when that museum keeps none. */
export function RecordTile({ record, name, size, decorative = true, className, style }: {
  record: MuseumRecord | null;
  /** Printed instead of a title when there is no record. */
  name: string;
  size: number;
  decorative?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <CoverTile
      artist={record?.artist ?? ''}
      title={record?.title ?? name}
      kind={record?.kind ?? 'album'}
      size={size}
      decorative={decorative || !record}
      className={className}
      style={style}
    />
  );
}

/** An artist's name, and the way into their room when the active museum has one. */
export function ArtistName({ name, onOpen, copy }: {
  name: string;
  onOpen?: () => void;
  copy: MuseumsCopy;
}) {
  const text = <bdi dir="auto">{name}</bdi>;
  return onOpen ? (
    <button type="button" className="ev-link" title={copy.stage.openArtist(name)} onClick={onOpen}>{text}</button>
  ) : text;
}

/** One museum as a real sleeve, with its record half out towards the other one. */
export function MuseumSleeve({ opening, side, copy }: {
  opening: MuseumOpening;
  side: MuseumSide;
  copy: MuseumsCopy;
}) {
  const name = opening.story?.name;
  const silent = !opening.record && !name;
  return (
    <div className="museums-sleeve" data-side={side}>
      {silent ? (
        <div className="ev-tile museums-sleeve__cover museums-blank">
          <p className="museums-blank__title">{copy.stage.blankMuseum}</p>
        </div>
      ) : (
        <>
          <span className="ev-disc museums-sleeve__disc" aria-hidden="true" />
          <RecordTile
            className="museums-sleeve__cover"
            record={opening.record}
            name={name ?? ''}
            size={560}
            decorative={false}
          />
        </>
      )}
    </div>
  );
}

/** What is happening to the second museum, in words, wherever it is being shown. */
export function SourceState({ status, error }: { status: string | null; error: string | null }) {
  return (
    <>
      {/* Always in the page, so a screen reader hears the change and not the arrival of a box. */}
      <p className="museums-state" role="status">
        {status ? <><Loader2 className="animate-spin" aria-hidden="true" /><span>{status}</span></> : null}
      </p>
      {error ? (
        <p className="museums-state" role="alert">
          <AlertCircle aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </>
  );
}

/**
 * The active museum facing the one that is missing: a plain sleeve with the
 * printer's corner marks, waiting for its cover. Dropping a file, clicking the
 * sleeve or pressing its button all do the same, and what happens next is told
 * right there. On a phone the sleeve keeps its title and the rest stands under
 * it, because a cover that small has no room for a paragraph.
 */
export function WaitingCovers({ sleeve, copy, status, error, onFiles, onOpenPublic, buttonRef }: {
  /** The printed sleeve of the active museum. */
  sleeve: React.ReactNode;
  copy: MuseumsCopy;
  status: string | null;
  error: string | null;
  onFiles: (files: File[]) => void;
  /** Fills the sleeve with the public museum instead of a file, when that makes sense. */
  onOpenPublic?: () => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const id = useId();

  const hold = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const enter = (event: React.DragEvent) => {
    hold(event);
    setOver(true);
  };
  const leave = (event: React.DragEvent<HTMLDivElement>) => {
    hold(event);
    // Crossing from the title to the button is still being over the sleeve.
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
  };
  const drop = (event: React.DragEvent) => {
    hold(event);
    setOver(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length) onFiles(files);
  };
  const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    // Choosing the same file twice has to count as a new choice.
    event.target.value = '';
    if (files.length) onFiles(files);
  };

  return (
    <div
      className="museums-facing"
      data-over={over}
      onDragEnter={enter}
      onDragOver={enter}
      onDragLeave={leave}
      onDrop={drop}
    >
      {sleeve}
      <div className="ev-tile museums-blank museums-blank--marks" aria-hidden="true" />
      <h3 id={`${id}-title`} className="museums-blank__title">{copy.secondaryPlaceholderTitle}</h3>
      <div className="museums-blank__words">
        <SourceState status={status} error={error} />
        <p id={`${id}-body`} className="museums-blank__body">{copy.secondaryPlaceholderBody}</p>
        <button
          ref={buttonRef}
          type="button"
          className="ev-button ev-button--lead museums-blank__browse"
          aria-labelledby={`${id}-title ${id}-browse`}
          aria-describedby={`${id}-body`}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="h-5 w-5" aria-hidden="true" />
          <span id={`${id}-browse`}>{over ? copy.stage.dropHere : copy.browseButton}</span>
        </button>
        {onOpenPublic ? (
          <button type="button" className="ev-button museums-blank__public" onClick={onOpenPublic}>
            {copy.visitor.loadFlagship}
          </button>
        ) : null}
      </div>
      <input ref={inputRef} type="file" accept={ACCEPTED_FILES} onChange={choose} multiple hidden />
    </div>
  );
}

/** The label of a sleeve: whose museum it is, who leads it and how big it is. */
export function MuseumPlaque({
  side, label, meta, note, data, opening, copy, big = false, onOpenAnchor, children,
}: {
  side: MuseumSide;
  label: string;
  /** Which museum this is and where its plays come from. */
  meta: string;
  note?: string;
  data: MusicDnaData;
  opening: MuseumOpening;
  copy: MuseumsCopy;
  /** Prints the total as the one big number of the spread. */
  big?: boolean;
  /** Only the active museum has rooms to open. */
  onOpenAnchor?: () => void;
  children?: React.ReactNode;
}) {
  const { lang } = useApp();
  const anchor = data.top_artists[0]?.name;
  const total = data.core_metrics.total_plays;
  const { record } = opening;

  return (
    <div className="museums-plaque" data-side={side}>
      {record ? (
        <p className="museums-plaque__record">
          <bdi>{record.title}</bdi>
          <span>{copy.stage.recordNote(record.kind, copy.playsIn(record.plays))}</span>
        </p>
      ) : opening.story ? <p className="ev-note">{copy.stage.noRecord}</p> : null}
      <div>
        {/* With two museums the stroke tells which colour each one has in the charts below. */}
        <h3 className={big ? 'studio-name museums-plaque__name' : 'studio-name museums-plaque__name museums-mark'} data-side={side}>
          <bdi dir="auto">{label}</bdi>
        </h3>
        <p className="ev-note">{meta}</p>
        {note ? <p className="ev-note">{note}</p> : null}
      </div>
      {big ? <StudioNumber value={total} label={copy.totalPlaysLabel} unavailable="—" format={GROUPED} /> : null}
      <dl className="museums-facts">
        {big ? null : (
          <div>
            <dt>{copy.totalPlaysLabel}</dt>
            <dd className="museums-facts__total"><span className="nova-number-ltr">{formatCount(total, lang)}</span></dd>
          </div>
        )}
        <div>
          <dt>{copy.topArtistLabel}</dt>
          <dd className="museums-facts__artist">
            {anchor ? <ArtistAvatar name={anchor} size={44} tooltip={false} decorative /> : null}
            {anchor ? <ArtistName name={anchor} onOpen={onOpenAnchor} copy={copy} /> : '—'}
          </dd>
        </div>
      </dl>
      {children}
    </div>
  );
}

/**
 * What two museums have in common, standing between them. Each shared artist is
 * a couple of covers that come in from their own side and meet in the middle.
 */
export function MeetingColumn({ couples, sharedCount, complete, copy }: {
  couples: WingRow[];
  sharedCount: number;
  /** False when a museum only brought part of its artists. */
  complete: boolean;
  copy: MuseumsCopy;
}) {
  const [ref, arrived] = useArrival<HTMLDivElement>(0.2);

  return (
    <div ref={ref} className="museums-meet" data-arrived={arrived}>
      <StudioNumber
        value={sharedCount}
        label={copy.stage.shared(sharedCount, complete)}
        unavailable="—"
        format={GROUPED}
      />
      <ul className="museums-couples" aria-label={copy.sharedArtistsLabel}>
        {couples.map((row, index) => (
          <li key={row.name} style={{ '--museums-i': index } as React.CSSProperties}>
            <span className="museums-couples__covers">
              <RecordTile className="museums-couples__cover museums-couples__cover--a" record={row.a.record} name={row.name} size={200} />
              <RecordTile className="museums-couples__cover museums-couples__cover--b" record={row.b.record} name={row.name} size={200} />
            </span>
            <bdi dir="auto" className="museums-couples__name">{row.name}</bdi>
          </li>
        ))}
      </ul>
      <p className="ev-note">{copy.stage.couplesNote}</p>
    </div>
  );
}
