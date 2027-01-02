import rows from './portraits.json';
import { localPortraitFor } from '../localPortraits';

/** A Wikimedia Commons photograph with the author and licence its own page declares. */
export interface Portrait {
  path: string;
  width: number;
  height: number;
  credit: string;
  license: string;
  licenseUrl?: string;
  /** Centre of interest, in percent. */
  focus?: readonly number[];
}

const PORTRAITS = rows as Record<string, readonly Portrait[]>;
/** Commons serves thumbnails only at these widths, and never wider than the original. */
const WIDTHS = [330, 500, 960, 1280, 1920] as const;
const BASE = 'https://upload.wikimedia.org/wikipedia/commons/';

export const portraitKey = (name: string) =>
  name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export const hasPortrait = (name: string) => Object.hasOwn(PORTRAITS, portraitKey(name));

/** Artists with several photographs show a different one each year they return. */
export function portraitOf(name: string, turn = 0): Portrait | null {
  const key = portraitKey(name);
  const list = Object.hasOwn(PORTRAITS, key) ? PORTRAITS[key] : undefined;
  return list?.length ? list[turn % list.length] : null;
}

function sized(portrait: Portrait, width: number): string {
  return `${BASE}thumb/${portrait.path}/${width}px-${portrait.path.split('/').pop()}`;
}

/** Sources for an `<img>`: every size Commons can serve, and the original when it is small. */
export function portraitSources(portrait: Portrait): { src: string; srcSet?: string } {
  // Reuse the authenticated Commons copy whenever it is available. In
  // local-only mode a smaller, credited copy is better than an empty photo.
  const local = localPortraitFor(sized(portrait, 960)) ??
    localPortraitFor(sized(portrait, 330)) ?? localPortraitFor(BASE + portrait.path);
  if (local && document.documentElement.dataset.mediaPolicy === 'local') return { src: local };
  const widths = WIDTHS.filter(width => width < portrait.width);
  if (widths.length === 0) return { src: `${BASE}${portrait.path}` };
  const list = widths.map(width => `${sized(portrait, width)} ${width}w`);
  if (portrait.width < 1280) list.push(`${BASE}${portrait.path} ${portrait.width}w`);
  return { src: sized(portrait, widths.includes(960) ? 960 : widths[widths.length - 1]), srcSet: list.join(', ') };
}

export const portraitPage = (portrait: Portrait) =>
  `https://commons.wikimedia.org/wiki/File:${portrait.path.split('/').pop() ?? ''}`;
