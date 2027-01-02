import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { localizeCountryName, localizeGenreName } from '../../utils/localizedDatasetText';
import ArtistAvatar from '../ArtistAvatar';
import { formatShare, type MuseumSide, type WingRow, type Wings } from './museums';
import type { MuseumsCopy } from './museumsCopy';
import { ArtistName, RecordTile } from './museumsStage';
import { formatCount } from './stories';
import { useArrival } from './useArrival';
import './museums.css';

/** "Blackgaze, United States", with only what the archives know. */
export function artistLine(
  artist: { genre: string; country: string },
  lang: Parameters<typeof localizeGenreName>[1],
): string {
  return [
    artist.genre ? localizeGenreName(artist.genre, lang) : '',
    artist.country ? localizeCountryName(artist.country, lang) : '',
  ].filter(Boolean).join(', ');
}

interface WingProps {
  row: WingRow;
  side: MuseumSide;
  mode: Wings['mode'];
  copy: MuseumsCopy;
}

/** One side of a row: the exact figure, its bar and the cover at the far end. */
function Wing({ row, side, mode, copy }: WingProps) {
  const { lang } = useApp();
  const wing = row[side];
  return (
    <div className="museums-wing" data-side={side}>
      <p className="museums-wing__figure">
        <span className="sr-only">{copy.figure.plays(copy.side(side))}: </span>
        <b className="nova-number-ltr">{formatCount(wing.plays, lang)}</b>
        {mode === 'share' && wing.share !== null ? (
          <span className="nova-number-ltr museums-wing__share">{formatShare(wing.share, lang)}</span>
        ) : null}
      </p>
      <span className="museums-wing__track" aria-hidden="true">
        <span
          className="museums-wing__bar"
          // A real play always leaves a mark, however small its part is.
          style={{ inlineSize: wing.length > 0 ? `max(3px, ${wing.length * 100}%)` : 0 }}
        />
      </span>
      <RecordTile className="museums-wing__cover" record={wing.record} name={row.name} size={96} />
    </div>
  );
}

/**
 * The artists two museums share, as a butterfly: the artist in the middle and
 * one wing per museum, on one scale. In Hebrew museum A stays on the side where
 * the reader met it, so the wings follow the two sleeves above.
 */
export default function MuseumsWings({ wings, labels, copy, openerFor }: {
  wings: Wings;
  labels: Record<MuseumSide, string>;
  copy: MuseumsCopy;
  /** What opens an artist's room, or nothing when the active museum has none for them. */
  openerFor: (name: string) => (() => void) | undefined;
}) {
  const { lang } = useApp();
  const [ref, arrived] = useArrival<HTMLOListElement>(0.12);

  return (
    <div className="studio-panel museums-wings">
      <div className="museums-wings__head">
        <p className="museums-mark" data-side="a"><bdi dir="auto">{labels.a}</bdi></p>
        <p className="museums-wings__what">{copy.sharedArtistsLabel}</p>
        <p className="museums-mark" data-side="b"><bdi dir="auto">{labels.b}</bdi></p>
      </div>
      <ol ref={ref} data-arrived={arrived} className="museums-wings__rows">
        {wings.rows.map((row, index) => {
          const line = artistLine(row, lang);
          return (
            <li key={row.name} style={{ '--museums-i': index } as React.CSSProperties}>
              <div className="museums-wings__artist">
                <ArtistAvatar name={row.name} size={44} tooltip={false} decorative />
                <p>
                  <ArtistName name={row.name} onOpen={openerFor(row.name)} copy={copy} />
                  {line ? <span>{line}</span> : null}
                </p>
              </div>
              <Wing row={row} side="a" mode={wings.mode} copy={copy} />
              <Wing row={row} side="b" mode={wings.mode} copy={copy} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The same rows in words and figures, with the record each cover stands for. */
export function WingsTable({ wings, labels, copy }: {
  wings: Wings;
  labels: Record<MuseumSide, string>;
  copy: MuseumsCopy;
}) {
  const { lang } = useApp();
  const sides: MuseumSide[] = ['a', 'b'];
  return (
    <details className="museums-table">
      <summary>
        {copy.figure.openTable}
        <ChevronDown aria-hidden="true" />
      </summary>
      <div className="ev-table" role="region" aria-label={copy.figure.tableLabel} tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">{copy.figure.artist}</th>
              {sides.map(side => (
                <React.Fragment key={side}>
                  <th scope="col" title={labels[side]}>{copy.figure.plays(copy.side(side))}</th>
                  <th scope="col">{copy.figure.part(copy.side(side))}</th>
                  <th scope="col">{copy.figure.top(copy.side(side))}</th>
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {wings.rows.map(row => (
              <tr key={row.name}>
                <th scope="row"><bdi dir="auto">{row.name}</bdi></th>
                {sides.map(side => {
                  const { plays, share, record } = row[side];
                  return (
                    <React.Fragment key={side}>
                      <td><span className="nova-number-ltr">{formatCount(plays, lang)}</span></td>
                      <td>{share === null ? copy.figure.missing : <span className="nova-number-ltr">{formatShare(share, lang)}</span>}</td>
                      <td>{record ? <bdi dir="auto">{record.title}</bdi> : copy.figure.missing}</td>
                    </React.Fragment>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
