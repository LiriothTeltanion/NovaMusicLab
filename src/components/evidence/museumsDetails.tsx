import React from 'react';
import { useApp } from '../../context/AppContext';
import type { EmotionalMapEngineProfile } from '../../engines/emotionalEngine';
import type { CoreMetricComparison } from '../../utils/museumCompare';
import { pickLanguage } from '../../utils/i18n';
import ArtistAvatar from '../ArtistAvatar';
import { MOOD_ICONS } from '../MoodBadge';
import { useArtistFacts } from './artistFacts';
import { LevelBar } from './kit';
import { formatChange, formatShare, type MuseumSide, type SoloArtist, type WingRow } from './museums';
import type { MuseumsCopy } from './museumsCopy';
import { ArtistName, RecordTile } from './museumsStage';
import { artistLine } from './museumsWings';
import { formatCount, listYears, type ArtistStory } from './stories';
import { useArrival } from './useArrival';
import './museums.css';

const SIDES: MuseumSide[] = ['a', 'b'];
type Labels = Record<MuseumSide, string>;

/** Where the shared artist comes from, and who is in the band, when the catalogue knows. */
export function ArtistLine({ row, copy }: { row: WingRow; copy: MuseumsCopy }) {
  const { lang } = useApp();
  const facts = useArtistFacts(row.name);
  const members = facts?.members ?? [];
  const line = [
    artistLine(row, lang),
    facts?.begin ? copy.detail.active(facts.begin, facts.end) : '',
  ].filter(Boolean).join(', ');
  if (!line && !members.length) return null;
  return (
    <p className="studio-body">
      {line}
      {line && members.length ? '. ' : null}
      {members.length ? (
        <>
          {copy.detail.members}{' '}
          {members.map((member, index) => (
            <React.Fragment key={member}>{index ? ', ' : ''}<bdi>{member}</bdi></React.Fragment>
          ))}
        </>
      ) : null}
    </p>
  );
}

/** The same artist in each museum, line by line. A line nobody can fill is left out. */
export function VersusTable({ row, stories, labels, copy }: {
  row: WingRow;
  stories: Record<MuseumSide, ArtistStory | null>;
  labels: Labels;
  copy: MuseumsCopy;
}) {
  const { lang } = useApp();
  const { rows: terms } = copy.detail;
  const number = (value: number) => <span className="nova-number-ltr">{formatCount(value, lang)}</span>;
  const titled = (item: { title: string; plays: number } | null | undefined) => (item
    ? <><bdi>{item.title}</bdi>{' '}<span className="ev-notes__count">{number(item.plays)}</span></>
    : null);

  const lines: Array<{ term: string; read: (side: MuseumSide) => React.ReactNode }> = [
    { term: terms.plays, read: side => number(row[side].plays) },
    {
      term: terms.part,
      read: side => {
        const { share } = row[side];
        return share === null ? null : <span className="nova-number-ltr">{formatShare(share, lang)}</span>;
      },
    },
    { term: terms.place, read: side => { const story = stories[side]; return story ? number(story.rank) : null; } },
    {
      term: terms.led,
      // An archive that lists its years knows when an artist led none of them.
      read: side => {
        const story = stories[side];
        if (!story || !SIDES.some(item => stories[item]?.yearsLed.length)) return null;
        return story.yearsLed.length ? listYears(story.yearsLed, lang) : copy.detail.noYear;
      },
    },
    { term: terms.record, read: side => titled(stories[side]?.record) },
    { term: terms.song, read: side => titled(stories[side]?.song) },
    {
      term: terms.songs,
      read: side => {
        const story = stories[side];
        return story && SIDES.some(item => (stories[item]?.songsInTop ?? 0) > 1) ? number(story.songsInTop) : null;
      },
    },
  ];

  return (
    <table className="museums-versus">
      <caption className="sr-only">{copy.detail.meetingTable(row.name)}</caption>
      <thead>
        <tr>
          <th scope="col"><span className="sr-only">{copy.detail.detail}</span></th>
          {SIDES.map(side => (
            <th key={side} scope="col"><span className="museums-mark" data-side={side}><bdi dir="auto">{labels[side]}</bdi></span></th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lines
          .map(line => ({ term: line.term, cells: SIDES.map(side => ({ side, value: line.read(side) })) }))
          .filter(line => line.cells.some(cell => cell.value !== null))
          .map(line => (
            <tr key={line.term}>
              <th scope="row">{line.term}</th>
              {line.cells.map(({ side, value }) => (
                value === null
                  ? <td key={side} data-missing>{copy.figure.missing}</td>
                  : <td key={side}>{value}</td>
              ))}
            </tr>
          ))}
      </tbody>
    </table>
  );
}

/** What each museum plays and the other does not, as two walls that part. */
export function SoloWalls({ walls, copy, openerFor }: {
  walls: Array<{ side: MuseumSide; title: string; artists: SoloArtist[] }>;
  copy: MuseumsCopy;
  /** What opens an artist's room, or nothing when the active museum has none for them. */
  openerFor: (name: string) => (() => void) | undefined;
}) {
  const { lang } = useApp();
  const [ref, arrived] = useArrival<HTMLDivElement>(0.15);
  return (
    <div ref={ref} className="museums-solo" data-arrived={arrived}>
      {walls.map(({ side, title, artists }) => (
        <div key={side} className="museums-solo__side" data-side={side}>
          <h3 className="museums-sub museums-mark" data-side={side}>{title}</h3>
          {artists.length ? (
            <ul className="museums-wall">
              {artists.map((artist, index) => {
                const line = index === 0 ? artistLine(artist, lang) : '';
                return (
                  <li key={artist.name}>
                    <RecordTile record={artist.record} name={artist.name} size={index ? 220 : 440} />
                    <p>
                      <ArtistName name={artist.name} onOpen={openerFor(artist.name)} copy={copy} />
                      {/* The first cover says what the figure is, and the small ones only carry it. */}
                      {index === 0 ? <span>{copy.playsIn(artist.plays)}</span> : (
                        <span>
                          <span className="nova-number-ltr" aria-hidden="true">{formatCount(artist.plays, lang)}</span>
                          <span className="sr-only">{copy.playsIn(artist.plays)}</span>
                        </span>
                      )}
                      {line ? <span>{line}</span> : null}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** The dominant mood of each museum, how much of it that is, and who carries it. */
export function MoodSides({ profiles, labels, copy }: {
  profiles: Record<MuseumSide, EmotionalMapEngineProfile>;
  labels: Labels;
  copy: MuseumsCopy;
}) {
  const { lang } = useApp();
  const [ref, arrived] = useArrival<HTMLDivElement>();
  return (
    <div ref={ref} className="museums-moods" data-arrived={arrived}>
      {SIDES.map(side => {
        const { artists, distribution } = profiles[side];
        // Without artists the engine still answers with a default mood, which nobody played.
        const lead = artists.length ? distribution[0] : undefined;
        const Icon = lead ? MOOD_ICONS[lead.mood.icon] : undefined;
        const faces = artists.filter(profile => profile.moodKey === lead?.mood.key).slice(0, 3);
        return (
          <div key={side} className="museums-mood" data-side={side}>
            <p className="museums-mark" data-side={side}><bdi dir="auto">{labels[side]}</bdi></p>
            {lead ? (
              <>
                <h3 className="museums-mood__name">
                  {Icon ? <Icon aria-hidden="true" /> : null}
                  <span>{pickLanguage(lang, lead.mood.shortLabel)}</span>
                </h3>
                <p>{pickLanguage(lang, lead.mood.description)}</p>
                <LevelBar ratio={lead.pct / 100} />
                <p className="ev-note">{copy.detail.moodShare(lead.pct, artists.length)}</p>
                <p className="ev-note">{copy.detail.moodFaces(faces.length)}</p>
                <ul className="museums-mood__faces">
                  {faces.map(({ artist }) => (
                    <li key={artist.name}>
                      <ArtistAvatar name={artist.name} size={40} tooltip={false} decorative />
                      <bdi dir="auto">{artist.name}</bdi>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p>{copy.detail.moodMissing}</p>}
          </div>
        );
      })}
    </div>
  );
}

/** Five totals of both museums. Each pair of bars has its own scale, because hours are not artists. */
export function SizeBars({ metrics, names, labels, copy }: {
  metrics: CoreMetricComparison[];
  names: Record<CoreMetricComparison['key'], string>;
  labels: Labels;
  copy: MuseumsCopy;
}) {
  const { lang } = useApp();
  const [ref, arrived] = useArrival<HTMLUListElement>();
  const known = (value: number) => Number.isFinite(value);
  return (
    <div className="ev-stack">
      <p className="museums-key">
        {SIDES.map(side => (
          <span key={side} className="museums-mark" data-side={side}><bdi dir="auto">{labels[side]}</bdi></span>
        ))}
      </p>
      <ul ref={ref} data-arrived={arrived} className="museums-metrics">
        {metrics.map((metric, index) => {
          const longest = Math.max(known(metric.a) ? metric.a : 0, known(metric.b) ? metric.b : 0);
          return (
            <li key={metric.key} style={{ '--museums-i': index } as React.CSSProperties}>
              <p className="museums-metrics__name">{names[metric.key]}</p>
              <p className="museums-metrics__change">
                <span className="sr-only">{copy.detail.change}: </span>
                <span className="nova-number-ltr">{formatChange(metric.diffPct, lang)}</span>
              </p>
              <div className="museums-metrics__bars nova-data-ltr">
                {SIDES.map(side => {
                  const value = metric[side];
                  const length = known(value) && longest > 0 ? value / longest : 0;
                  return (
                    <p key={side} className="museums-metrics__bar" data-side={side}>
                      <span className="museums-metrics__track" aria-hidden="true">
                        <span
                          className="museums-metrics__fill"
                          style={{ inlineSize: length > 0 ? `max(3px, ${length * 100}%)` : 0 }}
                        />
                      </span>
                      <span>
                        <span className="sr-only">{copy.side(side)}: </span>
                        <span className="nova-number-ltr">{known(value) ? formatCount(value, lang) : '—'}</span>
                      </span>
                    </p>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
