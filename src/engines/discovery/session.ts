/** Answers about an imported history, read from its listening graph. */
import type { DiscoveryArchiveV1 } from './archive';
import { arrangeConstellation } from './constellation';
import { createDiscoveryIndex, type DiscoveryIndex } from './discoveryIndex';
import type {
  ArtistFocus,
  ArtistMap,
  Companion,
  DiscoveryArtist,
  DiscoveryHeadline,
  DiscoveryOverview,
  DiscoverySource,
  MapFrame,
  SetList,
  SetListEntry,
  SetListKind,
  Suggestion,
  SuggestionRole,
  YearReading,
} from './model';
import { createNameSearch } from './nameSearch';
import { buildPlaylist } from './playlist';
import { recommend } from './recommend';
import type { CoListenEdge, DiscoveryMode, DiscoveryReason, ListeningGraphArtist } from './types';

const MAP_CANDIDATES = 60;
const THREADS_PER_ARTIST = 3;
const COMPANIONS = 6;
const ASLEEP = 7;
const SET_LIST_LENGTH = 15;
const WAKE_LENGTH = 12;
/**
 * The engine calls the top tenth of the artists favourites. In an archive of
 * twenty artists that is two people, so the first dozen count as well, as long
 * as they were really played.
 */
const LOVED_ARTISTS = 12;
const MIN_LOVED_PLAYS = 10;
/** Below this, "they keep meeting" would be a big sentence about very little. */
const MIN_PAIR_SESSIONS = 4;
const MIN_STREAK_YEARS = 3;

const ROLE_MODE: Record<SuggestionRole, DiscoveryMode> = { next: 'balanced', wake: 'rediscover', deeper: 'gems' };

/** What a person would want to read first, strongest kind of evidence on top. */
const REASON_ORDER: readonly DiscoveryReason['kind'][] = [
  'dormant-favorite', 'co-listened', 'transition', 'few-plays', 'recent-favorite', 'same-era', 'shared-tags', 'graph-proximity',
];

function sortReasons(reasons: readonly DiscoveryReason[]): DiscoveryReason[] {
  return [...reasons].sort((a, b) => REASON_ORDER.indexOf(a.kind) - REASON_ORDER.indexOf(b.kind));
}

/** Longest run of consecutive years with plays; the earlier artist wins ties. */
function longestStreak(index: DiscoveryIndex): { artist: number; years: number; from: number; to: number } | null {
  const { graph } = index;
  let best: { artist: number; years: number; from: number; to: number } | null = null;
  graph.artists.forEach((entry, artist) => {
    let run = 0;
    entry.yearVector.forEach((plays, position) => {
      run = plays > 0 ? run + 1 : 0;
      if (run > (best?.years ?? 0)) {
        best = { artist, years: run, from: graph.years[position - run + 1], to: graph.years[position] };
      }
    });
  });
  return best;
}

export function createSessionSource(archive: DiscoveryArchiveV1): DiscoverySource {
  const { graph } = archive;
  const index = createDiscoveryIndex(graph, { tagsByArtist: archive.tags });
  const findArtist = createNameSearch(graph.artists);

  const describe = ({ key, name, plays, firstPlayed, lastPlayed, sessions }: ListeningGraphArtist): DiscoveryArtist => (
    { key, name, plays, firstPlayed, lastPlayed, sessions }
  );
  const at = (artist: number) => describe(graph.artists[artist]);

  const dozenth = graph.artists[Math.min(LOVED_ARTISTS, graph.artists.length) - 1];
  const thresholds = {
    heavyPlays: Math.min(index.defaultHeavyPlays, Math.max(MIN_LOVED_PLAYS, dozenth?.plays ?? 0)),
  };

  /** Threads by the number of sessions two artists shared, strongest first. */
  const pairs: CoListenEdge[] = [...graph.coListen].sort((a, b) => b[3] - a[3] || b[2] - a[2] || a[0] - b[0] || a[1] - b[1]);

  const suggest = (role: SuggestionRole, limit: number, exclude: readonly string[] = []): Suggestion[] => (
    recommend(index, { kind: 'favorites' }, { mode: ROLE_MODE[role], limit, exclude: [...exclude], thresholds })
      .items.map(item => ({
        role,
        artist: at(item.artistIdx),
        reasons: sortReasons(item.reasons),
      }))
  );

  const headline = (): DiscoveryHeadline | null => {
    if (graph.artists.length === 0) return null;
    if (graph.artists.length === 1) return { kind: 'only-artist', artist: at(0) };
    const [first] = pairs;
    if (first && first[3] >= MIN_PAIR_SESSIONS) {
      return { kind: 'pair', first: at(first[0]), second: at(first[1]), link: { kind: 'sessions', count: first[3] } };
    }
    const streak = longestStreak(index);
    if (streak && streak.years >= MIN_STREAK_YEARS) {
      return { kind: 'streak', artist: at(streak.artist), years: streak.years, from: streak.from, to: streak.to };
    }
    return { kind: 'first-artist', artist: at(0), totalPlays: graph.totals.events };
  };

  const favouriteTrack = (artist: number) => {
    const { start, target } = index.tracksOf;
    return start[artist] < start[artist + 1] ? graph.tracks[target[start[artist]]] : null;
  };

  const entryFor = (artist: number, note: SetListEntry['note']): SetListEntry => ({
    artistKey: graph.artists[artist].key,
    artist: graph.artists[artist].name,
    track: favouriteTrack(artist)?.title ?? null,
    note,
  });

  const setList = (kind: SetListKind, from?: string): SetList | null => {
    let entries: SetListEntry[] = [];
    if (kind === 'flow') {
      const start = from ?? graph.artists[0]?.key;
      if (start === undefined || !index.keyToIndex.has(start)) return null;
      const walk = buildPlaylist(index, { start, length: SET_LIST_LENGTH, minArtistGap: 3 });
      entries = walk.steps.map(step => ({
        artistKey: step.key,
        artist: step.name,
        track: step.track?.title ?? null,
        note: { kind: 'link', link: step.link },
      }));
      return entries.length > 1 ? { kind, from: start, entries } : null;
    }
    if (kind === 'wake') {
      entries = recommend(index, { kind: 'favorites', limit: 200 }, { mode: 'rediscover', limit: WAKE_LENGTH, thresholds })
        .items.map(item => entryFor(item.artistIdx, { kind: 'last-played', date: item.lastPlayed }));
    } else if (kind === 'deeper') {
      entries = recommend(index, { kind: 'favorites' }, { mode: 'gems', limit: WAKE_LENGTH })
        .items.map(item => entryFor(item.artistIdx, { kind: 'plays', plays: item.plays }));
    } else if (kind === 'years') {
      entries = graph.years.flatMap((year, position) => {
        let leader = -1;
        graph.artists.forEach((artist, candidate) => {
          if (artist.yearVector[position] > (leader < 0 ? 0 : graph.artists[leader].yearVector[position])) leader = candidate;
        });
        return leader < 0 ? [] : [entryFor(leader, { kind: 'year', year })];
      });
    }
    return entries.length > 1 ? { kind, entries } : null;
  };

  const map = (frame: MapFrame): ArtistMap => {
    const connected = new Set(graph.coListen.flatMap(([a, b]) => [a, b]));
    const candidates = [...connected].sort((a, b) => a - b).slice(0, MAP_CANDIDATES);
    // Nobody shares a session yet: the map is the first artist, on its own.
    if (!candidates.length && graph.artists.length) candidates.push(0);
    const slot = new Map(candidates.map((artist, position) => [artist, position]));
    const among = pairs.filter(([a, b]) => slot.has(a) && slot.has(b));
    const top = graph.artists[candidates[0]]?.plays ?? 1;
    const strongest = among[0]?.[3] ?? 1;
    const { shown, places, threads } = arrangeConstellation(
      candidates.map(artist => ({ label: graph.artists[artist].name, weight: graph.artists[artist].plays / top })),
      among.map(([a, b, , sessions]) => ({
        from: slot.get(a)!,
        to: slot.get(b)!,
        strength: Math.sqrt(sessions / strongest),
      })),
      frame,
      THREADS_PER_ARTIST,
    );
    const artists = shown.map(position => at(candidates[position]));
    return {
      frame,
      artists: places.map((spot, position) => ({
        ...artists[position],
        ...spot,
        links: threads.filter(({ from, to }) => from === position || to === position).length,
      })),
      threads: threads.map(({ from, to, strength, source }) => ({
        from: artists[from].key,
        to: artists[to].key,
        link: { kind: 'sessions', count: among[source][3] },
        strength,
      })),
    };
  };

  const focus = (artistKey: string): ArtistFocus | null => {
    const artist = index.keyToIndex.get(artistKey);
    if (artist === undefined) return null;
    const { start, target, weight } = index.transitionsOut;
    const playedNext = new Map<number, number>();
    for (let slot = start[artist]; slot < start[artist + 1]; slot += 1) playedNext.set(target[slot], weight[slot]);
    const companions = pairs
      .filter(([a, b]) => a === artist || b === artist)
      .slice(0, COMPANIONS)
      .map(([a, b, , sessions]): Companion => {
        const other = a === artist ? b : a;
        const next = playedNext.get(other);
        return {
          artist: at(other),
          link: { kind: 'sessions', count: sessions },
          ...(next === undefined ? {} : { playedNext: next }),
        };
      });
    return {
      artist: at(artist),
      companions,
      years: graph.years.map((year, position) => ({ year, plays: graph.artists[artist].yearVector[position] })),
      reasons: [],
    };
  };

  const year = (wanted: number): YearReading | null => {
    const position = graph.years.indexOf(wanted);
    if (position === -1) return null;
    const artists = graph.artists
      .map(artist => ({ artist: describe(artist), plays: artist.yearVector[position] }))
      .filter(({ plays }) => plays > 0)
      .sort((a, b) => b.plays - a.plays)
      .slice(0, COMPANIONS);
    return artists.length ? { year: wanted, artists } : null;
  };

  const overview = (): DiscoveryOverview => {
    const next = suggest('next', 1);
    const taken = next.map(item => item.artist.key);
    const asleep = suggest('wake', ASLEEP, taken);
    const deeper = suggest('deeper', 1, [...taken, ...asleep.map(item => item.artist.key)]);
    return {
      basis: 'sessions',
      totals: { plays: graph.totals.events, artists: graph.totals.artists, sessions: graph.totals.sessions },
      range: graph.range ? { first: graph.range.firstPlayed, last: graph.range.lastPlayed } : null,
      headline: headline(),
      suggestions: [...next, ...asleep.slice(0, 1), ...deeper],
      asleep: asleep.slice(1),
      setLists: (['wake', 'flow', 'years', 'deeper'] as const).flatMap(kind => {
        const list = setList(kind);
        return list ? [list] : [];
      }),
    };
  };

  return { basis: 'sessions', overview, map, focus, setList, findArtist, year };
}
