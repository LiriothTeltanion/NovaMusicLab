/**
 * Local playlist builder.
 *
 * Walks the archive's own transitions ("what came next") from a starting
 * artist. When a step has no usable transition it falls back to a co-listening
 * neighbour and then to the next most relevant artist, and says which link it
 * used. Two constraints keep the walk varied: an artist does not return within
 * a gap, and a run of artists sharing the same leading tag is cut short.
 */
import { DiscoveryInputError } from './errors';
import { resolveDiscoveryIndex, type DiscoveryIndex } from './discoveryIndex';
import { cleanName } from './normalizeEvents';
import { DEFAULT_SIGNAL_WEIGHTS, personalizedWalk } from './recommend';
import type { ListeningGraphV1, PlaylistLink, PlaylistOptions, PlaylistResult, PlaylistStep } from './types';

function integerOption(value: number | undefined, fallback: number, label: string, min: number, max: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new DiscoveryInputError('invalid-option', `${label} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

/** Stable pseudo-random value in 0..1 from a text, with no random source. */
function hashUnit(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 4_294_967_296;
}

function round6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

/** Builds an ordered list of artists (and a track each, when the graph has one). */
export function buildPlaylist(source: ListeningGraphV1 | DiscoveryIndex, options: PlaylistOptions): PlaylistResult {
  if (typeof options !== 'object' || options === null) {
    throw new DiscoveryInputError('invalid-option', 'Playlist options with a starting artist are required.');
  }
  const length = integerOption(options.length, 20, 'length', 1, 200);
  const minArtistGap = integerOption(options.minArtistGap, Number.MAX_SAFE_INTEGER, 'minArtistGap', 1, Number.MAX_SAFE_INTEGER);
  const maxSameTagRun = integerOption(options.maxSameTagRun, 2, 'maxSameTagRun', 1, 50);
  const variant = integerOption(options.variant, 0, 'variant', 0, Number.MAX_SAFE_INTEGER);

  const index = resolveDiscoveryIndex(source, options.tagsByArtist);
  const { graph } = index;
  const result: PlaylistResult = {
    schema: 'nova-discovery-playlist-v1',
    status: 'unavailable',
    requestedLength: length,
    steps: [],
  };
  if (index.artistCount === 0) {
    result.unavailableReason = 'empty-graph';
    return result;
  }
  const startKey = typeof options.start === 'string' ? cleanName(options.start) : null;
  const start = startKey === null ? undefined : index.keyToIndex.get(startKey);
  if (start === undefined) {
    result.unavailableReason = 'start-not-in-graph';
    return result;
  }

  // Fallback order when the walk reaches a dead end: relevance to the start.
  const restart = new Float64Array(index.artistCount + index.yearCount + index.tagNames.length);
  restart[start] = 1;
  const relevance = personalizedWalk(index, restart, DEFAULT_SIGNAL_WEIGHTS, 0.25).scores;
  const jumpOrder: number[] = [];
  for (let artist = 0; artist < index.artistCount; artist += 1) if (artist !== start) jumpOrder.push(artist);
  jumpOrder.sort((x, y) => relevance[y] - relevance[x] || x - y);
  const topRelevance = jumpOrder.length > 0 ? relevance[jumpOrder[0]] : 0;

  const lastUsed = new Int32Array(index.artistCount).fill(-1);
  const nextTrack = new Int32Array(index.artistCount);
  const sequence: number[] = [];

  const allowed = (artist: number, position: number): boolean => {
    if (lastUsed[artist] >= 0 && position - lastUsed[artist] <= minArtistGap) return false;
    const tag = index.leadTag[artist];
    if (tag < 0) return true;
    let run = 0;
    for (let back = sequence.length - 1; back >= 0 && index.leadTag[sequence[back]] === tag; back -= 1) run += 1;
    return run < maxSameTagRun;
  };

  const sway = (artist: number, position: number): number =>
    variant === 0 ? 1 : 0.6 + 0.4 * hashUnit(`${variant}:${position}:${graph.artists[artist].key}`);

  const takeTrack = (artist: number): PlaylistStep['track'] => {
    const slot = index.tracksOf.start[artist] + nextTrack[artist];
    if (slot >= index.tracksOf.start[artist + 1]) return null;
    nextTrack[artist] += 1;
    const track = graph.tracks[index.tracksOf.target[slot]];
    return { title: track.title, plays: track.plays, lastPlayed: track.lastPlayed };
  };

  const push = (artist: number, link: PlaylistLink): void => {
    const position = sequence.length;
    sequence.push(artist);
    lastUsed[artist] = position;
    result.steps.push({
      position: position + 1,
      artistIdx: artist,
      key: graph.artists[artist].key,
      name: graph.artists[artist].name,
      track: takeTrack(artist),
      link,
    });
  };

  push(start, { kind: 'start', contract: 'Derived', evidence: { plays: graph.artists[start].plays } });

  while (sequence.length < length) {
    const position = sequence.length;
    const current = sequence[position - 1];
    const from = { fromArtistKey: graph.artists[current].key, fromArtist: graph.artists[current].name };

    let chosen = -1;
    let chosenValue = 0;
    let chosenSlot = -1;
    const transitions = index.transitionsOut;
    for (let slot = transitions.start[current]; slot < transitions.start[current + 1]; slot += 1) {
      const artist = transitions.target[slot];
      if (artist === current || !allowed(artist, position)) continue;
      const value = transitions.weight[slot] * sway(artist, position);
      if (value > chosenValue) {
        chosen = artist;
        chosenValue = value;
        chosenSlot = slot;
      }
    }
    if (chosen >= 0) {
      push(chosen, {
        kind: 'transition',
        contract: 'Derived',
        evidence: { ...from, count: transitions.weight[chosenSlot] },
      });
      continue;
    }

    const neighbours = index.coListen;
    for (let slot = neighbours.start[current]; slot < neighbours.start[current + 1]; slot += 1) {
      const artist = neighbours.target[slot];
      if (!allowed(artist, position)) continue;
      const value = neighbours.weight[slot] * sway(artist, position);
      if (value > chosenValue) {
        chosen = artist;
        chosenValue = value;
        chosenSlot = slot;
      }
    }
    if (chosen >= 0) {
      push(chosen, {
        kind: 'co-listened',
        contract: 'Derived',
        evidence: {
          ...from,
          sessionsTogether: index.coListenSessions[chosenSlot],
          ppmi: neighbours.weight[chosenSlot],
        },
      });
      continue;
    }

    for (const artist of jumpOrder) {
      if (!allowed(artist, position)) continue;
      chosen = artist;
      break;
    }
    if (chosen < 0) break;
    push(chosen, {
      kind: 'jump',
      contract: 'Inferred',
      evidence: { relevance: topRelevance > 0 ? round6(relevance[chosen] / topRelevance) : 0 },
    });
  }

  result.status = result.steps.length === length ? 'ok' : 'partial';
  return result;
}
