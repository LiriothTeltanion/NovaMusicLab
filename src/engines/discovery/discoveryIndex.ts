/**
 * Prepared lookup structures over a listening graph.
 *
 * Building the index validates the graph once and lays its edges out as
 * compressed rows, so each recommendation or playlist is a handful of array
 * sweeps. The index is plain data derived from the graph and the optional tag
 * source: it holds no state that changes between calls.
 */
import { DiscoveryInputError } from './errors';
import { assertListeningGraphV1 } from './listeningGraph';
import { cleanName } from './normalizeEvents';
import { parseLocalDate } from './timeZone';
import type { ArtistTagSource, ListeningGraphV1 } from './types';

/** Compressed sparse rows: the edges of node `i` live in `start[i]..start[i+1]`. */
export interface Adjacency {
  start: Int32Array;
  target: Int32Array;
  weight: Float64Array;
}

export interface DiscoveryIndex {
  kind: 'nova-discovery-index';
  graph: ListeningGraphV1;
  artistCount: number;
  keyToIndex: ReadonlyMap<string, number>;
  /** Undirected co-listening, targets ascending, weight = PPMI. */
  coListen: Adjacency;
  /** Sessions shared along each `coListen` edge. */
  coListenSessions: Int32Array;
  maxPpmi: number;
  /** Directed transitions, strongest first, weight = count. */
  transitionsOut: Adjacency;
  transitionsIn: Adjacency;
  /** Row-normalized walk matrices per signal. */
  walk: {
    coListen: Adjacency;
    transition: Adjacency;
    artistToYear: Adjacency;
    yearToArtist: Adjacency;
    artistToTag: Adjacency;
    tagToArtist: Adjacency;
  };
  yearCount: number;
  yearNorms: Float64Array;
  tagNames: string[];
  /** Inverse document frequency per tag. */
  tagIdf: Float64Array;
  /** Tag ids per artist, ascending. */
  artistTags: Adjacency;
  /** First tag of each artist as supplied by the caller, or -1. */
  leadTag: Int32Array;
  tagsAvailable: boolean;
  firstDay: Int32Array;
  lastDay: Int32Array;
  /** Last local day of the archive, or null for an empty graph. */
  lastArchiveDay: number | null;
  maxPlays: number;
  defaultHeavyPlays: number;
  defaultLightPlays: number;
  /** Track indices per artist, most played first. */
  tracksOf: Adjacency;
}

const MAX_TAGS_PER_ARTIST = 32;
const MAX_TAG_LENGTH = 80;

function buildAdjacency(
  nodeCount: number,
  sources: ArrayLike<number>,
  targets: ArrayLike<number>,
  weights: ArrayLike<number>,
  normalizeRows: boolean,
): Adjacency {
  const edgeCount = sources.length;
  const start = new Int32Array(nodeCount + 1);
  for (let edge = 0; edge < edgeCount; edge += 1) start[sources[edge] + 1] += 1;
  for (let node = 0; node < nodeCount; node += 1) start[node + 1] += start[node];

  const cursor = start.slice(0, nodeCount);
  const target = new Int32Array(edgeCount);
  const weight = new Float64Array(edgeCount);
  for (let edge = 0; edge < edgeCount; edge += 1) {
    const slot = cursor[sources[edge]];
    cursor[sources[edge]] += 1;
    target[slot] = targets[edge];
    weight[slot] = weights[edge];
  }

  if (normalizeRows) {
    for (let node = 0; node < nodeCount; node += 1) {
      let sum = 0;
      for (let slot = start[node]; slot < start[node + 1]; slot += 1) sum += weight[slot];
      if (sum > 0) for (let slot = start[node]; slot < start[node + 1]; slot += 1) weight[slot] /= sum;
    }
  }
  return { start, target, weight };
}

function quantile(sortedAscending: number[], q: number): number {
  if (sortedAscending.length === 0) return 0;
  return sortedAscending[Math.floor(q * (sortedAscending.length - 1))];
}

function readTagSource(source: ArtistTagSource | undefined): Array<readonly [unknown, unknown]> {
  if (source === undefined || source === null) return [];
  if (source instanceof Map) return Array.from(source.entries());
  if (Array.isArray(source)) {
    return source.filter((entry): entry is readonly [unknown, unknown] => Array.isArray(entry) && entry.length >= 2);
  }
  throw new DiscoveryInputError('invalid-option', 'tagsByArtist must be a Map or an array of [key, tags] pairs.');
}

export interface DiscoveryIndexOptions {
  tagsByArtist?: ArtistTagSource;
}

export function isDiscoveryIndex(value: unknown): value is DiscoveryIndex {
  return typeof value === 'object' && value !== null && (value as { kind?: unknown }).kind === 'nova-discovery-index';
}

/** Validates the graph and prepares it for recommendations and playlists. */
export function createDiscoveryIndex(graph: ListeningGraphV1, options: DiscoveryIndexOptions = {}): DiscoveryIndex {
  assertListeningGraphV1(graph);
  const artistCount = graph.artists.length;
  const yearCount = graph.years.length;

  const keyToIndex = new Map<string, number>();
  for (let index = 0; index < artistCount; index += 1) keyToIndex.set(graph.artists[index].key, index);

  // Co-listening, mirrored. Feeding every lower neighbour before the higher
  // ones (both runs ordered by pair) keeps each row ascending, because the
  // row builder is a stable counting sort.
  const coSource: number[] = [];
  const coTarget: number[] = [];
  const coWeight: number[] = [];
  const coShared: number[] = [];
  let maxPpmi = 0;
  const sortedCo = graph.coListen.slice().sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  for (const [a, b, ppmi, together] of sortedCo) {
    coSource.push(b);
    coTarget.push(a);
    coWeight.push(ppmi);
    coShared.push(together);
    if (ppmi > maxPpmi) maxPpmi = ppmi;
  }
  for (const [a, b, ppmi, together] of sortedCo) {
    coSource.push(a);
    coTarget.push(b);
    coWeight.push(ppmi);
    coShared.push(together);
  }
  const coListen = buildAdjacency(artistCount, coSource, coTarget, coWeight, false);
  const coListenSessions = Int32Array.from(buildAdjacency(artistCount, coSource, coTarget, coShared, false).weight);
  const walkCoListen = buildAdjacency(artistCount, coSource, coTarget, coWeight, true);

  // Transitions, strongest first per row.
  const sortedOut = graph.transitions.slice().sort((x, y) => x[0] - y[0] || y[2] - x[2] || x[1] - y[1]);
  const sortedIn = graph.transitions.slice().sort((x, y) => x[1] - y[1] || y[2] - x[2] || x[0] - y[0]);
  const transitionsOut = buildAdjacency(
    artistCount,
    sortedOut.map(edge => edge[0]),
    sortedOut.map(edge => edge[1]),
    sortedOut.map(edge => edge[2]),
    false,
  );
  const transitionsIn = buildAdjacency(
    artistCount,
    sortedIn.map(edge => edge[1]),
    sortedIn.map(edge => edge[0]),
    sortedIn.map(edge => edge[2]),
    false,
  );
  const walkTransition = buildAdjacency(
    artistCount,
    [...sortedOut.map(edge => edge[0]), ...sortedOut.map(edge => edge[1])],
    [...sortedOut.map(edge => edge[1]), ...sortedOut.map(edge => edge[0])],
    [...sortedOut.map(edge => edge[2]), ...sortedOut.map(edge => edge[2])],
    true,
  );

  // Era: artist to year by share of plays, year to artist by damped plays.
  const eraArtist: number[] = [];
  const eraYear: number[] = [];
  const eraShare: number[] = [];
  const eraDamped: number[] = [];
  const yearNorms = new Float64Array(artistCount);
  const firstDay = new Int32Array(artistCount);
  const lastDay = new Int32Array(artistCount);
  const playsAscending: number[] = [];
  let maxPlays = 0;
  for (let index = 0; index < artistCount; index += 1) {
    const artist = graph.artists[index];
    let squares = 0;
    for (let year = 0; year < yearCount; year += 1) {
      const count = artist.yearVector[year];
      if (count <= 0) continue;
      squares += count * count;
      eraArtist.push(index);
      eraYear.push(year);
      eraShare.push(count);
      eraDamped.push(Math.sqrt(count));
    }
    yearNorms[index] = Math.sqrt(squares);
    firstDay[index] = parseLocalDate(artist.firstPlayed) ?? 0;
    lastDay[index] = parseLocalDate(artist.lastPlayed) ?? 0;
    playsAscending.push(artist.plays);
    if (artist.plays > maxPlays) maxPlays = artist.plays;
  }
  playsAscending.sort((a, b) => a - b);
  const artistToYear = buildAdjacency(artistCount, eraArtist, eraYear, eraShare, true);
  const yearOrder = eraArtist.map((_, edge) => edge).sort((x, y) => eraYear[x] - eraYear[y] || eraArtist[x] - eraArtist[y]);
  const yearToArtist = buildAdjacency(
    yearCount,
    yearOrder.map(edge => eraYear[edge]),
    yearOrder.map(edge => eraArtist[edge]),
    yearOrder.map(edge => eraDamped[edge]),
    true,
  );

  // Tags: cleaned, lower-cased, deduplicated, limited per artist.
  const tagsOfArtist: string[][] = [];
  for (let index = 0; index < artistCount; index += 1) tagsOfArtist.push([]);
  for (const [rawKey, rawTags] of readTagSource(options.tagsByArtist)) {
    if (typeof rawKey !== 'string' || !Array.isArray(rawTags)) continue;
    const index = keyToIndex.get(rawKey) ?? keyToIndex.get(cleanName(rawKey) ?? '');
    if (index === undefined) continue;
    const list = tagsOfArtist[index];
    for (const rawTag of rawTags) {
      if (list.length >= MAX_TAGS_PER_ARTIST) break;
      if (typeof rawTag !== 'string' || rawTag.length > MAX_TAG_LENGTH * 4) continue;
      const tag = cleanName(rawTag)?.toLowerCase();
      if (!tag || tag.length > MAX_TAG_LENGTH || list.includes(tag)) continue;
      list.push(tag);
    }
  }
  const tagFrequency = new Map<string, number>();
  let taggedArtists = 0;
  for (const list of tagsOfArtist) {
    if (list.length > 0) taggedArtists += 1;
    for (const tag of list) tagFrequency.set(tag, (tagFrequency.get(tag) ?? 0) + 1);
  }
  const tagNames = Array.from(tagFrequency.keys()).sort();
  const tagIds = new Map<string, number>();
  tagNames.forEach((tag, id) => tagIds.set(tag, id));
  const tagIdf = new Float64Array(tagNames.length);
  tagNames.forEach((tag, id) => {
    tagIdf[id] = Math.log(1 + taggedArtists / (tagFrequency.get(tag) ?? 1));
  });

  const tagArtist: number[] = [];
  const tagId: number[] = [];
  const tagWeight: number[] = [];
  const leadTag = new Int32Array(artistCount).fill(-1);
  for (let index = 0; index < artistCount; index += 1) {
    const list = tagsOfArtist[index];
    if (list.length === 0) continue;
    leadTag[index] = tagIds.get(list[0]) ?? -1;
    const ids = list.map(tag => tagIds.get(tag) ?? 0).sort((a, b) => a - b);
    for (const id of ids) {
      tagArtist.push(index);
      tagId.push(id);
      tagWeight.push(tagIdf[id]);
    }
  }
  const artistTags = buildAdjacency(artistCount, tagArtist, tagId, tagWeight, false);
  // Only tags shared by at least two artists can carry the walk anywhere.
  const sharedEdges = tagArtist.map((_, edge) => edge).filter(edge => (tagFrequency.get(tagNames[tagId[edge]]) ?? 0) >= 2);
  const artistToTag = buildAdjacency(
    artistCount,
    sharedEdges.map(edge => tagArtist[edge]),
    sharedEdges.map(edge => tagId[edge]),
    sharedEdges.map(edge => tagWeight[edge]),
    true,
  );
  const tagOrder = sharedEdges.slice().sort((x, y) => tagId[x] - tagId[y] || tagArtist[x] - tagArtist[y]);
  const tagToArtist = buildAdjacency(
    tagNames.length,
    tagOrder.map(edge => tagId[edge]),
    tagOrder.map(edge => tagArtist[edge]),
    tagOrder.map(() => 1),
    true,
  );

  // Tracks per artist keep the graph order: most played first.
  const trackArtists: number[] = [];
  const trackIndices: number[] = [];
  graph.tracks.forEach((track, trackIndex) => {
    trackArtists.push(track.artistIdx);
    trackIndices.push(trackIndex);
  });
  const tracksOf = buildAdjacency(artistCount, trackArtists, trackIndices, trackIndices.map(() => 1), false);

  const defaultHeavyPlays = Math.max(5, quantile(playsAscending, 0.9));
  const defaultLightPlays = Math.max(1, Math.min(defaultHeavyPlays - 1, Math.max(3, quantile(playsAscending, 0.5))));

  return {
    kind: 'nova-discovery-index',
    graph,
    artistCount,
    keyToIndex,
    coListen,
    coListenSessions,
    maxPpmi,
    transitionsOut,
    transitionsIn,
    walk: {
      coListen: walkCoListen,
      transition: walkTransition,
      artistToYear,
      yearToArtist,
      artistToTag,
      tagToArtist,
    },
    yearCount,
    yearNorms,
    tagNames,
    tagIdf,
    artistTags,
    leadTag,
    tagsAvailable: tagNames.length > 0,
    firstDay,
    lastDay,
    lastArchiveDay: graph.range ? parseLocalDate(graph.range.lastPlayed) : null,
    maxPlays,
    defaultHeavyPlays,
    defaultLightPlays,
    tracksOf,
  };
}

/** Resolves a graph or a prepared index into an index. */
export function resolveDiscoveryIndex(
  source: ListeningGraphV1 | DiscoveryIndex,
  tagsByArtist?: ArtistTagSource,
): DiscoveryIndex {
  return isDiscoveryIndex(source) ? source : createDiscoveryIndex(source, { tagsByArtist });
}

/** Position of `target` in the ascending row of `node`, or -1. */
export function findEdge(adjacency: Adjacency, node: number, target: number): number {
  let low = adjacency.start[node];
  let high = adjacency.start[node + 1] - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const value = adjacency.target[middle];
    if (value === target) return middle;
    if (value < target) low = middle + 1;
    else high = middle - 1;
  }
  return -1;
}
