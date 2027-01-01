/**
 * What the discovery pages show, in one shape for two very different archives.
 *
 * An imported history knows which artists were played in the same session. A
 * museum that only publishes totals does not, so its links are documented facts
 * (a shared member, a shared style) and its reasons are read from the totals.
 * Every link and every reason says which of the two it is.
 */
import type { DiscoveryReason, PlaylistLink } from './types';

export type DiscoveryBasis = 'sessions' | 'totals';

export interface DiscoveryArtist {
  key: string;
  name: string;
  plays: number;
  /** Local dates, known only when the archive keeps individual listens. */
  firstPlayed?: string;
  lastPlayed?: string;
  sessions?: number;
}

/** Why two artists are joined by a thread. */
export type ArtistLink =
  | { kind: 'sessions'; count: number }
  | { kind: 'same-identity' }
  | { kind: 'shared-member'; members: string[] }
  | { kind: 'shared-style'; styles: string[] };

/** Reasons a museum without listens can still give, all read from its totals. */
export type TotalsReason =
  | { kind: 'led-years'; evidence: { years: number[] } }
  | { kind: 'stuck-day'; evidence: { track: string; date: string; count: number } }
  | { kind: 'one-record'; evidence: { album: string; plays: number; totalPlays: number } }
  | { kind: 'one-song'; evidence: { track: string; plays: number; totalPlays: number } }
  | { kind: 'linked'; evidence: { withArtist: string; link: ArtistLink } }
  | { kind: 'share-of-plays'; evidence: { plays: number; totalPlays: number } };

export type SuggestionReason = DiscoveryReason | TotalsReason;

/** `next` continues a habit, `wake` goes back, `deeper` opens something barely heard. */
export type SuggestionRole = 'next' | 'wake' | 'deeper';

export interface Suggestion {
  role: SuggestionRole;
  artist: DiscoveryArtist;
  /** Strongest first, never empty. */
  reasons: SuggestionReason[];
}

export interface Companion {
  artist: DiscoveryArtist;
  link: ArtistLink;
  /** Times this artist came right after the one in focus. */
  playedNext?: number;
}

export interface ArtistFocus {
  artist: DiscoveryArtist;
  companions: Companion[];
  /** Plays per calendar year, when the archive knows them. */
  years: Array<{ year: number; plays: number }>;
  reasons: TotalsReason[];
}

export type DiscoveryHeadline =
  | { kind: 'pair'; first: DiscoveryArtist; second: DiscoveryArtist; link: ArtistLink }
  | { kind: 'streak'; artist: DiscoveryArtist; years: number; from: number; to: number }
  | { kind: 'led-years'; artist: DiscoveryArtist; years: number[] }
  | { kind: 'only-artist'; artist: DiscoveryArtist }
  | { kind: 'first-artist'; artist: DiscoveryArtist; totalPlays: number };

export type SetListKind =
  /** One song from each favourite that went silent. */
  | 'wake'
  /** What usually came next, from one artist on. */
  | 'flow'
  /** The artist who led each year, and their most played song. */
  | 'years'
  /** Artists barely heard that sit close to the favourites. */
  | 'deeper'
  /** Songs that were once played over and over in one day. */
  | 'repeat'
  /** The most played song of each leading artist. */
  | 'leaders';

export type SetListNote =
  | { kind: 'link'; link: PlaylistLink }
  | { kind: 'last-played'; date: string }
  | { kind: 'year'; year: number }
  | { kind: 'plays'; plays: number }
  | { kind: 'day'; date: string; count: number };

export interface SetListEntry {
  artistKey: string;
  artist: string;
  /** Null when the archive knows the artist but kept no song title for it. */
  track: string | null;
  note: SetListNote | null;
}

export interface SetList {
  kind: SetListKind;
  /** The artist a `flow` list starts from. */
  from?: string;
  entries: SetListEntry[];
}

export interface DiscoveryOverview {
  basis: DiscoveryBasis;
  totals: { plays: number; artists: number; sessions: number | null };
  range: { first: string; last: string } | null;
  headline: DiscoveryHeadline | null;
  suggestions: Suggestion[];
  /** Silent favourites, longest loved first. */
  asleep: Suggestion[];
  setLists: SetList[];
}

export interface MapFrame {
  width: number;
  height: number;
}

export interface MapArtist extends DiscoveryArtist {
  /** Centre of the portrait, in pixels of the frame. */
  x: number;
  y: number;
  size: number;
  labelWidth: number;
  /** Threads that end at this artist. */
  links: number;
}

export interface MapThread {
  from: string;
  to: string;
  link: ArtistLink;
  /** 0..1 against the strongest thread on the map. */
  strength: number;
}

export interface ArtistMap {
  frame: MapFrame;
  artists: MapArtist[];
  threads: MapThread[];
}

/** One way to ask an archive, whatever it knows. */
export interface DiscoverySource {
  readonly basis: DiscoveryBasis;
  overview(): DiscoveryOverview;
  map(frame: MapFrame): ArtistMap;
  focus(artistKey: string): ArtistFocus | null;
  setList(kind: SetListKind, from?: string): SetList | null;
  /** Key of the artist named in a sentence, longest name first, or null. */
  findArtist(text: string): string | null;
  /** The artists of one calendar year, most played first. */
  year(year: number): YearReading | null;
}

export interface YearReading {
  year: number;
  /** Plays are null when the archive does not count them per artist and year. */
  artists: Array<{ artist: DiscoveryArtist; plays: number | null }>;
  /** The song of the year. Totals do not say who sings it. */
  track?: string;
}
