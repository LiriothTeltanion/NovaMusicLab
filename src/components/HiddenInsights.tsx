import { useMemo, useRef, type CSSProperties } from 'react';
import type { MusicDnaData } from '../types';
import { useApp } from '../context/AppContext';
import { deriveSourceSummary, getNightRatio, getRecords } from '../utils/analytics';
import { directionFor, localeFor } from '../utils/i18n';
import { localizeGenreName, localizeSourceNote } from '../utils/localizedDatasetText';
import InterpretiveBoundaryNotice from './InterpretiveBoundaryNotice';
import ArtistRecord from './listener/ArtistRecord';
import { buildArtistStory } from './listener/artistStory';
import { findingCopy, SOURCE_NAMES } from './listener/findingCopy';
import { pileUnit, playsByHour, sourceAddition, supportBehindFirst } from './listener/findings';
import GrooveRecord from './listener/GrooveRecord';
import { formatCount, formatShare, isolate, playsOf } from './listener/listenerCopy';
import NightDial from './listener/NightDial';
import SpreadHead from './listener/SpreadHead';
import { useSeenOnce } from './listener/useSeenOnce';
import SectionNarrative from './SectionNarrative';
import { StudioRoom } from './studio';
import './listener/findingRoom.css';

interface HiddenInsightsProps {
  data: MusicDnaData;
}

const SONGS = 8;
const PILES = 4;
const TONES = ['lead', 'steel', 'dim', 'dim', 'dim'] as const;

export default function HiddenInsights({ data }: HiddenInsightsProps) {
  const { t, lang } = useApp();
  const words = t.hiddenInsights;
  const copy = findingCopy(lang);
  const locale = localeFor(lang);
  const pilesRef = useRef<HTMLElement>(null);
  const pilesSeen = useSeenOnce(pilesRef);

  const [first, second, third] = data.top_artists;
  const support = supportBehindFirst(data.top_artists);
  const piles = useMemo(
    () => (support ? [support.first, ...support.supporters].slice(0, PILES) : [])
      .map(artist => ({ artist, story: buildArtistStory(data, artist.name) })),
    [data, support],
  );
  const unit = pileUnit(first?.plays ?? 1);

  const source = deriveSourceSummary(data);
  const addition = sourceAddition(data);
  const songs = data.top_tracks.slice(0, SONGS);
  const hours = playsByHour(data.heatmap);
  const busiest = Math.max(...hours);
  const nightRatio = getNightRatio(data);

  return (
    <StudioRoom className="lst min-w-0 overflow-x-clip" dir={directionFor(lang)}>
      {support && (
        <section ref={pilesRef} data-seen={pilesSeen} className="lst-spread items-end" aria-labelledby="finding-support">
          <div className="lst-span-5 lst-spread__head">
            <p className="studio-headline lst-headline lst-headline--lead">
              {copy.support(support.first.name, support.supporters.map(artist => artist.name), support.needed)}
            </p>
            <div className="studio-body">
              <h2 id="finding-support" className="lst-runin">{words.supportWeightTitle}</h2>{' '}
              <p style={{ display: 'inline' }}>
                {words.supportWeightBody(
                  isolate(first.name),
                  second ? isolate(second.name) : words.secondArtistFallback,
                  second?.plays.toLocaleString(locale) ?? 0,
                  third && isolate(third.name),
                  third?.plays.toLocaleString(locale),
                )}
              </p>
            </div>
            <p className="lst-small">{copy.pile(unit)}</p>
          </div>
          <ol className="lst-span-7 finding-piles">
            {piles.map(({ artist, story }, index) => (
              <li
                key={artist.name}
                className="finding-pile"
                style={{
                  '--finding-records': Math.max(1, Math.round(artist.plays / unit)),
                  '--finding-delay': `${index * 120}ms`,
                } as CSSProperties}
              >
                {story && <ArtistRecord story={story} pixels={260} priority={index === 0} />}
                <span className="finding-pile__stack" aria-hidden="true" />
                <span className="finding-pile__text">
                  <bdi dir="auto" className="lst-name block">{artist.name}</bdi>
                  <span className="lst-small block">{playsOf(artist.plays, lang)}</span>
                  <bdi dir="auto" className="lst-small block">{localizeGenreName(artist.genre, lang)}</bdi>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <SectionNarrative content={t.deepNarratives.insights} accent="c1" />

      <section className="studio-panel grid gap-8" aria-labelledby="finding-sources">
        <header className="lst-spread__head">
          <p className="studio-headline lst-headline">
            {addition && addition.duplicates > 0 ? copy.sources(addition.duplicates) : copy.sourcesSingle}
          </p>
          <div className="studio-body">
            <h2 id="finding-sources" className="lst-runin">{words.sourceCrossCheckTitle}</h2>{' '}
            <p style={{ display: 'inline' }}>
              {words.sourceCrossCheckBody(data.core_metrics.match_rate_pct)} {localizeSourceNote(source, lang)}
              {source.spotify_short_plays > 0 && ` ${words.spotifyShortPlaysNote(source.spotify_short_plays.toLocaleString(locale))}`}
            </p>
          </div>
        </header>
        {addition && (
          <dl className="finding-mix">
            <div>
              <dt><span className="lst-name">{copy.mix}</span><span className="lst-small">{playsOf(addition.reported, lang)}</span></dt>
              <dd>
                <div className="finding-mix__row" aria-hidden="true">
                  {addition.parts.map((part, index) => (
                    <span key={part.key} className="finding-mix__part" data-tone={TONES[index]} style={{ width: `${(part.plays / addition.reported) * 100}%` }} />
                  ))}
                </div>
                <ul className="finding-key mt-3">
                  {addition.parts.map((part, index) => (
                    <li key={part.key} className="lst-small">
                      <span className="finding-mix__part" data-tone={TONES[index]} aria-hidden="true" />
                      <span><strong className="text-[var(--lst-ink)]">{SOURCE_NAMES[part.key]}</strong> {formatCount(part.plays, lang)}</span>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt><span className="lst-name">{copy.counted}</span><span className="lst-small">{playsOf(addition.total, lang)}</span></dt>
              <dd>
                <div className="finding-mix__row" aria-hidden="true">
                  <span className="finding-mix__part" style={{ width: `${(addition.total / addition.reported) * 100}%` }} />
                  <span className="finding-mix__part" data-tone="twice" style={{ width: `${(addition.duplicates / addition.reported) * 100}%` }} />
                </div>
                <ul className="finding-key mt-3">
                  <li className="lst-small">
                    <span className="finding-mix__part" data-tone="twice" aria-hidden="true" />
                    <span>{copy.duplicates}: {formatCount(addition.duplicates, lang)}</span>
                  </li>
                </ul>
              </dd>
            </div>
          </dl>
        )}
      </section>

      {songs.length > 0 && (
        <section className="grid gap-10" aria-labelledby="finding-songs">
          <SpreadHead
            headline={copy.song(songs[0].title, songs[0].artist, songs[0].plays)}
            title={words.timeResistantTracksTitle}
            titleId="finding-songs"
            note={`${words.timeResistantTracksBody(isolate(songs[0].title), isolate(songs[0].artist), songs[1] && isolate(songs[1].title))} ${copy.record}`}
          />
          <GrooveRecord tracks={songs} lang={lang} label={words.timeResistantTracksTitle} />
        </section>
      )}

      <section className="lst-spread items-center" aria-labelledby="finding-night">
        <div className="lst-span-5 grid gap-4">
          <SpreadHead
            headline={copy.night(nightRatio / 100)}
            title={words.nocturnalRegulationTitle}
            titleId="finding-night"
            note={words.nocturnalRegulationBody(nightRatio, getRecords(data).longest_streak_days)}
          />
          {busiest > 0 && <p className="studio-body">{copy.hours(hours.indexOf(busiest), busiest)}</p>}
        </div>
        <div className="lst-span-7">
          <NightDial
            hours={hours}
            label={`${copy.dial}. ${copy.nightKey}: ${formatShare(nightRatio / 100, lang)}. ${copy.hours(hours.indexOf(busiest), busiest)}`}
            value={formatShare(nightRatio / 100, lang)}
            caption={copy.nightKey}
          />
        </div>
      </section>

      <InterpretiveBoundaryNotice lang={lang} />
    </StudioRoom>
  );
}
