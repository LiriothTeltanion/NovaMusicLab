import type { CSSProperties } from 'react';
import CoverArt from '../CoverArt';
import './studio.css';

interface StudioSleeveProps {
  artist: string;
  title: string;
  kind?: 'album' | 'track';
  /** Side of the cover in pixels. The record adds a fifth of it in width. */
  size?: number;
  className?: string;
}

/**
 * A record half out of its sleeve. The cover is the shared CoverArt, so a
 * missing picture still falls back to its generated tile. It slides further
 * out when the button or link around it is hovered or focused.
 */
export default function StudioSleeve({
  artist,
  title,
  kind = 'album',
  size = 144,
  className = '',
}: StudioSleeveProps) {
  return (
    <span
      className={`studio-sleeve ${className}`.trim()}
      style={{ '--studio-sleeve-size': `${size}px` } as CSSProperties}
    >
      <span className="studio-sleeve__disc" aria-hidden="true" />
      <span className="studio-sleeve__cover">
        <CoverArt artist={artist} title={title} kind={kind} size={size} />
      </span>
    </span>
  );
}
