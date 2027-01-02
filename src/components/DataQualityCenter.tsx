import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import type {
  ArtistGenreCatalogEntry,
  GenreAssignment,
  MusicDnaData,
  PlaySource,
} from '../types';
import { deriveSourceSummary, getNightRatio, getPeakYear } from '../utils/analytics';
import { useApp } from '../context/AppContext';
import { useExperienceDepth } from '../context/ExperienceContext';
import { getArtistPrimaryImageCandidate } from './ArtistAvatar';
import SectionNarrative from './SectionNarrative';
import { localizeProjectLabel, localizeSourceNote } from '../utils/localizedDatasetText';
import MediaCoverageAudit from './MediaCoverageAudit';
import { buildOfflineArtistKnowledgeSummary, getOfflineArtistKnowledge } from '../utils/offlineArtistKnowledge';
import { dateKeyInTimeZone, deriveDatasetTemporalTrust, resolveSnapshotFreshness } from '../utils/dataTrust';
import { localeFor, pickLanguage } from '../utils/i18n';
import GenreTaggingStudio from './GenreTaggingStudio';
import publicDatasetManifest from '../data/public_dataset_manifest.json';
import { ArtistPhoto, LinerNotes, useOpenArtist } from './evidence/kit';
import {
  aboutArtist,
  freshnessCopyFor,
  friendlyCopyFor,
  openingBody,
  openingHeadline,
  playsLabel,
  roomLabels,
} from './evidence/qualityCopy';
import { DateRail } from './evidence/qualityDates';
import { ConfidenceMatrix, KnowledgeReport, QualityManual, SourceProfile } from './evidence/qualityDetail';
import { RecordSpread, type RecordLabel } from './evidence/qualityRecord';
import {
  readArtists,
  readChecks,
  readDateStops,
  readOpening,
  readQueue,
  type DateStopId,
} from './evidence/qualityReport';
import { completenessScore, metricConfidence, readSignals } from './evidence/qualitySignals';
import { BlankSleeves } from './evidence/qualitySleeves';
import { formatCount, readArtistStory } from './evidence/stories';
import { StudioRoom, StudioSpread } from './studio';

interface DataQualityCenterProps {
  data: MusicDnaData;
  genreAssignments?: GenreAssignment[];
  useBundledGenreCatalog?: boolean;
  onGenreAssignmentsChange?: (
    assignments: GenreAssignment[],
    catalog: ArtistGenreCatalogEntry[],
  ) => void;
}

/** The sentence of the dynamic reading that describes each kind of source. */
const SOURCE_READING = {
  merged: 'sourceMerged',
  spotify: 'sourceSpotify',
  youtube: 'sourceYoutube',
  apple_music: 'sourceAppleMusic',
  listenbrainz: 'sourceListenBrainz',
  lastfm: 'sourceLastfm',
  unknown: 'sourceUnknown',
} as const satisfies Record<PlaySource, string>;

/** True when the museum already shows an openly licensed photo of the artist. */
const hasOpenPhoto = (name: string) => getArtistPrimaryImageCandidate(name)?.source === 'wikimedia';

export default function DataQualityCenter({
  data,
  genreAssignments = [],
  useBundledGenreCatalog = false,
  onGenreAssignmentsChange,
}: DataQualityCenterProps) {
  const { t, lang } = useApp();
  const openArtist = useOpenArtist();
  const isDeepDive = useExperienceDepth() === 'deep-dive';
  const locale = localeFor(lang);
  const labels = roomLabels(lang);
  const source = deriveSourceSummary(data);
  const totalPlays = data.core_metrics.total_plays;

  // The bundled dataset can outlive an offline-knowledge refresh. Always build
  // this view from the live offline archive instead of displaying its embedded
  // (and potentially stale) import-time snapshot.
  const { summary, queue, checks, opening, filesWithGaps } = useMemo(() => {
    const readings = readArtists(data.top_artists, getOfflineArtistKnowledge);
    const live = buildOfflineArtistKnowledgeSummary(data.top_artists);
    return {
      summary: live,
      // Looking for photos loads their index, so only the depth that prints the queue pays for it.
      queue: isDeepDive ? readQueue(live.enrichment_queue, getOfflineArtistKnowledge, hasOpenPhoto) : [],
      checks: readChecks(readings),
      opening: readOpening(readings),
      filesWithGaps: readings.filter(reading => reading.known && reading.missing.length > 0).length,
    };
  }, [data.top_artists, isDeepDive]);

  /* ── Who opens the room ─────────────────────────────────────────────────── */

  const sleeves = opening.kind === 'unknown' || opening.kind === 'blank' ? opening : null;
  const lead = sleeves?.sleeves[0] ?? ('lead' in opening ? opening.lead : null);
  const leadStory = lead ? readArtistStory(data, lead.name) : null;
  const leadAbout = lead ? aboutArtist(lead, lang) : '';
  const sleeveNote = sleeves ? [
    leadAbout && labels.archiveKnows(leadAbout),
    leadStory?.record && labels.topRecord(leadStory.record.title, playsLabel(leadStory.record.plays, lang)),
  ].filter(Boolean).join(' ') : '';

  /* ── The label of the record ────────────────────────────────────────────── */

  const album = data.top_albums[0];
  const track = data.top_tracks[0];
  const cover: RecordLabel | null = album
    ? { artist: album.artist, title: album.title, kind: 'album' }
    : track ? { artist: track.artist, title: track.title, kind: 'track' } : null;

  /* ── Dates ──────────────────────────────────────────────────────────────── */

  const trust = deriveDatasetTemporalTrust(data);
  const freshness = resolveSnapshotFreshness(data);
  const freshnessCopy = freshnessCopyFor(
    lang,
    formatCount(publicDatasetManifest.catalogIdentity.catalogEntryCount, lang),
    formatCount(publicDatasetManifest.catalogIdentity.knownNormalizedVariantGroups, lang),
  );
  const formatDate = (day: string) => new Date(`${day}T12:00:00Z`)
    .toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
  const formatStamp = (stamp: string | null) => (stamp && Number.isFinite(Date.parse(stamp))
    ? new Date(stamp).toLocaleString(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: trust.analysisTimeZone,
    })
    : freshnessCopy.unavailable);
  const formatSpan = (from: string, through: string) => pickLanguage(lang, {
    en: `${formatDate(from)} to ${formatDate(through)}`,
    es: `Del ${formatDate(from)} al ${formatDate(through)}`,
    he: `${formatDate(from)} עד ${formatDate(through)}`,
  });
  const stopDates: Record<DateStopId, string> = {
    listening: freshness.observedFrom && freshness.observedThrough
      ? formatSpan(freshness.observedFrom, freshness.observedThrough)
      : freshnessCopy.unavailable,
    archive: formatStamp(freshness.datasetGeneratedAt),
    enrichment: formatStamp(freshness.enrichmentGeneratedAt),
    pulse: freshness.recentPulseSyncedAt ? formatDate(freshness.recentPulseSyncedAt) : freshnessCopy.unavailable,
  };
  const catalogDay = summary.generated_at && Number.isFinite(Date.parse(summary.generated_at))
    ? formatDate(dateKeyInTimeZone(new Date(summary.generated_at), trust.analysisTimeZone))
    : null;
  const stops = readDateStops(freshness, trust.analysisTimeZone);
  // Every archive is observed and generated at some point. When one of the two
  // has no date, the rail cannot place it, so a sentence says it instead.
  const undated = (['listening', 'archive'] as const).filter(id => !stops.some(stop => stop.id === id));

  /* ── The report in plain words ──────────────────────────────────────────── */

  const friendly = friendlyCopyFor(lang);
  const hasTimeline = Boolean(trust.dataMinDate && trust.dataMaxDate);
  const status = totalPlays <= 0
    ? { text: friendly.noData, mark: 'unavailable' }
    : hasTimeline
      ? { text: friendly.timelineReady, mark: 'exact' }
      : { text: friendly.countsReady, mark: 'mixed' };
  const services = [
    source.lastfm_plays ? 'Last.fm' : null,
    source.spotify_plays ? 'Spotify' : null,
    source.youtube_plays ? 'YouTube' : null,
    source.apple_music_plays ? 'Apple Music' : null,
    source.listenbrainz_plays ? 'ListenBrainz' : null,
  ].filter((service): service is string => Boolean(service));
  const sourceType = t.dataQuality.sourceTypes[source.source_type] ?? t.dataQuality.sourceTypes.unknown;
  const report = [
    {
      question: friendly.importedTitle,
      answers: [totalPlays > 0
        ? friendly.importedBody(services.join(' + ') || sourceType, formatCount(totalPlays, lang))
        : friendly.nothingRead],
    },
    {
      question: friendly.missingTitle,
      answers: summary.total_artists ? [
        friendly.missingBody(summary.unmatched_artists),
        ...(filesWithGaps ? [friendly.gapsBody(filesWithGaps, summary.total_artists)] : []),
      ] : [friendly.allMissing],
    },
    { question: friendly.interpretedTitle, answers: [friendly.interpretedBody] },
  ];

  /* ── Deep dive ──────────────────────────────────────────────────────────── */

  const periodStatus = {
    ytd: pickLanguage(lang, { en: 'YTD', es: 'Año en curso', he: 'מתחילת השנה' }),
    complete: pickLanguage(lang, { en: 'Complete year', es: 'Año completo', he: 'שנה מלאה' }),
    partial: pickLanguage(lang, { en: 'Partial period', es: 'Periodo parcial', he: 'תקופה חלקית' }),
    unknown: pickLanguage(lang, { en: 'Date range unavailable', es: 'Rango no disponible', he: 'טווח התאריכים אינו זמין' }),
  }[trust.latestPeriodStatus];
  const observedPeriod = trust.dataMinDate && trust.dataMaxDate
    ? `${formatSpan(trust.dataMinDate, trust.dataMaxDate)} · ${periodStatus} · ${trust.analysisTimeZone}`
    : t.dataQuality.activeDatasetLabel;
  const artistCount = formatCount(data.core_metrics.unique_artists, lang);
  const trackCount = formatCount(data.core_metrics.unique_tracks, lang);
  const profileFacts = [
    { term: t.dataQuality.sourceTypeLabel, value: sourceType, note: localizeProjectLabel(data.project, lang) },
    {
      term: t.dataQuality.eventCountLabel,
      value: formatCount(source.merged_plays || totalPlays, lang),
      note: pickLanguage(lang, {
        en: `${artistCount} artist-name catalog entries · ${trackCount} tracks`,
        es: `${artistCount} entradas de nombres del catálogo · ${trackCount} canciones`,
        he: `${artistCount} רשומות שמות בקטלוג · ${trackCount} שירים`,
      }),
    },
    { term: friendly.heuristicLabel, value: `${completenessScore(data, source)}%`, note: friendly.heuristicBody },
    { term: t.dataQuality.generatedAtLabel, value: stopDates.archive, note: observedPeriod },
  ];

  const topArtist = data.top_artists[0];
  const topTenPlays = data.top_artists.slice(0, 10).reduce((sum, artist) => sum + artist.plays, 0);
  const peakYear = getPeakYear(data);
  const reading = t.dataQuality.dynamic;
  const dynamicLines = [
    reading[SOURCE_READING[source.source_type] ?? 'sourceUnknown'],
    peakYear ? reading.peakYear(peakYear.year, formatCount(peakYear.plays, lang)) : '',
    topArtist && topTenPlays > 0
      ? reading.topArtistShare(topArtist.name, Math.round((topArtist.plays / topTenPlays) * 100))
      : '',
    summary.total_artists
      ? t.dataQuality.knowledge.dynamic(
        `${summary.match_rate_pct.toLocaleString(locale, { maximumFractionDigits: 1 })}%`,
        summary.matched_artists,
        summary.total_artists,
      )
      : '',
    totalPlays > 0 ? reading.nightRatio(getNightRatio(data)) : '',
    totalPlays > 0
      ? reading.exploration(Math.round((data.core_metrics.unique_artists / totalPlays) * 1000))
      : '',
  ].filter(Boolean);

  return (
    <StudioRoom className="ev-room">
      <StudioSpread
        className="qual-opening"
        headline={openingHeadline(opening, lang)}
        media={sleeves
          ? <BlankSleeves sleeves={sleeves} />
          : lead
            ? <ArtistPhoto name={lead.name} record={leadStory?.record} size={820} priority />
            : undefined}
      >
        <p className="studio-body">{openingBody(opening, lang)}</p>
        {sleeveNote ? <p className="ev-note">{sleeveNote}</p> : null}
        {!sleeves && leadStory ? <LinerNotes story={leadStory} /> : null}
        {lead ? (
          <button type="button" className="ev-button" onClick={() => openArtist(lead.name)}>
            {labels.open(lead.name)}
            <ArrowRight className="nova-mirror-rtl h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </StudioSpread>

      <SectionNarrative content={t.deepNarratives.dataQuality} accent="c1" />

      {checks.length ? (
        <RecordSpread
          checks={checks}
          cover={cover}
          totalPlays={totalPlays}
          catalogDay={catalogDay}
          detailed={isDeepDive}
        />
      ) : null}

      <div data-testid="data-quality-friendly-summary">
        <StudioSpread
          className="ev-quiet qual-level"
          headline={friendly.simpleTitle}
          media={(
            <div className="qual-report">
              {report.map(row => (
                <div key={row.question} className="qual-report__row">
                  <h3>{row.question}</h3>
                  <div>{row.answers.map(answer => <p key={answer} className="studio-body">{answer}</p>)}</div>
                </div>
              ))}
            </div>
          )}
        >
          <p className="studio-body">{friendly.simpleBody}</p>
          <p className="qual-confidence m-0">
            <span className="qual-mark" data-kind={status.mark} aria-hidden="true" />
            {status.text}
          </p>
        </StudioSpread>
      </div>

      <section data-testid="snapshot-freshness" className="ev-stack" aria-labelledby="quality-freshness">
        <h2 id="quality-freshness" className="ev-title">{freshnessCopy.title}</h2>
        <p className="studio-body">{freshnessCopy.body}</p>
        {stops.length ? <DateRail stops={stops} labels={freshnessCopy.labels} dates={stopDates} /> : null}
        <div className="qual-footnotes">
          {undated.map(id => (
            <p key={id} className="ev-note">{freshnessCopy.labels[id]}: {freshnessCopy.unavailable}.</p>
          ))}
          {stops.length > 1 ? <p className="ev-note">{freshnessCopy.order}</p> : null}
          <p className="ev-note">{freshnessCopy.connection}: {freshnessCopy.dated}</p>
          {useBundledGenreCatalog ? <p className="ev-note">{freshnessCopy.identity}</p> : null}
        </div>
      </section>

      {isDeepDive ? (
        <>
          {onGenreAssignmentsChange ? (
            <GenreTaggingStudio
              data={data}
              assignments={genreAssignments}
              useBundledCatalog={useBundledGenreCatalog}
              onAssignmentsChange={onGenreAssignmentsChange}
            />
          ) : null}

          <SourceProfile
            facts={profileFacts}
            note={localizeSourceNote(source, lang)}
            signals={readSignals(data, source)}
          />

          <KnowledgeReport
            artists={data.top_artists}
            albums={data.top_albums}
            summary={summary}
            queue={queue}
          />

          <MediaCoverageAudit data={data} />

          <ConfidenceMatrix
            kindOf={id => metricConfidence(id, source.source_type, Boolean(data.monthly_activity?.length))}
          />

          <StudioSpread
            className="ev-quiet qual-level"
            mediaSide="start"
            headline={t.dataQuality.dynamicReadingTitle}
            media={topArtist ? (
              <ArtistPhoto
                name={topArtist.name}
                record={readArtistStory(data, topArtist.name)?.record}
                size={820}
              />
            ) : undefined}
          >
            <ul className="qual-lines" role="list">
              {dynamicLines.map(line => <li key={line}>{line}</li>)}
            </ul>
          </StudioSpread>

          <QualityManual />
        </>
      ) : null}
    </StudioRoom>
  );
}
