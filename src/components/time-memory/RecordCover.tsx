import { useSyncExternalStore } from 'react';
import CoverArt from '../CoverArt';
import { artMapsVersion, ensureArtMaps, lookupArt, subscribeArtMaps } from '../artMaps';
import { hashSeed } from '../../utils/seededRandom';
import { trackKey } from './roomFacts';
import './time-memory.css';

interface RecordCoverProps {
  artist: string;
  title: string;
  kind: 'album' | 'track';
  /** Widest size the cover is shown at, in pixels. Chooses the file to load. */
  size: number;
  className?: string;
  /** Hides the picture from assistive tech when the text beside it says the same. */
  decorative?: boolean;
  /** Picture that came with the data, used instead of the museum's own. */
  src?: string;
}

/** Both artwork maps answer before a cover is declared missing. */
const ALL_MAPS_LOADED = 2;

/**
 * Real cover that fills its container. When the museum has no picture of a
 * record, its title becomes the sleeve instead of a grey box or a music note.
 */
export default function RecordCover({
  artist,
  title,
  kind,
  size,
  className = '',
  decorative = false,
  src,
}: RecordCoverProps) {
  ensureArtMaps('album');
  ensureArtMaps('track');
  const version = useSyncExternalStore(subscribeArtMaps, artMapsVersion, artMapsVersion);
  const missing = !src
    && version >= ALL_MAPS_LOADED
    && !lookupArt(kind, trackKey(artist, title));

  return (
    <span
      className={`tm-cover ${className}`.trim()}
      aria-hidden={decorative || undefined}
    >
      {missing ? (
        <span
          className="tm-cover__type"
          role="img"
          aria-label={`${title} — ${artist}`}
          data-tone={hashSeed(artist + title) % 3}
        >
          <span aria-hidden="true">{title}</span>
        </span>
      ) : (
        <CoverArt artist={artist} title={title} kind={kind} size={size} overrideSrc={src || undefined} />
      )}
    </span>
  );
}
