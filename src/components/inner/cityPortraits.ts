/**
 * Reviewed artist photographs the city may show at a large size. Every entry is
 * a Wikimedia Commons file whose author and licence are declared in
 * `artist_knowledge_manifest.json`; the test checks one file against the other.
 * An artist without an entry has no portrait: the name becomes the picture.
 */
import index from './cityPortraits.json';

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

export interface CityPortrait {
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
  files: { url: string; width: number }[];
}

const PORTRAITS = index as Record<string, PortraitEntry[]>;
/** Commons only serves these thumbnail widths to direct links. */
const COMMONS_WIDTHS = [330, 500, 960, 1280] as const;
const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons';
const LICENSE_URLS: Record<string, string> = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY-SA 3.0 de': 'https://creativecommons.org/licenses/by-sa/3.0/de/',
};

function licenseUrl(license: string): string | null {
  if (LICENSE_URLS[license]) return LICENSE_URLS[license];
  const match = /^CC (BY(?:-SA)?) (\d\.\d)$/.exec(license);
  return match ? `https://creativecommons.org/licenses/${match[1].toLowerCase()}/${match[2]}/` : null;
}

function toPortrait(entry: PortraitEntry): CityPortrait {
  const encoded = entry.path.split('/').map(encodeURIComponent).join('/');
  const file = encoded.slice(encoded.lastIndexOf('/') + 1);
  const files: CityPortrait['files'] = COMMONS_WIDTHS
    .filter(width => width < entry.width)
    .map(width => ({ url: `${COMMONS}/thumb/${encoded}/${width}px-${file}`, width }));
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

/** The photograph that fills a wide frame best: landscape before portrait, then the reviewed order. */
export function cityPortraitOf(name: string): CityPortrait | null {
  const entries = PORTRAITS[name.normalize('NFKC').trim().toLowerCase()] ?? [];
  const wide = entries.filter(entry => entry.width >= entry.height);
  const entry = wide[wide.length - 1] ?? entries[0];
  return entry ? toPortrait(entry) : null;
}
