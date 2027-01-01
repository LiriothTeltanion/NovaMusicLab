import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useApp } from '../../context/AppContext';
import { useImageLoadTimeout } from '../../hooks/useImageLoadTimeout';
import { localizeCountryName, localizeGenreName } from '../../utils/localizedDatasetText';
import { pickLanguage } from '../../utils/i18n';
import { optimizeRemoteImageUrl } from '../../utils/remoteImage';
import { hashSeed } from '../../utils/seededRandom';
import ArtistAvatar from '../ArtistAvatar';
import { artMapsVersion, ensureArtMaps, lookupArt, subscribeArtMaps } from '../artMaps';
import { StudioPhoto } from '../studio';
import { artistKey, useArtistFacts } from './artistFacts';
import { formatCount, listYears, type ArtistStory } from './stories';
import './evidence.css';

/**
 * Pieces the six evidence rooms share on top of the museum's studio kit:
 * covers that fill any box, credited portraits, liner notes and bare level
 * bars. They live inside `<StudioRoom className="ev-room">`.
 */

const join = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(' ');

/** Lights of a mixing desk without words, for a figure already printed beside them. */
export function LevelBar({ ratio, className }: {
  /** From 0 to 1. */
  ratio: number;
  className?: string;
}) {
  const safe = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
  return (
    <span className={join('studio-meter__track ev-level', className)} aria-hidden="true">
      <span className="studio-meter__fill ev-level__fill" style={{ inlineSize: `${safe * 100}%` }} />
    </span>
  );
}

/** The picture on one tile. Keyed by its address, so a new record starts clean. */
function TileImage({ original, size, alt, onMissing }: {
  original: string;
  size: number;
  alt: string;
  onMissing: () => void;
}) {
  const optimized = optimizeRemoteImageUrl(original, size);
  const [src, setSrc] = useState(optimized);
  const [loaded, setLoaded] = useState(false);
  const advance = useCallback(() => {
    if (src !== original) setSrc(original);
    else onMissing();
  }, [onMissing, original, src]);

  // A lazy image far below the fold has not been asked for yet, so the clock
  // that gives up on a silent server only starts once the tile comes near.
  const imageRef = useRef<HTMLImageElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const image = imageRef.current;
    if (!image || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: '200px' });
    observer.observe(image);
    return () => observer.disconnect();
  }, []);
  useImageLoadTimeout(near && !loaded, src, advance);

  return (
    <img
      ref={imageRef}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      width={size}
      height={size}
      onLoad={() => setLoaded(true)}
      onError={advance}
      className={loaded ? 'ev-tile__image is-loaded' : 'ev-tile__image'}
    />
  );
}

// Cool inks only: a tile without a picture still belongs to the blue studio.
const TILE_HUES = [196, 205, 214, 224, 236, 250, 184, 172];

export interface CoverTileProps {
  artist: string;
  title: string;
  kind?: 'album' | 'track';
  /** Widest size the tile is drawn at, in pixels. Picks the image width. */
  size: number;
  /** Empty alternative text, for covers whose record is named right beside them. */
  decorative?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * A cover that fills its box, for walls, labels and marks on a chart. Without
 * a picture on file it prints the title and the artist on colour, the way a
 * plain sleeve would: never a grey square and never a generic icon.
 */
export function CoverTile({
  artist,
  title,
  kind = 'album',
  size,
  decorative = false,
  className,
  style,
}: CoverTileProps) {
  const [missing, setMissing] = useState<string | null>(null);
  ensureArtMaps(kind);
  if (kind === 'track') ensureArtMaps('album');
  useSyncExternalStore(subscribeArtMaps, artMapsVersion, artMapsVersion);

  const original = lookupArt(kind, `${artistKey(artist)}|||${artistKey(title)}`)?.thumb;
  const shown = original && original !== missing ? original : undefined;
  const markMissing = useCallback(() => setMissing(original ?? null), [original]);
  const hue = TILE_HUES[hashSeed(artist + title) % TILE_HUES.length];
  const label = `${title}, ${artist}`;
  const named = !decorative && !shown;

  return (
    <span
      className={join('ev-tile', className)}
      style={{ '--ev-hue': hue, ...style } as React.CSSProperties}
      role={named ? 'img' : undefined}
      aria-label={named ? label : undefined}
    >
      {/* Painted as generated content: the title is a picture of the sleeve here,
          and the real text sits beside it or in the image's own name. */}
      <span className="ev-tile__type" data-title={title} data-artist={artist} aria-hidden="true" />
      {shown ? (
        <TileImage key={shown} original={shown} size={size} alt={decorative ? '' : label} onMissing={markMissing} />
      ) : null}
    </span>
  );
}

/**
 * Artist portrait. A photo with a named author and a declared licence is shown
 * large with both printed under it. Anyone else gets their most-played record
 * with a small portrait on it, because an uncredited photo stays a thumbnail.
 */
export function ArtistPhoto({ name, record, size = 720, ratio = '4 / 3', priority = false }: {
  name: string;
  record?: { title: string } | null;
  /** Widest size in pixels, used to pick the file. */
  size?: number;
  ratio?: string;
  priority?: boolean;
}) {
  const { lang } = useApp();
  const photo = useArtistFacts(name)?.photo ?? null;
  const word = pickLanguage(lang, { en: 'Photo', es: 'Foto', he: 'צילום' });

  if (photo || !record) {
    return (
      <StudioPhoto
        artist={name}
        size={size}
        ratio={ratio}
        priority={priority}
        credit={photo
          ? { text: `${word}: \u2068${photo.author}\u2069, \u2068${photo.license}\u2069`, href: photo.sourceUrl }
          : undefined}
      />
    );
  }
  return (
    <div className="ev-stand-in">
      <CoverTile artist={name} title={record.title} size={size} />
      <span className="ev-stand-in__face"><ArtistAvatar name={name} size={96} tooltip={false} /></span>
    </div>
  );
}

/** What the archive and the reviewed catalogue know about one artist, as a short list. */
export function LinerNotes({ story }: { story: ArtistStory }) {
  const { lang } = useApp();
  const facts = useArtistFacts(story.name);
  const copy = pickLanguage(lang, {
    en: {
      plays: 'Plays', rank: 'Place', from: 'From', genre: 'Genre', active: 'Active', record: 'Top record', song: 'Top song',
      led: 'Led the year', members: 'In the band', songs: 'Songs in the top 100',
      since: (begin: number, end: number | null) => (end ? `${begin} to ${end}` : `Since ${begin}`),
    },
    es: {
      plays: 'Reproducciones', rank: 'Puesto', from: 'De', genre: 'Género', active: 'En activo', record: 'Disco más oído', song: 'Canción más oída',
      led: 'Lideró', members: 'En la banda', songs: 'Canciones en el top 100',
      since: (begin: number, end: number | null) => (end ? `De ${begin} a ${end}` : `Desde ${begin}`),
    },
    he: {
      plays: 'השמעות', rank: 'מקום', from: 'ארץ', genre: 'ז׳אנר', active: 'פעילות', record: 'האלבום המושמע ביותר', song: 'השיר המושמע ביותר',
      led: 'הוביל את שנת', members: 'בלהקה', songs: 'שירים ב־100 המובילים',
      since: (begin: number, end: number | null) => (end ? `${begin} עד ${end}` : `מאז ${begin}`),
    },
  });
  const number = (value: number) => <span className="nova-number-ltr">{formatCount(value, lang)}</span>;
  const titled = (item: { title: string; plays: number }) => (
    <><bdi>{item.title}</bdi>{' '}<span className="ev-notes__count">{number(item.plays)}</span></>
  );
  const members = facts?.members ?? [];
  const rows: Array<{ term: string; value: React.ReactNode }> = [
    { term: copy.plays, value: number(story.plays) },
    { term: copy.rank, value: number(story.rank) },
    { term: copy.led, value: story.yearsLed.length ? listYears(story.yearsLed, lang) : null },
    { term: copy.from, value: story.country && story.country !== 'Unknown' ? localizeCountryName(story.country, lang) : null },
    { term: copy.genre, value: story.genre ? <bdi>{localizeGenreName(story.genre, lang)}</bdi> : null },
    { term: copy.active, value: facts?.begin ? copy.since(facts.begin, facts.end) : null },
    {
      term: copy.members,
      value: members.length ? members.map((member, index) => (
        <React.Fragment key={member}>{index ? ', ' : ''}<bdi>{member}</bdi></React.Fragment>
      )) : null,
    },
    { term: copy.record, value: story.record ? titled(story.record) : null },
    { term: copy.song, value: story.song ? titled(story.song) : null },
    { term: copy.songs, value: story.songsInTop > 1 ? number(story.songsInTop) : null },
  ];

  return (
    <dl className="ev-notes">
      {rows.filter(row => row.value !== null).map(row => (
        <div key={row.term} className="ev-notes__row">
          <dt>{row.term}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Opens an artist's own room from anywhere in these rooms. */
export function useOpenArtist() {
  const { setActiveTab, setSelectedArtistName, setTopSubTab } = useApp();
  return useCallback((name: string) => {
    setSelectedArtistName(name);
    setTopSubTab('artists');
    setActiveTab('top');
  }, [setActiveTab, setSelectedArtistName, setTopSubTab]);
}
