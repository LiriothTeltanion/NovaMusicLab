import type { ArtistStory } from './artistStory';
import Sleeve from './Sleeve';

interface ArtistRecordProps {
  story: ArtistStory;
  pixels?: number;
  disc?: 'in' | 'peek' | 'out';
  priority?: boolean;
  /** Lights the rim with the record's share of this artist's plays. */
  showShare?: boolean;
  className?: string;
}

/**
 * The most played record of an artist, standing in for them. An artist with no
 * record in the ranking gets a sleeve with their own name on it. Always
 * decorative: the text beside it has to name the artist.
 */
export default function ArtistRecord({
  story, pixels = 240, disc = 'in', priority, showShare = false, className,
}: ArtistRecordProps) {
  return (
    <Sleeve
      artist={story.name}
      title={story.record?.title ?? story.name}
      pixels={pixels}
      disc={disc}
      share={showShare ? story.record?.share : undefined}
      priority={priority}
      className={className}
      decorative
    />
  );
}
