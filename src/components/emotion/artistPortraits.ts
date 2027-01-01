/**
 * Reviewed artist photographs the planetarium may show at a large size.
 *
 * Every entry is a Wikimedia Commons file whose author and licence are declared
 * in `artist_knowledge_manifest.json`; `artistPortraits.test.ts` checks the two
 * files against each other. The room keeps this small index instead of loading
 * the whole manifest. An artist without an entry has no portrait here: its name
 * becomes the picture, never a stand-in face.
 */
import index from './artistPortraits.json';
import { galaxyKey } from '../../engines/emotionalGalaxy';

interface PortraitEntry {
  /** Folder and file name inside Commons. */
  path: string;
  width: number;
  height: number;
  by: string;
  license: string;
  /** Point that must survive any crop, in percent of the picture. */
  focus: number[];
}

export interface ArtistPortrait {
  /** Pixel size of the original file. */
  width: number;
  height: number;
  /** CSS `object-position` that keeps the face or the stage in the crop. */
  position: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  /** Commons page with the full credit. */
  sourceUrl: string;
  /** Every address of the same picture, smallest first. */
  files: Array<{ url: string; width: number }>;
}

const PORTRAITS = index as Record<string, PortraitEntry[]>;

/** Commons only serves these thumbnail widths to direct links. */
const COMMONS_WIDTHS = [330, 500, 960, 1280, 1920] as const;
const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons';

const LICENSE_URLS: Record<string, string> = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY-SA 3.0 de': 'https://creativecommons.org/licenses/by-sa/3.0/de/',
};

export function licenseUrl(license: string): string | null {
  if (LICENSE_URLS[license]) return LICENSE_URLS[license];
  const match = /^CC (BY(?:-SA)?) (\d\.\d)$/.exec(license);
  return match ? `https://creativecommons.org/licenses/${match[1].toLowerCase()}/${match[2]}/` : null;
}

function toPortrait(entry: PortraitEntry): ArtistPortrait {
  const encoded = entry.path.split('/').map(encodeURIComponent).join('/');
  const file = encoded.slice(encoded.lastIndexOf('/') + 1);
  const files = COMMONS_WIDTHS
    .filter(width => width < entry.width)
    .map(width => ({ url: `${COMMONS}/thumb/${encoded}/${width}px-${file}`, width: width as number }));
  // The original itself only when it is small: nobody needs a 20 megapixel file.
  if (entry.width <= 1280) files.push({ url: `${COMMONS}/${encoded}`, width: entry.width });
  return {
    width: entry.width,
    height: entry.height,
    position: `${entry.focus[0]}% ${entry.focus[1]}%`,
    author: entry.by.replace(/\s+/g, ' ').trim(),
    license: entry.license,
    licenseUrl: licenseUrl(entry.license),
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${file}`,
    files,
  };
}

/** Photographs of one artist, best first. Empty when none has been reviewed. */
export function artistPortraits(name: string): ArtistPortrait[] {
  return (PORTRAITS[galaxyKey(name)] ?? []).map(toPortrait);
}

/** Smallest address that still fills `width` CSS pixels on a dense screen. */
export function portraitAddress(portrait: ArtistPortrait, width: number, density = 1.6): string {
  const wanted = width * density;
  return (portrait.files.find(file => file.width >= wanted) ?? portrait.files[portrait.files.length - 1]).url;
}
