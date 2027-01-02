import type { Lang } from '../../utils/i18n';
import { pickLanguage } from '../../utils/i18n';

export interface StudioPhotoCredit {
  text: string;
  href?: string;
}

/**
 * Finds the Wikimedia Commons page of a picture, where its author and licence
 * are kept. Returns null for any address that is not a Commons file.
 */
export function commonsFilePage(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  const upload = parsed.hostname === 'upload.wikimedia.org'
    ? /^\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/i.exec(parsed.pathname)
    : null;
  const filePath = parsed.hostname === 'commons.wikimedia.org'
    ? /^\/wiki\/Special:FilePath\/([^/]+)/.exec(parsed.pathname)
    : null;
  const fileName = upload?.[1] ?? filePath?.[1];

  return fileName ? `https://commons.wikimedia.org/wiki/File:${fileName}` : null;
}

const PROVIDER_NAMES: Record<string, string> = {
  deezer: 'Deezer',
  spotify: 'Spotify',
  wikimedia: 'Wikimedia Commons',
  wikipedia: 'Wikipedia',
};

/** Builds the line under a photo from what is known: its provider and page. */
export function creditForPhoto(url: string, source: string, lang: Lang): StudioPhotoCredit {
  const page = commonsFilePage(url);
  const provider = page ? 'Wikimedia Commons' : PROVIDER_NAMES[source];

  if (!provider) {
    return {
      text: pickLanguage(lang, {
        es: 'Fuente de la foto sin confirmar',
        en: 'Photo source not confirmed',
        he: 'מקור התמונה לא אומת',
      }),
    };
  }

  return {
    text: pickLanguage(lang, {
      es: `Foto: ${provider}`,
      en: `Photo: ${provider}`,
      he: `צילום: ${provider}`,
    }),
    ...(page ? { href: page } : {}),
  };
}
