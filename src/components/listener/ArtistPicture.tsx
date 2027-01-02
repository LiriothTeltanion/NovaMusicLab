import { pickLanguage, type Lang } from '../../utils/i18n';
import ArtistRecord from './ArtistRecord';
import type { ArtistStory } from './artistStory';
import { formatShare, isolate } from './listenerCopy';
import Portrait, { hasPortrait } from './Portrait';

interface ArtistPictureProps {
  story: ArtistStory;
  lang: Lang;
  /** Widest size in CSS pixels; picks the image files. */
  pixels?: number;
  ratio?: string;
  priority?: boolean;
  className?: string;
}

/**
 * The lead picture of a spread. With an open photograph, the artist's record
 * leans on its corner; without one the record itself is the picture.
 */
export default function ArtistPicture({
  story, lang, pixels = 560, ratio, priority = false, className = '',
}: ArtistPictureProps) {
  const showsPerson = hasPortrait(story.name);
  const share = story.record && formatShare(story.record.share, lang);
  const name = isolate(story.name);

  return (
    <div className={`lst-picture ${className}`.trim()} data-person={showsPerson}>
      <Portrait name={story.name} lang={lang} pixels={pixels} ratio={ratio} priority={priority} className="lst-picture__photo" />
      <div className="lst-picture__record">
        <ArtistRecord story={story} pixels={showsPerson ? Math.round(pixels * 0.5) : pixels} disc="out" showShare priority={priority} />
      </div>
      {story.record && (
        <p className="lst-small lst-picture__rim">
          <bdi dir="auto" className="font-semibold text-[var(--lst-ink)]">{story.record.title}</bdi>{' '}
          {pickLanguage(lang, {
            en: `The lit rim is this record's share of ${name}: ${share}.`,
            es: `El borde encendido es la parte de ${name} que sale de este disco: ${share}.`,
            he: `השוליים המוארים הם חלקו של האלבום בהשמעות של ${name}: ${share}.`,
          })}
        </p>
      )}
    </div>
  );
}
