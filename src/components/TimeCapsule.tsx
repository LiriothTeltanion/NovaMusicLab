import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowUpRight, Crown, Disc3, ExternalLink, Ghost, Hourglass } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { MusicDnaData, YearlyEra } from '../types';
import { directionFor } from '../utils/i18n';
import { localizeDaypart, localizeEraLabel } from '../utils/localeText';
import { localizeGenreName } from '../utils/localizedDatasetText';
import MethodologyPanel from './MethodologyPanel';
import SectionNarrative from './SectionNarrative';
import { StudioMeter, StudioNumber, StudioPhoto, StudioRoom, StudioSpread } from './studio';
import ArtistFactSheet from './time-memory/ArtistFactSheet';
import ArtistShelf from './time-memory/ArtistShelf';
import RecordCover from './time-memory/RecordCover';
import YearRecord from './time-memory/YearRecord';
import {
  artistFacts,
  artistSleeve,
  eraAnthem,
  loudestMonth,
  monthsOfYear,
  nameKey,
  trackKey,
  type EraAnthem,
} from './time-memory/roomFacts';
import { formatCount } from './time-memory/roomText';
import { timeCapsuleCopy } from './time-memory/timeCapsuleCopy';
import './time-memory/timeCapsule.css';

interface TimeCapsuleProps {
  data: MusicDnaData;
}

interface Capsule {
  era: YearlyEra;
  anthem: EraAnthem;
  faded: boolean;
  yearsAgo: number;
  /** Place of the artist of that year in the whole archive today. */
  rank: number | null;
  genre: string | null;
}

/** The artist who has fallen furthest opens the room: that is what a capsule is for. */
function furthestFall(capsules: readonly Capsule[]): Capsule | undefined {
  return [...capsules].sort((a, b) => (
    (b.rank ?? Number.MAX_SAFE_INTEGER) - (a.rank ?? Number.MAX_SAFE_INTEGER)
    || a.era.year - b.era.year
  ))[0];
}

export default function TimeCapsule({ data }: TimeCapsuleProps) {
  const {
    t, lang, setActiveTab, setSelectedArtistName, setSelectedTrackKey, setTopSubTab,
  } = useApp();
  const copy = timeCapsuleCopy(lang);
  const baseId = useId();
  const tabRefs = useRef(new Map<number, HTMLButtonElement>());
  const [openYear, setOpenYear] = useState<number | null>(null);

  const eras = data.yearly_eras;
  const currentMaxYear = eras.length > 0 ? Math.max(...eras.map(era => era.year)) : 0;

  // The 2 highest years are "now" - too recent to be nostalgia. Everything older is capsule material.
  const recentYears = useMemo(
    () => [...eras].sort((a, b) => b.year - a.year).slice(0, 2).map(era => era.year),
    [eras],
  );

  const capsules = useMemo<Capsule[]>(() => {
    const topTen = new Set(data.top_artists.slice(0, 10).map(artist => nameKey(artist.name)));
    return eras
      .filter(era => !recentYears.includes(era.year))
      .sort((a, b) => a.year - b.year)
      .map(era => {
        const { rank, genre } = artistFacts(data, era.top_artist);
        return {
          era,
          anthem: eraAnthem(data, era),
          faded: !topTen.has(nameKey(era.top_artist)),
          yearsAgo: currentMaxYear - era.year,
          rank,
          genre,
        };
      });
  }, [currentMaxYear, data, eras, recentYears]);

  const fadedCount = capsules.filter(capsule => capsule.faded).length;
  const stillCount = capsules.length - fadedCount;
  const loudestCapsule = Math.max(0, ...capsules.map(capsule => capsule.era.plays));
  const recentStart = recentYears.length > 0 ? Math.min(...recentYears) : currentMaxYear;
  const recentEnd = recentYears.length > 0 ? Math.max(...recentYears) : currentMaxYear;
  const open = capsules.find(capsule => capsule.era.year === openYear) ?? furthestFall(capsules);

  const openDossier = (capsule: Capsule) => {
    const artist = capsule.anthem.artist ?? capsule.era.top_artist;
    setSelectedArtistName(artist);
    setSelectedTrackKey(trackKey(artist, capsule.anthem.title));
    setTopSubTab('tracks');
    setActiveTab('top');
  };

  const openAtlas = (artist: string) => {
    setSelectedArtistName(artist);
    setActiveTab('artist');
  };

  const moveAlongRack = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const forward = directionFor(lang) === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const back = directionFor(lang) === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    const last = capsules.length - 1;
    const target = {
      [forward]: index === last ? 0 : index + 1,
      [back]: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const { year } = capsules[target].era;
    setOpenYear(year);
    tabRefs.current.get(year)?.focus();
  };

  if (!open) {
    return (
      <StudioRoom className="tc">
        <SectionNarrative content={t.deepNarratives.timeCapsule} accent="c2" />
        <div className="studio-panel tc-empty">
          <Hourglass aria-hidden="true" />
          <p className="studio-body">{t.timeCapsule.emptyState}</p>
        </div>
      </StudioRoom>
    );
  }

  const facts = artistFacts(data, open.era.top_artist);
  const sleeve = artistSleeve(facts, open.era.year);
  const months = monthsOfYear(data, open.era.year);
  const peak = loudestMonth(months);
  const missing = months.flatMap((plays, month) => (plays === null ? [month] : []));
  const panelId = `${baseId}-capsule`;
  const tabId = (year: number) => `${baseId}-year-${year}`;

  return (
    <StudioRoom className="tc">
      <div className="tc-open">
        <p className="studio-body">{t.timeCapsule.subtitle}</p>

        <div className="tc-rack" role="tablist" aria-label={copy.rackLabel}>
          {capsules.map((capsule, index) => {
            const { year, top_artist: artist } = capsule.era;
            const cover = artistSleeve(artistFacts(data, artist), year);
            const isOpen = capsule === open;
            return (
              <button
                key={year}
                ref={node => {
                  if (node) tabRefs.current.set(year, node);
                  else tabRefs.current.delete(year);
                }}
                type="button"
                role="tab"
                id={tabId(year)}
                aria-selected={isOpen}
                aria-controls={panelId}
                aria-label={copy.capsuleName(year, artist)}
                tabIndex={isOpen ? 0 : -1}
                className="tc-rack__sleeve tm-focus"
                onClick={() => setOpenYear(year)}
                onKeyDown={event => moveAlongRack(event, index)}
              >
                <RecordCover
                  artist={artist}
                  title={cover.title}
                  kind={cover.kind}
                  size={120}
                  decorative
                />
                <span className="tc-rack__year">{year}</span>
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={panelId} aria-labelledby={tabId(open.era.year)} className="tc-panel">
          <StudioSpread
            mediaFirst
            headline={copy.headline({
              artist: open.era.top_artist,
              year: open.era.year,
              rank: open.rank,
              rankingSize: data.top_artists.length,
              faded: open.faded,
            })}
            media={(
              <figure className="tc-stage" key={open.era.year}>
                <div className="tc-stage__art">
                  <div className="tc-stage__sleeve">
                    <RecordCover
                      artist={open.era.top_artist}
                      title={sleeve.title}
                      kind={sleeve.kind}
                      size={400}
                    />
                  </div>
                  <div className="tc-stage__record">
                    <YearRecord
                      year={open.era.year}
                      months={months}
                      label={copy.recordChart(open.era.year, months)}
                    />
                  </div>
                </div>
                <figcaption>
                  {copy.recordCaption(
                    open.era.year,
                    peak,
                    peak === null ? 0 : months[peak] ?? 0,
                    missing,
                  )}
                  {sleeve.basis === 'none' ? null : ` ${copy.sleeveIs(sleeve.title, sleeve.basis === 'most-played')}`}
                </figcaption>
              </figure>
            )}
          >
            <StudioNumber
              value={open.era.plays}
              label={copy.playsThatYear(open.era.year)}
              unavailable=""
            />
            <p className="studio-body">
              {copy.yearMeaning(open.era.unique_artists, open.era.unique_tracks)}
            </p>
          </StudioSpread>

          <StudioSpread
            headline={copy.artistHeadline(facts.name, facts.oneIn)}
            mediaSide="start"
            media={<StudioPhoto key={facts.name} artist={facts.name} ratio="4 / 3" size={900} />}
          >
            <ArtistFactSheet facts={facts} />
            {facts.songs.length > 0 ? (
              <div className="tc-songs">
                <h3>{copy.songsTitle(facts.name)}</h3>
                <ul>
                  {facts.songs.slice(0, 3).map(song => (
                    <li key={song.title}>
                      <RecordCover artist={song.artist} title={song.title} kind="track" size={56} decorative />
                      <span>
                        <bdi>{song.title}</bdi>
                        <small>{copy.songPlays(song.plays)}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <button type="button" className="tm-action" onClick={() => openAtlas(facts.name)}>
              {copy.openAtlas(facts.name)}
              <ArrowUpRight aria-hidden="true" className="nova-mirror-rtl" />
            </button>
          </StudioSpread>

          <ArtistShelf facts={facts} />
        </div>
      </div>

      <StudioSpread headline={copy.listHeadline(stillCount, capsules.length)}>
        <p className="studio-body">
          {t.timeCapsule.statusLine(fadedCount, stillCount, capsules.length)}
        </p>
        <ol className="tc-list">
          {capsules.map(capsule => {
            const { era, anthem } = capsule;
            const singer = anthem.artist ?? era.top_artist;
            const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(`${singer} ${anthem.title}`)}`;
            const StatusIcon = capsule.faded ? Ghost : Crown;

            return (
              <li key={era.year} className="tc-row" data-faded={capsule.faded}>
                <p className="tc-row__year">
                  {era.year}
                  <small>{t.timeCapsule.yearsAgo(capsule.yearsAgo)}</small>
                </p>
                <div className="tc-row__cover">
                  <RecordCover artist={singer} title={anthem.title} kind="track" size={96} decorative />
                </div>
                <div className="tc-row__names">
                  <h3 className="studio-name">{era.top_artist}</h3>
                  {capsule.genre ? <p>{localizeGenreName(capsule.genre, lang)}</p> : null}
                  <p>
                    <bdi className="tc-row__song">{anthem.title}</bdi>{' '}
                    {copy.songBy(anthem.artist)}
                  </p>
                  <p className="tc-row__status">
                    <StatusIcon aria-hidden="true" />
                    {capsule.faded ? t.timeCapsule.fadedAway : t.timeCapsule.stillInTop}
                  </p>
                  <p className="tc-row__era">{localizeEraLabel(era.era_label, lang)}</p>
                </div>
                <div className="tc-row__figures">
                  <StudioMeter
                    label={t.timeCapsule.playsLabel}
                    value={era.plays}
                    max={loudestCapsule}
                    valueText={formatCount(era.plays, lang)}
                  />
                  <dl>
                    <div>
                      <dt>{t.timeCapsule.diversityLabel}</dt>
                      <dd>{era.diversity_index}</dd>
                    </div>
                    <div>
                      <dt>{t.timeCapsule.daypartLabel}</dt>
                      <dd>{localizeDaypart(era.dominant_daypart, lang)}</dd>
                    </div>
                  </dl>
                </div>
                <div className="tc-row__actions">
                  <button
                    type="button"
                    className="tm-action"
                    onClick={() => openDossier(capsule)}
                  >
                    <Disc3 aria-hidden="true" />
                    <span>
                      {copy.openDossier}
                      <span className="sr-only">{copy.dossierOf(singer, anthem.title)}</span>
                    </span>
                  </button>
                  <a
                    className="tm-action"
                    href={spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${t.timeCapsule.listenAgain}: ${singer} — ${anthem.title} (${copy.newTab})`}
                  >
                    <ExternalLink aria-hidden="true" className="nova-mirror-rtl" />
                    {t.timeCapsule.listenAgain}
                  </a>
                </div>
              </li>
            );
          })}
        </ol>
      </StudioSpread>

      <SectionNarrative content={t.deepNarratives.timeCapsule} accent="c2" />

      <MethodologyPanel
        eyebrow={t.timeCapsule.methodEyebrow}
        title={t.timeCapsule.methodTitle}
        subtitle={t.timeCapsule.methodSubtitle}
        accent="c2"
        stats={[
          {
            label: t.timeCapsule.methodStats.closedEras,
            value: formatCount(capsules.length, lang),
            note: t.timeCapsule.methodStats.closedErasNote,
          },
          {
            label: t.timeCapsule.methodStats.recentWindow,
            value: t.timeCapsule.methodStats.recentWindowValue(recentStart, recentEnd),
            note: t.timeCapsule.methodStats.recentWindowNote,
          },
          {
            label: t.timeCapsule.methodStats.matchRule,
            value: t.timeCapsule.methodStats.matchRuleValue,
          },
          {
            label: t.timeCapsule.methodStats.confidence,
            value: t.timeCapsule.methodStats.confidenceValue,
          },
        ]}
        points={t.timeCapsule.methodPoints}
      />
    </StudioRoom>
  );
}
