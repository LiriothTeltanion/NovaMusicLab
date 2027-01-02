import type { PersonalityMatrix, TopArtist } from '../../types';
import { buildArchetypes, buildPersonalityMatrix } from '../../utils/identityEngine';

export type SignalKey = keyof PersonalityMatrix;

/** Channel order on the desk, the same order the radar uses. */
export const SIGNAL_KEYS: readonly SignalKey[] = [
  'sensibilidad_emocional', 'nostalgia', 'energia', 'oscuridad_estetica', 'creatividad', 'rebeldia', 'futurismo',
];

/** The one signal that measures how many artists there are, not which genre. */
export const VARIETY: SignalKey = 'creatividad';

export interface SignalProof {
  artist: TopArtist;
  /** Plays that count towards this signal: the artist's plays by genre weight. */
  counted: number;
  /** Part of the whole signal this artist accounts for, 0 to 1. */
  share: number;
}

/**
 * Lists the artists behind one signal, strongest first.
 *
 * The engine only publishes the leading artist of each signal. Running it on
 * one artist at a time returns that artist's genre weight, so the same rules
 * that produce the score also produce this list and the two cannot disagree.
 */
export function proveSignal(artists: readonly TopArtist[], key: SignalKey): SignalProof[] {
  if (key === VARIETY) return [];
  const rows = artists.map(artist => ({
    artist,
    counted: artist.plays * (buildPersonalityMatrix([artist], 'en')[key].score / 100),
  })).filter(row => row.counted > 0);
  const total = rows.reduce((sum, row) => sum + row.counted, 0);
  return rows
    .map(row => ({ ...row, share: row.counted / total }))
    .sort((a, b) => b.counted - a.counted);
}

/** The strongest signal that a band can prove, or null when none has a score. */
export function strongestSignal(matrix: PersonalityMatrix): SignalKey | null {
  return SIGNAL_KEYS
    .filter(key => key !== VARIETY && matrix[key].score > 0)
    .reduce<SignalKey | null>((best, key) => (!best || matrix[key].score > matrix[best].score ? key : best), null);
}

/**
 * Artists whose own genre leads to an archetype. The one archetype built on
 * variety belongs to no genre, so the most played artists stand for it.
 */
export function artistsOfArchetype(artists: readonly TopArtist[], name: string, count = 3): TopArtist[] {
  const own = artists.filter(artist => buildArchetypes([artist], 'en')[0]?.name === name);
  return (own.length > 0 ? own : [...artists]).slice(0, count);
}
