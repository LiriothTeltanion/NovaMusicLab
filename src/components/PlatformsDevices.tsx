import { useMemo } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, ShieldCheck, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { MusicDnaData } from '../types';
import { deriveSourceSummary } from '../utils/analytics';
import { normalizePlatformBreakdown } from '../utils/chartIntegrity';
import { pickLanguage } from '../utils/i18n';
import { localizePlatformName } from '../utils/localizedDatasetText';
import { ChartFrame } from './chartKit';
import { ArtistPhoto, LinerNotes, useOpenArtist } from './evidence/kit';
import {
  eventsHeadline,
  familyName,
  joinNames,
  localPercents,
  pairHeadline,
  percent,
  platformsHeadline,
  platformsWords,
  readDeviceClaim,
  trustHeadline,
} from './evidence/platformsCopy';
import {
  PlatformBars,
  PlatformsDesk,
  PlatformsTrust,
  TheirCovers,
  type ConfidenceKind,
  type DeskLine,
} from './evidence/platformsLowerSpreads';
import PlatformsNotes from './evidence/platformsNotes';
import { shelfProps } from './evidence/platformsShelf';
import { buildPlatformsWall, mostHung } from './evidence/platformsWall';
import PlatformsWallFigure from './evidence/platformsWallFigure';
import { artistHeadline, formatCount, isolate, readArtistStory } from './evidence/stories';
import SectionNarrative from './SectionNarrative';
import { StudioRoom, StudioSpread } from './studio';

interface PlatformsDevicesProps {
  data: MusicDnaData;
}

/** Families the chart names one by one. The rest share one last bar. */
const CHARTED = 5;
/** Covers of one artist that are shown again next to the photo. */
const SHOWN_AGAIN = 4;

/** The shared status lines start with an emoji; here a drawn icon takes its place. */
const withoutEmoji = (text: string) => text.replace(/^[^\p{L}\p{N}]+/u, '');

export default function PlatformsDevices({ data }: PlatformsDevicesProps) {
  const { t, lang, setActiveTab } = useApp();
  const openArtist = useOpenArtist();
  const copy = t.platforms;
  const words = platformsWords(lang);
  const count = (value: number) => formatCount(value, lang);
  const source = deriveSourceSummary(data);
  const archivePlays = data.core_metrics.total_plays;
  const directSpotify = (source.source_type === 'spotify' || source.source_type === 'merged') && source.spotify_plays > 0;
  const estimatedSpotify = source.spotify_plays > 0 && !directSpotify;
  const sourceName = t.dataQuality.sourceTypes[source.source_type] ?? t.dataQuality.sourceTypes.unknown;

  const wall = useMemo(
    () => buildPlatformsWall(data.platform_breakdown ?? [], data.top_albums),
    [data.platform_breakdown, data.top_albums],
  );
  const grouped = useMemo(
    () => normalizePlatformBreakdown(data.platform_breakdown ?? [], CHARTED),
    [data.platform_breakdown],
  );
  const families = wall?.families ?? [];
  const nameOf = (family: string) => familyName(family, lang);
  const platformRows = grouped.rows.map((row, index) => ({
    platform: index < CHARTED ? nameOf(row.platform) : localizePlatformName(row.platform, lang),
    plays: row.plays,
    share: row.share,
  }));
  const leadRow = platformRows[0];

  const topRecord = data.top_albums[0];
  const topSong = data.top_tracks[0];
  const lead = topRecord
    ? { kind: 'album' as const, ...topRecord }
    : topSong ? { kind: 'track' as const, ...topSong } : null;
  const hung = mostHung(wall?.records ?? []);
  const hungStory = hung && hung.records.length > 1 ? readArtistStory(data, hung.artist) : null;
  const theirs = hungStory && hung ? hung.records : [];
  const story = hungStory
    ?? readArtistStory(data, lead?.artist ?? '')
    ?? readArtistStory(data, data.top_artists[0]?.name ?? '');

  const spotifyPoint = directSpotify
    ? copy.analysis.directSpotify
    : estimatedSpotify ? copy.analysis.estimatedSpotify : null;
  const points = (wall && leadRow
    ? [
      copy.analysis.withPlatform(leadRow.platform, leadRow.share),
      // With a single family there is nothing to compare.
      families.length > 1 ? copy.analysis.platformDepth(count(wall.counted), count(families.length)) : null,
      spotifyPoint,
    ]
    : [
      copy.analysis.missingPlatform,
      source.spotify_plays > 0
        ? copy.analysis.currentDataset(sourceName, count(source.spotify_plays))
        : words.noSpotify(sourceName),
      copy.analysis.nextUpload,
    ]
  ).filter(point => point !== null).map(point => localPercents(point, lang));

  const pair = families.filter(({ family }) => family !== 'Other').slice(0, 2);
  const hiddenFamilies = families.slice(CHARTED).map(({ family }) => nameOf(family));
  const events = count(grouped.totalPlays);
  const familyCount = grouped.familyCount;
  const chartScope = pickLanguage(lang, {
    en: [`${events} events`, familyCount === 1 ? '1 normalized family' : `all ${familyCount} normalized families`, hiddenFamilies.length ? 'top 5 + Other' : ''],
    es: [`${events} eventos`, familyCount === 1 ? '1 familia normalizada' : `${familyCount} familias normalizadas`, hiddenFamilies.length ? 'top 5 + Otros' : ''],
    he: [`${events} אירועים`, familyCount === 1 ? 'משפחת פלטפורמה אחת' : `כל ${familyCount} משפחות הפלטפורמה המנורמלות`, hiddenFamilies.length ? 'חמש המובילות + אחר' : ''],
  }).filter(Boolean).join(' · ');
  const oneDecimal = (value: number) => Math.round((value || 0) * 10) / 10;
  const deskLines: DeskLine[] = [
    {
      term: copy.cards.source.label,
      value: sourceName,
      known: true,
      note: directSpotify ? copy.cards.source.direct : copy.cards.source.limited,
    },
    {
      term: copy.directEventsLabel,
      value: directSpotify ? count(source.spotify_plays) : copy.notAvailable,
      known: directSpotify,
    },
    {
      term: copy.estimatedEventsLabel,
      value: estimatedSpotify ? count(source.spotify_plays) : copy.notAvailable,
      known: estimatedSpotify,
    },
    {
      term: copy.cards.platforms.label,
      value: wall ? count(families.length) : copy.notAvailable,
      known: Boolean(wall),
      note: wall ? copy.cards.platforms.withData(count(wall.counted)) : copy.cards.platforms.noData,
    },
    {
      term: copy.cards.skips.label,
      value: directSpotify ? percent(source.spotify_skip_rate_pct, lang) : copy.notAvailable,
      known: directSpotify,
      note: directSpotify
        ? copy.cards.skips.withData(count(source.spotify_skips))
        : copy.cards.skips.noData,
      ratio: directSpotify ? source.spotify_skip_rate_pct / 100 : undefined,
    },
    {
      term: copy.cards.shortPlays.label,
      value: source.spotify_short_plays ? count(source.spotify_short_plays) : copy.notAvailable,
      known: Boolean(source.spotify_short_plays),
      note: source.spotify_short_plays
        ? localPercents(copy.cards.shortPlays.withData(oneDecimal(source.spotify_short_play_rate_pct)), lang)
        : copy.cards.shortPlays.noData,
      ratio: source.spotify_short_plays ? source.spotify_short_play_rate_pct / 100 : undefined,
    },
  ];

  const trust: Array<{ title: string; body: string; kind: ConfidenceKind }> = [
    { ...copy.unlock.platform, kind: wall ? 'exact' : 'unavailable' },
    { ...copy.unlock.skips, kind: directSpotify ? 'exact' : estimatedSpotify ? 'estimated' : 'unavailable' },
    { ...copy.unlock.duration, kind: directSpotify ? 'exact' : 'estimated' },
    { ...copy.unlock.country, kind: directSpotify ? 'exact' : data.countries.length ? 'inferred' : 'unavailable' },
  ];

  return (
    <StudioRoom className="ev-room">
      <div className="platforms-open" {...shelfProps(wall)}>
        <StudioSpread headline={platformsHeadline(families, archivePlays, lang)}>
          <PlatformsWallFigure
            wall={wall}
            lit={readDeviceClaim(families, archivePlays)?.family}
            lead={lead}
            caption={<PlatformsNotes wall={wall} lead={lead} archivePlays={archivePlays} />}
          />
        </StudioSpread>
      </div>

      <SectionNarrative content={t.deepNarratives.platforms} accent="c2" />

      {story ? (
        <StudioSpread
          className="ev-quiet"
          mediaSide="start"
          headline={theirs.length ? words.nobody(isolate(story.name), theirs.length) : artistHeadline(story, lang)}
          media={(
            <div className="ev-stack">
              <ArtistPhoto name={story.name} record={story.record} size={820} />
              {theirs.length ? (
                <TheirCovers
                  records={theirs.slice(0, SHOWN_AGAIN)}
                  note={theirs.length > SHOWN_AGAIN ? words.firstOfTheirs : undefined}
                  playsOf={plays => words.plays(count(plays))}
                />
              ) : null}
            </div>
          )}
        >
          <LinerNotes story={story} />
          <button type="button" className="ev-button" onClick={() => openArtist(story.name)}>
            {words.openRoom(isolate(story.name))}
            <ArrowRight className="nova-mirror-rtl h-4 w-4" aria-hidden="true" />
          </button>
        </StudioSpread>
      ) : null}

      <StudioSpread
        className="ev-quiet"
        headline={wall
          ? pairHeadline(pair.map(({ family }) => nameOf(family)), pair.reduce((sum, { plays }) => sum + plays, 0), wall.counted, lang)
          : copy.noPlatformTitle}
        media={wall && leadRow ? (
          <div className="studio-panel">
            <ChartFrame
              title={copy.chartTitle}
              subtitle={`${chartScope}.`}
              summary={hiddenFamilies.length
                ? `${words.half} ${words.grouped(joinNames(hiddenFamilies, lang))}`
                : words.half}
              status="exact"
              tableRows={platformRows.map(({ platform, plays, share }) => ({ platform, plays, share: `${share}%` }))}
              fileName="nova-platform-families.csv"
            >
              <PlatformBars
                bars={platformRows.map((row, index) => ({
                  id: `${index}-${row.platform}`,
                  name: row.platform,
                  value: `${copy.plays(count(row.plays))}, ${index ? percent(row.share, lang) : localPercents(copy.shareLabel(row.share), lang)}`,
                  ratio: row.plays / grouped.totalPlays,
                }))}
              />
            </ChartFrame>
          </div>
        ) : (
          <div className="ev-stack">
            <h3 className="platforms-subhead">{copy.chartTitle}</h3>
            <p className="studio-body">{copy.uploadHint}</p>
            <button type="button" className="ev-button justify-self-start" onClick={() => setActiveTab('upload')}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              {words.upload}
            </button>
          </div>
        )}
      >
        <h3 className="platforms-subhead">{copy.readingTitle}</h3>
        <p className="studio-body">{copy.readingBody}</p>
        <ul className="platforms-points">
          {points.map(point => <li key={point}>{point}</li>)}
        </ul>
      </StudioSpread>

      <StudioSpread
        className="ev-quiet"
        mediaSide="start"
        headline={eventsHeadline(source, directSpotify, lang)}
        media={<PlatformsDesk lines={deskLines} />}
      >
        <h3 className="platforms-subhead">{copy.heroTitle}</h3>
        <p className="studio-body">{copy.heroBody}</p>
        <ul className="platforms-status">
          <li>
            {wall
              ? <CheckCircle2 aria-hidden="true" />
              : <AlertTriangle aria-hidden="true" />}
            {withoutEmoji(wall ? copy.sourceReady : copy.sourceLimited)}
          </li>
          <li><ShieldCheck aria-hidden="true" />{copy.privacyBadge}</li>
        </ul>
      </StudioSpread>

      <StudioSpread className="ev-quiet" headline={trustHeadline(trust.filter(row => row.kind === 'exact').length, lang)}>
        <PlatformsTrust
          label={copy.confidenceTitle}
          rows={trust.map(row => ({ ...row, state: copy.status[row.kind], why: copy.statusCopy[row.kind] }))}
        />
      </StudioSpread>
    </StudioRoom>
  );
}
