import React, { useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import type { MusicDnaData } from '../types';
import { useApp } from '../context/AppContext';
import { getPeakYear } from '../utils/analytics';
import { buildGenreDistribution, getDatasetCoverage } from '../utils/chartIntegrity';
import { localizeDaypart } from '../utils/localeText';
import { localizeGenreName } from '../utils/localizedDatasetText';
import DailyHeatmap from './DailyHeatmap';
import SectionNarrative from './SectionNarrative';
import YearlyErasTable from './YearlyErasTable';
import ChosenYear from './evidence/statsChosenYear';
import {
  dayHeadline,
  encoreSentence,
  genresHeadline,
  leadersHeadline,
  monthsHeadline,
  peaksHeadline,
  pickedSentence,
  repeatHeadline,
  shelfCaption,
  shelfHeadline,
  silentMonths,
  statsWords,
  weekHeadline,
  weekSentence,
} from './evidence/statsCopy';
import GenreMap from './evidence/statsGenreMap';
import { readGenreLeaders } from './evidence/statsGenres';
import MonthDiscs, { DiscLegend } from './evidence/statsMonthDiscs';
import { buildMonthGrid, peakYearOf, readBusiestDay, readWeek } from './evidence/statsMonths';
import { buildYearShelf, orderedEras, readEncore, readLeadership } from './evidence/statsShelf';
import YearShelfFigure from './evidence/statsShelfFigure';
import WeekDesk from './evidence/statsWeekDesk';
import YearMetricChart from './evidence/statsYearMetric';
import { formatCount } from './evidence/stories';
import { StudioNumber, StudioRoom, StudioSleeve, StudioSpread } from './studio';
import './evidence/stats.css';

interface StatsDeepDiveProps { data: MusicDnaData; }

/** Takes the visitor to a spread further down, without a ride in a still museum. */
function goTo(target: HTMLElement | null) {
  if (!target) return;
  const still = target.closest<HTMLElement>('[data-motion]')?.dataset.motion === 'static'
    || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView?.({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  target.focus({ preventScroll: true });
}

/**
 * Statistics of the archive, told from its years: a shelf where each one is a
 * pile of records, and then months, genres, weekdays and days, every picture
 * under one sentence computed from the same numbers it draws.
 */
export default function StatsDeepDive({ data }: StatsDeepDiveProps) {
  const { lang, t } = useApp();
  const words = statsWords(lang);
  const fmt = (value: number) => formatCount(value, lang);
  const loudestYear = useMemo(() => getPeakYear(data)?.year, [data]);
  // A choice belongs to the archive it was made in: with another loudest year
  // the room opens on that one again.
  const [choice, setChoice] = useState<{ year: number; loudestYear: number | undefined } | null>(null);
  const selectedYear = choice && choice.loudestYear === loudestYear ? choice.year : loudestYear;
  const setSelectedYear = (year: number) => setChoice({ year, loudestYear });
  const chosenRef = useRef<HTMLDivElement>(null);

  const coverage = useMemo(() => getDatasetCoverage(data), [data]);
  const shelf = useMemo(
    () => buildYearShelf(data, coverage.isPartialYear ? coverage.maxYear : null),
    [coverage, data],
  );
  const grid = useMemo(() => buildMonthGrid(data), [data]);
  const week = useMemo(() => readWeek(data.heatmap), [data.heatmap]);
  const distribution = useMemo(
    () => buildGenreDistribution(data.top_genres, data.core_metrics.total_plays, 20),
    [data.core_metrics.total_plays, data.top_genres],
  );
  const leaders = useMemo(() => readGenreLeaders(data, distribution.rows), [data, distribution.rows]);

  const picked = shelf.years.find(item => item.year === selectedYear) ?? shelf.loudest ?? shelf.years.at(-1) ?? null;
  const pickedRow = grid.rows.find(row => row.year === picked?.year);
  const firstYear = shelf.years[0]?.year;
  const lastYear = shelf.years.at(-1)?.year;
  const span = firstYear === lastYear ? String(firstYear) : `${firstYear}\u2013${lastYear}`;
  const family = distribution.rows.find(row => row.kind === 'family');
  const encore = useMemo(() => readEncore(data), [data]);

  const eras = useMemo(() => orderedEras(data), [data]);
  // The table prints the daypart as it comes, so it gets it in the reader's language.
  const tableEras = useMemo(
    () => eras.map(era => ({ ...era, dominant_daypart: localizeDaypart(era.dominant_daypart, lang) })),
    [eras, lang],
  );

  /* ── Whole-archive figures ── */
  const { total_plays: totalPlays, unique_artists: uniqueArtists, unique_tracks: uniqueTracks, active_days: activeDays } = data.core_metrics;
  const counted = totalPlays > 0;
  const figures = [
    {
      label: t.statsDeepDive.kpiConsistency,
      value: counted && eras.length ? `${Math.round(Math.min(100, (activeDays / (eras.length * 365)) * 100))}%` : null,
      note: t.statsDeepDive.kpiConsistencyDesc,
    },
    {
      label: t.statsDeepDive.kpiExploration,
      value: counted ? `${Math.round((uniqueArtists / totalPlays) * 1000)}/1k` : null,
      note: t.statsDeepDive.kpiExplorationDesc,
    },
    {
      label: t.statsDeepDive.kpiObsession,
      value: counted ? `${Math.round(Math.max(0, (1 - uniqueTracks / totalPlays) * 100))}%` : null,
      note: t.statsDeepDive.kpiObsessionDesc,
    },
    {
      label: t.statsDeepDive.kpiPeakYear,
      value: shelf.loudest ? String(shelf.loudest.year) : null,
      note: shelf.loudest ? t.statsDeepDive.kpiPeakYearDesc(fmt(shelf.loudest.plays)) : '',
    },
  ];

  return (
    <StudioRoom className="ev-room stats-room">
      <StudioSpread headline={shelfHeadline(shelf, lang)}>
        {picked ? (
          <div className="stats-opening" data-few={shelf.years.length <= 5}>
            <YearShelfFigure shelf={shelf} selectedYear={picked.year} onSelectYear={setSelectedYear} />
            <div className="stats-picked">
              <StudioNumber value={picked.plays} label={words.playsIn(picked.year)} unavailable="—" />
              <div className="stats-picked__words">
                <p className="studio-body" aria-live="polite">
                  {pickedSentence(shelf, picked, coverage.maxDate, lang)}
                </p>
                <button type="button" className="ev-button" onClick={() => goTo(chosenRef.current)}>
                  {words.goToMonths(picked.year)}
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="ev-note">{shelfCaption(shelf, lang)}</p>
            </div>
          </div>
        ) : (
          <p className="studio-body">{words.empty}</p>
        )}
      </StudioSpread>

      <SectionNarrative content={t.deepNarratives.statsdeep} accent="c1" />

      {picked && pickedRow ? (
        <>
          <StudioSpread
            className="ev-quiet"
            mediaSide="start"
            headline={monthsHeadline(grid, lang)}
            media={(
              <MonthDiscs
                grid={grid}
                years={shelf.years}
                label={`${t.statsDeepDive.heatmapTitle.replace(/\d+/, String(shelf.years.length))} (${span})`}
                selectedYear={picked.year}
                onSelectYear={setSelectedYear}
              />
            )}
          >
            <p className="studio-body">{words.discs}</p>
            {grid.estimated ? <span className="stats-tag">{t.statsDeepDive.estimatedMonths}</span> : null}
            <DiscLegend />
            <p className="ev-note">{[silentMonths(grid, lang), `${t.statsDeepDive.clickYearHint}.`].filter(Boolean).join(' ')}</p>
          </StudioSpread>

          <div ref={chosenRef} tabIndex={-1} className="stats-chosen">
            <ChosenYear
              data={data}
              item={picked}
              row={pickedRow}
              years={shelf.years}
              estimated={grid.estimated}
              archiveEnd={coverage.maxDate}
              onSelectYear={setSelectedYear}
            />
          </div>
        </>
      ) : null}

      {distribution.rows.length ? (
        <StudioSpread
          className="ev-quiet stats-wide"
          headline={genresHeadline(
            family ? localizeGenreName(family.name, lang) : null,
            family?.plays ?? 0,
            family ? leaders.get(family.name) ?? null : null,
            lang,
          )}
        >
          {family
            ? <GenreMap data={data} distribution={distribution} leaders={leaders} />
            : <p className="studio-body">{words.noGenres(fmt(distribution.totalPlays))}</p>}
        </StudioSpread>
      ) : null}

      {week.top !== null ? (
        <StudioSpread
          className="ev-quiet"
          mediaSide="start"
          headline={weekHeadline(week, lang)}
          media={<div className="studio-panel stats-desk-panel"><WeekDesk week={week} /></div>}
        >
          {week.low !== null ? <p className="studio-body">{weekSentence(week, lang)}</p> : null}
        </StudioSpread>
      ) : null}

      {shelf.years.length ? (
        <StudioSpread
          className="ev-quiet stats-wide"
          headline={peaksHeadline({
            plays: peakYearOf(eras, 'plays')?.year ?? null,
            artists: peakYearOf(eras, 'artistas')?.year ?? null,
            variety: peakYearOf(eras, 'diversidad')?.year ?? null,
          }, lang)}
        >
          <YearMetricChart eras={eras} years={shelf.years} coverage={coverage} />
        </StudioSpread>
      ) : null}

      {shelf.years.length ? (
        <StudioSpread className="ev-quiet stats-wide" headline={dayHeadline(readBusiestDay(data), lang)}>
          <div className="stats-borrowed stats-borrowed--days"><DailyHeatmap data={data} /></div>
        </StudioSpread>
      ) : null}

      {shelf.years.length ? (
        <StudioSpread className="ev-quiet stats-wide" headline={leadersHeadline(readLeadership(shelf.years), lang)}>
          <div className="stats-borrowed">
            <YearlyErasTable eras={tableEras} selectedYear={picked?.year} onSelectYear={setSelectedYear} />
          </div>
        </StudioSpread>
      ) : null}

      <StudioSpread className="ev-quiet stats-wide" headline={repeatHeadline(totalPlays, uniqueTracks, lang)}>
        {encore ? (
          <div className="stats-encore">
            <StudioSleeve artist={encore.artist} title={encore.title} kind="track" size={128} />
            <p className="studio-body">{encoreSentence(encore, lang)}</p>
          </div>
        ) : null}
        <dl className="ev-figures">
          {figures.map(item => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd className="ev-figures__value"><span className="nova-number-ltr">{item.value ?? '—'}</span></dd>
              <dd className="ev-figures__note">{item.note}</dd>
            </div>
          ))}
        </dl>
      </StudioSpread>
    </StudioRoom>
  );
}
