import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { pickLanguage } from '../../utils/i18n';
import { reviewedPhoto } from './reviewedPhoto';
import './artistPortrait.css';

interface ArtistPortraitProps {
  name: string;
  /** The `sizes` hint: how wide the photo is drawn. */
  sizes: string;
  className?: string;
}

/** Draws the artist's reviewed photo with its credit, or nothing at all. */
export default function ArtistPortrait(props: ArtistPortraitProps) {
  // Starting again for each artist keeps one broken photo from hiding the next.
  return <Portrait key={props.name} {...props} />;
}

function Portrait({ name, sizes, className = '' }: ArtistPortraitProps) {
  const { lang } = useApp();
  const [attempt, setAttempt] = useState<'sized' | 'original' | 'missing'>('sized');
  const photo = reviewedPhoto(name);
  if (!photo || attempt === 'missing') return null;
  const copy = pickLanguage(lang, {
    en: { alt: `Photo of ${name}`, credit: 'Photo:' },
    es: { alt: `Foto de ${name}`, credit: 'Foto:' },
    he: { alt: `צילום של ${name}`, credit: 'צילום:' },
  });

  return (
    <figure className={`artist-portrait ${className}`}>
      <img
        src={attempt === 'sized' ? photo.src : photo.original}
        srcSet={attempt === 'sized' ? photo.srcSet : undefined}
        sizes={sizes}
        alt={copy.alt}
        loading="lazy"
        decoding="async"
        onError={() => setAttempt(attempt === 'sized' ? 'original' : 'missing')}
      />
      <figcaption>
        {copy.credit}{' '}
        <a href={photo.page} target="_blank" rel="noopener noreferrer"><bdi>{photo.author}</bdi></a>
        {' · '}
        {photo.licenseUrl
          ? <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer"><bdi>{photo.license}</bdi></a>
          : <bdi>{photo.license}</bdi>}
      </figcaption>
    </figure>
  );
}
