import { localMediaOnly, mediaImage } from '../mediaPolicy';
import { getArtistPrimaryImageCandidate, getOpenKnowledgeArtistImageUrl } from '../ArtistAvatar';
import photoCredits from './primaryPhotoCredits.json';

/** Author and licence of every primary portrait, as the knowledge manifest declares them. */
const CREDITS = photoCredits as unknown as Record<string, [author: string, license: string]>;

export interface ReviewedPhoto {
  /** The file as its author published it. */
  original: string;
  src: string;
  srcSet: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  /** Where the photo, its author and its licence can be checked. */
  page: string;
}

/** Rendered sizes that resolve to the 330, 500 and 960 pixel copies Wikimedia keeps. */
const RENDERED = [[200, 330], [300, 500], [600, 960]] as const;

function licenseUrl(license: string): string | null {
  const match = /^CC (BY(?:-SA)?) (\d\.\d)$/.exec(license);
  return match ? `https://creativecommons.org/licenses/${match[1].toLowerCase()}/${match[2]}/` : null;
}

/** A real photo of the artist with a declared licence, or null. Never a stand-in. */
export function reviewedPhoto(name: string): ReviewedPhoto | null {
  const credit = CREDITS[name.normalize('NFC').trim().toLowerCase()];
  if (!credit) return null;
  const original = getArtistPrimaryImageCandidate(name)?.url;
  const file = original && /\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?]+)/.exec(original)?.[1];
  if (!original || !file) return null;
  const [author, license] = credit;
  const local = localMediaOnly() ? mediaImage(original, 300) : undefined;
  if (localMediaOnly() && !local) return null;
  return {
    original: local ?? original,
    src: local ?? getOpenKnowledgeArtistImageUrl(name, 300) ?? original,
    srcSet: local ?? RENDERED
      .map(([size, width]) => `${getOpenKnowledgeArtistImageUrl(name, size)} ${width}w`)
      .join(', '),
    author,
    license,
    licenseUrl: licenseUrl(license),
    page: `https://commons.wikimedia.org/wiki/File:${file}`,
  };
}
