/**
 * Discovery engine contracts.
 *
 * Everything in this folder is pure and deterministic: no network, no storage,
 * no random source and no clock. Time only enters through explicit parameters
 * (`analysisTimeZone`, `referenceDate`). The same input always yields the same
 * output, whatever the order of the rows.
 *
 * The listening graph is an aggregate: it keeps counts and local calendar
 * dates, never raw events or exact timestamps.
 */

/** Evidence contract labels a discovery output may carry. */
export type DiscoveryContract = 'Derived' | 'Inferred';

/** Declared support for an optional signal of the active source. */
export type DiscoveryCapability = 'available' | 'partial' | 'unavailable';

/**
 * A listening row as an importer hands it over. Rows are untrusted: the engine
 * reads own properties only and rejects anything it cannot support.
 *
 * - `ts` is a `Date`, epoch milliseconds, or an ISO 8601 string that carries
 *   `Z` or a numeric offset. Strings without a zone are rejected because their
 *   meaning would depend on the machine.
 * - `msPlayed` (or the snake_case `ms_played` used by the archive parser) and
 *   `skipped` are optional signals; a missing value is "unknown", never zero.
 */
export interface ListeningEventInput {
  ts: Date | number | string;
  artist: string;
  track?: string;
  album?: string;
  msPlayed?: number;
  ms_played?: number;
  skipped?: boolean;
}

/** A validated listening event. `null` always means "unknown". */
export interface NormalizedListeningEvent {
  /** UTC instant in epoch milliseconds. */
  ts: number;
  /** NFC-normalized, trimmed artist name without control characters. */
  artist: string;
  track: string | null;
  album: string | null;
  msPlayed: number | null;
  skipped: boolean | null;
}

export type ListeningRowRejection =
  | 'not-an-object'
  | 'unreadable-row'
  | 'invalid-timestamp'
  | 'timestamp-out-of-range'
  | 'invalid-artist'
  | 'oversized-text';

/** Aggregate receipt of one normalization pass. Contains counts only. */
export interface ListeningIngestReport {
  received: number;
  accepted: number;
  rejected: Record<ListeningRowRejection, number>;
  /** Accepted events that carried no usable track title. */
  withoutTrack: number;
  /** Optional values that were present but unusable and became "unknown". */
  discardedOptionalValues: number;
}

export interface ListeningGraphArtist {
  /** Stable identity key. Under the exact identity policy it equals `name`. */
  key: string;
  name: string;
  plays: number;
  /** Local calendar dates (YYYY-MM-DD) in the graph's analysis time zone. */
  firstPlayed: string;
  lastPlayed: string;
  /** Plays per calendar year, aligned with `ListeningGraphV1.years`. */
  yearVector: number[];
  /** Plays per daypart: 00-05, 06-11, 12-17, 18-23 local time. */
  daypartVector: [number, number, number, number];
  /** Share of plays marked as skipped. Present only when the source reports skips. */
  skipRate?: number;
  /** Number of listening sessions the artist appears in. */
  sessions: number;
}

export interface ListeningGraphTrack {
  artistIdx: number;
  title: string;
  plays: number;
  lastPlayed: string;
}

/** `[a, b, ppmi, sessionsTogether]` with `a < b`, both artist indices. */
export type CoListenEdge = [a: number, b: number, ppmi: number, sessionsTogether: number];

/** `[from, to, count]`: consecutive plays inside one session. */
export type TransitionEdge = [from: number, to: number, count: number];

/**
 * Compact, derived listening graph. Indices point into `artists`, which is
 * ordered by plays (descending) and then by key.
 */
export interface ListeningGraphV1 {
  schema: 'nova-listening-graph-v1';
  /** IANA zone every date, year and daypart was computed in. Always explicit. */
  analysisTimeZone: string;
  sessionGapMinutes: number;
  /** First and last local date with a play, or null for an empty archive. */
  range: { firstPlayed: string; lastPlayed: string } | null;
  /** Calendar years covered, contiguous and ascending. */
  years: number[];
  /** Totals before any artist or track cap was applied. */
  totals: { events: number; sessions: number; artists: number; tracks: number };
  artists: ListeningGraphArtist[];
  coListen: CoListenEdge[];
  transitions: TransitionEdge[];
  tracks: ListeningGraphTrack[];
  capabilities: Record<'skips' | 'duration' | 'album', DiscoveryCapability>;
}

export interface BuildListeningGraphOptions {
  /** IANA time zone used for dates, years and dayparts. Required on purpose. */
  analysisTimeZone: string;
  /** A longer silence than this starts a new session. Default 60. */
  sessionGapMinutes?: number;
  /** Co-listening neighbours kept per artist. Default 20. */
  coListenTopK?: number;
  /** Minimum shared sessions before a pair can become an edge. Default 2. */
  minCoSessions?: number;
  /** Outgoing transitions kept per artist. Default 12. */
  transitionTopK?: number;
  /** Keep only the most played artists. Default: keep all. */
  maxArtists?: number;
  /** Tracks kept, by plays. Default 2000. */
  maxTracks?: number;
  /** Distinct artists of one session that take part in pair counting. Default 64. */
  maxSessionArtistsForPairs?: number;
  /** Rows before this instant are rejected. Default 2002-01-01T00:00:00Z. */
  earliestTimestamp?: number;
  /** Rows after this instant are rejected. Default 2100-01-01T00:00:00Z. */
  latestTimestamp?: number;
  /** Optional identity hook, for example a registry of known aliases. */
  canonicalizeArtist?: (name: string) => string;
}

export interface ListeningGraphBuildReport extends ListeningIngestReport {
  sessions: number;
  /**
   * Accepted rows that repeat another one exactly: same instant, artist and
   * track. One person cannot hear that twice, so they come from a file added
   * twice or from exports that overlap, and the graph counts them once.
   * `accepted` is always `totals.events + duplicateRows`.
   */
  duplicateRows: number;
  /** Sessions whose artist list was capped before pair counting. */
  sessionsCappedForPairs: number;
  /** Artists and tracks left out by `maxArtists` and `maxTracks`. */
  artistsDropped: number;
  tracksDropped: number;
  /** False when the engine had to sort the rows itself. */
  inputWasOrdered: boolean;
}

export interface ListeningGraphBuildResult {
  graph: ListeningGraphV1;
  report: ListeningGraphBuildReport;
}

/** Tags per artist key, for example genre assertions from a local catalogue. */
export type ArtistTagSource =
  | ReadonlyMap<string, readonly string[]>
  | ReadonlyArray<readonly [string, readonly string[]]>;

export type DiscoveryMode = 'balanced' | 'comfort' | 'rediscover' | 'gems';

export type DiscoverySeed =
  /** One or more artists, by key. */
  | { kind: 'artists'; artists: readonly string[] }
  /** Everything played in one calendar year of the archive. */
  | { kind: 'era'; year: number }
  /** The most played artists of the archive. Default limit 20. */
  | { kind: 'favorites'; limit?: number }
  /** A caller-supplied restart distribution, for example one session. */
  | { kind: 'weights'; weights: ReadonlyArray<{ artist: string; weight: number }> };

export interface DiscoverySignalWeights {
  coListen: number;
  transition: number;
  era: number;
  tags: number;
}

export interface DiscoveryThresholds {
  /** Plays from which an artist counts as a favourite. */
  heavyPlays: number;
  /** Plays up to which an artist counts as barely explored. */
  lightPlays: number;
  /** Days without a play before a favourite counts as dormant. Default 365. */
  dormantDays: number;
  /** Days within which a play counts as recent. Default 180. */
  recentDays: number;
}

export interface RecommendOptions {
  mode?: DiscoveryMode;
  /** Results to return, 1 to 100. Default 10. */
  limit?: number;
  /** 0 favours the familiar, 1 favours the new, 0.5 is neutral. Default 0.5. */
  novelty?: number;
  /** 0 keeps the pure ranking, 1 maximizes variety. Default 0.3. */
  diversity?: number;
  /**
   * Local date (YYYY-MM-DD) that "today" means for recency and dormancy.
   * Defaults to the last date of the archive, never to the system clock. A
   * date before the end of the archive is moved to its last day, because
   * "today" cannot be earlier than something already played.
   */
  referenceDate?: string;
  /** Artist keys that must not be returned. */
  exclude?: readonly string[];
  /**
   * Allow seed artists among the results. Defaults to true for `comfort` and
   * `rediscover` (a favourite can be its own answer) and to false otherwise.
   */
  includeSeeds?: boolean;
  /** Restart probability of the random walk, 0.05 to 0.95. Default 0.25. */
  restartProbability?: number;
  /**
   * Share of the best relevance a candidate needs before the balanced and gems
   * modes call it related to the seed. Default 0.05.
   */
  minRelevance?: number;
  signalWeights?: Partial<DiscoverySignalWeights>;
  thresholds?: Partial<DiscoveryThresholds>;
  /** Only read when a graph (not a prepared index) is passed in. */
  tagsByArtist?: ArtistTagSource;
}

interface ArtistRef {
  key: string;
  name: string;
}

export type DiscoveryReason =
  | {
      kind: 'co-listened';
      contract: 'Derived';
      evidence: { withArtistKey: string; withArtist: string; sessionsTogether: number; ppmi: number };
    }
  | {
      kind: 'transition';
      contract: 'Derived';
      evidence: {
        fromArtistKey: string;
        fromArtist: string;
        toArtistKey: string;
        toArtist: string;
        count: number;
      };
    }
  | {
      kind: 'shared-tags';
      contract: 'Inferred';
      evidence: { withArtistKey: string; withArtist: string; tags: string[]; sharedCount: number };
    }
  | {
      kind: 'same-era';
      contract: 'Derived';
      evidence: {
        year: number;
        playsInYear: number;
        totalPlays: number;
        withArtistKey?: string;
        withArtist?: string;
        withArtistPlaysInYear?: number;
        similarity?: number;
      };
    }
  | {
      kind: 'dormant-favorite';
      contract: 'Derived';
      evidence: {
        plays: number;
        lastPlayed: string;
        daysDormant: number;
        referenceDate: string;
        peakYear: number;
        peakYearPlays: number;
      };
    }
  | {
      kind: 'recent-favorite';
      contract: 'Derived';
      evidence: { plays: number; lastPlayed: string; daysSinceLastPlayed: number; referenceDate: string };
    }
  | {
      kind: 'few-plays';
      contract: 'Derived';
      evidence: { plays: number; firstPlayed: string; lastPlayed: string };
    }
  | {
      kind: 'graph-proximity';
      contract: 'Inferred';
      evidence: { relevance: number; viaArtistKey?: string; viaArtist?: string; sessionsTogether?: number };
    };

export type DiscoveryReasonKind = DiscoveryReason['kind'];

export interface DiscoveryRecommendation extends ArtistRef {
  rank: number;
  artistIdx: number;
  /** Final score before the diversity pass, 0..1 relative to the best candidate. */
  score: number;
  /** Random-walk relevance to the seed, 0..1 relative to the best candidate. */
  relevance: number;
  /** 0 is unknown territory, 1 is a current heavy favourite. */
  familiarity: number;
  plays: number;
  firstPlayed: string;
  lastPlayed: string;
  daysSinceLastPlayed: number;
  /** Never empty. */
  reasons: DiscoveryReason[];
}

export type DiscoveryUnavailableReason =
  | 'empty-graph'
  | 'seed-not-in-graph'
  | 'no-candidates';

export interface RecommendationResult {
  schema: 'nova-discovery-recommendations-v1';
  status: 'ok' | 'unavailable';
  unavailableReason?: DiscoveryUnavailableReason;
  mode: DiscoveryMode;
  /** The date recency was really measured from, after any adjustment. */
  referenceDate: string | null;
  /** True when the requested date was older than the archive and was moved. */
  referenceDateAdjusted: boolean;
  seed: {
    kind: DiscoverySeed['kind'];
    artists: ArtistRef[];
    /** Requested seed artists the graph does not contain. */
    unresolved: string[];
    year?: number;
  };
  thresholds: DiscoveryThresholds;
  items: DiscoveryRecommendation[];
  diagnostics: { candidates: number; iterations: number; converged: boolean; tagsAvailable: boolean };
}

export interface PlaylistOptions {
  /** Artist key the walk starts from. */
  start: string;
  /** Steps to produce, 1 to 200. Default 20. */
  length?: number;
  /** Steps before an artist may return. Default: never. */
  minArtistGap?: number;
  /** Longest run of artists sharing the same leading tag. Default 2. Needs tags. */
  maxSameTagRun?: number;
  /** 0 is the canonical walk; other integers give stable alternative walks. */
  variant?: number;
  tagsByArtist?: ArtistTagSource;
}

export type PlaylistLink =
  | { kind: 'start'; contract: 'Derived'; evidence: { plays: number } }
  | { kind: 'transition'; contract: 'Derived'; evidence: { fromArtistKey: string; fromArtist: string; count: number } }
  | {
      kind: 'co-listened';
      contract: 'Derived';
      evidence: { fromArtistKey: string; fromArtist: string; sessionsTogether: number; ppmi: number };
    }
  | { kind: 'jump'; contract: 'Inferred'; evidence: { relevance: number } };

export interface PlaylistStep extends ArtistRef {
  position: number;
  artistIdx: number;
  /** Null when the graph holds no unused track for the artist. Never invented. */
  track: { title: string; plays: number; lastPlayed: string } | null;
  link: PlaylistLink;
}

export interface PlaylistResult {
  schema: 'nova-discovery-playlist-v1';
  status: 'ok' | 'partial' | 'unavailable';
  unavailableReason?: 'empty-graph' | 'start-not-in-graph';
  requestedLength: number;
  steps: PlaylistStep[];
}
