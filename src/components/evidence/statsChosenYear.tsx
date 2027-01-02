import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MusicDnaData } from '../../types';
import { localizeDaypart } from '../../utils/localeText';
import { StudioSleeve, StudioSpread } from '../studio';
import { ArtistPhoto, CoverTile, LinerNotes, useOpenArtist } from './kit';
import { monthName, statsWords, yearCounts, yearHeadline } from './statsCopy';
import MonthBars from './statsMonthBars';
import type { MonthRow } from './statsMonths';
import { useCentred } from './statsScroll';
import type { ShelfYear } from './statsShelf';
import { formatCount, readArtistStory } from './stories';
import './statsMonths.css';

interface ChosenYearProps {
  data: MusicDnaData;
  item: ShelfYear;
  row: MonthRow;
  years: readonly ShelfYear[];
  estimated: boolean;
  /** Last recorded day, printed beside a year that is not over. */
  archiveEnd: string | null;
  onSelectYear: (year: number) => void;
}

const SLEEVE = 112;

/**
 * A song by somebody the archive does not name: its title printed on a plain
 * sleeve. No artist is guessed, not even the one who led the year.
 */
function UnknownSleeve({ title }: { title: string }) {
  return (
    <span className="studio-sleeve" style={{ '--studio-sleeve-size': `${SLEEVE}px` } as React.CSSProperties}>
      <span className="studio-sleeve__disc" aria-hidden="true" />
      <span className="studio-sleeve__cover stats-blank">
        <CoverTile artist="" title={title} kind="track" size={SLEEVE} decorative />
      </span>
    </span>
  );
}

/** Every year of the archive as one row of buttons, with the chosen one in view. */
function YearPicker({ years, selected, label, onSelectYear }: {
  years: readonly ShelfYear[];
  selected: number;
  label: string;
  onSelectYear: (year: number) => void;
}) {
  const ref = useCentred<HTMLDivElement>(selected);
  return (
    <div ref={ref} className="stats-years nova-data-ltr" dir="ltr" role="group" aria-label={label}>
      {years.map(({ year }) => (
        <button
          key={year}
          type="button"
          aria-pressed={year === selected}
          data-centre={year === selected}
          onClick={() => onSelectYear(year)}
        >
          {year}
        </button>
      ))}
    </div>
  );
}

/**
 * One year read closely: who led it, their record, the song of that year with
 * its own artist, and its twelve months. The face follows the chosen year.
 */
export default function ChosenYear({ data, item, row, years, estimated, archiveEnd, onSelectYear }: ChosenYearProps) {
  const { lang, t } = useApp();
  const openArtist = useOpenArtist();
  const words = statsWords(lang);
  const era = data.yearly_eras.find(entry => entry.year === item.year);
  const story = item.leader ? readArtistStory(data, item.leader) : null;
  const { record, song } = item;
  const counts = era ? yearCounts(era.unique_artists, era.unique_tracks, lang) : '';
  const hours = era?.dominant_daypart ? words.busiestHours(localizeDaypart(era.dominant_daypart, lang)) : '';
  const plays = (count: number) => t.statsDeepDive.playsCount(formatCount(count, lang));

  const panel = (
    <div className="ev-stack">
      <div className="studio-panel">
        <div className="stats-panel-head">
          <div>
            <h3>{t.statsDeepDive.monthlyBreakdown} {item.year}</h3>
            {row.peak ? (
              <p className="ev-note">
                {t.statsDeepDive.peakLabel.trim()} {monthName(row.peak.month, lang)}, {plays(row.peak.plays)}
              </p>
            ) : null}
          </div>
          {item.toDate && archiveEnd ? <span className="stats-tag">{words.toDate(archiveEnd)}</span> : null}
          {estimated ? <span className="stats-tag">{t.statsDeepDive.estimatedMonths}</span> : null}
        </div>
        <YearPicker years={years} selected={item.year} label={words.chooseYear} onSelectYear={onSelectYear} />
        <MonthBars row={row} estimated={estimated} />
      </div>
      {story ? (
        <div className="stats-notes">
          <h3 className="studio-name">{words.wholeArchive(story.name)}</h3>
          <LinerNotes story={story} />
        </div>
      ) : null}
    </div>
  );

  return (
    <StudioSpread
      className="ev-quiet"
      headline={yearHeadline(item.year, item.leader, row, estimated, lang)}
      media={panel}
    >
      {counts || hours ? <p className="studio-body">{[counts, hours].filter(Boolean).join(' ')}</p> : null}
      {item.leader ? (
        <div className="stats-face">
          <ArtistPhoto name={item.leader} record={record?.kind === 'album' ? record : null} size={720} />
        </div>
      ) : (
        <p className="ev-note">{words.unknownLeader}</p>
      )}
      {record || song ? (
        <ul className="stats-sleeves">
          {record ? (
            <li>
              <StudioSleeve artist={record.artist} title={record.title} kind={record.kind} size={SLEEVE} />
              <span>
                <b><bdi>{record.title}</bdi></b>
                <small>{record.kind === 'album' ? words.record : words.topSong}</small>
                <small>{plays(record.plays)}</small>
              </span>
            </li>
          ) : null}
          {song ? (
            <li>
              {song.artist
                ? <StudioSleeve artist={song.artist} title={song.title} kind="track" size={SLEEVE} />
                : <UnknownSleeve title={song.title} />}
              <span>
                <b><bdi>{song.title}</bdi></b>
                <small>{words.song(item.year)}</small>
                {song.artist ? (
                  <button type="button" className="ev-link" onClick={() => openArtist(song.artist as string)}>
                    <bdi>{song.artist}</bdi>
                  </button>
                ) : null}
              </span>
            </li>
          ) : null}
        </ul>
      ) : null}
      {story ? (
        <button type="button" className="ev-button" onClick={() => openArtist(story.name)}>
          {words.openRoom(story.name)}
          <ArrowRight className="nova-mirror-rtl h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </StudioSpread>
  );
}
