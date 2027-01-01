import { ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MusicDnaData } from '../../types';
import type { ImportReceipt } from '../../workers/listeningImport/types';
import ArtistPortrait from '../discovery/ArtistPortrait';
import { importCopy } from './importCopy';
import { busiestWeek, formatCount, formatDay, formatMonth, isolate } from './importFormat';
import YearRidges from './YearRidges';
import './importRoom.css';

interface VisitorCoverProps {
  museum: MusicDnaData;
  receipt: ImportReceipt;
  /** True when the import left a map of connected artists to visit. */
  hasMap: boolean;
}

/** The visitor's own front page: their artist, one computed sentence, their years. */
export default function VisitorCover({ museum, receipt, hasMap }: VisitorCoverProps) {
  const { lang } = useApp();
  const copy = importCopy(lang).cover;
  const first = museum.top_artists[0];
  if (!first) return null;

  const name = isolate(first.name);
  const plays = formatCount(first.plays, lang);
  const total = formatCount(museum.core_metrics.total_plays, lang);
  const from = receipt.range && formatMonth(receipt.range.first, lang);
  const to = receipt.range && formatMonth(receipt.range.last, lang);
  const lead = museum.core_metrics.unique_artists === 1 ? copy.onlyArtist(name, total)
    : !from || !to ? copy.undated(name, plays, total)
      : from === to ? copy.month(from, name, plays, total)
        : copy.range(from, to, name, plays, total);
  const week = busiestWeek(receipt.ridges);

  return (
    <section className="import-room import-cover" aria-labelledby="import-cover-artist">
      <div className="import-cover__copy">
        <h2 id="import-cover-artist" className="import-cover__artist"><bdi>{first.name}</bdi></h2>
        <p className="import-cover__lead">{lead}</p>
        {week && <p className="import-body">{copy.week(formatDay(week.from, lang), formatCount(week.plays, lang))}</p>}
        <div className="import-cover__actions">
          <a className="import-action import-action--lead" href="#/dashboard">
            {copy.enter}
            <ArrowRight aria-hidden="true" className="import-action__onward" />
          </a>
          {hasMap && <a className="import-action" href="#/assistant">{copy.connect}</a>}
        </div>
      </div>
      <ArtistPortrait name={first.name} sizes="(min-width: 70rem) 26rem, 92vw" className="import-cover__photo" />
      {receipt.ridges.length > 0 && (
        <figure className="import-cover__years">
          <YearRidges ridges={receipt.ridges} />
          <figcaption className="import-note">{copy.ridges}</figcaption>
        </figure>
      )}
    </section>
  );
}
