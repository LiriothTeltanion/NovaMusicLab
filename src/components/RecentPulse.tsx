import { useState, type CSSProperties } from 'react';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import pulseData from '../data/recent_pulse.json';
import type { MusicDnaData } from '../types';
import { localeFor } from '../utils/i18n';
import {
  resolveWeeklyPulseSummary,
  type PulseSnapshot,
  type PulseTrack,
} from '../utils/recentPulseSnapshot';
import BrandIcon from './BrandIcon';
import MethodologyPanel from './MethodologyPanel';
import SectionNarrative from './SectionNarrative';
import { StudioPhoto, StudioRoom, StudioSpread } from './studio';
import ArtistFactSheet from './time-memory/ArtistFactSheet';
import ArtistShelf from './time-memory/ArtistShelf';
import PatchBay from './time-memory/PatchBay';
import RecordCover from './time-memory/RecordCover';
import WeeklyPulsePanel from './time-memory/WeeklyPulsePanel';
import {
  REFRESH_PULSE_COPY,
  SOURCE_SIGNALS,
  VISITOR_PULSE_COPY,
  pulseCopy,
} from './time-memory/pulseCopy';
import { artistFacts, nameKey, trackKey } from './time-memory/roomFacts';
import './time-memory/pulse.css';

interface RecentPulseProps {
  data: MusicDnaData;
  isPersonalArchive?: boolean;
  snapshot?: PulseSnapshot;
}

const flagshipPulse = pulseData as PulseSnapshot;
const DAY_MS = 86_400_000;
const NEARBY_DAYS = 21;

/** Streaming services list every guest, the archive only the main artist. */
function isRanked(data: MusicDnaData, song: PulseTrack): boolean {
  const singers = new Set(song.artist.split(',').map(nameKey));
  return (data.top_tracks ?? []).some(track => (
    nameKey(track.title) === nameKey(song.title)
    && (singers.has(nameKey(track.artist)) || nameKey(track.artist) === nameKey(song.artist))
  ));
}

export default function RecentPulse({
  data,
  isPersonalArchive = false,
  snapshot: pulse = flagshipPulse,
}: RecentPulseProps) {
  const {
    t, lang, setActiveTab, setSelectedArtistName, setSelectedTrackKey, setTopSubTab,
  } = useApp();
  // Read the clock once per mount so a re-render never changes the age.
  const [today] = useState(() => new Date().setHours(0, 0, 0, 0));
  const copy = pulseCopy(lang);
  const refreshCopy = REFRESH_PULSE_COPY[lang];

  if (isPersonalArchive) {
    const visitor = VISITOR_PULSE_COPY[lang];
    return (
      <StudioRoom className="pu">
        <section className="studio-panel pu-visitor" data-testid="visitor-pulse-unavailable">
          <h2 className="studio-headline">{visitor.title}</h2>
          <p className="studio-body">{visitor.body}</p>
          <p className="studio-body">{visitor.next}</p>
          <button type="button" className="tm-action" onClick={() => setActiveTab('upload')}>
            <RefreshCw aria-hidden="true" />
            {refreshCopy.refresh}
          </button>
        </section>
      </StudioRoom>
    );
  }

  const sources = SOURCE_SIGNALS[lang];
  const weeklySummary = resolveWeeklyPulseSummary(pulse);
  const formatDate = (key: string) => {
    const date = new Date(key.length === 10 ? `${key}T00:00:00` : key);
    return Number.isNaN(date.getTime())
      ? key
      : date.toLocaleDateString(localeFor(lang), { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const artists = pulse.top_artists.map(({ name, image }) => {
    const { rank, plays } = artistFacts(data, name);
    return { name, image, rank, plays };
  });
  const matched = artists.filter(artist => artist.rank !== null).length;
  const matchPct = artists.length > 0 ? Math.round((matched / artists.length) * 100) : 0;
  const lead = artists[0];
  const facts = lead ? artistFacts(data, lead.name) : null;

  const savedAt = new Date(`${pulse.synced_at}T00:00:00`).getTime();
  const ageDays = Number.isNaN(savedAt)
    ? 0
    : Math.max(0, Math.floor((today - savedAt) / DAY_MS));
  const nearbySessions = lead
    ? (data.sessions ?? []).filter(session => (
      nameKey(session.top_artist) === nameKey(lead.name)
      && Math.abs(new Date(session.start).getTime() - savedAt) <= NEARBY_DAYS * DAY_MS
    )).length
    : 0;

  const songs = [...pulse.top_tracks, ...pulse.recent_tracks];
  const knownSongs = songs.filter(song => isRanked(data, song)).length;

  const openTop = (artist: string) => {
    setSelectedArtistName(artist);
    setTopSubTab('artists');
    setActiveTab('top');
  };
  const openSong = ({ artist, title }: PulseTrack) => {
    setSelectedArtistName(artist);
    setSelectedTrackKey(trackKey(artist, title));
    setTopSubTab('tracks');
    setActiveTab('top');
  };
  const openAtlas = (artist: string) => {
    setSelectedArtistName(artist);
    setActiveTab('artist');
  };

  const songList = (list: readonly PulseTrack[], size: number, firstCard: number) => (
    <ul className="pu-songs" data-size={size > 200 ? 'large' : 'small'}>
      {list.map((song, index) => (
        <li
          key={`${song.artist}-${song.title}`}
          style={{ '--pu-card': firstCard + index } as CSSProperties}
        >
          <button
            type="button"
            className="tm-focus"
            aria-label={`${song.title} — ${song.artist}`}
            onClick={() => openSong(song)}
          >
            <RecordCover
              artist={song.artist}
              title={song.title}
              kind="track"
              size={size}
              src={song.image}
              decorative
            />
            <span className="pu-songs__title"><bdi>{song.title}</bdi></span>
            <span><bdi>{song.artist}</bdi></span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <StudioRoom className="pu">
      {lead && facts ? (
        <StudioSpread
          mediaFirst
          headline={copy.leadHeadline(facts.name, pulse.synced_at, facts.rank)}
          media={<StudioPhoto key={facts.name} artist={facts.name} ratio="4 / 3" size={1000} priority />}
        >
          <p className="studio-body">
            {t.pulse.subtitle}
            {nearbySessions > 0 ? ` ${copy.sessionsNear(nearbySessions, facts.name)}` : null}
          </p>
          <ArtistFactSheet facts={facts} />
          <button type="button" className="tm-action" onClick={() => openAtlas(facts.name)}>
            {copy.openAtlas(facts.name)}
            <ArrowUpRight aria-hidden="true" className="nova-mirror-rtl" />
          </button>
        </StudioSpread>
      ) : null}

      <section className="pu-dateline" aria-label={refreshCopy.snapshot}>
        <p className="pu-dateline__date">
          {refreshCopy.snapshot}{' '}
          <time dateTime={pulse.synced_at} dir="ltr">{pulse.synced_at}</time>
        </p>
        <p className="pu-dateline__boundary">{refreshCopy.boundary}{' '}{copy.savedAgo(ageDays)}</p>
        <button
          type="button"
          data-testid="recent-pulse-refresh"
          className="tm-action"
          onClick={() => setActiveTab('upload')}
        >
          <RefreshCw aria-hidden="true" />
          {refreshCopy.refresh}
        </button>
        <ul aria-label={sources.label}>
          <li className="pu-source">
            <BrandIcon name="spotify" size={16} />
            <span>Spotify · {sources.spotify}</span>
          </li>
          {(data.source_summary?.lastfm_plays ?? 0) > 0 || weeklySummary ? (
            <li className="pu-source">
              <BrandIcon name="lastfm" size={16} />
              <span>Last.fm · {weeklySummary ? sources.lastfmWeekly : sources.lastfm}</span>
            </li>
          ) : null}
          {(data.source_summary?.youtube_plays ?? 0) > 0 ? (
            <li className="pu-source">
              <BrandIcon name="youtube" size={16} />
              <span>YouTube · {sources.youtube}</span>
            </li>
          ) : null}
        </ul>
      </section>

      {facts ? <ArtistShelf facts={facts} /> : null}

      {weeklySummary ? <WeeklyPulsePanel summary={weeklySummary} formatDate={formatDate} /> : null}

      {artists.length > 0 ? (
        <StudioSpread headline={copy.patchHeadline(matched, artists.length)}>
          <p className="studio-body">{copy.patchBody}</p>
          <PatchBay artists={artists} onOpen={openTop} />
        </StudioSpread>
      ) : null}

      {songs.length > 0 ? (
        <StudioSpread
          headline={copy.songsHeadline(knownSongs, songs.length, data.top_tracks?.length || 100)}
        >
          <div className="pu-decks">
            <h3 className="studio-name">{t.pulse.tracksOnRepeat}</h3>
            {songList(pulse.top_tracks, 320, 0)}
            <h3 className="studio-name">{t.pulse.recentlyPlayed}</h3>
            {songList(pulse.recent_tracks, 200, pulse.top_tracks.length)}
          </div>
        </StudioSpread>
      ) : null}

      <section className="studio-panel pu-insight">
        <h2 className="studio-name">{t.pulse.insightTitle}</h2>
        <p className="studio-body">{t.pulse.insightBody(artists.length - matched)}</p>
      </section>

      <SectionNarrative content={t.deepNarratives.pulse} accent="c3" />

      <MethodologyPanel
        eyebrow={t.pulse.methodEyebrow}
        title={t.pulse.methodTitle}
        subtitle={t.pulse.methodSubtitle}
        accent="c3"
        stats={[
          { label: t.dataQuality.sourceTypeLabel, value: t.pulse.sourceValue },
          { label: t.pulse.snapshotAgeLabel, value: t.pulse.snapshotAgeValue(ageDays) },
          {
            label: t.pulse.archiveMatchLabel,
            value: t.pulse.archiveMatchValue(matched, artists.length, matchPct),
          },
          { label: t.pulse.confidenceLabel, value: t.pulse.confidenceValue },
        ]}
        points={t.pulse.methodPoints}
      />

      <p className="pu-disclaimer">{t.pulse.disclaimer}</p>
    </StudioRoom>
  );
}
