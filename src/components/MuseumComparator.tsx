import React, { useEffect, useMemo, useRef } from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import type { ArtistGenreCatalogEntry, MusicDnaData } from '../types';
import { useApp } from '../context/AppContext';
import {
  compareArtistOverlap,
  compareCoreMetrics,
  compareMoodProfiles,
  type CoreMetricKey,
} from '../utils/museumCompare';
import { directionFor, pickLanguage } from '../utils/i18n';
import { ArtistPhoto, LinerNotes, useOpenArtist } from './evidence/kit';
import {
  artistRooms,
  formatOverlap,
  meetingCouples,
  meetingRow,
  readCompanion,
  readOpening,
  readPair,
  readSolo,
  readWings,
  storyIn,
  type MuseumSide,
} from './evidence/museums';
import { museumsCopy } from './evidence/museumsCopy';
import { ArtistLine, MoodSides, SizeBars, SoloWalls, VersusTable } from './evidence/museumsDetails';
import {
  companionHeadline,
  comparedHeadline,
  meetingHeadline,
  openingHeadline,
  pairHeadline,
  sizeHeadline,
  soloHeadline,
  wingsHeadline,
} from './evidence/museumsHeadlines';
import { useSecondMuseum, type SourceProblem } from './evidence/museumsSource';
import { MeetingColumn, MuseumPlaque, MuseumSleeve, SourceState, WaitingCovers } from './evidence/museumsStage';
import MuseumsWings, { WingsTable } from './evidence/museumsWings';
import { formatCount, isolate } from './evidence/stories';
import { useArrival } from './evidence/useArrival';
import { StudioRoom, StudioSpread } from './studio';

interface MuseumComparatorProps {
  data: MusicDnaData;
  isPersonalArchive?: boolean;
  loadFlagshipCatalog?: () => Promise<ArtistGenreCatalogEntry[]>;
  loadFlagshipDataset?: () => Promise<MusicDnaData>;
  primaryLabel: string;
}

/** A sentence that becomes a headline drops its full stop, like every other headline. */
const asHeadline = (sentence: string) => sentence.replace(/\.$/, '');

/**
 * Two covers face to face. With one museum the room shows its most played
 * record and a blank sleeve that takes the other museum's file. With two, what
 * they share meets in the middle and everything else is read side by side. The
 * second museum only lives in this room: it is never saved and never replaces
 * the active one.
 */
export default function MuseumComparator({
  data,
  isPersonalArchive = false,
  loadFlagshipCatalog,
  loadFlagshipDataset,
  primaryLabel,
}: MuseumComparatorProps) {
  const { t, lang } = useApp();
  const copy = useMemo(() => museumsCopy(lang), [lang]);
  const openArtist = useOpenArtist();
  const roomOf = useMemo(() => artistRooms(data), [data]);
  const openerFor = (name: string | undefined) => {
    const room = name ? roomOf(name) : null;
    return room ? () => openArtist(room) : undefined;
  };
  const [stageRef, arrived] = useArrival<HTMLDivElement>(0.15);
  const {
    museum, loading, problem, primaryCatalog, loadFlagship, readFiles, clear,
  } = useSecondMuseum({ data, isPersonalArchive, loadFlagshipCatalog, loadFlagshipDataset });

  const primary = useMemo(
    () => (primaryCatalog ? { ...data, artist_genre_catalog: primaryCatalog } : data),
    [data, primaryCatalog],
  );
  const opening = useMemo(() => readOpening(data), [data]);
  const comparison = useMemo(() => {
    if (!museum) return null;
    const overlap = compareArtistOverlap(primary, museum.data);
    const wings = readWings(primary, museum.data, overlap);
    const finding = readPair(primary, museum.data, overlap, wings);
    return {
      overlap,
      wings,
      finding,
      opening: readOpening(museum.data),
      couples: meetingCouples(finding, wings),
      meeting: meetingRow(finding, wings),
      metrics: compareCoreMetrics(data, museum.data),
      moods: compareMoodProfiles(data, museum.data),
    };
  }, [data, museum, primary]);

  // Opening a museum or taking it away removes the control that did it, so
  // the keyboard is handed over to what stands in its place.
  const sleeveRef = useRef<HTMLButtonElement>(null);
  const askedRef = useRef(false);
  useEffect(() => {
    if (!askedRef.current) return;
    askedRef.current = false;
    if (document.activeElement && document.activeElement !== document.body) return;
    (museum ? stageRef.current : sleeveRef.current)?.focus({ preventScroll: true });
  }, [museum, stageRef]);
  useEffect(() => {
    // A file that failed leaves everything where it was, focus included.
    if (problem) askedRef.current = false;
  }, [problem]);
  const asked = <Args extends unknown[]>(action: (...args: Args) => void) => (...args: Args) => {
    askedRef.current = true;
    action(...args);
  };

  const labels: Record<MuseumSide, string> = {
    a: primaryLabel,
    b: museum?.origin === 'flagship'
      ? copy.visitor.flagshipLabel
      : museum?.label || copy.secondaryMuseumLabel,
  };
  const sourceOf = (archive: MusicDnaData) => t.dataQuality.sourceTypes[archive.source_summary?.source_type ?? 'unknown'];
  const explain = (reason: SourceProblem) => {
    if (typeof reason === 'object') return reason.message;
    return {
      flagship: copy.visitor.flagshipError,
      noFiles: t.uploader.noFilesError,
      invalidJson: t.uploader.invalidJsonError,
      noRows: t.uploader.noValidRowsError,
      failed: t.uploader.processingError,
    }[reason];
  };
  const status = loading ? (loading === 'flagship' ? copy.visitor.loadingFlagship : copy.processing) : null;
  const error = problem ? explain(problem) : null;

  const sleeveA = <MuseumSleeve opening={opening} side="a" copy={copy} />;
  const plaqueA = (
    <MuseumPlaque
      side="a"
      label={labels.a}
      meta={`${copy.primaryMuseumLabel} · ${sourceOf(data)}`}
      data={data}
      opening={opening}
      copy={copy}
      big={!museum}
      onOpenAnchor={openerFor(data.top_artists[0]?.name)}
    />
  );
  // One live line for both states, so the arrival is heard after the sleeve is gone.
  const announcer = (
    <p key="announcer" className="sr-only" role="status">{museum ? copy.stage.ready(labels.b) : ''}</p>
  );

  if (!museum || !comparison) {
    const companion = readCompanion(data, opening);
    return (
      <StudioRoom className="ev-room museums-room" dir={directionFor(lang)}>
        <StudioSpread headline={openingHeadline(opening, lang)}>
          <div ref={stageRef} className="museums-stage" data-state="waiting" data-arrived={arrived}>
            <WaitingCovers
              sleeve={sleeveA}
              copy={copy}
              status={status}
              error={error}
              onFiles={asked((files: File[]) => void readFiles(files))}
              onOpenPublic={isPersonalArchive && !loading && loadFlagshipDataset
                ? asked(() => void loadFlagship())
                : undefined}
              buttonRef={sleeveRef}
            />
            {plaqueA}
            <div className="museums-plaque" data-side="b">
              <h3 className="studio-name museums-plaque__name">{copy.secondaryMuseumLabel}</h3>
              <p className="studio-body">{copy.intro}</p>
            </div>
          </div>
        </StudioSpread>

        {companion ? (
          <StudioSpread
            className="ev-quiet"
            mediaSide="start"
            headline={companionHeadline(companion, lang)}
            media={<ArtistPhoto name={companion.story.name} record={companion.story.record} size={820} />}
          >
            <LinerNotes story={companion.story} />
            <button type="button" className="ev-button" onClick={() => openArtist(companion.story.name)}>
              {copy.stage.openArtist(companion.story.name)}
              <ArrowRight className="nova-mirror-rtl h-4 w-4" aria-hidden="true" />
            </button>
          </StudioSpread>
        ) : null}
        {announcer}
      </StudioRoom>
    );
  }

  const { overlap, wings, finding, couples, meeting, metrics, moods } = comparison;
  const complete = overlap.scopeA.complete && overlap.scopeB.complete;
  const count = (value: number) => formatCount(value, lang);
  const plays = metrics.find(metric => metric.key === 'total_plays') ?? metrics[0];
  const moodName = (profile: typeof moods.profileA) => pickLanguage(lang, profile.dominantMood.shortLabel);
  const hasTwoMoods = moods.profileA.artists.length > 0 && moods.profileB.artists.length > 0;
  // An artist without a credited photo is shown by a record, and a song has no sleeve of its own.
  const meetingRecord = [meeting?.a.record, meeting?.b.record].find(record => record?.kind === 'album') ?? null;
  const metricNames: Record<CoreMetricKey, string> = {
    total_plays: t.hero.scrobbles,
    unique_artists: t.hero.artists,
    unique_tracks: t.hero.tracks,
    listening_hours: t.hero.hours,
    active_days: copy.detail.activeDays,
  };
  const barsNote = wings.mode === 'share' && wings.bigger
    ? copy.figure.barsShare(
      copy.side(wings.bigger),
      copy.side(wings.bigger === 'a' ? 'b' : 'a'),
      count(wings.factor),
    )
    : copy.figure.barsPlays;

  const openMeeting = openerFor(meeting?.name);
  const method = (
    <div>
      <h3 className="museums-sub">{copy.overlapTitle}</h3>
      {wings.rows.length ? null : <p className="studio-body">{copy.noOverlapArtists}</p>}
      <p className="studio-body">{copy.overlapBody(formatOverlap(overlap.overlapPct, overlap.sharedCount, lang), overlap.sharedCount)}</p>
      <p className="ev-note" data-comparison-scope={complete ? 'complete' : 'partial'}>
        {complete
          ? copy.visitor.fullScope(count(overlap.scopeA.comparedArtists), count(overlap.scopeB.comparedArtists))
          : copy.visitor.partialScope(
            count(overlap.scopeA.comparedArtists),
            count(overlap.scopeA.archiveArtists),
            count(overlap.scopeB.comparedArtists),
            count(overlap.scopeB.archiveArtists),
          )}
      </p>
      <p className="ev-note">{complete ? copy.figure.scopeComplete : copy.figure.scopePartial}</p>
    </div>
  );

  return (
    <StudioRoom className="ev-room museums-room" dir={directionFor(lang)}>
      <StudioSpread headline={pairHeadline(finding, lang)}>
        <div
          ref={stageRef}
          className="museums-stage"
          data-state={overlap.sharedCount ? 'paired' : 'apart'}
          data-arrived={arrived}
          tabIndex={-1}
          role="group"
          aria-label={`${labels.a}, ${labels.b}`}
        >
          {sleeveA}
          <MuseumSleeve opening={comparison.opening} side="b" copy={copy} />
          {plaqueA}
          <MuseumPlaque
            side="b"
            label={labels.b}
            meta={`${copy.secondaryMuseumLabel} · ${sourceOf(museum.data)}`}
            note={museum.origin === 'flagship' ? copy.visitor.flagshipReady : undefined}
            data={museum.data}
            opening={comparison.opening}
            copy={copy}
          >
            <SourceState status={status} error={error} />
            <button type="button" className="ev-button" onClick={asked(clear)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {copy.clearSecondaryButton}
            </button>
          </MuseumPlaque>
          {overlap.sharedCount ? (
            <MeetingColumn
              couples={couples}
              sharedCount={overlap.sharedCount}
              complete={complete}
              copy={copy}
            />
          ) : null}
        </div>
      </StudioSpread>

      {wings.rows.length ? (
        <StudioSpread className="ev-quiet" headline={wingsHeadline(wings, overlap.sharedCount, lang)}>
          <p className="studio-body">{barsNote}</p>
          <MuseumsWings wings={wings} labels={labels} copy={copy} openerFor={openerFor} />
          <div className="museums-method">
            {method}
            <div>
              <p className="ev-note">{copy.figure.covers}</p>
              {overlap.sharedCount > wings.rows.length
                ? <p className="ev-note">{copy.figure.firstOnly(wings.rows.length)}</p>
                : null}
            </div>
          </div>
          <WingsTable wings={wings} labels={labels} copy={copy} />
        </StudioSpread>
      ) : (
        <StudioSpread className="ev-quiet" headline={comparedHeadline(overlap, lang)}>
          <div className="museums-method">{method}</div>
        </StudioSpread>
      )}

      {meeting ? (
        <StudioSpread
          className="ev-quiet"
          mediaSide="start"
          headline={meetingHeadline(meeting, finding, lang)}
          media={<ArtistPhoto name={meeting.name} record={meetingRecord} size={820} />}
        >
          <ArtistLine row={meeting} copy={copy} />
          <VersusTable
            row={meeting}
            stories={{ a: storyIn(primary, meeting.name), b: storyIn(museum.data, meeting.name) }}
            labels={labels}
            copy={copy}
          />
          {openMeeting ? (
            <button type="button" className="ev-button" onClick={openMeeting}>
              {copy.stage.openArtist(meeting.name)}
              <ArrowRight className="nova-mirror-rtl h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </StudioSpread>
      ) : null}

      <StudioSpread className="ev-quiet" headline={soloHeadline(overlap, lang)}>
        <SoloWalls
          copy={copy}
          openerFor={openerFor}
          walls={[
            {
              side: 'a',
              title: copy.onlyInA(isolate(labels.a), count(overlap.onlyA.length)),
              artists: readSolo(primary, overlap.onlyA),
            },
            {
              side: 'b',
              title: copy.onlyInB(isolate(labels.b), count(overlap.onlyB.length)),
              artists: readSolo(museum.data, overlap.onlyB),
            },
          ]}
        />
        {overlap.onlyA.length && overlap.onlyB.length
          ? <p className="ev-note">{copy.detail.spellings}</p>
          : null}
      </StudioSpread>

      <StudioSpread
        className="ev-quiet"
        headline={hasTwoMoods
          ? asHeadline(moods.sameDominantMood
            ? copy.moodSameNarrative(moodName(moods.profileA))
            : copy.moodDiffNarrative(moodName(moods.profileA), moodName(moods.profileB)))
          : copy.detail.moodNothing}
        media={<MoodSides profiles={{ a: moods.profileA, b: moods.profileB }} labels={labels} copy={copy} />}
      >
        <h3 className="museums-sub">{copy.moodTitle}</h3>
        <p className="studio-body">{copy.detail.moodNote}</p>
      </StudioSpread>

      <StudioSpread
        className="ev-quiet"
        mediaSide="start"
        headline={sizeHeadline(plays, lang)}
        media={<SizeBars metrics={metrics} names={metricNames} labels={labels} copy={copy} />}
      >
        <h3 className="museums-sub">{copy.metricsTitle}</h3>
        <p className="studio-body">{copy.metricsHint}</p>
      </StudioSpread>

      <aside>
        <p className="ev-note">{copy.intro}</p>
      </aside>
      {announcer}
    </StudioRoom>
  );
}
