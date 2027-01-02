import { useCallback, useLayoutEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { useImageLoadTimeout } from '../../hooks/useImageLoadTimeout';
import { optimizeRemoteImageUrl } from '../../utils/remoteImage';
import { hashSeed } from '../../utils/seededRandom';
import { artMapsVersion, ensureArtMaps, lookupArt, subscribeArtMaps } from '../artMaps';
import { artistKey } from './artistStory';
import './listener.css';

interface SleeveProps {
  artist: string;
  title: string;
  kind?: 'album' | 'track';
  /** Largest size in CSS pixels this sleeve is drawn at; picks the image file. */
  pixels?: number;
  /** How far the record sits outside its sleeve. */
  disc?: 'in' | 'peek' | 'out';
  /** 0 to 1. Lights that part of the record's rim. */
  share?: number;
  priority?: boolean;
  /** Set when the text beside the sleeve already names the record. */
  decorative?: boolean;
  className?: string;
}

/**
 * A record in its sleeve: the real cover when the archive has one, the title
 * set in type when it does not. It fills the width it is given, which is what
 * lets a wall of records reflow, and the record's rim can show one real share.
 */
export default function Sleeve({
  artist,
  title,
  kind = 'album',
  pixels = 320,
  disc = 'in',
  share,
  priority = false,
  decorative = false,
  className = '',
}: SleeveProps) {
  ensureArtMaps(kind);
  if (kind === 'track') ensureArtMaps('album');
  useSyncExternalStore(subscribeArtMaps, artMapsVersion, artMapsVersion);

  const key = `${artistKey(artist)}|||${artistKey(title)}`;
  const original = lookupArt(kind, key)?.thumb;
  const optimized = original ? optimizeRemoteImageUrl(original, pixels) : undefined;
  const [stage, setStage] = useState<'optimized' | 'original' | 'type'>('optimized');
  const [loaded, setLoaded] = useState(false);

  // Before paint, so a cached image that loads at once is not reset after it.
  useLayoutEffect(() => {
    setStage('optimized');
    setLoaded(false);
  }, [key, original]);

  const fallBack = useCallback(() => {
    setLoaded(false);
    setStage(current => (current === 'optimized' && optimized !== original ? 'original' : 'type'));
  }, [optimized, original]);

  const src = stage === 'type' ? undefined : stage === 'original' ? original : optimized;
  useImageLoadTimeout(Boolean(src && !loaded), `${key}:${src ?? ''}`, fallBack);

  // Blue to cyan only: the type sleeves belong to the same studio light.
  const hue = 192 + (hashSeed(`${artist}${title}`) % 40);
  const style = { '--lst-hue': hue, '--lst-share': share ?? 0 } as CSSProperties;
  const label = decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `${title}, ${artist}` };

  return (
    <span className={`lst-sleeve ${className}`.trim()} data-disc={disc} style={style} {...label}>
      {disc !== 'in' && (
        <span className="lst-disc">
          {share !== undefined && (
            <svg className="lst-disc__gauge" viewBox="0 0 100 100" aria-hidden="true">
              <circle className="lst-disc__track" cx="50" cy="50" r="47.6" />
              <circle className="lst-disc__share" cx="50" cy="50" r="47.6" pathLength={1} />
            </svg>
          )}
        </span>
      )}
      <span className="lst-cover">
        <span className="lst-cover__type" aria-hidden="true">
          <bdi dir="auto" className="lst-cover__title">{title}</bdi>
          <bdi dir="auto" className="lst-cover__artist">{artist}</bdi>
        </span>
        {src && (
          <img
            src={src}
            alt=""
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            data-loaded={loaded}
            onLoad={() => setLoaded(true)}
            onError={fallBack}
          />
        )}
      </span>
    </span>
  );
}
