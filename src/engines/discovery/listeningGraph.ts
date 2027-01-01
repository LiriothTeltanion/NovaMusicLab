/**
 * Builds the derived listening graph from normalized events.
 *
 * One pass validates and interns the rows into typed columns, a second pass
 * resolves local dates in the explicit analysis zone, and a third aggregates
 * artists, sessions, co-listening pairs and transitions. Counters live in typed
 * arrays and `Map`s, so a name such as `__proto__` or `constructor` is just a
 * name. The output order never depends on the order of the input rows.
 */
import { DiscoveryInputError } from './errors';
import { createEventNormalizer } from './normalizeEvents';
import { civilFromDays, createZoneClock, DAY_MS, daysFromCivil, formatDayNumber, parseLocalDate } from './timeZone';
import type {
  BuildListeningGraphOptions,
  CoListenEdge,
  DiscoveryCapability,
  ListeningEventInput,
  ListeningGraphArtist,
  ListeningGraphBuildResult,
  ListeningGraphTrack,
  ListeningGraphV1,
  TransitionEdge,
} from './types';

export const LISTENING_GRAPH_SCHEMA = 'nova-listening-graph-v1';

const MAX_EVENTS = 5_000_000;
const MAX_YEAR_CELLS = 64_000_000;
const HOUR_MS = 3_600_000;
const SKIP_KNOWN = 1;
const SKIP_TRUE = 2;
const DURATION_KNOWN = 4;
const ALBUM_KNOWN = 8;

interface BuildSettings {
  analysisTimeZone: string;
  sessionGapMinutes: number;
  coListenTopK: number;
  minCoSessions: number;
  transitionTopK: number;
  maxArtists: number;
  maxTracks: number;
  maxSessionArtistsForPairs: number;
}

function integerOption(value: number | undefined, fallback: number, label: string, min: number, max: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new DiscoveryInputError('invalid-option', `${label} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

function resolveSettings(options: BuildListeningGraphOptions): BuildSettings {
  const gap = options.sessionGapMinutes;
  if (gap !== undefined && (typeof gap !== 'number' || !Number.isFinite(gap) || gap <= 0 || gap > 1440)) {
    throw new DiscoveryInputError('invalid-option', 'sessionGapMinutes must be a number between 0 and 1440.');
  }
  return {
    analysisTimeZone: options.analysisTimeZone,
    sessionGapMinutes: gap ?? 60,
    coListenTopK: integerOption(options.coListenTopK, 20, 'coListenTopK', 1, 200),
    minCoSessions: integerOption(options.minCoSessions, 2, 'minCoSessions', 1, 1_000_000),
    transitionTopK: integerOption(options.transitionTopK, 12, 'transitionTopK', 1, 200),
    maxArtists: integerOption(options.maxArtists, Number.MAX_SAFE_INTEGER, 'maxArtists', 1, Number.MAX_SAFE_INTEGER),
    maxTracks: integerOption(options.maxTracks, 2000, 'maxTracks', 0, 1_000_000),
    maxSessionArtistsForPairs: integerOption(options.maxSessionArtistsForPairs, 64, 'maxSessionArtistsForPairs', 2, 1024),
  };
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function capability(known: number, total: number): DiscoveryCapability {
  if (total === 0 || known === 0) return 'unavailable';
  return known === total ? 'available' : 'partial';
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Derives the listening graph. Malformed rows are skipped and counted in the
 * report; only a caller mistake (bad option, unknown zone) throws.
 */
export function buildListeningGraph(
  rows: ReadonlyArray<ListeningEventInput>,
  options: BuildListeningGraphOptions,
): ListeningGraphBuildResult {
  if (!Array.isArray(rows)) {
    throw new DiscoveryInputError('invalid-events', 'Listening events must be an array of rows.');
  }
  if (rows.length > MAX_EVENTS) {
    throw new DiscoveryInputError('too-many-events', `An archive is limited to ${MAX_EVENTS} rows.`);
  }
  if (typeof options !== 'object' || options === null) {
    throw new DiscoveryInputError('invalid-option', 'Build options with an analysis time zone are required.');
  }
  const settings = resolveSettings(options);
  // Fail on an unknown zone before any work, even for an empty archive.
  createZoneClock(settings.analysisTimeZone, 0, 0);

  const normalizer = createEventNormalizer({
    earliestTimestamp: options.earliestTimestamp,
    latestTimestamp: options.latestTimestamp,
    canonicalizeArtist: options.canonicalizeArtist,
  });

  // ── Pass 1: validate rows and intern names into typed columns ────────────
  const capacity = rows.length;
  const tsCol = new Float64Array(capacity);
  const artistCol = new Int32Array(capacity);
  const trackCol = new Int32Array(capacity);
  const flagCol = new Uint8Array(capacity);

  const artistIds = new Map<string, number>();
  const artistNames: string[] = [];
  const trackMaps: Array<Map<string, number>> = [];
  const trackArtist: number[] = [];
  const trackTitle: string[] = [];
  let eventCount = 0;

  for (let index = 0; index < capacity; index += 1) {
    const event = normalizer.normalize(rows[index]);
    if (typeof event === 'string') continue;

    let artistId = artistIds.get(event.artist);
    if (artistId === undefined) {
      artistId = artistNames.length;
      artistIds.set(event.artist, artistId);
      artistNames.push(event.artist);
      trackMaps.push(new Map());
    }

    let trackId = -1;
    if (event.track !== null) {
      const titles = trackMaps[artistId];
      const known = titles.get(event.track);
      if (known === undefined) {
        trackId = trackTitle.length;
        titles.set(event.track, trackId);
        trackArtist.push(artistId);
        trackTitle.push(event.track);
      } else {
        trackId = known;
      }
    }

    tsCol[eventCount] = event.ts;
    artistCol[eventCount] = artistId;
    trackCol[eventCount] = trackId;
    flagCol[eventCount] =
      (event.skipped === null ? 0 : SKIP_KNOWN | (event.skipped ? SKIP_TRUE : 0)) |
      (event.msPlayed === null ? 0 : DURATION_KNOWN) |
      (event.album === null ? 0 : ALBUM_KNOWN);
    eventCount += 1;
  }

  const ingest = normalizer.report();
  const artistTotal = artistNames.length;
  const trackTotal = trackTitle.length;

  if (eventCount === 0) {
    return {
      graph: {
        schema: LISTENING_GRAPH_SCHEMA,
        analysisTimeZone: settings.analysisTimeZone,
        sessionGapMinutes: settings.sessionGapMinutes,
        range: null,
        years: [],
        totals: { events: 0, sessions: 0, artists: 0, tracks: 0 },
        artists: [],
        coListen: [],
        transitions: [],
        tracks: [],
        capabilities: { skips: 'unavailable', duration: 'unavailable', album: 'unavailable' },
      },
      report: {
        ...ingest,
        sessions: 0,
        duplicateRows: 0,
        sessionsCappedForPairs: 0,
        artistsDropped: 0,
        tracksDropped: 0,
        inputWasOrdered: true,
      },
    };
  }

  // ── Canonical order: time, then artist name, then track title ────────────
  // Between exact repeats the copy with more signals goes first, so the one
  // that is kept never depends on the order of the files.
  const compareEvents = (a: number, b: number): number => {
    const difference = tsCol[a] - tsCol[b];
    if (difference !== 0) return difference;
    const artistA = artistCol[a];
    const artistB = artistCol[b];
    if (artistA !== artistB) return compareText(artistNames[artistA], artistNames[artistB]);
    const trackA = trackCol[a];
    const trackB = trackCol[b];
    if (trackA === trackB) return flagCol[b] - flagCol[a];
    if (trackA < 0) return -1;
    if (trackB < 0) return 1;
    return compareText(trackTitle[trackA], trackTitle[trackB]);
  };

  let inputWasOrdered = true;
  for (let index = 1; index < eventCount; index += 1) {
    if (compareEvents(index - 1, index) > 0) {
      inputWasOrdered = false;
      break;
    }
  }
  let order: Uint32Array | null = null;
  if (!inputWasOrdered) {
    order = new Uint32Array(eventCount);
    for (let index = 0; index < eventCount; index += 1) order[index] = index;
    order.sort(compareEvents);
  }
  const at = (position: number): number => (order ? order[position] : position);

  // ── Exact repeats: one listen, however many times it was exported ────────
  const isRepeatOf = (a: number, b: number): boolean =>
    tsCol[a] === tsCol[b] && artistCol[a] === artistCol[b] && trackCol[a] === trackCol[b];
  let duplicateRows = 0;
  for (let position = 1; position < eventCount; position += 1) {
    if (isRepeatOf(at(position - 1), at(position))) duplicateRows += 1;
  }
  if (duplicateRows > 0) {
    const unique = new Uint32Array(eventCount - duplicateRows);
    let kept = 0;
    for (let position = 0; position < eventCount; position += 1) {
      const event = at(position);
      if (position > 0 && isRepeatOf(at(position - 1), event)) continue;
      unique[kept] = event;
      kept += 1;
    }
    order = unique;
    eventCount = kept;
  }

  // ── Pass 2: local day and daypart in the analysis zone ───────────────────
  const clock = createZoneClock(settings.analysisTimeZone, tsCol[at(0)], tsCol[at(eventCount - 1)]);
  const dayCol = new Int32Array(eventCount);
  const partCol = new Uint8Array(eventCount);
  let minDay = Number.MAX_SAFE_INTEGER;
  let maxDay = Number.MIN_SAFE_INTEGER;
  for (let position = 0; position < eventCount; position += 1) {
    const ts = tsCol[at(position)];
    const local = ts + clock.offsetAt(ts);
    const day = Math.floor(local / DAY_MS);
    const hour = Math.floor((local - day * DAY_MS) / HOUR_MS);
    dayCol[position] = day;
    partCol[position] = hour < 6 ? 0 : hour < 12 ? 1 : hour < 18 ? 2 : 3;
    if (day < minDay) minDay = day;
    if (day > maxDay) maxDay = day;
  }

  const firstYear = civilFromDays(minDay).year;
  const lastYear = civilFromDays(maxDay).year;
  const yearCount = lastYear - firstYear + 1;
  if (artistTotal * yearCount > MAX_YEAR_CELLS) {
    throw new DiscoveryInputError('too-many-events', 'The archive has too many artists and years to summarize.');
  }
  const years: number[] = [];
  const yearStart: number[] = [];
  for (let year = firstYear; year <= lastYear + 1; year += 1) {
    if (year <= lastYear) years.push(year);
    yearStart.push(daysFromCivil(year, 1, 1));
  }

  // ── Pass 3: aggregate artists, sessions, pairs and transitions ───────────
  const plays = new Int32Array(artistTotal);
  const firstDay = new Int32Array(artistTotal).fill(2_147_483_647);
  const lastDay = new Int32Array(artistTotal).fill(-2_147_483_648);
  const dayparts = new Int32Array(artistTotal * 4);
  const yearPlays = new Int32Array(artistTotal * yearCount);
  const sessionsOf = new Int32Array(artistTotal);
  const skipKnown = new Int32Array(artistTotal);
  const skipTrue = new Int32Array(artistTotal);
  const trackPlays = new Int32Array(trackTotal);
  const trackLastDay = new Int32Array(trackTotal).fill(-2_147_483_648);

  const pairMaps: Array<Map<number, number> | undefined> = new Array(artistTotal);
  const transitionMaps: Array<Map<number, number> | undefined> = new Array(artistTotal);
  const seenInSession = new Int32Array(artistTotal).fill(-1);
  const playsInSession = new Int32Array(artistTotal);
  const sessionArtists: number[] = [];
  const pairCap = settings.maxSessionArtistsForPairs;
  const gapMs = settings.sessionGapMinutes * 60_000;

  let sessionCount = 0;
  let sessionsCappedForPairs = 0;
  let skipKnownTotal = 0;
  let durationKnownTotal = 0;
  let albumKnownTotal = 0;

  const closeSession = (): void => {
    for (let index = 0; index < sessionArtists.length; index += 1) sessionsOf[sessionArtists[index]] += 1;

    let members = sessionArtists;
    if (members.length > pairCap) {
      sessionsCappedForPairs += 1;
      members = sessionArtists
        .slice()
        .sort((a, b) => playsInSession[b] - playsInSession[a] || compareText(artistNames[a], artistNames[b]))
        .slice(0, pairCap);
    }
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) {
        const low = members[i] < members[j] ? members[i] : members[j];
        const high = members[i] < members[j] ? members[j] : members[i];
        let map = pairMaps[low];
        if (!map) {
          map = new Map();
          pairMaps[low] = map;
        }
        map.set(high, (map.get(high) ?? 0) + 1);
      }
    }
    for (let index = 0; index < sessionArtists.length; index += 1) playsInSession[sessionArtists[index]] = 0;
    sessionArtists.length = 0;
  };

  let previousTs = 0;
  let previousArtist = -1;
  let yearIndex = 0;
  for (let position = 0; position < eventCount; position += 1) {
    const source = at(position);
    const ts = tsCol[source];
    const artist = artistCol[source];
    const track = trackCol[source];
    const flags = flagCol[source];
    const day = dayCol[position];

    if (position === 0 || ts - previousTs > gapMs) {
      if (position > 0) closeSession();
      sessionCount += 1;
      previousArtist = -1;
    }
    previousTs = ts;

    while (day >= yearStart[yearIndex + 1]) yearIndex += 1;
    while (day < yearStart[yearIndex]) yearIndex -= 1;

    plays[artist] += 1;
    if (day < firstDay[artist]) firstDay[artist] = day;
    if (day > lastDay[artist]) lastDay[artist] = day;
    dayparts[artist * 4 + partCol[position]] += 1;
    yearPlays[artist * yearCount + yearIndex] += 1;

    if (flags & SKIP_KNOWN) {
      skipKnown[artist] += 1;
      skipKnownTotal += 1;
      if (flags & SKIP_TRUE) skipTrue[artist] += 1;
    }
    if (flags & DURATION_KNOWN) durationKnownTotal += 1;
    if (flags & ALBUM_KNOWN) albumKnownTotal += 1;

    if (track >= 0) {
      trackPlays[track] += 1;
      if (day > trackLastDay[track]) trackLastDay[track] = day;
    }

    if (seenInSession[artist] !== sessionCount) {
      seenInSession[artist] = sessionCount;
      sessionArtists.push(artist);
    }
    playsInSession[artist] += 1;

    if (previousArtist !== -1 && previousArtist !== artist) {
      let map = transitionMaps[previousArtist];
      if (!map) {
        map = new Map();
        transitionMaps[previousArtist] = map;
      }
      map.set(artist, (map.get(artist) ?? 0) + 1);
    }
    previousArtist = artist;
  }
  closeSession();

  // ── Canonical artist order: plays descending, then key ───────────────────
  const ranking: number[] = [];
  for (let index = 0; index < artistTotal; index += 1) ranking.push(index);
  ranking.sort((a, b) => plays[b] - plays[a] || compareText(artistNames[a], artistNames[b]));
  const keptArtists = Math.min(artistTotal, settings.maxArtists);
  const finalOf = new Int32Array(artistTotal).fill(-1);
  for (let rank = 0; rank < keptArtists; rank += 1) finalOf[ranking[rank]] = rank;

  const artists: ListeningGraphArtist[] = [];
  for (let rank = 0; rank < keptArtists; rank += 1) {
    const id = ranking[rank];
    const yearVector: number[] = [];
    for (let year = 0; year < yearCount; year += 1) yearVector.push(yearPlays[id * yearCount + year]);
    const artist: ListeningGraphArtist = {
      key: artistNames[id],
      name: artistNames[id],
      plays: plays[id],
      firstPlayed: formatDayNumber(firstDay[id]),
      lastPlayed: formatDayNumber(lastDay[id]),
      yearVector,
      daypartVector: [dayparts[id * 4], dayparts[id * 4 + 1], dayparts[id * 4 + 2], dayparts[id * 4 + 3]],
      sessions: sessionsOf[id],
    };
    if (skipKnown[id] > 0) artist.skipRate = round4(skipTrue[id] / skipKnown[id]);
    artists.push(artist);
  }

  // ── Co-listening: PPMI over sessions, top K per artist ───────────────────
  const edgeA: number[] = [];
  const edgeB: number[] = [];
  const edgePpmi: number[] = [];
  const edgeTogether: number[] = [];
  for (let low = 0; low < artistTotal; low += 1) {
    const map = pairMaps[low];
    const finalLow = finalOf[low];
    if (!map || finalLow < 0) continue;
    for (const [high, together] of map) {
      if (together < settings.minCoSessions) continue;
      const finalHigh = finalOf[high];
      if (finalHigh < 0) continue;
      const ppmi = round4(Math.log2((together * sessionCount) / (sessionsOf[low] * sessionsOf[high])));
      if (!(ppmi > 0)) continue;
      edgeA.push(finalLow < finalHigh ? finalLow : finalHigh);
      edgeB.push(finalLow < finalHigh ? finalHigh : finalLow);
      edgePpmi.push(ppmi);
      edgeTogether.push(together);
    }
  }

  const edgesOf: number[][] = [];
  for (let index = 0; index < keptArtists; index += 1) edgesOf.push([]);
  for (let edge = 0; edge < edgeA.length; edge += 1) {
    edgesOf[edgeA[edge]].push(edge);
    edgesOf[edgeB[edge]].push(edge);
  }
  const keepEdge = new Uint8Array(edgeA.length);
  for (let index = 0; index < keptArtists; index += 1) {
    const list = edgesOf[index];
    if (list.length > settings.coListenTopK) {
      const other = (edge: number): number => (edgeA[edge] === index ? edgeB[edge] : edgeA[edge]);
      list.sort(
        (x, y) => edgePpmi[y] - edgePpmi[x] || edgeTogether[y] - edgeTogether[x] || other(x) - other(y),
      );
      list.length = settings.coListenTopK;
    }
    for (let slot = 0; slot < list.length; slot += 1) keepEdge[list[slot]] = 1;
  }
  const keptEdges: number[] = [];
  for (let edge = 0; edge < edgeA.length; edge += 1) if (keepEdge[edge]) keptEdges.push(edge);
  keptEdges.sort((x, y) => edgeA[x] - edgeA[y] || edgeB[x] - edgeB[y]);
  const coListen: CoListenEdge[] = keptEdges.map(edge => [edgeA[edge], edgeB[edge], edgePpmi[edge], edgeTogether[edge]]);

  // ── Transitions: top K outgoing per artist ───────────────────────────────
  const transitionsByFrom: TransitionEdge[][] = [];
  for (let index = 0; index < keptArtists; index += 1) transitionsByFrom.push([]);
  for (let from = 0; from < artistTotal; from += 1) {
    const map = transitionMaps[from];
    const finalFrom = finalOf[from];
    if (!map || finalFrom < 0) continue;
    const outgoing: TransitionEdge[] = [];
    for (const [to, count] of map) {
      const finalTo = finalOf[to];
      if (finalTo >= 0) outgoing.push([finalFrom, finalTo, count]);
    }
    outgoing.sort((x, y) => y[2] - x[2] || x[1] - y[1]);
    if (outgoing.length > settings.transitionTopK) outgoing.length = settings.transitionTopK;
    transitionsByFrom[finalFrom] = outgoing;
  }
  const transitions: TransitionEdge[] = [];
  for (let index = 0; index < keptArtists; index += 1) {
    const outgoing = transitionsByFrom[index];
    for (let slot = 0; slot < outgoing.length; slot += 1) transitions.push(outgoing[slot]);
  }

  // ── Tracks: most played first ────────────────────────────────────────────
  const trackRanking: number[] = [];
  for (let track = 0; track < trackTotal; track += 1) if (finalOf[trackArtist[track]] >= 0) trackRanking.push(track);
  trackRanking.sort(
    (x, y) =>
      trackPlays[y] - trackPlays[x] ||
      finalOf[trackArtist[x]] - finalOf[trackArtist[y]] ||
      compareText(trackTitle[x], trackTitle[y]),
  );
  const keptTracks = Math.min(trackRanking.length, settings.maxTracks);
  const tracks: ListeningGraphTrack[] = [];
  for (let slot = 0; slot < keptTracks; slot += 1) {
    const track = trackRanking[slot];
    tracks.push({
      artistIdx: finalOf[trackArtist[track]],
      title: trackTitle[track],
      plays: trackPlays[track],
      lastPlayed: formatDayNumber(trackLastDay[track]),
    });
  }

  const graph: ListeningGraphV1 = {
    schema: LISTENING_GRAPH_SCHEMA,
    analysisTimeZone: settings.analysisTimeZone,
    sessionGapMinutes: settings.sessionGapMinutes,
    range: { firstPlayed: formatDayNumber(minDay), lastPlayed: formatDayNumber(maxDay) },
    years,
    totals: { events: eventCount, sessions: sessionCount, artists: artistTotal, tracks: trackTotal },
    artists,
    coListen,
    transitions,
    tracks,
    capabilities: {
      skips: capability(skipKnownTotal, eventCount),
      duration: capability(durationKnownTotal, eventCount),
      album: capability(albumKnownTotal, eventCount),
    },
  };

  return {
    graph,
    report: {
      ...ingest,
      sessions: sessionCount,
      duplicateRows,
      sessionsCappedForPairs,
      artistsDropped: artistTotal - keptArtists,
      tracksDropped: trackTotal - keptTracks,
      inputWasOrdered,
    },
  };
}

// ── Structural validation of a stored or downloaded graph ──────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function fail(detail: string): never {
  throw new DiscoveryInputError('invalid-graph', `The listening graph is malformed: ${detail}.`);
}

/**
 * Checks that a value read from storage or the network is a well-formed graph:
 * known schema, finite counts, valid dates and every index inside `artists`.
 */
export function assertListeningGraphV1(value: unknown): asserts value is ListeningGraphV1 {
  if (!isRecord(value)) fail('not an object');
  if (value.schema !== LISTENING_GRAPH_SCHEMA) fail('unknown schema');
  if (typeof value.analysisTimeZone !== 'string' || value.analysisTimeZone === '') fail('missing analysis time zone');
  if (typeof value.sessionGapMinutes !== 'number' || !(value.sessionGapMinutes > 0)) fail('invalid session gap');

  const { years, artists, coListen, transitions, tracks, range, totals, capabilities } = value;
  if (!Array.isArray(years) || !years.every(year => Number.isInteger(year))) fail('invalid years');
  for (let index = 1; index < years.length; index += 1) {
    if (years[index] !== years[index - 1] + 1) fail('years are not contiguous');
  }
  if (!Array.isArray(artists) || !Array.isArray(coListen) || !Array.isArray(transitions) || !Array.isArray(tracks)) {
    fail('missing collections');
  }
  if (range !== null) {
    if (!isRecord(range) || parseLocalDate(range.firstPlayed) === null || parseLocalDate(range.lastPlayed) === null) {
      fail('invalid range');
    }
  }
  if (!isRecord(totals) || !['events', 'sessions', 'artists', 'tracks'].every(key => isCount(totals[key]))) {
    fail('invalid totals');
  }
  if (
    !isRecord(capabilities) ||
    !['skips', 'duration', 'album'].every(key =>
      ['available', 'partial', 'unavailable'].includes(capabilities[key] as string),
    )
  ) {
    fail('invalid capabilities');
  }

  const keys = new Set<string>();
  for (let index = 0; index < artists.length; index += 1) {
    const artist: unknown = artists[index];
    if (!isRecord(artist)) fail(`artist ${index} is not an object`);
    if (typeof artist.key !== 'string' || artist.key === '' || typeof artist.name !== 'string') {
      fail(`artist ${index} has no key`);
    }
    if (keys.has(artist.key)) fail(`artist ${index} repeats a key`);
    keys.add(artist.key);
    if (!isCount(artist.plays) || !isCount(artist.sessions)) fail(`artist ${index} has invalid counts`);
    if (parseLocalDate(artist.firstPlayed) === null || parseLocalDate(artist.lastPlayed) === null) {
      fail(`artist ${index} has invalid dates`);
    }
    const yearVector = artist.yearVector;
    if (!Array.isArray(yearVector) || yearVector.length !== years.length || !yearVector.every(isCount)) {
      fail(`artist ${index} has an invalid year vector`);
    }
    const daypartVector = artist.daypartVector;
    if (!Array.isArray(daypartVector) || daypartVector.length !== 4 || !daypartVector.every(isCount)) {
      fail(`artist ${index} has an invalid daypart vector`);
    }
    const skipRate = artist.skipRate;
    if (skipRate !== undefined && !(typeof skipRate === 'number' && skipRate >= 0 && skipRate <= 1)) {
      fail(`artist ${index} has an invalid skip rate`);
    }
  }

  const inRange = (candidate: unknown): boolean => isCount(candidate) && candidate < artists.length;
  for (let index = 0; index < coListen.length; index += 1) {
    const edge: unknown = coListen[index];
    if (!Array.isArray(edge) || edge.length !== 4) fail(`co-listening edge ${index} is malformed`);
    if (!inRange(edge[0]) || !inRange(edge[1]) || edge[0] === edge[1]) fail(`co-listening edge ${index} is out of range`);
    if (typeof edge[2] !== 'number' || !Number.isFinite(edge[2]) || edge[2] < 0 || !isCount(edge[3])) {
      fail(`co-listening edge ${index} has invalid weights`);
    }
  }
  for (let index = 0; index < transitions.length; index += 1) {
    const edge: unknown = transitions[index];
    if (!Array.isArray(edge) || edge.length !== 3) fail(`transition ${index} is malformed`);
    if (!inRange(edge[0]) || !inRange(edge[1]) || !isCount(edge[2])) fail(`transition ${index} is out of range`);
  }
  for (let index = 0; index < tracks.length; index += 1) {
    const track: unknown = tracks[index];
    if (!isRecord(track)) fail(`track ${index} is not an object`);
    if (!inRange(track.artistIdx) || typeof track.title !== 'string' || !isCount(track.plays)) {
      fail(`track ${index} is malformed`);
    }
    if (parseLocalDate(track.lastPlayed) === null) fail(`track ${index} has an invalid date`);
  }
}
