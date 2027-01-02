import React, { useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, AreaChart, Area, CartesianGrid } from 'recharts';
import { ArrowUpRight } from 'lucide-react';
import { MusicDnaData } from '../types';
import CountUp from './CountUp';
import ArtistAvatar from './ArtistAvatar';
import ArtistLeaderboard from './ArtistLeaderboard';
import { useApp } from '../context/AppContext';
import { formatNumber, getNightRatio, getPeakHour, getPeakYear, getRecords, getWeekdayNames, normalizeGenre } from '../utils/analytics';
import { buildGenreDistribution, getDatasetCoverage } from '../utils/chartIntegrity';
import SectionNarrative from './SectionNarrative';
import { localizeEraLabel } from '../utils/localeText';
import { localizeGenreName } from '../utils/localizedDatasetText';
import { axisProps, barCursor, ChartCanvas, ChartFrame, ChartGradients, GlassTooltip, gridStroke, CHART_ANIMATION } from './chartKit';
import { localeFor, pickLanguage } from '../utils/i18n';
import { archiveTimeZone, formatArchiveMoment } from '../utils/archiveMoment';
import { playMuseumSound } from '../audio/sonicFeedback';
import { buildArtistStory } from './listener/artistStory';
import DashboardOpening from './listener/DashboardOpening';
import { dashboardHeadlines } from './listener/dashboardHeadlines';
import { formatCount, formatShare } from './listener/listenerCopy';
import Sleeve from './listener/Sleeve';
import SpreadHead from './listener/SpreadHead';
import { StudioRoom } from './studio';
import './listener/dashboardRoom.css';

interface DashboardProps {
  data: MusicDnaData;
}

/** Blue light fading into steel: one record, read groove by groove. */
const grooveColor = (index: number, count: number) =>
  `color-mix(in srgb, var(--c1) ${Math.round(96 - (index / Math.max(1, count - 1)) * 74)}%, color-mix(in srgb, var(--fg) 26%, var(--bg)))`;

export default function Dashboard({ data }: DashboardProps) {
  const { tc, t, lang, setActiveTab, setSelectedArtistName, setTopSubTab } = useApp();
  const reduceMotion = Boolean(useReducedMotion());
  const chartAnimation = reduceMotion
    ? { isAnimationActive: false, animationDuration: 0 as const }
    : { ...CHART_ANIMATION, isAnimationActive: true };
  const [yearMetric, setYearMetric] = useState<'plays' | 'artistas' | 'diversidad'>('plays');
  const metrics = data.core_metrics;
  const topArtistsData = useMemo(() => data.top_artists.slice(0, 10), [data.top_artists]);
  const records = getRecords(data);

  /* ── Advanced KPIs ── */
  const bestYear = getPeakYear(data);
  const avgPerActiveDay = metrics.active_days > 0
    ? Math.round(metrics.total_plays / metrics.active_days)
    : 0;
  const nightRatio = getNightRatio(data);
  const peakHour = getPeakHour(data);

  const locale = localeFor(lang);
  const formatNum = (num: number) => formatNumber(num, locale);
  const stackArchivePulse = formatNum(metrics.total_plays).length >= 9;
  const formatRecordDate = (date?: string) => {
    if (!date) return t.dashboard.notAvailable;
    return new Date(`${date}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const editorialCopy = pickLanguage(lang, {
    en: {
        archiveTitle: 'A life measured in music',
        archiveNote: 'Every play leaves a coordinate in your personal sound map.',
        supportingSignals: 'Supporting signals',
        supportingNote: 'The hours, the days and the habits behind the ranking.',
        yearLeaders: 'The most played artist of each year',
        soFar: '(so far)',
        mostPlayedThen: 'Most played in that session:',
        archiveShare: 'of the complete archive',
        archivePulseAria: (range: string, peak: string) => `Listening intensity by year across ${range}; the highest year is ${peak}.`,
        openArtist: (name: string) => `Open ${name} in Top Artists`,
        rankedArtist: (rank: number, name: string) => `View rank ${rank}: ${name}`,
        topArtistsHeading: (count: number) => count > 0
          ? `Top ${count} All-Time ${count === 1 ? 'Artist' : 'Artists'}`
          : 'Top artists',
        leaderboardSummary: (shown: number, total: number, shownPlays: string, totalPlays: string, share: string) =>
          `Top ${shown} of ${total} · ${shownPlays} / ${totalPlays} listens · ${share}% of the archive`,
        noArtists: 'Your archive does not contain enough artist data to build this ranking yet.',
        groupedGenreFamilies: (count: number) => `${count} smaller classified ${count === 1 ? 'family' : 'families'}`,
        groupedGenreNote: 'Grouped for readability · not unclassified.',
        openGenreBreakdown: 'Explore every genre family',
        openGenreBreakdownAria: (count: number) => `Open the complete ${count}-row genre breakdown`,
        tasteChapter: 'Taste architecture',
        tasteNote: 'The artists and genres that hold the center of gravity.',
        rhythmChapter: 'Time signature',
        rhythmNote: 'When listening becomes ritual across the week and the day.',
        evolutionChapter: 'The long arc',
        evolutionNote: 'How your musical identity accumulated, shifted and expanded.',
        recordsChapter: 'Personal milestones',
        recordsNote: 'The sessions and streaks that pushed beyond the ordinary.',
      },
    es: {
        archiveTitle: 'Una vida medida en música',
        archiveNote: 'Cada reproducción deja una coordenada en tu mapa sonoro personal.',
        supportingSignals: 'Señales de apoyo',
        supportingNote: 'Las horas, los días y las costumbres que hay detrás del ranking.',
        yearLeaders: 'El artista más escuchado de cada año',
        soFar: '(hasta ahora)',
        mostPlayedThen: 'Lo más escuchado en esa sesión:',
        archiveShare: 'del archivo completo',
        archivePulseAria: (range: string, peak: string) => `Intensidad de escucha por año entre ${range}; el año más alto es ${peak}.`,
        openArtist: (name: string) => `Abrir ${name} en Top Artistas`,
        rankedArtist: (rank: number, name: string) => `Ver puesto ${rank}: ${name}`,
        topArtistsHeading: (count: number) => count > 0
          ? `Top ${count} ${count === 1 ? 'Artista Histórico' : 'Artistas Históricos'}`
          : 'Artistas principales',
        leaderboardSummary: (shown: number, total: number, shownPlays: string, totalPlays: string, share: string) =>
          `Top ${shown} de ${total} · ${shownPlays} / ${totalPlays} escuchas · ${share}% del archivo`,
        noArtists: 'Tu archivo todavía no contiene suficientes datos de artistas para construir este ranking.',
        groupedGenreFamilies: (count: number) => `${count} ${count === 1 ? 'familia clasificada más pequeña' : 'familias clasificadas más pequeñas'}`,
        groupedGenreNote: 'Agrupadas para facilitar la lectura · no son contenido sin clasificar.',
        openGenreBreakdown: 'Explorar todas las familias de género',
        openGenreBreakdownAria: (count: number) => `Abrir el desglose completo de ${count} filas de género`,
        tasteChapter: 'Arquitectura del gusto',
        tasteNote: 'Los artistas y géneros que sostienen tu centro de gravedad.',
        rhythmChapter: 'Compás del tiempo',
        rhythmNote: 'Cuándo la escucha se convierte en ritual durante la semana y el día.',
        evolutionChapter: 'El arco completo',
        evolutionNote: 'Cómo tu identidad musical se acumuló, cambió y se expandió.',
        recordsChapter: 'Hitos personales',
        recordsNote: 'Las sesiones y rachas que superaron lo cotidiano.',
      },
    he: {
        archiveTitle: 'חיים שנמדדים במוזיקה',
        archiveNote: 'כל השמעה משאירה נקודה במפה הקולית האישית שלך.',
        supportingSignals: 'מדדים תומכים',
        supportingNote: 'השעות, הימים וההרגלים שמאחורי הדירוג.',
        yearLeaders: 'האמן המושמע ביותר בכל שנה',
        soFar: '(עד כה)',
        mostPlayedThen: 'הכי מושמע באותו סשן:',
        archiveShare: 'מכל הארכיון',
        archivePulseAria: (range: string, peak: string) => `עוצמת ההאזנה בכל שנה לאורך ${range}; שנת השיא היא ${peak}.`,
        openArtist: (name: string) => `פתיחת ${name} בדירוג האמנים`,
        rankedArtist: (rank: number, name: string) => `הצגת מקום ${rank}: ${name}`,
        topArtistsHeading: (count: number) => count > 0
          ? `${count} האמנים המובילים בכל הזמנים`
          : 'האמנים המובילים',
        leaderboardSummary: (shown: number, total: number, shownPlays: string, totalPlays: string, share: string) =>
          `${shown} מתוך ${total} · ${shownPlays} מתוך ${totalPlays} השמעות · ${share}% מהארכיון`,
        noArtists: 'עדיין אין בארכיון מספיק נתוני אמנים כדי לבנות את הדירוג.',
        groupedGenreFamilies: (count: number) => count === 1
          ? 'משפחת ז׳אנר מסווגת קטנה יותר'
          : `${count} משפחות ז׳אנר מסווגות קטנות יותר`,
        groupedGenreNote: 'מקובצות לשיפור הקריאות · אינן תוכן לא מסווג.',
        openGenreBreakdown: 'לכל משפחות הז׳אנר',
        openGenreBreakdownAria: (count: number) => `פתיחת הפירוט המלא של ${count} שורות ז׳אנר`,
        tasteChapter: 'הארכיטקטורה של הטעם',
        tasteNote: 'האמנים והז׳אנרים שמחזיקים את מרכז הכובד שלך.',
        rhythmChapter: 'חתימת הזמן',
        rhythmNote: 'הרגעים שבהם ההאזנה הופכת לטקס לאורך השבוע והיום.',
        evolutionChapter: 'הקשת הארוכה',
        evolutionNote: 'האופן שבו הזהות המוזיקלית שלך הצטברה, השתנתה והתרחבה.',
        recordsChapter: 'שיאים אישיים',
        recordsNote: 'הסשנים והרצפים שחצו את גבולות השגרה.',
      },
  });

  const leaderboardPlays = topArtistsData.reduce((sum, artist) => sum + artist.plays, 0);
  const leaderboardShare = metrics.total_plays > 0
    ? (leaderboardPlays / metrics.total_plays) * 100
    : 0;
  const leaderboardSummary = editorialCopy.leaderboardSummary(
    topArtistsData.length,
    data.top_artists.length,
    formatNum(leaderboardPlays),
    formatNum(metrics.total_plays),
    leaderboardShare.toLocaleString(locale, { maximumFractionDigits: 1 }),
  );
  const eraYears = data.yearly_eras.map(era => era.year).filter(Number.isFinite);
  const yearRange = eraYears.length > 0
    ? `${Math.min(...eraYears)}—${Math.max(...eraYears)}`
    : t.dashboard.notAvailable;
  const coverage = useMemo(() => getDatasetCoverage(data), [data]);

  const headlines = dashboardHeadlines(lang);

  const supportingKpis = [
    {
      label: t.dashboard.kpiHoursListened,
      val: metrics.listening_hours,
      decimals: 1,
      sub: t.dashboard.kpiHoursListenedSub(formatNum(metrics.listening_days)),
    },
    {
      label: t.dashboard.kpiUniqueArtists,
      val: metrics.unique_artists,
      decimals: 0,
      sub: t.dashboard.kpiUniqueArtistsSub,
    },
    {
      label: t.dashboard.kpiActiveDays,
      val: metrics.active_days,
      decimals: 0,
      sub: t.dashboard.kpiActiveDaysSub,
    },
  ];

  const advancedKpis = [
    {
      label: t.dashboard.kpiBestYear,
      value: String(bestYear?.year ?? '—'),
      sub: `${formatNum(bestYear?.plays ?? 0)} ${t.dashboard.playsLegend.toLowerCase()} · ${bestYear ? localizeEraLabel(bestYear.era_label, lang) : ''}`,
    },
    {
      label: t.dashboard.kpiAvgPerDay,
      value: formatNum(avgPerActiveDay),
      sub: t.dashboard.kpiAvgPerDaySub(formatNum(metrics.active_days)),
    },
    {
      label: t.dashboard.kpiNightListening,
      value: `${nightRatio}%`,
      sub: t.dashboard.kpiNightListeningSub,
    },
    {
      label: t.dashboard.kpiPeakHour,
      value: peakHour,
      sub: t.dashboard.kpiPeakHourSub,
    },
  ];

  // The archive stores who was playing for its longest sessions, so a record
  // can name the song behind it. A streak or a day has no single song.
  const sessionStarting = (start?: string) => data.sessions.find(session => session.start === start);
  const recordCards = [
    {
      label: t.dashboard.recordLongestStreak,
      val: records.longest_streak_days,
      unit: records.longest_streak_start
        ? t.dashboard.recordStreakUnit(formatRecordDate(records.longest_streak_start), formatRecordDate(records.longest_streak_end))
        : t.dashboard.recordStreakUnitFallback,
      session: undefined,
    },
    {
      label: t.dashboard.recordMaxDay,
      val: records.max_day_plays,
      unit: t.dashboard.recordMaxDayUnit(formatRecordDate(records.max_day_date)),
      session: undefined,
    },
    {
      label: t.dashboard.recordLongestSession,
      val: Math.round(records.longest_session_minutes),
      unit: t.dashboard.recordSessionUnit(records.longest_session_tracks),
      session: sessionStarting(records.longest_session_start),
    },
    {
      label: t.dashboard.recordBestSession,
      val: records.best_session_tracks,
      unit: t.dashboard.recordBestSessionUnit((records.best_session_start && formatArchiveMoment(records.best_session_start, locale, { month: 'short', year: 'numeric' }, archiveTimeZone(data))) || t.dashboard.recordUnknownDate),
      session: sessionStarting(records.best_session_start),
    },
  ];

  /* ── Whole-archive genre distribution with an explicit Other bucket ── */
  const genreDistribution = useMemo(
    () => buildGenreDistribution(data.top_genres, metrics.total_plays, 8),
    [data.top_genres, metrics.total_plays],
  );
  const groupedGenreLabel = editorialCopy.groupedGenreFamilies(genreDistribution.groupedFamilyCount);
  const completeGenreRowCount = data.top_genres.filter(genre => genre.plays > 0).length;
  const richGenreData = useMemo(
    () => genreDistribution.rows.map(genre => ({
      ...genre,
      leader: genre.kind === 'family'
        ? data.top_artists.find(artist => normalizeGenre(artist.genre) === genre.name)?.name
        : undefined,
      name: genre.kind === 'grouped'
        ? groupedGenreLabel
        : localizeGenreName(genre.name, lang),
    })),
    [data.top_artists, genreDistribution.rows, groupedGenreLabel, lang],
  );
  const unclassifiedPlays = data.top_genres.find(genre => genre.name === 'Unclassified')?.plays ?? 0;

  // Flatten the heatmap matrix into hours/weekdays for the GitHub-style grid
  const weekdays = getWeekdayNames(locale);
  const hours = Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, '0')}:00`);

  // Find the heatmap maximum to normalize the colors
  let maxHeatmapValue = 1;
  for (let h = 0; h < 24; h++) {
    for (let w = 0; w < 7; w++) {
      if (data.heatmap[h][w] > maxHeatmapValue) {
        maxHeatmapValue = data.heatmap[h][w];
      }
    }
  }

  // Yearly plays data for area chart
  const yearlyData = data.yearly_eras.map(e => ({
    year: String(e.year),
    plays: e.plays,
    artistas: e.unique_artists,
    diversidad: Math.round(e.diversity_index),
  }));
  const yearMetricConfig = {
    plays: { label: t.dashboard.playsLegend, color: tc.c1, unit: pickLanguage(lang, { en: 'counted listens', es: 'escuchas contadas', he: 'השמעות שנספרו' }) },
    artistas: { label: t.dashboard.uniqueArtistsLegend, color: tc.c3, unit: pickLanguage(lang, { en: 'distinct artist names', es: 'nombres de artista distintos', he: 'שמות אמנים מובחנים' }) },
    diversidad: { label: pickLanguage(lang, { en: 'Diversity', es: 'Diversidad', he: 'גיוון' }), color: tc.c4, unit: '%' },
  } as const;
  const activeYearMetric = yearMetricConfig[yearMetric];
  const peakYearMetric = yearlyData.reduce((best, row) =>
    row[yearMetric] > best[yearMetric] ? row : best,
  yearlyData[0] ?? { year: '—', plays: 0, artistas: 0, diversidad: 0 });
  const maxYearlyPlays = Math.max(...yearlyData.map(year => year.plays), 1);

  const yearLeaders = useMemo(
    () => data.yearly_eras.map(era => ({
      year: era.year,
      artist: era.top_artist,
      record: buildArtistStory(data, era.top_artist)?.record?.title ?? era.top_artist,
    })),
    [data],
  );

  // Prepare hourly data for bar chart
  const hourlyData = data.heatmap.map((dayData, hour) => {
    const totalHourPlays = dayData.reduce((a, b) => a + b, 0);
    return {
      hour: `${hour.toString().padStart(2, '0')}:00`,
      plays: totalHourPlays
    };
  });
  const maxHourlyPlays = Math.max(...hourlyData.map(h => h.plays), 0);

  const openArtist = (name: string) => {
    playMuseumSound('open');
    setSelectedArtistName(name);
    setTopSubTab('artists');
    setActiveTab('top');
  };

  const openGenreBreakdown = () => {
    playMuseumSound('open');
    setTopSubTab('genres');
    setActiveTab('top');
  };

  return (
    <StudioRoom data-testid="dashboard-layout" className="lst min-w-0 overflow-x-clip">
      {/* 1. The person, then the size of the archive. */}
      <section aria-labelledby="dashboard-protagonist-heading" className="lst-spread">
        <div className="lst-span-12">
          <DashboardOpening
            data={data}
            lang={lang}
            titleId="dashboard-protagonist-heading"
            title={editorialCopy.archiveTitle}
            note={editorialCopy.archiveNote}
            openArtistLabel={editorialCopy.openArtist}
            onOpenArtist={openArtist}
          />
        </div>

        <div
          data-testid="dashboard-total-pulse"
          className={`lst-total lst-span-12 mt-8 grid gap-5 sm:gap-8 ${stackArchivePulse ? 'grid-cols-1' : 'grid-cols-1 min-[380px]:grid-cols-[minmax(0,1fr)_minmax(6.5rem,0.42fr)]'}`}
        >
          <div className="min-w-0">
            <p className="studio-body">{t.dashboard.kpiTotalPlays}</p>
            <p className="lst-number mt-3">
              <CountUp target={metrics.total_plays} duration={reduceMotion ? 0.001 : 1.9} />
            </p>
            <p className="lst-small mt-4">{t.dashboard.kpiTotalPlaysSub}</p>
          </div>
          <div
            role="img"
            aria-label={editorialCopy.archivePulseAria(yearRange, String(bestYear?.year ?? '—'))}
            className="min-w-0"
          >
            <div aria-hidden="true" className="lst-pulse nova-data-ltr" dir="ltr">
              {yearlyData.map(year => (
                <span
                  key={year.year}
                  data-peak={year.year === String(bestYear?.year ?? '')}
                  title={`${year.year}: ${formatNum(year.plays)} ${t.dashboard.playsLegend.toLowerCase()}`}
                  style={{ height: `${Math.max(6, (year.plays / maxYearlyPlays) * 100)}%` }}
                />
              ))}
            </div>
            <p aria-hidden="true" className="lst-small nova-data-ltr mt-2 flex justify-between gap-2 tabular-nums" dir="ltr">
              <span>{yearlyData[0]?.year}</span>
              <span>{yearlyData.at(-1)?.year}</span>
            </p>
          </div>
        </div>
      </section>

      <SectionNarrative content={t.deepNarratives.dashboard} accent="c1" />

      {/* 2. Who and what: the ranking and the genres they belong to. */}
      <section aria-labelledby="dashboard-taste-heading" className="lst-spread">
        <SpreadHead
          className="lst-span-12"
          headline={headlines.taste(topArtistsData.length, metrics.total_plays > 0 ? leaderboardPlays / metrics.total_plays : 0)}
          title={editorialCopy.tasteChapter}
          titleId="dashboard-taste-heading"
          note={editorialCopy.tasteNote}
        />
        <div className="lst-span-7 min-w-0">
          <h3 className="lst-name mb-3 text-xl">{editorialCopy.topArtistsHeading(topArtistsData.length)}</h3>
          <ArtistLeaderboard
            artists={topArtistsData}
            totalArchivePlays={metrics.total_plays}
            locale={locale}
            summary={leaderboardSummary}
            copy={{
              listLabel: editorialCopy.topArtistsHeading(topArtistsData.length),
              empty: editorialCopy.noArtists,
              plays: t.dashboard.playsLegend.toLowerCase(),
              archiveShare: editorialCopy.archiveShare,
              openArtist: editorialCopy.rankedArtist,
            }}
            accentColor={tc.c1}
            onArtistOpen={openArtist}
          />
        </div>

        <div className="lst-span-5 min-w-0">
          <h3 className="lst-name mb-3 text-xl">{t.dashboard.genreDnaTitle}</h3>
          <p className="lst-small">
            {pickLanguage(lang, { en: 'Whole archive', es: 'Archivo completo', he: 'כל הארכיון' })}, {formatCount(genreDistribution.totalPlays, lang)} {pickLanguage(lang, { en: 'counted listens', es: 'escuchas contadas', he: 'השמעות שנספרו' })}
          </p>
          <div className="lst-genre-record mt-4 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart accessibilityLayer>
                <Pie data={richGenreData} cx="50%" cy="50%" innerRadius={66} outerRadius={104} paddingAngle={1.4} cornerRadius={2} dataKey="plays" nameKey="name" {...chartAnimation}>
                  {richGenreData.map((genre, index) => (
                    <Cell key={`${genre.kind}-${genre.name}`} fill={grooveColor(index, richGenreData.length)} stroke="none" />
                  ))}
                </Pie>
                <Tooltip content={<GlassTooltip accent={tc.c1} unit={t.dashboard.playsLegend.toLowerCase()} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div data-testid="dashboard-genre-legend" className="mt-5 grid gap-1">
            {richGenreData.map((genre, index) => (
              <div
                key={`${genre.kind}-${genre.name}`}
                data-testid={genre.kind === 'grouped' ? 'dashboard-grouped-genres' : undefined}
                data-genre-kind={genre.kind}
                className="grid min-h-11 grid-cols-[0.75rem_minmax(0,1fr)_auto_2rem] items-center gap-3 text-sm"
              >
                <span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ backgroundColor: grooveColor(index, richGenreData.length) }} />
                <span className="min-w-0 break-words leading-snug">
                  <bdi dir="auto" className="font-semibold">{genre.name}</bdi>
                  {genre.leader && <span className="lst-small block"><bdi dir="auto">{genre.leader}</bdi></span>}
                </span>
                <span className="shrink-0 text-end leading-snug tabular-nums">
                  {formatShare(genre.share / 100, lang, 1)}
                  <span className="lst-small block">{formatCount(genre.plays, lang)}</span>
                </span>
                {genre.leader ? <ArtistAvatar name={genre.leader} size={32} tooltip={false} decorative /> : <span />}
              </div>
            ))}
          </div>
          {genreDistribution.groupedFamilyCount > 0 && (
            <p data-testid="dashboard-grouped-genres-note" className="lst-small mt-3">
              {editorialCopy.groupedGenreNote}
            </p>
          )}
          <div className="mt-5 grid gap-3">
            <button
              type="button"
              data-testid="dashboard-open-genre-breakdown"
              onClick={openGenreBreakdown}
              aria-label={editorialCopy.openGenreBreakdownAria(completeGenreRowCount)}
              className="lst-button min-h-11 w-full !justify-between"
            >
              <span>{editorialCopy.openGenreBreakdown}</span>
              <ArrowUpRight className="nova-mirror-rtl h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            {unclassifiedPlays > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('quality')}
                className="lst-button lst-button--quiet min-h-11 w-full !justify-between"
                aria-label={pickLanguage(lang, {
                  en: `Open Genre Lab to classify ${unclassifiedPlays.toLocaleString(locale)} listens`,
                  es: `Abrir el Laboratorio de géneros para clasificar ${unclassifiedPlays.toLocaleString(locale)} escuchas`,
                  he: `פתיחת מעבדת הז׳אנרים לסיווג ${unclassifiedPlays.toLocaleString(locale)} השמעות`,
                })}
              >
                <span className="min-w-0">
                  {pickLanguage(lang, { en: 'Classify the unknown', es: 'Clasificar lo desconocido', he: 'סיווג הלא־מסווג' })}
                  <span className="lst-small block font-normal">
                    {formatCount(unclassifiedPlays, lang)} {pickLanguage(lang, { en: 'listens need a genre', es: 'escuchas necesitan género', he: 'השמעות זקוקות לז׳אנר' })}
                  </span>
                </span>
                <ArrowUpRight className="nova-mirror-rtl h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 3. How much of a life this is. */}
      <section aria-labelledby="dashboard-supporting-signals" className="lst-spread">
        <SpreadHead
          className="lst-span-12"
          headline={headlines.presence(metrics.listening_hours, metrics.active_days)}
          title={editorialCopy.supportingSignals}
          titleId="dashboard-supporting-signals"
          note={editorialCopy.supportingNote}
        />
        <div data-testid="dashboard-supporting-grid" className="lst-span-12 grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 sm:gap-x-8">
          {supportingKpis.map(({ label, val, decimals, sub }, index) => (
            <div key={label} className={`lst-figure ${index === 0 ? 'col-span-2 sm:col-span-1' : ''}`}>
              <p className="lst-small">{label}</p>
              <p className="lst-figure__value">
                <CountUp target={val} duration={reduceMotion ? 0.001 : 1.8} decimals={decimals} />
              </p>
              <p className="lst-small lst-figure__sub">{sub}</p>
            </div>
          ))}
        </div>
        <div data-testid="dashboard-advanced-grid" className="lst-span-12 grid grid-cols-1 gap-x-5 gap-y-7 min-[380px]:grid-cols-2 sm:gap-x-8 lg:grid-cols-4">
          {advancedKpis.map(({ label, value, sub }) => (
            <div key={label} className="lst-figure">
              <p className="lst-small">{label}</p>
              <p className="lst-figure__value lst-figure__value--small">{value}</p>
              <p className="lst-small lst-figure__sub">{sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. The week and the day. */}
      <section aria-labelledby="dashboard-rhythm-heading" className="lst-spread">
        <SpreadHead
          className="lst-span-12"
          headline={headlines.rhythm(peakHour, maxHourlyPlays > 0)}
          title={editorialCopy.rhythmChapter}
          titleId="dashboard-rhythm-heading"
          note={editorialCopy.rhythmNote}
        />
        <div className="studio-panel lst-span-8">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h3 className="lst-name min-w-0 text-lg">{t.dashboard.heatmapTitle}</h3>
            <div className="lst-small flex flex-wrap items-center gap-2">
              <span>{t.dashboard.heatmapLess}</span>
              <div className="flex gap-1" aria-hidden="true">
                {[0.08, 0.2, 0.4, 0.7, 1].map(o => (
                  <div key={o} className="h-3 w-3 rounded-sm" style={{ backgroundColor: tc.c1, opacity: o }} />
                ))}
              </div>
              <span>{t.dashboard.heatmapMore}</span>
            </div>
          </div>
          <div
            data-testid="dashboard-mobile-heatmap"
            className="nova-data-ltr min-w-0 sm:hidden"
            dir="ltr"
            role="img"
            aria-label={t.dashboard.heatmapTitle}
          >
            <div aria-hidden="true" className="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] gap-x-2 gap-y-1.5">
              <span />
              <div className="lst-small grid grid-cols-4 tabular-nums">
                {[0, 6, 12, 18].map(hour => (
                  <span key={hour} className="text-start">{String(hour).padStart(2, '0')}</span>
                ))}
              </div>
              {weekdays.map((day, weekdayIndex) => (
                <React.Fragment key={day}>
                  <span className="self-center truncate text-end text-xs text-[var(--lst-ink-soft)]">
                    <bdi dir="auto">{day.slice(0, 2)}</bdi>
                  </span>
                  <div className="grid min-w-0 grid-cols-[repeat(24,minmax(0,1fr))] gap-px">
                    {Array.from({ length: 24 }, (_, hourIndex) => {
                      const val = data.heatmap[hourIndex][weekdayIndex];
                      return (
                        <span
                          key={`${hourIndex}-${weekdayIndex}`}
                          className="h-5 min-w-0 rounded-[2px]"
                          style={{
                            backgroundColor: tc.c1,
                            opacity: val === 0 ? 0.04 : 0.08 + (val / maxHeatmapValue) * 0.92,
                          }}
                          title={`${day}, ${hours[hourIndex]}: ${formatNum(val)} ${t.dashboard.playsLegend.toLowerCase()}`}
                        />
                      );
                    })}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div data-testid="dashboard-desktop-heatmap" className="nova-data-ltr hidden w-full overflow-x-auto pb-2 sm:block" dir="ltr">
            <div className="grid min-w-[36rem] grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
              <span />
              <div className="lst-small grid grid-cols-8 tabular-nums">
                {hours.filter((_, index) => index % 3 === 0).map(hour => <span key={hour}>{hour.slice(0, 2)}</span>)}
              </div>
              {weekdays.map((day, w) => (
                <React.Fragment key={day}>
                  <span className="lst-small self-center text-end"><bdi dir="auto">{day}</bdi></span>
                  <div className="grid grid-cols-[repeat(24,minmax(0,1fr))] gap-1">
                    {Array.from({ length: 24 }, (_, h) => {
                      const val = data.heatmap[h][w];
                      return (
                        <div
                          key={`${h}-${w}`}
                          className="h-7 rounded-[3px]"
                          style={{ backgroundColor: tc.c1, opacity: val === 0 ? 0.04 : 0.05 + (val / maxHeatmapValue) * 0.95 }}
                          title={`${day}, ${hours[h]}: ${formatNum(val)} ${t.dashboard.playsLegend.toLowerCase()}`}
                        />
                      );
                    })}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
          <p className="lst-small mt-4">{t.dashboard.heatmapFooter}</p>
        </div>

        <div className="lst-span-4 min-w-0">
          <h3 className="lst-name mb-5 text-lg">{t.dashboard.hourlyRhythmTitle}</h3>
          <div className="h-64 w-full lg:h-72">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart accessibilityLayer data={hourlyData} margin={{ left: 0, right: 0, top: 0, bottom: 0 }}>
                <ChartGradients specs={[
                  { id: 'hourlyGrad', color: tc.c4, from: 0.6, to: 0.16 },
                  { id: 'hourlyPeak', color: tc.c1, from: 1, to: 0.5 },
                ]} />
                <XAxis dataKey="hour" interval={5} minTickGap={18} tickFormatter={(value: string) => value.slice(0, 2)} {...axisProps(tc.mode)} />
                <YAxis width={42} {...axisProps(tc.mode)} />
                <Tooltip cursor={barCursor(tc.c4)} content={<GlassTooltip accent={tc.c4} />} />
                <Bar dataKey="plays" name={t.dashboard.playsLegend} radius={[3, 3, 0, 0]} {...chartAnimation}>
                  {hourlyData.map(entry => (
                    <Cell
                      key={entry.hour}
                      fill={entry.plays === maxHourlyPlays && entry.plays > 0 ? 'url(#hourlyPeak)' : 'url(#hourlyGrad)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 5. Every year, and the record of whoever led it. */}
      <section aria-labelledby="dashboard-evolution-heading" className="lst-spread">
        <SpreadHead
          className="lst-span-12"
          headline={headlines.arc(bestYear?.year, bestYear?.plays ?? 0)}
          title={editorialCopy.evolutionChapter}
          titleId="dashboard-evolution-heading"
          note={editorialCopy.evolutionNote}
        />
        <ol className="lst-years lst-span-12" aria-label={editorialCopy.yearLeaders}>
          {yearLeaders.map(({ year, artist, record }) => (
            <li key={year}>
              <Sleeve artist={artist} title={record} pixels={200} decorative />
              <span>
                <span className="lst-years__year">
                  {year}{coverage.isPartialYear && year === coverage.maxYear ? ` ${editorialCopy.soFar}` : ''}
                </span>
                <bdi dir="auto" className="lst-years__who block font-semibold">{artist}</bdi>
                <span className="lst-small block">
                  {formatNum(yearlyData.find(row => Number(row.year) === year)?.[yearMetric] ?? 0)}{yearMetric === 'diversidad' ? '%' : ''} {activeYearMetric.label.toLowerCase()}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <div className="lst-span-12 min-w-0">
          <ChartFrame
            title={t.dashboard.evolutionTitle}
            subtitle={`${activeYearMetric.label} · ${activeYearMetric.unit}${coverage.maxDate ? ` · ${pickLanguage(lang, { en: 'observed through', es: 'observado hasta', he: 'נצפה עד' })} ${coverage.maxDate}` : ''}`}
            summary={pickLanguage(lang, {
              en: `${peakYearMetric.year} is the highest point for ${activeYearMetric.label.toLowerCase()}: ${formatNum(peakYearMetric[yearMetric])}${yearMetric === 'diversidad' ? '%' : ''}. Each metric uses its own honest scale.`,
              es: `${peakYearMetric.year} es el punto más alto de ${activeYearMetric.label.toLowerCase()}: ${formatNum(peakYearMetric[yearMetric])}${yearMetric === 'diversidad' ? '%' : ''}. Cada métrica usa su propia escala.`,
              he: `${peakYearMetric.year} היא נקודת השיא של ${activeYearMetric.label}: ${formatNum(peakYearMetric[yearMetric])}${yearMetric === 'diversidad' ? '%' : ''}. לכל מדד מוצג קנה מידה עצמאי ואמין.`,
            })}
            status={coverage.isPartialYear ? ['exact', 'ytd'] : 'exact'}
            tableRows={yearlyData.map((row) => ({
              year: coverage.isPartialYear && Number(row.year) === coverage.maxYear ? `${row.year} YTD` : row.year,
              metric: activeYearMetric.label,
              value: row[yearMetric],
            }))}
            fileName={`nova-dashboard-${yearMetric}.csv`}
          >
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={pickLanguage(lang, { en: 'Yearly metric', es: 'Métrica anual', he: 'מדד שנתי' })}>
              {(Object.keys(yearMetricConfig) as Array<keyof typeof yearMetricConfig>).map((metric) => (
                <button
                  key={metric}
                  type="button"
                  aria-pressed={yearMetric === metric}
                  onClick={() => setYearMetric(metric)}
                  className={`lst-button min-h-11 ${yearMetric === metric ? '' : 'lst-button--quiet'}`}
                >
                  {yearMetricConfig[metric].label}
                </button>
              ))}
            </div>
            <ChartCanvas className="h-60 w-full sm:h-72">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart accessibilityLayer data={yearlyData} margin={{ left: -8, right: 8, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`dash-year-${yearMetric}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={activeYearMetric.color} stopOpacity={0.4} />
                      <stop offset="95%" stopColor={activeYearMetric.color} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke={gridStroke(activeYearMetric.color, tc.mode)} />
                  <XAxis dataKey="year" interval="preserveStartEnd" minTickGap={24} {...axisProps(tc.mode)} />
                  <YAxis
                    width={52}
                    {...axisProps(tc.mode)}
                    domain={yearMetric === 'diversidad' ? [0, 100] : [0, 'auto']}
                    tickFormatter={(value) => yearMetric === 'diversidad' ? `${value}%` : formatNum(Number(value))}
                  />
                  <Tooltip content={<GlassTooltip accent={activeYearMetric.color} />} />
                  <Area
                    {...chartAnimation}
                    type="monotone"
                    dataKey={yearMetric}
                    name={activeYearMetric.label}
                    stroke={activeYearMetric.color}
                    strokeWidth={2.5}
                    fill={`url(#dash-year-${yearMetric})`}
                    dot={{ fill: activeYearMetric.color, r: 4, strokeWidth: 0 }}
                    activeDot={{ r: 7, stroke: 'var(--fg)', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCanvas>
          </ChartFrame>
        </div>
      </section>

      {/* 6. The days that went furthest. */}
      <section aria-labelledby="dashboard-records-heading" className="lst-spread">
        <SpreadHead
          className="lst-span-12"
          headline={headlines.records(records.max_day_plays, records.max_day_date)}
          title={editorialCopy.recordsChapter}
          titleId="dashboard-records-heading"
          note={editorialCopy.recordsNote}
        />
        <div className="lst-span-12">
          <h3 className="lst-name mb-5 text-lg">{t.dashboard.personalRecords}</h3>
          <div data-testid="dashboard-record-grid" className="grid grid-cols-1 gap-x-5 gap-y-8 min-[380px]:grid-cols-2 sm:gap-x-8 lg:grid-cols-4">
            {recordCards.map(({ label, val, unit, session }) => (
              <div key={label} className="lst-record-row">
                <div>
                  <p className="lst-small">{label}</p>
                  <p className="lst-figure__value">
                    <CountUp target={Number(val)} duration={reduceMotion ? 0.001 : 1.4} />
                  </p>
                  <p className="lst-small lst-figure__sub">{unit}</p>
                </div>
                {session && (
                  <div className="lst-record-row__who">
                    <Sleeve artist={session.top_artist} title={session.top_track} kind="track" pixels={64} decorative />
                    <p className="lst-small">
                      {editorialCopy.mostPlayedThen}{' '}
                      <bdi dir="auto" className="block font-semibold text-[var(--lst-ink)]">{session.top_artist}</bdi>
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </StudioRoom>
  );
}
