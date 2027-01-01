import { useCallback, useLayoutEffect, useState } from 'react';
import { useImageLoadTimeout } from '../../hooks/useImageLoadTimeout';
import { pickLanguage, type Lang } from '../../utils/i18n';
import { optimizeRemoteImageUrl } from '../../utils/remoteImage';
import { getArtistFacts, type ArtistPhoto } from './artistStory';
import '../studio/studio.css';
import './listener.css';

/** True when a photograph with a known author and licence is on file. */
export const hasPortrait = (name: string) => Boolean(getArtistFacts(name).photo);

/** Some authors are stored as a profile address; show the name in it. */
export function photographerName(by: string) {
  const profile = /^https?:\/\/[^/]+\/(?:photos\/|people\/)?([^/?#]+)/i.exec(by.trim());
  return (profile ? profile[1] : by).replace(/\s+([,)])/g, '$1').replace(/\(\s+/g, '(').trim();
}

const creditText = (photo: ArtistPhoto, lang: Lang) => pickLanguage(lang, {
  en: `Photo: ${photographerName(photo.by)}, ${photo.license}`,
  es: `Foto: ${photographerName(photo.by)}, ${photo.license}`,
  he: `צילום: \u2068${photographerName(photo.by)}\u2069, \u2068${photo.license}\u2069`,
});

interface PortraitProps {
  name: string;
  lang: Lang;
  /** CSS aspect ratio of the crop. */
  ratio?: string;
  /** Largest width in CSS pixels; picks the image file. */
  pixels?: number;
  priority?: boolean;
  className?: string;
}

/**
 * A photograph large enough to matter, which is why its author and licence
 * always travel with it. Renders nothing for an artist without an open photo,
 * so a room chooses another picture instead of showing an empty frame.
 */
export default function Portrait({
  name, lang, ratio = '4 / 5', pixels = 560, priority = false, className = '',
}: PortraitProps) {
  const photo = getArtistFacts(name).photo;
  const original = photo?.url;
  const optimized = original ? optimizeRemoteImageUrl(original, pixels) : undefined;
  const [stage, setStage] = useState<'optimized' | 'original' | 'name'>('optimized');
  const [loaded, setLoaded] = useState(false);

  useLayoutEffect(() => {
    setStage('optimized');
    setLoaded(false);
  }, [original]);

  const fallBack = useCallback(() => {
    setLoaded(false);
    setStage(current => (current === 'optimized' && optimized !== original ? 'original' : 'name'));
  }, [optimized, original]);

  const src = stage === 'name' ? undefined : stage === 'original' ? original : optimized;
  useImageLoadTimeout(Boolean(src && !loaded), `${name}:${src ?? ''}`, fallBack);

  if (!photo) return null;

  return (
    <figure className={`studio-photo lst-portrait ${className}`}>
      <div className="studio-photo__frame" style={{ aspectRatio: ratio }}>
        {!loaded && <bdi dir="auto" aria-hidden="true" className="lst-portrait__name">{name}</bdi>}
        {src && (
          <img
            className="studio-photo__image"
            src={src}
            alt={name}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
            referrerPolicy="no-referrer"
            data-loaded={loaded}
            onLoad={() => setLoaded(true)}
            onError={fallBack}
          />
        )}
      </div>
      <figcaption className="studio-photo__credit">
        <a href={photo.source} target="_blank" rel="noopener noreferrer">{creditText(photo, lang)}</a>
      </figcaption>
    </figure>
  );
}
