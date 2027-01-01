import type { SourceSummary } from '../../types';
import { SOURCE_TELEMETRY_FIELDS, type SourceTelemetryId } from '../../utils/analytics';

export interface Deck {
  id: SourceTelemetryId;
  /** Everything the service reported. */
  raw: number;
  /** What is left after plays under thirty seconds are set aside. */
  counted: number;
  radius: number;
}

export interface TwoDecks {
  decks: Deck[];
  /** Further services, drawn to the same scale as small records. */
  singles: Deck[];
  /** Same-listen events two services reported, clamped to what the discs can share. */
  shared: number;
  /** Distance between the two centres that makes the overlap area equal `shared`. */
  distance: number;
}

/** Area two discs share when their centres are `distance` apart. */
export function sharedArea(left: number, right: number, distance: number): number {
  if (left <= 0 || right <= 0 || distance >= left + right) return 0;
  const small = Math.min(left, right);
  if (distance <= Math.abs(left - right)) return Math.PI * small * small;
  const leftAngle = Math.acos((distance ** 2 + left ** 2 - right ** 2) / (2 * distance * left));
  const rightAngle = Math.acos((distance ** 2 + right ** 2 - left ** 2) / (2 * distance * right));
  return left ** 2 * (leftAngle - Math.sin(2 * leftAngle) / 2)
    + right ** 2 * (rightAngle - Math.sin(2 * rightAngle) / 2);
}

/** Finds the centre distance that gives two discs the wanted overlap. */
export function distanceForArea(left: number, right: number, area: number): number {
  let near = Math.abs(left - right);
  let far = left + right;
  if (area <= 0) return far;
  if (area >= sharedArea(left, right, near)) return near;
  // The shared area only shrinks as the discs separate, so halving converges.
  for (let step = 0; step < 48; step += 1) {
    const middle = (near + far) / 2;
    if (sharedArea(left, right, middle) > area) near = middle;
    else far = middle;
  }
  return (near + far) / 2;
}

const positive = (value: number | undefined) => (
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
);

/**
 * Turns the source summary into records whose areas are play counts. Short
 * plays only exist in Spotify exports, so only that deck is trimmed.
 */
export function readTwoDecks(source: SourceSummary): TwoDecks {
  const decks = SOURCE_TELEMETRY_FIELDS
    .map(({ id, field }) => {
      const raw = positive(source[field]);
      const counted = id === 'spotify' ? Math.max(0, raw - positive(source.spotify_short_plays)) : raw;
      return { id, raw, counted, radius: Math.sqrt(counted / Math.PI) };
    })
    .filter(deck => deck.counted > 0)
    .toSorted((left, right) => right.counted - left.counted);

  const pair = decks.slice(0, 2);
  // Last.fm always sits on the left deck, so the picture does not flip between archives.
  if (pair.length === 2 && pair[1].id === 'lastfm') pair.reverse();
  const shared = pair.length === 2
    ? Math.min(positive(source.cross_source_duplicates), pair[0].counted, pair[1].counted)
    : 0;

  return {
    decks: pair,
    singles: decks.slice(2),
    shared,
    distance: pair.length === 2 ? distanceForArea(pair[0].radius, pair[1].radius, shared) : 0,
  };
}
