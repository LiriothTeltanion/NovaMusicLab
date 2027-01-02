import React from 'react';
import type { Lang } from '../../utils/i18n';
import { CoverTile } from './kit';
import { BLOCK_HUES, type ShareCard } from './shareCard';
import { creditLine, shareWords, type ShareTotals } from './shareCopy';
import { formatCount, isolate } from './stories';
import { useArrival } from './useArrival';
import './evidence.css';
import './share.css';

/** Longest name that is kept on one line. A longer one may need the break. */
const WHOLE_NAME = 18;

interface ShareSleeveProps {
  /** Name of the museum, kept whole inside the sentence. */
  title: string;
  /** The invitation, word for word as it is sent. */
  sentence: string;
  /** Covers of the public museum, or null while there are none. */
  card: ShareCard | null;
  totals: ShareTotals;
  lang: Lang;
}

/** The sentence with the museum's name in one piece. */
function Sentence({ text, name }: { text: string; name: string }) {
  const start = text.indexOf(name);
  if (!name || name.length > WHOLE_NAME || start < 0) return <>{text}</>;
  const rest = start + name.length;
  // A mark after the name stays with it, or it could open the next line.
  const end = /^[:,.]/.test(text.slice(rest)) ? rest + 1 : rest;
  return (
    <>
      {text.slice(0, start)}
      <span className="share-sleeve__name">{text.slice(start, end)}</span>
      {text.slice(end)}
    </>
  );
}

/** The front without covers: the same grid in blocks of colour, with the name on the large one. */
function Blocks({ title }: { title: string }) {
  return (
    <div className="share-wall" dir="ltr" aria-hidden="true">
      <CoverTile artist="" title={title} size={220} decorative />
      {BLOCK_HUES.map((hue, index) => (
        <span key={index} className="ev-tile" style={{ '--ev-hue': hue } as React.CSSProperties} />
      ))}
    </div>
  );
}

/**
 * The invitation as a record: the public museum on the sleeve, and its most
 * played record sliding out with its own cover on the label. The covers are
 * printed over blocks of colour, so a front that waits for them, or never gets
 * them, is a finished one and nothing moves when they come.
 */
export default function ShareSleeve({ title, sentence, card, totals, lang }: ShareSleeveProps) {
  const [ref, arrived] = useArrival<HTMLDivElement>(0.3);
  const words = shareWords(lang);
  const records = card?.records ?? [];
  const lead = records.at(0);

  return (
    <div ref={ref} className="share-card" data-arrived={arrived}>
      <div className="share-record" aria-hidden="true">
        <div className="ev-disc">
          <span className="share-record__label">
            {lead ? <CoverTile artist={lead.artist} title={lead.title} size={190} decorative /> : null}
          </span>
        </div>
      </div>
      <div className="share-sleeve">
        <Blocks title={title} />
        {lead ? (
          // Covers keep their places in every language, so the wall never mirrors.
          <div
            className="share-wall share-wall--covers"
            dir="ltr"
            role="img"
            aria-label={words.wall(formatCount(records.length, lang), isolate(lead.title), isolate(lead.artist))}
          >
            {records.map((record, index) => (
              <CoverTile
                key={`${record.artist}|${record.title}`}
                artist={record.artist}
                title={record.title}
                size={index === 0 ? 220 : 76}
                decorative
              />
            ))}
          </div>
        ) : null}
        <div className="share-sleeve__words">
          <p className="share-sleeve__sentence"><Sentence text={sentence} name={title} /></p>
          <p className="share-sleeve__credits">
            {creditLine(totals, lang).map((part, index) => (typeof part === 'string'
              ? part
              : <React.Fragment key={index}><b>{part.figure}</b> {part.unit}</React.Fragment>))}
          </p>
        </div>
      </div>
    </div>
  );
}
