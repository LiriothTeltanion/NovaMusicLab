/**
 * Explainable recommendations over a listening graph.
 *
 * Relevance comes from a personalized random walk with restart across four
 * signals (co-listening, transitions, shared years and shared tags). A named
 * mode filters and weights the candidates, a novelty control leans the ranking
 * towards the familiar or the new, and a diversity pass (maximal marginal
 * relevance) keeps one scene from filling the list. Every result states why it
 * is there, as counts and dates a room can phrase in any language.
 */
import { DiscoveryInputError } from './errors';
import { findEdge, resolveDiscoveryIndex, type Adjacency, type DiscoveryIndex } from './discoveryIndex';
import { cleanName } from './normalizeEvents';
import { formatDayNumber, parseLocalDate } from './timeZone';
import type {
  DiscoveryMode,
  DiscoveryReason,
  DiscoveryRecommendation,
  DiscoverySeed,
  DiscoverySignalWeights,
  DiscoveryThresholds,
  ListeningGraphV1,
  RecommendOptions,
  RecommendationResult,
} from './types';

export const DISCOVERY_MODES: readonly DiscoveryMode[] = ['balanced', 'comfort', 'rediscover', 'gems'];

export const DEFAULT_SIGNAL_WEIGHTS: Readonly<DiscoverySignalWeights> = {
  coListen: 0.6,
  transition: 0.15,
  era: 0.1,
  tags: 0.15,
};

const MAX_ITERATIONS = 120;
const CONVERGENCE = 1e-8;
const RECENCY_HALF_LIFE_DAYS = 180;
const MAX_REASONS = 4;
const SAME_ERA_MIN_SIMILARITY = 0.5;
const DIVERSITY_POOL_MIN_SHARE = 0.2;

/** How much of the score survives when a candidate has no link to the seed. */
const RELEVANCE_FLOOR: Record<DiscoveryMode, number> = {
  balanced: 0,
  comfort: 0.2,
  rediscover: 0.35,
  gems: 0,
};

function round6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function unitOption(value: number | undefined, fallback: number, label: string, min = 0, max = 1): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new DiscoveryInputError('invalid-option', `${label} must be a number between ${min} and ${max}.`);
  }
  return value;
}

function countOption(value: number | undefined, fallback: number, label: string, min: number, max: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new DiscoveryInputError('invalid-option', `${label} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

function resolveSignalWeights(partial: Partial<DiscoverySignalWeights> | undefined): DiscoverySignalWeights {
  const weights: DiscoverySignalWeights = { ...DEFAULT_SIGNAL_WEIGHTS };
  if (partial !== undefined) {
    for (const key of ['coListen', 'transition', 'era', 'tags'] as const) {
      weights[key] = unitOption(partial[key], weights[key], `signalWeights.${key}`, 0, 1000);
    }
  }
  if (weights.coListen + weights.transition + weights.era + weights.tags <= 0) {
    throw new DiscoveryInputError('invalid-option', 'At least one signal weight must be positive.');
  }
  return weights;
}

function resolveThresholds(index: DiscoveryIndex, partial: Partial<DiscoveryThresholds> | undefined): DiscoveryThresholds {
  return {
    heavyPlays: countOption(partial?.heavyPlays, index.defaultHeavyPlays, 'thresholds.heavyPlays', 1, 1_000_000_000),
    lightPlays: countOption(partial?.lightPlays, index.defaultLightPlays, 'thresholds.lightPlays', 1, 1_000_000_000),
    dormantDays: countOption(partial?.dormantDays, 365, 'thresholds.dormantDays', 1, 100_000),
    recentDays: countOption(partial?.recentDays, 180, 'thresholds.recentDays', 1, 100_000),
  };
}

export interface WalkResult {
  scores: Float64Array;
  iterations: number;
  converged: boolean;
}

/**
 * Random walk with restart over artists, years and tags. `restart` covers
 * every node (artists, then years, then tags) and must hold a positive total.
 */
export function personalizedWalk(
  index: DiscoveryIndex,
  restart: Float64Array,
  weights: DiscoverySignalWeights,
  restartProbability: number,
): WalkResult {
  const artistCount = index.artistCount;
  const yearOffset = artistCount;
  const tagOffset = artistCount + index.yearCount;
  const nodeCount = tagOffset + index.tagNames.length;

  let total = 0;
  for (let node = 0; node < nodeCount; node += 1) total += restart[node];
  const teleport = new Float64Array(nodeCount);
  if (total > 0) for (let node = 0; node < nodeCount; node += 1) teleport[node] = restart[node] / total;

  const signals: Array<{ rows: Adjacency; offset: number; weight: number }> = [
    { rows: index.walk.coListen, offset: 0, weight: weights.coListen },
    { rows: index.walk.transition, offset: 0, weight: weights.transition },
    { rows: index.walk.artistToYear, offset: yearOffset, weight: weights.era },
    { rows: index.walk.artistToTag, offset: tagOffset, weight: weights.tags },
  ].filter(signal => signal.weight > 0);

  let current: Float64Array = teleport.slice();
  let next: Float64Array = new Float64Array(nodeCount);
  let iterations = 0;
  let converged = false;

  while (iterations < MAX_ITERATIONS && !converged) {
    iterations += 1;
    next.fill(0);
    let dangling = 0;

    for (let artist = 0; artist < artistCount; artist += 1) {
      const mass = current[artist];
      if (mass === 0) continue;
      let available = 0;
      for (const signal of signals) {
        if (signal.rows.start[artist + 1] > signal.rows.start[artist]) available += signal.weight;
      }
      if (available === 0) {
        dangling += mass;
        continue;
      }
      for (const signal of signals) {
        const { start, target, weight } = signal.rows;
        const from = start[artist];
        const to = start[artist + 1];
        if (to === from) continue;
        const share = (mass * signal.weight) / available;
        for (let slot = from; slot < to; slot += 1) next[signal.offset + target[slot]] += share * weight[slot];
      }
    }

    const spread = (rows: Adjacency, offset: number, count: number): void => {
      for (let node = 0; node < count; node += 1) {
        const mass = current[offset + node];
        if (mass === 0) continue;
        const from = rows.start[node];
        const to = rows.start[node + 1];
        if (to === from) {
          dangling += mass;
          continue;
        }
        for (let slot = from; slot < to; slot += 1) next[rows.target[slot]] += mass * rows.weight[slot];
      }
    };
    spread(index.walk.yearToArtist, yearOffset, index.yearCount);
    spread(index.walk.tagToArtist, tagOffset, index.tagNames.length);

    let change = 0;
    for (let node = 0; node < nodeCount; node += 1) {
      const value = (1 - restartProbability) * (next[node] + dangling * teleport[node]) + restartProbability * teleport[node];
      change += Math.abs(value - current[node]);
      next[node] = value;
    }
    const swap = current;
    current = next;
    next = swap;
    converged = change < CONVERGENCE;
  }

  return { scores: current, iterations, converged };
}

interface ResolvedSeed {
  restart: Float64Array;
  artists: number[];
  unresolved: string[];
  yearIndex: number;
  year?: number;
}

function resolveSeed(index: DiscoveryIndex, seed: DiscoverySeed): ResolvedSeed {
  if (typeof seed !== 'object' || seed === null) {
    throw new DiscoveryInputError('invalid-seed', 'A seed describing what to start from is required.');
  }
  const nodeCount = index.artistCount + index.yearCount + index.tagNames.length;
  const restart = new Float64Array(nodeCount);
  const resolved: ResolvedSeed = { restart, artists: [], unresolved: [], yearIndex: -1 };

  const add = (name: unknown, weight: number): void => {
    const key = typeof name === 'string' ? cleanName(name) : null;
    const artist = key === null ? undefined : index.keyToIndex.get(key);
    if (artist === undefined) {
      resolved.unresolved.push(typeof name === 'string' ? name.slice(0, 200) : '');
      return;
    }
    if (restart[artist] === 0) resolved.artists.push(artist);
    restart[artist] += weight;
  };

  switch (seed.kind) {
    case 'artists': {
      if (!Array.isArray(seed.artists)) {
        throw new DiscoveryInputError('invalid-seed', 'An artist seed needs a list of artist keys.');
      }
      for (const name of seed.artists.slice(0, 500)) add(name, 1);
      break;
    }
    case 'weights': {
      if (!Array.isArray(seed.weights)) {
        throw new DiscoveryInputError('invalid-seed', 'A weighted seed needs a list of artists and weights.');
      }
      for (const entry of seed.weights.slice(0, 5000)) {
        if (typeof entry !== 'object' || entry === null) continue;
        const weight = (entry as { weight?: unknown }).weight;
        if (typeof weight !== 'number' || !Number.isFinite(weight) || weight <= 0) continue;
        add((entry as { artist?: unknown }).artist, weight);
      }
      break;
    }
    case 'favorites': {
      const limit = countOption(seed.limit, 20, 'seed.limit', 1, 200);
      // Artists are already ordered by plays, so the first ones are the favourites.
      for (let artist = 0; artist < Math.min(limit, index.artistCount); artist += 1) {
        restart[artist] = Math.sqrt(index.graph.artists[artist].plays);
        resolved.artists.push(artist);
      }
      break;
    }
    case 'era': {
      if (typeof seed.year !== 'number' || !Number.isInteger(seed.year)) {
        throw new DiscoveryInputError('invalid-seed', 'An era seed needs a calendar year.');
      }
      resolved.year = seed.year;
      const yearIndex = index.graph.years.indexOf(seed.year);
      const rows = index.walk.yearToArtist;
      if (yearIndex >= 0 && rows.start[yearIndex + 1] > rows.start[yearIndex]) {
        resolved.yearIndex = yearIndex;
        restart[index.artistCount + yearIndex] = 1;
      }
      break;
    }
    default:
      throw new DiscoveryInputError('invalid-seed', 'Unknown seed kind.');
  }
  return resolved;
}

function cosineOfYears(index: DiscoveryIndex, a: number, b: number): number {
  const normA = index.yearNorms[a];
  const normB = index.yearNorms[b];
  if (normA === 0 || normB === 0) return 0;
  const vectorA = index.graph.artists[a].yearVector;
  const vectorB = index.graph.artists[b].yearVector;
  let dot = 0;
  for (let year = 0; year < vectorA.length; year += 1) dot += vectorA[year] * vectorB[year];
  return dot / (normA * normB);
}

function transitionCountBetween(index: DiscoveryIndex, from: number, to: number): number {
  const rows = index.transitionsOut;
  let count = 0;
  for (let slot = rows.start[from]; slot < rows.start[from + 1]; slot += 1) {
    if (rows.target[slot] === to) count += rows.weight[slot];
  }
  return count;
}

function sharedTagIds(index: DiscoveryIndex, a: number, b: number): number[] {
  const { start, target } = index.artistTags;
  const shared: number[] = [];
  let i = start[a];
  let j = start[b];
  while (i < start[a + 1] && j < start[b + 1]) {
    if (target[i] === target[j]) {
      shared.push(target[i]);
      i += 1;
      j += 1;
    } else if (target[i] < target[j]) i += 1;
    else j += 1;
  }
  return shared;
}

/** Similarity used by the diversity pass, 0..1. Tags lead when both sides have them. */
export function artistSimilarity(index: DiscoveryIndex, a: number, b: number): number {
  if (a === b) return 1;
  const edge = findEdge(index.coListen, a, b);
  const together = edge >= 0 && index.maxPpmi > 0 ? index.coListen.weight[edge] / index.maxPpmi : 0;
  const era = cosineOfYears(index, a, b);

  const tagsA = index.artistTags.start[a + 1] - index.artistTags.start[a];
  const tagsB = index.artistTags.start[b + 1] - index.artistTags.start[b];
  if (tagsA > 0 && tagsB > 0) {
    const shared = sharedTagIds(index, a, b).length;
    const jaccard = shared / (tagsA + tagsB - shared);
    return 0.6 * jaccard + 0.25 * together + 0.15 * era;
  }
  return 0.625 * together + 0.375 * era;
}

function familiarityShape(familiarity: number, novelty: number): number {
  const bounded = Math.min(0.98, Math.max(0.02, familiarity));
  if (novelty < 0.5) return Math.pow(bounded, 1 - 2 * novelty);
  if (novelty > 0.5) return Math.pow(1 - bounded, 2 * novelty - 1);
  return 1;
}

interface Candidate {
  artist: number;
  score: number;
  relevance: number;
  familiarity: number;
  daysSince: number;
}

function buildReasons(
  index: DiscoveryIndex,
  candidate: Candidate,
  seed: ResolvedSeed,
  mode: DiscoveryMode,
  walk: Float64Array,
  referenceDay: number,
  weights: DiscoverySignalWeights,
): DiscoveryReason[] {
  const { graph } = index;
  const artist = candidate.artist;
  const entry = graph.artists[artist];
  const reasons: DiscoveryReason[] = [];

  if (mode === 'rediscover') {
    let peakYear = 0;
    for (let year = 1; year < entry.yearVector.length; year += 1) {
      if (entry.yearVector[year] > entry.yearVector[peakYear]) peakYear = year;
    }
    reasons.push({
      kind: 'dormant-favorite',
      contract: 'Derived',
      evidence: {
        plays: entry.plays,
        lastPlayed: entry.lastPlayed,
        daysDormant: candidate.daysSince,
        referenceDate: formatDayNumber(referenceDay),
        peakYear: graph.years[peakYear],
        peakYearPlays: entry.yearVector[peakYear],
      },
    });
  } else if (mode === 'comfort') {
    reasons.push({
      kind: 'recent-favorite',
      contract: 'Derived',
      evidence: {
        plays: entry.plays,
        lastPlayed: entry.lastPlayed,
        daysSinceLastPlayed: candidate.daysSince,
        referenceDate: formatDayNumber(referenceDay),
      },
    });
  } else if (mode === 'gems') {
    reasons.push({
      kind: 'few-plays',
      contract: 'Derived',
      evidence: { plays: entry.plays, firstPlayed: entry.firstPlayed, lastPlayed: entry.lastPlayed },
    });
  }

  const seeds = seed.artists.filter(other => other !== artist);
  let relational = 0;

  // A signal that was switched off cannot be a reason. Sessions shared with a
  // seed artist come first.
  const shared: Array<{ seed: number; sessions: number; ppmi: number }> = [];
  for (const other of weights.coListen > 0 ? seeds : []) {
    const edge = findEdge(index.coListen, artist, other);
    if (edge >= 0) shared.push({ seed: other, sessions: index.coListenSessions[edge], ppmi: index.coListen.weight[edge] });
  }
  shared.sort((x, y) => y.sessions - x.sessions || y.ppmi - x.ppmi || x.seed - y.seed);
  for (const link of shared.slice(0, 2)) {
    relational += 1;
    reasons.push({
      kind: 'co-listened',
      contract: 'Derived',
      evidence: {
        withArtistKey: graph.artists[link.seed].key,
        withArtist: graph.artists[link.seed].name,
        sessionsTogether: link.sessions,
        ppmi: link.ppmi,
      },
    });
  }

  // The strongest direct transition to or from a seed artist.
  let transitionFrom = -1;
  let transitionTo = -1;
  let transitionCount = 0;
  for (const other of weights.transition > 0 ? seeds : []) {
    const inbound = transitionCountBetween(index, other, artist);
    if (inbound > transitionCount) {
      transitionFrom = other;
      transitionTo = artist;
      transitionCount = inbound;
    }
    const outbound = transitionCountBetween(index, artist, other);
    if (outbound > transitionCount) {
      transitionFrom = artist;
      transitionTo = other;
      transitionCount = outbound;
    }
  }
  if (transitionCount > 0) {
    relational += 1;
    reasons.push({
      kind: 'transition',
      contract: 'Derived',
      evidence: {
        fromArtistKey: graph.artists[transitionFrom].key,
        fromArtist: graph.artists[transitionFrom].name,
        toArtistKey: graph.artists[transitionTo].key,
        toArtist: graph.artists[transitionTo].name,
        count: transitionCount,
      },
    });
  }

  // Tags shared with the seed artist that overlaps most, rarest tags first.
  if (index.tagsAvailable && weights.tags > 0) {
    let bestSeed = -1;
    let bestTags: number[] = [];
    let bestWeight = 0;
    for (const other of seeds) {
      const tags = sharedTagIds(index, artist, other);
      let weight = 0;
      for (const tag of tags) weight += index.tagIdf[tag];
      if (weight > bestWeight) {
        bestSeed = other;
        bestTags = tags;
        bestWeight = weight;
      }
    }
    if (bestSeed >= 0) {
      relational += 1;
      const ordered = bestTags
        .slice()
        .sort((x, y) => index.tagIdf[y] - index.tagIdf[x] || x - y)
        .slice(0, 3)
        .map(tag => index.tagNames[tag]);
      reasons.push({
        kind: 'shared-tags',
        contract: 'Inferred',
        evidence: {
          withArtistKey: graph.artists[bestSeed].key,
          withArtist: graph.artists[bestSeed].name,
          tags: ordered,
          sharedCount: bestTags.length,
        },
      });
    }
  }

  // Years in common: with the seed year, or with the closest seed artist.
  if (weights.era <= 0) {
    // Era switched off: no year-based reason.
  } else if (seed.yearIndex >= 0) {
    const playsInYear = entry.yearVector[seed.yearIndex];
    if (playsInYear > 0) {
      relational += 1;
      reasons.push({
        kind: 'same-era',
        contract: 'Derived',
        evidence: { year: graph.years[seed.yearIndex], playsInYear, totalPlays: entry.plays },
      });
    }
  } else {
    let bestSeed = -1;
    let bestSimilarity = SAME_ERA_MIN_SIMILARITY;
    for (const other of seeds) {
      const similarity = cosineOfYears(index, artist, other);
      if (similarity > bestSimilarity) {
        bestSeed = other;
        bestSimilarity = similarity;
      }
    }
    if (bestSeed >= 0) {
      const other = graph.artists[bestSeed];
      let commonYear = -1;
      let commonPlays = 0;
      for (let year = 0; year < entry.yearVector.length; year += 1) {
        const overlap = Math.min(entry.yearVector[year], other.yearVector[year]);
        if (overlap > commonPlays) {
          commonYear = year;
          commonPlays = overlap;
        }
      }
      if (commonYear >= 0) {
        relational += 1;
        reasons.push({
          kind: 'same-era',
          contract: 'Derived',
          evidence: {
            year: graph.years[commonYear],
            playsInYear: entry.yearVector[commonYear],
            totalPlays: entry.plays,
            withArtistKey: other.key,
            withArtist: other.name,
            withArtistPlaysInYear: other.yearVector[commonYear],
            similarity: Math.round(bestSimilarity * 100) / 100,
          },
        });
      }
    }
  }

  // No direct link: name the neighbour the walk most likely came through.
  if (relational === 0 && (candidate.relevance > 0 || reasons.length === 0)) {
    let via = -1;
    let viaSlot = -1;
    const end = weights.coListen > 0 ? index.coListen.start[artist + 1] : index.coListen.start[artist];
    for (let slot = index.coListen.start[artist]; slot < end; slot += 1) {
      const neighbour = index.coListen.target[slot];
      if (via === -1 || walk[neighbour] > walk[via]) {
        via = neighbour;
        viaSlot = slot;
      }
    }
    const evidence: Extract<DiscoveryReason, { kind: 'graph-proximity' }>['evidence'] = {
      relevance: round6(candidate.relevance),
    };
    if (via >= 0 && walk[via] > 0) {
      evidence.viaArtistKey = graph.artists[via].key;
      evidence.viaArtist = graph.artists[via].name;
      evidence.sessionsTogether = index.coListenSessions[viaSlot];
    }
    reasons.push({ kind: 'graph-proximity', contract: 'Inferred', evidence });
  }

  return reasons.slice(0, MAX_REASONS);
}

/**
 * Recommends artists from the archive itself. Pass a prepared index when the
 * same graph is queried repeatedly (a slider, a mode switch); pass the graph
 * for a single call.
 */
export function recommend(
  source: ListeningGraphV1 | DiscoveryIndex,
  seed: DiscoverySeed,
  options: RecommendOptions = {},
): RecommendationResult {
  if (typeof options !== 'object' || options === null) {
    throw new DiscoveryInputError('invalid-option', 'Recommendation options must be an object.');
  }
  const mode = options.mode ?? 'balanced';
  if (!DISCOVERY_MODES.includes(mode)) {
    throw new DiscoveryInputError('invalid-option', 'Unknown discovery mode.');
  }
  const limit = countOption(options.limit, 10, 'limit', 1, 100);
  const novelty = unitOption(options.novelty, 0.5, 'novelty');
  const diversity = unitOption(options.diversity, 0.3, 'diversity');
  const restartProbability = unitOption(options.restartProbability, 0.25, 'restartProbability', 0.05, 0.95);
  const minRelevance = unitOption(options.minRelevance, 0.05, 'minRelevance');
  const weights = resolveSignalWeights(options.signalWeights);

  const index = resolveDiscoveryIndex(source, options.tagsByArtist);
  const thresholds = resolveThresholds(index, options.thresholds);
  const { graph } = index;

  let referenceDay = index.lastArchiveDay;
  let referenceDateAdjusted = false;
  if (options.referenceDate !== undefined) {
    const requestedDay = parseLocalDate(options.referenceDate);
    if (requestedDay === null) {
      throw new DiscoveryInputError('invalid-reference-date', 'referenceDate must be a YYYY-MM-DD date.');
    }
    // A stale "today" would count every later play as "0 days ago": silent
    // favourites would look current and the evidence would contradict itself.
    referenceDateAdjusted = index.lastArchiveDay !== null && requestedDay < index.lastArchiveDay;
    referenceDay = referenceDateAdjusted ? index.lastArchiveDay : requestedDay;
  }

  const resolvedSeed = resolveSeed(index, seed);
  const result: RecommendationResult = {
    schema: 'nova-discovery-recommendations-v1',
    status: 'unavailable',
    mode,
    referenceDate: referenceDay === null ? null : formatDayNumber(referenceDay),
    referenceDateAdjusted,
    seed: {
      kind: seed.kind,
      artists: resolvedSeed.artists.map(artist => ({ key: graph.artists[artist].key, name: graph.artists[artist].name })),
      unresolved: resolvedSeed.unresolved,
    },
    thresholds,
    items: [],
    diagnostics: { candidates: 0, iterations: 0, converged: false, tagsAvailable: index.tagsAvailable },
  };
  if (resolvedSeed.year !== undefined) result.seed.year = resolvedSeed.year;

  if (index.artistCount === 0 || referenceDay === null) {
    result.unavailableReason = 'empty-graph';
    return result;
  }
  if (resolvedSeed.artists.length === 0 && resolvedSeed.yearIndex < 0) {
    result.unavailableReason = 'seed-not-in-graph';
    return result;
  }

  const walk = personalizedWalk(index, resolvedSeed.restart, weights, restartProbability);
  result.diagnostics.iterations = walk.iterations;
  result.diagnostics.converged = walk.converged;

  // A favourite that is still playing, or one that went silent, is a valid
  // answer for these two modes even when it is part of the seed.
  const includeSeeds = options.includeSeeds ?? (mode === 'comfort' || mode === 'rediscover');
  const blocked = new Uint8Array(index.artistCount);
  if (!includeSeeds) for (const artist of resolvedSeed.artists) blocked[artist] = 1;
  if (options.exclude !== undefined) {
    if (!Array.isArray(options.exclude)) {
      throw new DiscoveryInputError('invalid-option', 'exclude must be a list of artist keys.');
    }
    for (const name of options.exclude) {
      const key = typeof name === 'string' ? cleanName(name) : null;
      const artist = key === null ? undefined : index.keyToIndex.get(key);
      if (artist !== undefined) blocked[artist] = 1;
    }
  }

  // Relevance is relative to the best artist outside the seed. Seed artists
  // hold the restart mass, so they are capped at 1 instead of dwarfing the rest.
  const isSeed = new Uint8Array(index.artistCount);
  for (const artist of resolvedSeed.artists) isSeed[artist] = 1;
  let maxRelevance = 0;
  for (let artist = 0; artist < index.artistCount; artist += 1) {
    if (!blocked[artist] && !isSeed[artist] && walk.scores[artist] > maxRelevance) maxRelevance = walk.scores[artist];
  }
  if (maxRelevance === 0) {
    for (let artist = 0; artist < index.artistCount; artist += 1) {
      if (!blocked[artist] && walk.scores[artist] > maxRelevance) maxRelevance = walk.scores[artist];
    }
  }

  const depthScale = index.maxPlays > 0 ? Math.log1p(index.maxPlays) : 1;
  const floor = RELEVANCE_FLOOR[mode];
  const candidates: Candidate[] = [];
  for (let artist = 0; artist < index.artistCount; artist += 1) {
    if (blocked[artist]) continue;
    const plays = graph.artists[artist].plays;
    const relevance = maxRelevance > 0 ? Math.min(1, walk.scores[artist] / maxRelevance) : 0;
    const daysSince = Math.max(0, referenceDay - index.lastDay[artist]);

    const related = relevance > 0 && relevance >= minRelevance;
    if (mode === 'balanced' && !related) continue;
    if (mode === 'gems' && (!related || plays > thresholds.lightPlays)) continue;
    if (mode === 'comfort' && (plays < thresholds.heavyPlays || daysSince > thresholds.recentDays)) continue;
    if (mode === 'rediscover' && (plays < thresholds.heavyPlays || daysSince <= thresholds.dormantDays)) continue;

    const depth = Math.log1p(plays) / depthScale;
    const recency = Math.pow(2, -daysSince / RECENCY_HALF_LIFE_DAYS);
    const familiarity = depth * (0.35 + 0.65 * recency);
    let modeTerm = 1;
    if (mode === 'comfort') modeTerm = familiarity;
    else if (mode === 'rediscover') modeTerm = depth;
    else if (mode === 'gems') modeTerm = 1 - 0.5 * depth;

    const score = (floor + (1 - floor) * relevance) * modeTerm * familiarityShape(familiarity, novelty);
    if (!(score > 0)) continue;
    candidates.push({ artist, score, relevance, familiarity, daysSince });
  }
  result.diagnostics.candidates = candidates.length;
  if (candidates.length === 0) {
    result.unavailableReason = 'no-candidates';
    return result;
  }

  // Artist indices already follow plays and key, so they break ties stably.
  candidates.sort((x, y) => y.score - x.score || x.artist - y.artist);
  const topScore = candidates[0].score;
  // The diversity pass may only choose among strong candidates, so variety
  // never pulls in a weak match while better ones are still available.
  let strong = 0;
  while (strong < candidates.length && candidates[strong].score >= DIVERSITY_POOL_MIN_SHARE * topScore) strong += 1;
  const pool = candidates.slice(0, Math.min(Math.max(strong, limit), Math.max(limit * 5, 50)));

  // Maximal marginal relevance: trade score against similarity to the picks.
  const closest = new Float64Array(pool.length);
  const taken = new Uint8Array(pool.length);
  const picked: Candidate[] = [];
  while (picked.length < limit && picked.length < pool.length) {
    let best = -1;
    let bestValue = Number.NEGATIVE_INFINITY;
    for (let slot = 0; slot < pool.length; slot += 1) {
      if (taken[slot]) continue;
      const value = (1 - diversity) * (pool[slot].score / topScore) - diversity * closest[slot];
      if (value > bestValue) {
        best = slot;
        bestValue = value;
      }
    }
    if (best < 0) break;
    taken[best] = 1;
    picked.push(pool[best]);
    if (diversity > 0) {
      for (let slot = 0; slot < pool.length; slot += 1) {
        if (taken[slot]) continue;
        const similarity = artistSimilarity(index, pool[best].artist, pool[slot].artist);
        if (similarity > closest[slot]) closest[slot] = similarity;
      }
    }
  }

  result.items = picked.map((candidate, position): DiscoveryRecommendation => {
    const entry = graph.artists[candidate.artist];
    return {
      rank: position + 1,
      artistIdx: candidate.artist,
      key: entry.key,
      name: entry.name,
      score: round6(candidate.score / topScore),
      relevance: round6(candidate.relevance),
      familiarity: round6(candidate.familiarity),
      plays: entry.plays,
      firstPlayed: entry.firstPlayed,
      lastPlayed: entry.lastPlayed,
      daysSinceLastPlayed: candidate.daysSince,
      reasons: buildReasons(index, candidate, resolvedSeed, mode, walk.scores, referenceDay as number, weights),
    };
  });
  result.status = 'ok';
  return result;
}
