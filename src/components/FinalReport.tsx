import { useMemo, useRef, type ReactNode } from 'react';
import { Printer } from 'lucide-react';
import type { MusicDnaData } from '../types';
import { useApp } from '../context/AppContext';
import { deriveSourceSummary, getNightRatio, getPeakYear, getRecords, getTwoYearPeak } from '../utils/analytics';
import { directionFor, localeFor, pickLanguage } from '../utils/i18n';
import { buildArchetypes, buildArtistProfile, DEMO_ARCHIVE_ALIAS } from '../utils/identityEngine';
import CountUp from './CountUp';
import InterpretiveBoundaryNotice from './InterpretiveBoundaryNotice';
import ArtistPicture from './listener/ArtistPicture';
import ArtistRecord from './listener/ArtistRecord';
import { buildArtistStory, type ArtistStory } from './listener/artistStory';
import { linerCopy } from './listener/linerCopy';
import { formatList, isolate, playsOf } from './listener/listenerCopy';
import { artistsOfArchetype } from './listener/mixerEvidence';
import Sleeve from './listener/Sleeve';
import Turntable from './listener/Turntable';
import { useActiveChapter } from './listener/useActiveChapter';
import { useSeenOnce } from './listener/useSeenOnce';
import MuseumPoster from './MuseumPoster';
import SectionNarrative from './SectionNarrative';
import { StudioRoom } from './studio';
import './listener/linerRoom.css';

interface FinalReportProps {
  data: MusicDnaData;
  /** True for a visitor's own uploaded archive; false for the bundled demo archive. */
  isPersonalArchive?: boolean;
}

interface Chapter {
  roman: string;
  title: string;
  body: ReactNode;
  quote?: string;
  /** The record that plays while this chapter is read, and why it is there. */
  record: ReactNode;
  caption: string;
  extra?: ReactNode;
}

/** A figure inside a sentence. The label stays its own element. */
function Figure({ label, value }: { label: string; value: string | number }) {
  return <><strong><bdi dir="auto">{value}</bdi></strong> <span>{label}</span></>;
}

export default function FinalReport({ data, isPersonalArchive = false }: FinalReportProps) {
  const { t, lang } = useApp();
  const locale = localeFor(lang);
  const tr = t.finalReport;
  const copy = linerCopy(lang);
  const essayRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLElement>(null);
  const coverSeen = useSeenOnce(coverRef);
  const chapter = useActiveChapter(essayRef, '.liner-chapter');
  const m = data.core_metrics;
  const topArtist = data.top_artists[0]?.name ?? pickLanguage(lang, { en: 'Unknown Artist', es: 'Artista Desconocido', he: 'אמן לא ידוע' });
  const topTrack  = data.top_tracks[0]?.title  ?? pickLanguage(lang, { en: 'Unknown Track', es: 'Canción Desconocida', he: 'שיר לא ידוע' });
  // Derived live from the real top_artists/top_tracks, per current language -
  // the alias and sound description always match the archive on screen. Only
  // the bundled demo archive pins a fixed alias.
  const profile = useMemo(
    () => buildArtistProfile(data.top_artists, data.top_tracks, lang, isPersonalArchive ? undefined : { fixedAlias: DEMO_ARCHIVE_ALIAS }),
    [data.top_artists, data.top_tracks, lang, isPersonalArchive]
  );
  // The essay's "origin era" (Section II) and "archetype" (Section III) used
  // to cite one fixed artist/year/label for every archive - now both are
  // read straight from this archive's own real yearly_eras/top_artists.
  const earliestEra = useMemo(
    () => [...data.yearly_eras].sort((a, b) => a.year - b.year)[0],
    [data.yearly_eras]
  );
  const originYear = earliestEra?.year ?? pickLanguage(lang, { en: 'the start', es: 'el inicio', he: 'ההתחלה' });
  const archiveYearSpan = useMemo(() => {
    const years = data.yearly_eras
      .filter(era => era.plays > 0 && Number.isFinite(era.year))
      .map(era => era.year);
    if (years.length === 0) return null;
    if (years.length === 1) return 1;
    return Math.max(1, Math.max(...years) - Math.min(...years));
  }, [data.yearly_eras]);
  const originArtist = earliestEra?.top_artist ?? topArtist;
  const heroArchetype = useMemo(
    () => buildArchetypes(data.top_artists, lang)[0]?.name ?? tr.s3Archetype,
    [data.top_artists, lang, tr.s3Archetype]
  );
  const nr = getNightRatio(data);
  const records = getRecords(data);
  const peakPair = getTwoYearPeak(data.yearly_eras);
  const peakYear = getPeakYear(data);
  const source = deriveSourceSummary(data);
  const recentYears = [...data.yearly_eras]
    .sort((a, b) => b.year - a.year)
    .slice(0, 2)
    .map(era => era.year);
  const currentTopTen = data.top_artists.slice(0, 10).map(artist => artist.name.toLowerCase());
  const closedCapsules = data.yearly_eras
    .filter(era => !recentYears.includes(era.year))
    .sort((a, b) => a.year - b.year);
  const fadedCapsules = closedCapsules.filter(era => !currentTopTen.includes(era.top_artist.toLowerCase())).length;
  const reportConfidence = source.source_type === 'merged'
    ? 90
    : source.source_type === 'spotify'
      ? 78
      : source.source_type === 'lastfm'
        ? 74
        : 62;

  const leader = useMemo(() => buildArtistStory(data, data.top_artists[0]?.name ?? ''), [data]);
  const origin = useMemo(() => buildArtistStory(data, originArtist), [data, originArtist]);
  const archetypeStories = useMemo(() => {
    const name = buildArchetypes(data.top_artists, 'en')[0]?.name;
    return (name ? artistsOfArchetype(data.top_artists, name) : [])
      .map(artist => buildArtistStory(data, artist.name))
      .filter((story): story is ArtistStory => story !== null);
  }, [data]);
  const albums = data.top_albums.slice(0, 12);
  const song = data.top_tracks[0];
  const album = (artist: string, title: string) => <Sleeve key={`${artist}-${title}`} artist={artist} title={title} pixels={320} decorative />;

  const chapters: Chapter[] = [
    {
      roman: tr.s1Roman,
      title: tr.s1Title,
      body: (
        <>
          {tr.s1Pre} <Figure label={tr.s1ScrobblesLabel} value={m.total_plays.toLocaleString(locale)} />
          {tr.s1Mid(originYear)} <Figure label={tr.s1HoursLabel} value={Math.round(m.listening_hours).toLocaleString(locale)} />
          {/* Hebrew brings its own full stop. */}
          {tr.s1Post.startsWith('.') ? '' : '.'}{tr.s1Post}
        </>
      ),
      quote: tr.s1Quote,
      record: album(albums[0]?.artist ?? topArtist, albums[0]?.title ?? topArtist),
      caption: albums[0] ? `${isolate(albums[0].title)}, ${isolate(albums[0].artist)}: ${playsOf(albums[0].plays, lang)}` : '',
      extra: albums.length > 1 && (
        <ul className="liner-strip" aria-label={copy.records}>
          {albums.map(row => (
            <li key={`${row.artist}-${row.title}`}>
              <Sleeve artist={row.artist} title={row.title} pixels={140} />
              <span className="lst-small">{playsOf(row.plays, lang)}</span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      roman: tr.s2Roman,
      title: tr.s2Title,
      body: (
        <>
          {tr.s2Pre(originYear)} <strong><bdi dir="auto">{originArtist}</bdi></strong> {tr.s2ArtistIntro}{' '}
          <Figure label={tr.s2StreakLabel} value={records.longest_streak_days || copy.missing} /> {tr.s2Mid(peakPair.label)}{' '}
          <Figure label={tr.s2CombinedLabel} value={peakPair.plays.toLocaleString(locale)} />.
        </>
      ),
      quote: tr.s2Quote(isolate(topTrack)),
      record: origin ? <ArtistRecord key={origin.name} story={origin} pixels={320} /> : album(originArtist, originArtist),
      caption: copy.first(originArtist, originYear),
    },
    {
      roman: tr.s3Roman,
      title: tr.s3Title,
      body: (
        <>
          {tr.s3Pre} <Figure label={tr.s3ArtistsLabel} value={m.unique_artists.toLocaleString(locale)} />{' '}
          {tr.s3Mid} <Figure label={tr.s3TracksLabel} value={m.unique_tracks.toLocaleString(locale)} />{' '}
          {tr.s3ArchetypeIntro} <strong><bdi dir="auto">{heroArchetype}</bdi></strong>.{' '}
          {tr.s3NightIntro} <strong>{tr.s3NightLabel(nr)}</strong> {tr.s3Post}
        </>
      ),
      quote: tr.s3Quote,
      record: archetypeStories[1] ?? archetypeStories[0]
        ? <ArtistRecord key="archetype" story={archetypeStories[1] ?? archetypeStories[0]} pixels={320} />
        : album(topArtist, topArtist),
      caption: archetypeStories.length > 1 ? copy.archetype(formatList(archetypeStories.map(story => story.name), lang)) : '',
    },
    {
      roman: tr.s4Roman,
      title: tr.s4Title,
      body: <>{tr.s4Pre} <strong><bdi dir="auto">{profile.alias}</bdi></strong> {tr.s4Post(profile.sound)}</>,
      quote: tr.s4Quote,
      record: album(profile.alias, profile.alias),
      caption: copy.alias,
    },
    {
      roman: tr.s5Roman,
      title: tr.s5Title,
      body: (
        <>
          {tr.s5Pre} <Figure label={tr.s5DaysLabel} value={m.active_days.toLocaleString(locale)} />{' '}
          {tr.s5Post(isolate(topArtist), isolate(topTrack))}
        </>
      ),
      record: song
        ? <Sleeve key="song" artist={song.artist} title={song.title} kind="track" pixels={320} decorative />
        : album(topArtist, topTrack),
      caption: song ? copy.song(song.title, song.artist) : '',
    },
    {
      roman: tr.s6Roman,
      title: tr.s6Title,
      body: (
        <>
          {tr.s6Pre} <Figure label={tr.s6CapsulesLabel} value={closedCapsules.length.toLocaleString(locale)} />,{' '}
          <Figure label={tr.s6WrappedLabel} value={peakYear?.year ?? copy.missing} />,{' '}
          <Figure label={tr.s6ConfidenceLabel} value={`${reportConfidence}%`} />{' '}
          {tr.s6Mid(fadedCapsules)} {tr.s6Post}
        </>
      ),
      quote: tr.s6Quote,
      record: leader ? <ArtistRecord key={`${leader.name}-last`} story={leader} pixels={320} /> : album(topArtist, topArtist),
      caption: leader ? `${isolate(leader.name)}: ${playsOf(leader.plays, lang)}` : '',
      extra: closedCapsules.length > 0 && (
        <ol className="liner-strip" aria-label={copy.capsules}>
          {closedCapsules.map(era => {
            const story = buildArtistStory(data, era.top_artist);
            return (
              <li key={era.year}>
                {story
                  ? <ArtistRecord story={story} pixels={140} />
                  : <Sleeve artist={era.top_artist} title={era.top_artist} pixels={140} decorative />}
                <span className="lst-name">{era.year}</span>
                <bdi dir="auto" className="lst-small">{era.top_artist}</bdi>
              </li>
            );
          })}
        </ol>
      ),
    },
  ];

  const goTo = (index: number) => {
    const target = essayRef.current?.querySelectorAll<HTMLElement>('.liner-chapter')[index];
    target?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    target?.querySelector<HTMLElement>('h4')?.focus({ preventScroll: true });
  };
  const playing = chapters[Math.min(chapter, chapters.length - 1)];

  return (
    <StudioRoom className="lst min-w-0 overflow-x-clip" dir={directionFor(lang)}>
      <section ref={coverRef} data-seen={coverSeen} className="lst-front" aria-labelledby="liner-cover">
        <div className="lst-front__copy">
          <h3 id="liner-cover" className="studio-headline lst-headline lst-headline--lead">
            {tr.coverHeadlinePre}<span>{tr.coverHeadlineHighlight(archiveYearSpan)}</span>{' '}{tr.coverHeadlinePost(archiveYearSpan)}
          </h3>
          <p className="studio-body">
            {tr.coverSubtitlePre}<bdi dir="auto" className="font-semibold text-[var(--lst-ink)]">{profile.alias}</bdi>.{' '}
            {tr.coverBadge.split(' · ').join(', ')}.
          </p>
        </div>
        <div className="lst-front__facts">
          <dl className="liner-stats">
            {[
              { label: tr.statScrobbles, value: m.total_plays },
              { label: tr.statHours, value: m.listening_hours },
              { label: tr.statArtists, value: m.unique_artists },
              { label: tr.statTracks, value: m.unique_tracks },
            ].map(({ label, value }, index) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd><CountUp target={value} duration={1.6} delay={index * 0.1} /></dd>
              </div>
            ))}
          </dl>
          <button type="button" onClick={() => window.print()} className="lst-button liner-print justify-self-start">
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{tr.printButton}</span>
          </button>
        </div>
        {leader && <ArtistPicture story={leader} lang={lang} priority className="lst-front__picture" />}
      </section>

      <SectionNarrative content={t.deepNarratives.report} accent="c1" />

      <div ref={essayRef} className="liner-essay">
        <div className="liner-side">
          <div className="liner-side__stay">
            <Turntable chapter={chapter} chapters={chapters.length}>{playing.record}</Turntable>
            <p className="lst-small" aria-hidden="true">{playing.caption}</p>
            <nav aria-label={copy.chapters}>
              <ol className="liner-track">
                {chapters.map((row, index) => (
                  <li key={row.roman}>
                    <button type="button" aria-label={copy.chapter(row.roman, row.title)} aria-current={index === chapter} onClick={() => goTo(index)}>
                      <span dir="ltr">{row.roman}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </div>
        <div className="liner-chapters">
          {chapters.map(row => (
            <section key={row.roman} className="liner-chapter" aria-labelledby={`liner-${row.roman}`}>
              <h4 id={`liner-${row.roman}`} tabIndex={-1} className="studio-name">{row.title}</h4>
              <div className="liner-inline" aria-hidden="true">{row.record}</div>
              <p className="studio-body">{row.body}</p>
              {row.caption && <p className="lst-small">{row.caption}</p>}
              {row.quote && <p className="liner-quote">{row.quote}</p>}
              {row.extra}
            </section>
          ))}
        </div>
      </div>

      <MuseumPoster data={data} isPersonalArchive={isPersonalArchive} />

      <footer className="grid gap-6">
        <ol className="liner-thanks" aria-label={copy.thanks}>
          {data.top_artists.slice(0, 5).map(artist => {
            const story = buildArtistStory(data, artist.name);
            return (
              <li key={artist.name}>
                {story && <ArtistRecord story={story} pixels={220} />}
                <bdi dir="auto" className="lst-name">{artist.name}</bdi>
              </li>
            );
          })}
        </ol>
        <p>
          <bdi dir="auto" className="lst-name block text-xl">{profile.alias}</bdi>
          <span className="lst-small">{tr.footerSubtitle.split(' · ').join(', ')}</span>
        </p>
      </footer>

      <InterpretiveBoundaryNotice lang={lang} />
    </StudioRoom>
  );
}
