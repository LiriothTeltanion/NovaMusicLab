import { useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowUpRight, Download, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { MusicDnaData } from '../types';
import MethodologyPanel from './MethodologyPanel';
import SectionNarrative from './SectionNarrative';
import { StudioPhoto, StudioRoom, StudioSpread, StudioWave } from './studio';
import ArtistFactSheet from './time-memory/ArtistFactSheet';
import ArtistShelf from './time-memory/ArtistShelf';
import RecordCover from './time-memory/RecordCover';
import YearPoster from './time-memory/YearPoster';
import { downloadImage, posterToPng } from './time-memory/posterExport';
import {
  artistFacts,
  artistSleeve,
  eraAnthem,
  loudestMonth,
  monthsOfYear,
  trackKey,
} from './time-memory/roomFacts';
import { formatCount } from './time-memory/roomText';
import { wrappedCopy, type PosterLayout } from './time-memory/wrappedCopy';
import { contactSheet, loopsOfYear, yearStory } from './time-memory/yearKeepsakes';
import './time-memory/wrapped.css';

interface WrappedCardProps {
  data: MusicDnaData;
}

const LAYOUTS: readonly PosterLayout[] = ['cover', 'grooves', 'sheet'];
const MOST_LOOPS = 8;

export default function WrappedCard({ data }: WrappedCardProps) {
  const {
    tc, t, lang, setActiveTab, setSelectedArtistName, setSelectedTrackKey, setTopSubTab,
  } = useApp();
  const copy = wrappedCopy(lang);
  const eras = data.yearly_eras;
  const posterRef = useRef<HTMLElement>(null);

  // Default = year with most plays
  const defaultYear = useMemo(
    () => eras.reduce((best, era) => (era.plays > best.plays ? era : best), eras[0])?.year,
    [eras],
  );
  const [selectedYear, setSelectedYear] = useState(defaultYear);
  const [wantedLayout, setWantedLayout] = useState<PosterLayout>('cover');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);

  const era = eras.find(entry => entry.year === selectedYear) ?? eras[0];
  const sheet = useMemo(() => (era ? contactSheet(data, era) : []), [data, era]);
  if (!era) return null;

  const layout = wantedLayout === 'sheet' && sheet.length === 0 ? 'cover' : wantedLayout;
  const facts = artistFacts(data, era.top_artist);
  const anthem = eraAnthem(data, era);
  const loops = loopsOfYear(data, era.year);
  const months = monthsOfYear(data, era.year);
  const peak = loudestMonth(months);
  const knownMonths = months.filter((plays): plays is number => plays !== null);

  const selectYear = (year: number) => {
    if (year === era.year) return;
    setSelectedYear(year);
    setDownloadError(false);
    // On a phone the wall sits under the poster, so bring the new one back.
    posterRef.current?.scrollIntoView?.({ block: 'nearest' });
    if (posterRef.current?.closest<HTMLElement>('[data-motion]')?.dataset.motion === 'static') return;
    void confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.55 },
      colors: [tc.c1, tc.c2, tc.c3, tc.c4, '#ffffff'],
      startVelocity: 30,
      gravity: 0.9,
      ticks: 160,
      disableForReducedMotion: true,
    });
  };

  const download = async () => {
    if (!posterRef.current || downloading) return;
    setDownloading(true);
    setDownloadError(false);
    try {
      downloadImage(await posterToPng(posterRef.current), `nova-wrapped-${era.year}.png`);
    } catch (error) {
      console.error('WrappedCard PNG export failed:', error);
      setDownloadError(true);
    } finally {
      setDownloading(false);
    }
  };

  const openTopArtist = () => {
    setSelectedArtistName(era.top_artist);
    setTopSubTab('artists');
    setActiveTab('top');
  };

  const openSong = () => {
    const artist = anthem.artist ?? era.top_artist;
    setSelectedArtistName(artist);
    setSelectedTrackKey(trackKey(artist, anthem.title));
    setTopSubTab('tracks');
    setActiveTab('top');
  };

  const openAtlas = () => {
    setSelectedArtistName(facts.name);
    setActiveTab('artist');
  };

  return (
    <StudioRoom className="wr">
      <StudioSpread
        mediaFirst
        headline={copy.yearHeadline(era.year, yearStory(data, era))}
        media={(
          <div className="wr-print">
            <span className="wr-print__slot studio-steel" aria-hidden="true" />
            <div className="wr-print__window">
              <div className="wr-print__feed" key={`${era.year}-${layout}`}>
                <YearPoster
                  ref={posterRef}
                  era={era}
                  layout={layout}
                  anthem={anthem}
                  sleeve={artistSleeve(facts, era.year)}
                  months={months}
                  sheet={sheet}
                  onOpenArtist={openTopArtist}
                  onOpenSong={openSong}
                />
              </div>
            </div>
          </div>
        )}
      >
        <div className="wr-wall" role="group" aria-label={copy.wall}>
          {eras.map(entry => {
            const sleeve = artistSleeve(artistFacts(data, entry.top_artist), entry.year);
            return (
              <button
                key={entry.year}
                type="button"
                className="wr-wall__poster tm-focus"
                aria-pressed={entry.year === era.year}
                onClick={() => selectYear(entry.year)}
              >
                <RecordCover
                  artist={entry.top_artist}
                  title={sleeve.title}
                  kind={sleeve.kind}
                  size={160}
                  decorative
                />
                <span>{entry.year}</span>
              </button>
            );
          })}
        </div>

        <fieldset className="wr-layouts">
          <legend>{copy.layout}</legend>
          <div className="tm-keys">
            {LAYOUTS.map(option => (
              <label key={option} className="tm-key wr-layouts__key studio-steel">
                <input
                  type="radio"
                  name="wrapped-layout"
                  value={option}
                  checked={layout === option}
                  disabled={option === 'sheet' && sheet.length === 0}
                  onChange={() => setWantedLayout(option)}
                />
                {copy.layouts[option]}
              </label>
            ))}
          </div>
          <p>{copy.layoutMeaning[layout]}{sheet.length === 0 ? ` ${copy.sheetMissing(era.year)}` : null}</p>
        </fieldset>

        <button type="button" className="tm-action" onClick={download} disabled={downloading}>
          {downloading
            ? <Loader2 aria-hidden="true" className="wr-spinner" />
            : <Download aria-hidden="true" />}
          {downloading ? t.wrapped.downloading : t.wrapped.downloadPng}
        </button>
        {downloadError ? <p role="alert" className="wr-error">{t.wrapped.downloadError}</p> : null}
      </StudioSpread>

      <StudioSpread
        headline={copy.artistHeadline(facts.name, facts.yearsLed, era.year)}
        mediaSide="start"
        media={<StudioPhoto key={facts.name} artist={facts.name} ratio="4 / 3" size={900} />}
      >
        <ArtistFactSheet facts={facts} />
        <button type="button" className="tm-action" onClick={openAtlas}>
          {copy.openAtlas(facts.name)}
          <ArrowUpRight aria-hidden="true" className="nova-mirror-rtl" />
        </button>
      </StudioSpread>
      <ArtistShelf facts={facts} />

      {loops.length > 0 ? (
        <StudioSpread headline={copy.loopsHeadline(loops.length, era.year)}>
          <p className="studio-body">{copy.loopsBody}</p>
          <ul className="wr-loops">
            {loops.slice(0, MOST_LOOPS).map(loop => (
              <li key={trackKey(loop.artist, loop.track)}>
                <RecordCover artist={loop.artist} title={loop.track} kind="track" size={320} decorative />
                <p className="wr-loops__song"><bdi>{loop.track}</bdi></p>
                <p><bdi>{loop.artist}</bdi></p>
                <p>{copy.loopOn(loop.count, loop.date.slice(0, 10))}</p>
              </li>
            ))}
          </ul>
        </StudioSpread>
      ) : null}

      <section className="wr-reading studio-panel" aria-labelledby="wrapped-reading">
        {peak !== null ? (
          <h2 className="studio-name">{copy.monthHeadline(peak, months[peak] ?? 0, era.year)}</h2>
        ) : null}
        {knownMonths.length > 1 ? (
          <StudioWave values={knownMonths} label={copy.monthsChart(era.year, months)} />
        ) : null}
        <h3 id="wrapped-reading">{t.wrapped.selectedInsightTitle}</h3>
        <p className="studio-body">
          {t.wrapped.selectedInsightBody(
            era.year,
            formatCount(era.plays, lang),
            era.top_artist,
            era.top_track,
          )}
        </p>
      </section>

      <SectionNarrative content={t.deepNarratives.wrapped} accent="c1" />

      <MethodologyPanel
        eyebrow={t.wrapped.methodEyebrow}
        title={t.wrapped.methodTitle}
        subtitle={t.wrapped.methodSubtitle}
        accent="c1"
        stats={[
          { label: t.wrapped.methodStats.selectedYear, value: String(era.year) },
          { label: t.wrapped.methodStats.selectionRule, value: t.wrapped.methodStats.selectionRuleValue },
          { label: t.wrapped.methodStats.source, value: t.wrapped.methodStats.sourceValue },
          { label: t.wrapped.methodStats.export, value: t.wrapped.methodStats.exportValue },
        ]}
        points={t.wrapped.methodPoints}
      />
    </StudioRoom>
  );
}
