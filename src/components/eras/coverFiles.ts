import files from './coverFiles.json';

/**
 * Covers of the public museum that are already on disk. `plate` is a generated
 * illustration; `code` is the same drawing a visitor's browser makes, saved
 * once. To publish another one, add `era-YEAR.webp` (and `.avif`) to
 * `public/visuals/eras/` and its row to `coverFiles.json`.
 */
export interface CoverFile {
  kind: 'plate' | 'code';
  width: number;
  height: number;
  avif?: boolean;
  /** Only for `code`: the numbers it was drawn from. */
  fingerprint?: string;
}

const FILES = files as Record<string, CoverFile>;

/** Never answers for a visitor's archive, nor when the numbers have changed since a cover was drawn. */
export function coverFileFor(year: number, fingerprint: string, isPublicMuseum: boolean): CoverFile | null {
  const file = isPublicMuseum ? FILES[String(year)] : undefined;
  if (!file) return null;
  return file.kind === 'plate' || file.fingerprint === fingerprint ? file : null;
}

export const coverUrl = (year: number, format: 'webp' | 'avif') => `${import.meta.env.BASE_URL}visuals/eras/era-${year}.${format}`;
