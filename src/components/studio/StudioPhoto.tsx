import { useCallback, useState, useSyncExternalStore } from 'react';
import { useApp } from '../../context/AppContext';
import { useImageLoadTimeout } from '../../hooks/useImageLoadTimeout';
import { optimizeRemoteImageUrl } from '../../utils/remoteImage';
import { getArtistPrimaryImageCandidate } from '../ArtistAvatar';
import { artistPhotoMapVersion, subscribeArtistPhotoMap } from '../artistPhotoMap';
import { creditForPhoto, type StudioPhotoCredit } from './studioPhotoCredit';
import './studio.css';

interface StudioPhotoProps {
  artist: string;
  /** Widest size the photo is shown at, in pixels. Chooses the file to load. */
  size?: number;
  /** CSS aspect ratio of the frame. */
  ratio?: string;
  /** Replaces the computed line when the real author and licence are known. */
  credit?: StudioPhotoCredit;
  /** Loads at once. Only for the first photo of a room. */
  priority?: boolean;
  className?: string;
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1
    ? [words[0], words[words.length - 1]].map(word => Array.from(word)[0])
    : Array.from(words[0] ?? '?').slice(0, 2);
  return letters.join('').toUpperCase();
}

interface PhotoImageProps {
  url: string;
  size: number;
  artist: string;
  priority: boolean;
  onFail: () => void;
}

/** Tries the right-sized file first and the original once before giving up. */
function PhotoImage({ url, size, artist, priority, onFail }: PhotoImageProps) {
  const optimized = optimizeRemoteImageUrl(url, size);
  const [src, setSrc] = useState(optimized);
  const [loaded, setLoaded] = useState(false);

  const advance = useCallback(() => {
    if (src !== url) {
      setSrc(url);
      return;
    }
    onFail();
  }, [onFail, src, url]);

  useImageLoadTimeout(!loaded, src, advance);

  return (
    <img
      className="studio-photo__image"
      src={src}
      alt={artist}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={advance}
    />
  );
}

/**
 * Large artist photo with the source under it. Without a photo it shows the
 * artist's initials on blue glass and no credit, because there is nothing to
 * credit.
 */
export default function StudioPhoto({
  artist,
  size = 640,
  ratio = '4 / 5',
  credit,
  priority = false,
  className = '',
}: StudioPhotoProps) {
  const { lang } = useApp();
  // The long tail of portraits loads apart from the room, so paint again then.
  useSyncExternalStore(subscribeArtistPhotoMap, artistPhotoMapVersion, artistPhotoMapVersion);
  const candidate = getArtistPrimaryImageCandidate(artist);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const photo = candidate && candidate.url !== failedUrl ? candidate : null;
  const line = photo ? credit ?? creditForPhoto(photo.url, photo.source, lang) : null;

  return (
    <figure className={`studio-photo ${className}`.trim()}>
      <div className="studio-photo__frame" style={{ aspectRatio: ratio }}>
        {photo ? (
          <PhotoImage
            key={photo.url}
            url={photo.url}
            size={size}
            artist={artist}
            priority={priority}
            onFail={() => setFailedUrl(photo.url)}
          />
        ) : (
          <span
            className="studio-photo__initials"
            role="img"
            aria-label={artist}
            data-initials={initialsOf(artist)}
          />
        )}
      </div>
      {line ? (
        <figcaption className="studio-photo__credit">
          {line.href ? (
            <a href={line.href} target="_blank" rel="noopener noreferrer">{line.text}</a>
          ) : line.text}
        </figcaption>
      ) : null}
    </figure>
  );
}
