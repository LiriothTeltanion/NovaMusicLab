// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCENES, ZONE, sceneOf, session, shuffled, threeScenes } from './discoveryFixtures';
import { DiscoveryInputError } from './errors';
import { assertListeningGraphV1, buildListeningGraph } from './listeningGraph';
import { normalizeListeningEvents } from './normalizeEvents';
import type { ListeningEventInput, ListeningGraphV1 } from './types';

afterEach(() => {
  vi.restoreAllMocks();
});

function artistOf(graph: ListeningGraphV1, name: string) {
  const artist = graph.artists.find(entry => entry.key === name);
  if (!artist) throw new Error(`Missing artist ${name}`);
  return artist;
}

function everyNumber(value: unknown, visit: (value: number) => void): void {
  if (typeof value === 'number') visit(value);
  else if (Array.isArray(value)) value.forEach(item => everyNumber(item, visit));
  else if (typeof value === 'object' && value !== null) Object.values(value).forEach(item => everyNumber(item, visit));
}

function hostile(rows: unknown[]): ListeningEventInput[] {
  return rows as ListeningEventInput[];
}

describe('buildListeningGraph: contract', () => {
  it('returns an empty, valid graph for an empty archive', () => {
    const { graph, report } = buildListeningGraph([], { analysisTimeZone: ZONE });
    expect(graph.schema).toBe('nova-listening-graph-v1');
    expect(graph.analysisTimeZone).toBe(ZONE);
    expect(graph.range).toBeNull();
    expect(graph.artists).toEqual([]);
    expect(graph.capabilities).toEqual({ skips: 'unavailable', duration: 'unavailable', album: 'unavailable' });
    expect(report.accepted).toBe(0);
    expect(() => assertListeningGraphV1(graph)).not.toThrow();
  });

  it('orders artists by plays and keeps totals, range and vectors consistent', () => {
    const events = threeScenes();
    const { graph, report } = buildListeningGraph(events, { analysisTimeZone: ZONE });

    expect(report.received).toBe(events.length);
    expect(report.accepted).toBe(events.length);
    expect(graph.totals).toMatchObject({ events: events.length, sessions: 29, artists: 12 });
    expect(graph.range).toEqual({ firstPlayed: '2019-01-03', lastPlayed: '2024-06-12' });
    expect(graph.years).toEqual([2019, 2020, 2021, 2022, 2023, 2024]);

    const plays = graph.artists.map(artist => artist.plays);
    expect(plays).toEqual(plays.slice().sort((a, b) => b - a));
    expect(graph.artists[0]).toMatchObject({ key: 'Ash Meridian', name: 'Ash Meridian', plays: 25, sessions: 13 });

    for (const artist of graph.artists) {
      expect(artist.yearVector).toHaveLength(graph.years.length);
      expect(artist.yearVector.reduce((sum, value) => sum + value, 0)).toBe(artist.plays);
      expect(artist.daypartVector.reduce((sum, value) => sum + value, 0)).toBe(artist.plays);
      expect(artist.firstPlayed <= artist.lastPlayed).toBe(true);
      expect(artist.skipRate).toBeUndefined();
    }
    expect(artistOf(graph, 'Pale Cathedral').yearVector).toEqual([16, 8, 0, 0, 0, 0]);
    expect(artistOf(graph, 'Pale Cathedral').lastPlayed).toBe('2020-12-14');
    expect(() => assertListeningGraphV1(graph)).not.toThrow();
  });

  it('groups co-listening by scene and ignores a single mixed session', () => {
    const { graph } = buildListeningGraph(threeScenes(), { analysisTimeZone: ZONE });
    expect(graph.coListen.length).toBe(18);
    for (const [a, b, ppmi, together] of graph.coListen) {
      expect(a).toBeLessThan(b);
      expect(ppmi).toBeGreaterThan(0);
      expect(together).toBeGreaterThanOrEqual(2);
      expect(sceneOf(graph.artists[a].key)).toBe(sceneOf(graph.artists[b].key));
    }
    for (const scene of Object.values(SCENES)) {
      for (const name of scene) {
        const index = graph.artists.findIndex(artist => artist.key === name);
        const neighbours = graph.coListen
          .filter(edge => edge[0] === index || edge[1] === index)
          .map(edge => graph.artists[edge[0] === index ? edge[1] : edge[0]].key)
          .sort();
        expect(neighbours).toEqual(scene.filter(other => other !== name).sort());
      }
    }
  });

  it('scores a rare exclusive pair above a pair of ever-present artists', () => {
    const events: ListeningEventInput[] = [];
    for (let day = 1; day <= 12; day += 1) {
      const members = day <= 3 ? ['Everywhere', 'Also Everywhere', 'Rare One', 'Rare Two'] : ['Everywhere', 'Also Everywhere'];
      events.push(...session(`2024-01-${String(day).padStart(2, '0')}T10:00:00Z`, members));
    }
    for (let day = 13; day <= 20; day += 1) events.push(...session(`2024-01-${day}T10:00:00Z`, ['Elsewhere', 'Far Away']));
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    const ppmiOf = (x: string, y: string): number => {
      const a = graph.artists.findIndex(artist => artist.key === x);
      const b = graph.artists.findIndex(artist => artist.key === y);
      const edge = graph.coListen.find(entry => entry[0] === Math.min(a, b) && entry[1] === Math.max(a, b));
      return edge ? edge[2] : 0;
    };
    // 20 sessions: the rare pair shares 3 of its 3, the common pair 12 of 12.
    expect(ppmiOf('Rare One', 'Rare Two')).toBeCloseTo(Math.log2((3 * 20) / (3 * 3)), 3);
    expect(ppmiOf('Everywhere', 'Also Everywhere')).toBeCloseTo(Math.log2((12 * 20) / (12 * 12)), 3);
    expect(ppmiOf('Rare One', 'Rare Two')).toBeGreaterThan(ppmiOf('Everywhere', 'Also Everywhere'));
    expect(ppmiOf('Everywhere', 'Elsewhere')).toBe(0);
  });

  it('keeps the top K neighbours per artist', () => {
    const names = Array.from({ length: 9 }, (_, index) => `Band ${index}`);
    const events: ListeningEventInput[] = [];
    for (let day = 1; day <= 4; day += 1) events.push(...session(`2024-02-0${day}T10:00:00Z`, names));
    for (let day = 5; day <= 9; day += 1) events.push(...session(`2024-02-0${day}T10:00:00Z`, ['Solo Act']));
    const wide = buildListeningGraph(events, { analysisTimeZone: 'UTC' }).graph;
    expect(wide.coListen).toHaveLength(36);
    const narrow = buildListeningGraph(events, { analysisTimeZone: 'UTC', coListenTopK: 2 }).graph;
    expect(narrow.coListen.length).toBeLessThan(36);
    for (let index = 0; index < narrow.artists.length; index += 1) {
      const degree = narrow.coListen.filter(edge => edge[0] === index || edge[1] === index).length;
      if (narrow.artists[index].key !== 'Solo Act') expect(degree).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('buildListeningGraph: sessions and transitions', () => {
  it('splits sessions only when the silence exceeds the gap', () => {
    const start = Date.UTC(2024, 4, 1, 10);
    const events: ListeningEventInput[] = [
      { ts: start, artist: 'A', track: 'one' },
      { ts: start + 60 * 60_000, artist: 'B', track: 'two' },
      { ts: start + 121 * 60_000, artist: 'C', track: 'three' },
    ];
    const hour = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    expect(hour.graph.totals.sessions).toBe(2);
    expect(hour.graph.sessionGapMinutes).toBe(60);
    const short = buildListeningGraph(events, { analysisTimeZone: 'UTC', sessionGapMinutes: 30 });
    expect(short.graph.totals.sessions).toBe(3);
    expect(short.graph.transitions).toEqual([]);
  });

  it('counts A to B transitions inside a session and never A to A', () => {
    const events = [
      ...session('2024-05-01T10:00:00Z', ['A', 'A', 'B', 'A', 'B', 'C']),
      ...session('2024-05-02T10:00:00Z', ['C', 'A']),
    ];
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    const named = graph.transitions.map(([from, to, count]) => `${graph.artists[from].key}>${graph.artists[to].key}:${count}`);
    expect(named.sort()).toEqual(['A>B:2', 'B>A:1', 'B>C:1', 'C>A:1']);
  });

  it('limits outgoing transitions per artist, strongest first', () => {
    const events = [
      ...session('2024-05-01T10:00:00Z', ['Hub', 'One', 'Hub', 'One', 'Hub', 'Two', 'Hub', 'Three']),
    ];
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC', transitionTopK: 1 });
    const hub = graph.artists.findIndex(artist => artist.key === 'Hub');
    const outgoing = graph.transitions.filter(edge => edge[0] === hub);
    expect(outgoing).toHaveLength(1);
    expect(graph.artists[outgoing[0][1]].key).toBe('One');
    expect(outgoing[0][2]).toBe(2);
  });

  it('caps very wide sessions for pair counting and says so', () => {
    const wide = Array.from({ length: 12 }, (_, index) => `Wide ${index}`);
    const events = [
      ...session('2024-05-01T10:00:00Z', wide, 1),
      ...session('2024-05-02T10:00:00Z', wide, 1),
      ...session('2024-05-03T10:00:00Z', ['Pair A', 'Pair B']),
      ...session('2024-05-04T10:00:00Z', ['Pair A', 'Pair B']),
    ];
    const { graph, report } = buildListeningGraph(events, { analysisTimeZone: 'UTC', maxSessionArtistsForPairs: 4 });
    expect(report.sessionsCappedForPairs).toBe(2);
    expect(graph.artists.every(artist => artist.sessions === 2)).toBe(true);
    // Every play ties inside a wide session, so the first four names take part.
    const linked = new Set(graph.coListen.flatMap(edge => [graph.artists[edge[0]].key, graph.artists[edge[1]].key]));
    expect(Array.from(linked).sort()).toEqual(['Pair A', 'Pair B', 'Wide 0', 'Wide 1', 'Wide 10', 'Wide 11']);
    expect(graph.coListen).toHaveLength(7);

    const uncapped = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    expect(uncapped.report.sessionsCappedForPairs).toBe(0);
    expect(uncapped.graph.coListen).toHaveLength(66 + 1);
  });
});

describe('buildListeningGraph: explicit time zone', () => {
  const instant = Date.UTC(2023, 11, 31, 22, 30);

  it('assigns dates, years and dayparts in the analysis zone', () => {
    const rows: ListeningEventInput[] = [{ ts: instant, artist: 'Midnight Line', track: 'Border' }];
    const jerusalem = buildListeningGraph(rows, { analysisTimeZone: 'Asia/Jerusalem' }).graph;
    expect(jerusalem.years).toEqual([2024]);
    expect(jerusalem.artists[0].firstPlayed).toBe('2024-01-01');
    expect(jerusalem.artists[0].daypartVector).toEqual([1, 0, 0, 0]);

    const utc = buildListeningGraph(rows, { analysisTimeZone: 'UTC' }).graph;
    expect(utc.years).toEqual([2023]);
    expect(utc.artists[0].firstPlayed).toBe('2023-12-31');
    expect(utc.artists[0].daypartVector).toEqual([0, 0, 0, 1]);

    const newYork = buildListeningGraph(rows, { analysisTimeZone: 'America/New_York' }).graph;
    expect(newYork.artists[0].daypartVector).toEqual([0, 0, 1, 0]);
  });

  it('applies daylight saving on both sides of a change', () => {
    const rows: ListeningEventInput[] = [
      { ts: '2024-03-28T21:30:00Z', artist: 'Winter', track: 'a' },
      { ts: '2024-03-29T21:30:00Z', artist: 'Summer', track: 'b' },
    ];
    const { graph } = buildListeningGraph(rows, { analysisTimeZone: 'Asia/Jerusalem' });
    // 21:30 UTC is 23:30 in winter time and 00:30 of the next day in summer time.
    expect(artistOf(graph, 'Winter').firstPlayed).toBe('2024-03-28');
    expect(artistOf(graph, 'Winter').daypartVector).toEqual([0, 0, 0, 1]);
    expect(artistOf(graph, 'Summer').firstPlayed).toBe('2024-03-30');
    expect(artistOf(graph, 'Summer').daypartVector).toEqual([1, 0, 0, 0]);
  });

  it('requires a known zone', () => {
    const attempt = (options: unknown): string => {
      try {
        buildListeningGraph([], options as { analysisTimeZone: string });
      } catch (error) {
        return error instanceof DiscoveryInputError ? error.code : 'other';
      }
      return 'no-error';
    };
    expect(attempt({})).toBe('invalid-time-zone');
    expect(attempt({ analysisTimeZone: 'Not/AZone' })).toBe('invalid-time-zone');
    expect(attempt(null)).toBe('invalid-option');
    expect(attempt({ analysisTimeZone: 'UTC', coListenTopK: 0 })).toBe('invalid-option');
    expect(attempt({ analysisTimeZone: 'UTC', sessionGapMinutes: Number.NaN })).toBe('invalid-option');
  });
});

describe('buildListeningGraph: optional signals and caps', () => {
  it('declares capabilities and reports skip rates only when the source has them', () => {
    const base = Date.UTC(2024, 0, 1, 10);
    const rows: ListeningEventInput[] = [
      { ts: base, artist: 'With Skips', track: 'a', skipped: true, ms_played: 1000, album: 'One' },
      { ts: base + 60_000, artist: 'With Skips', track: 'b', skipped: false, msPlayed: 200_000, album: 'One' },
      { ts: base + 120_000, artist: 'With Skips', track: 'c', skipped: false, msPlayed: 200_000 },
      { ts: base + 180_000, artist: 'No Skips', track: 'd' },
    ];
    const { graph } = buildListeningGraph(rows, { analysisTimeZone: 'UTC' });
    expect(graph.capabilities).toEqual({ skips: 'partial', duration: 'partial', album: 'partial' });
    expect(artistOf(graph, 'With Skips').skipRate).toBeCloseTo(0.3333, 4);
    expect(artistOf(graph, 'No Skips').skipRate).toBeUndefined();

    const full = buildListeningGraph(rows.slice(0, 2), { analysisTimeZone: 'UTC' }).graph;
    expect(full.capabilities).toEqual({ skips: 'available', duration: 'available', album: 'available' });
  });

  it('keeps the most played artists and tracks when capped', () => {
    const events = threeScenes();
    const { graph, report } = buildListeningGraph(events, { analysisTimeZone: ZONE, maxArtists: 5, maxTracks: 3 });
    expect(graph.artists).toHaveLength(5);
    expect(graph.totals.artists).toBe(12);
    expect(report.artistsDropped).toBe(7);
    expect(graph.tracks).toHaveLength(3);
    expect(report.tracksDropped).toBeGreaterThan(0);
    for (const edge of graph.coListen) expect(Math.max(edge[0], edge[1])).toBeLessThan(5);
    for (const track of graph.tracks) expect(track.artistIdx).toBeLessThan(5);
    expect(() => assertListeningGraphV1(graph)).not.toThrow();
  });

  it('lists tracks by plays with their last local date', () => {
    const rows = [
      ...session('2024-01-01T10:00:00Z', ['Loop', 'Loop', 'Loop']),
      ...session('2024-03-01T10:00:00Z', ['Loop']),
    ];
    const { graph } = buildListeningGraph(rows, { analysisTimeZone: 'UTC' });
    expect(graph.tracks[0]).toEqual({ artistIdx: 0, title: 'Loop song 1', plays: 2, lastPlayed: '2024-03-01' });
    expect(graph.totals.tracks).toBe(3);
  });

  it('uses the identity hook and survives one that misbehaves', () => {
    const rows = [...session('2024-01-01T10:00:00Z', ['The Beacon', 'Beacon', 'beacon'])];
    const merged = buildListeningGraph(rows, {
      analysisTimeZone: 'UTC',
      canonicalizeArtist: name => (name.toLowerCase().endsWith('beacon') ? 'The Beacon' : name),
    }).graph;
    expect(merged.artists.map(artist => [artist.key, artist.plays])).toEqual([['The Beacon', 3]]);

    const broken = buildListeningGraph(rows, {
      analysisTimeZone: 'UTC',
      canonicalizeArtist: () => {
        throw new Error('registry unavailable');
      },
    }).graph;
    expect(broken.artists).toHaveLength(3);
  });
});

describe('buildListeningGraph: determinism', () => {
  it('does not depend on the order of the rows', () => {
    const events = threeScenes();
    const reference = JSON.stringify(buildListeningGraph(events, { analysisTimeZone: ZONE }).graph);
    for (const seed of [1, 2, 3]) {
      const result = buildListeningGraph(shuffled(events, seed), { analysisTimeZone: ZONE });
      expect(result.report.inputWasOrdered).toBe(false);
      expect(JSON.stringify(result.graph)).toBe(reference);
    }
  });

  it('breaks timestamp ties by name so simultaneous rows stay stable', () => {
    const ts = Date.UTC(2024, 0, 1, 10);
    const rows: ListeningEventInput[] = [
      { ts, artist: 'Zeta', track: 'z' },
      { ts, artist: 'Alpha', track: 'a' },
      { ts, artist: 'Mid', track: 'm' },
      { ts: ts + 60_000, artist: 'Zeta', track: 'z' },
    ];
    const forward = buildListeningGraph(rows, { analysisTimeZone: 'UTC' }).graph;
    const backward = buildListeningGraph(rows.slice().reverse(), { analysisTimeZone: 'UTC' }).graph;
    expect(backward).toEqual(forward);
    const named = forward.transitions.map(([from, to]) => `${forward.artists[from].key}>${forward.artists[to].key}`);
    expect(named.sort()).toEqual(['Alpha>Mid', 'Mid>Zeta']);
  });

  it('never reads the clock or a random source', () => {
    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random is not allowed in the engine');
    });
    vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('Date.now is not allowed in the engine');
    });
    const first = buildListeningGraph(threeScenes(), { analysisTimeZone: ZONE });
    const second = buildListeningGraph(threeScenes(), { analysisTimeZone: ZONE });
    expect(second).toEqual(first);
  });
});

describe('buildListeningGraph: repeated rows', () => {
  // Regression: an export dropped twice, or two exports that overlap, used to
  // double every count and to invent sessions nobody had.
  it('reads an archive exported twice as the same archive', () => {
    const events = threeScenes();
    const once = buildListeningGraph(events, { analysisTimeZone: ZONE });
    const twice = buildListeningGraph([...events, ...events], { analysisTimeZone: ZONE });
    expect(twice.graph).toEqual(once.graph);
    expect(once.report.duplicateRows).toBe(0);
    expect(twice.report.duplicateRows).toBe(events.length);
    expect(twice.report.accepted).toBe(events.length * 2);
    expect(twice.graph.totals.events + twice.report.duplicateRows).toBe(twice.report.accepted);
  });

  it('merges only the overlap of two partial exports, in any order', () => {
    const events = threeScenes();
    const overlap = 40;
    const middle = Math.floor(events.length / 2);
    const rows = [...events.slice(middle - overlap), ...events.slice(0, middle)];
    const reference = buildListeningGraph(events, { analysisTimeZone: ZONE }).graph;
    for (const input of [rows, shuffled(rows, 11), shuffled(rows, 12)]) {
      const result = buildListeningGraph(input, { analysisTimeZone: ZONE });
      expect(result.report.duplicateRows).toBe(overlap);
      expect(result.graph).toEqual(reference);
    }
  });

  it('keeps real repeats: another instant, another track or another artist', () => {
    const ts = Date.UTC(2024, 0, 1, 10);
    const { graph, report } = buildListeningGraph([
      { ts, artist: 'Loop', track: 'Again' },
      { ts: ts + 180_000, artist: 'Loop', track: 'Again' },
      { ts, artist: 'Loop', track: 'Other' },
      { ts, artist: 'Echo', track: 'Again' },
      { ts, artist: 'Loop' },
    ], { analysisTimeZone: 'UTC' });
    expect(report.duplicateRows).toBe(0);
    expect(graph.totals.events).toBe(5);
    expect(artistOf(graph, 'Loop').plays).toBe(4);
  });

  it('keeps the copy that says more, whichever arrives first', () => {
    const ts = Date.UTC(2024, 0, 1, 10);
    const bare: ListeningEventInput = { ts, artist: 'Loop', track: 'Again' };
    const rich: ListeningEventInput = { ...bare, album: 'Circles', ms_played: 200_000, skipped: false };
    const forward = buildListeningGraph([bare, rich, bare], { analysisTimeZone: 'UTC' });
    const backward = buildListeningGraph([rich, bare, bare], { analysisTimeZone: 'UTC' });
    expect(forward.graph).toEqual(backward.graph);
    expect(forward.graph.capabilities).toEqual({ skips: 'available', duration: 'available', album: 'available' });
    expect(forward.report.duplicateRows).toBe(2);
  });
});

describe('buildListeningGraph: hostile and malformed rows', () => {
  const good = Date.UTC(2024, 0, 1, 10);

  it('rejects unusable rows, counts each reason and keeps the good ones', () => {
    const inherited = Object.create({ ts: good, artist: 'Inherited', track: 'x' }) as ListeningEventInput;
    const throwing = {};
    Object.defineProperty(throwing, 'ts', {
      enumerable: true,
      get() {
        throw new Error('trap');
      },
    });
    const rows = hostile([
      null,
      undefined,
      42,
      'row',
      [good, 'Array Row'],
      { ts: Number.NaN, artist: 'NaN Time' },
      { ts: Number.POSITIVE_INFINITY, artist: 'Infinite Time' },
      { ts: '2024-01-01T10:00:00', artist: 'No Zone' },
      { ts: 'not a date', artist: 'Words' },
      { ts: new Date(Number.NaN), artist: 'Invalid Date' },
      { ts: {}, artist: 'Object Time' },
      { ts: Date.UTC(1970, 0, 1), artist: 'Epoch Zero' },
      { ts: 8.64e15, artist: 'Far Future' },
      { ts: good, artist: '' },
      { ts: good, artist: '   \t ' },
      { ts: good, artist: 311 },
      { ts: good, artist: null },
      { ts: good, artist: { toString: () => 'Sneaky' } },
      { ts: good, artist: 'x'.repeat(5000) },
      { ts: good, artist: 'y'.repeat(600) },
      { ts: good },
      inherited,
      throwing,
      JSON.parse(`{"__proto__": {"artist": "Smuggled"}, "ts": ${good}}`),
      { ts: good, artist: 'Good One', track: 'Real' },
      { ts: new Date(good + 60_000), artist: 'Good Two', track: 'Real' },
      { ts: '2024-01-01T12:02:00+02:00', artist: 'Good Three', track: 'Real' },
    ]);
    const { graph, report } = buildListeningGraph(rows, { analysisTimeZone: 'UTC' });

    expect(report.received).toBe(rows.length);
    expect(report.accepted).toBe(3);
    expect(report.rejected).toEqual({
      'not-an-object': 5,
      'unreadable-row': 1,
      'invalid-timestamp': 7,
      'timestamp-out-of-range': 2,
      'invalid-artist': 7,
      'oversized-text': 2,
    });
    expect(graph.artists.map(artist => artist.key).sort()).toEqual(['Good One', 'Good Three', 'Good Two']);
    expect(graph.totals.sessions).toBe(1);
    expect(() => assertListeningGraphV1(graph)).not.toThrow();
  });

  it('treats prototype-key names as ordinary artists', () => {
    const names = ['__proto__', 'constructor', '__proto__', 'toString', 'constructor', 'hasOwnProperty', '__proto__', 'valueOf'];
    const rows = names.map((artist, index) => ({ ts: good + index * 60_000, artist, track: artist }));
    const { graph } = buildListeningGraph(rows, { analysisTimeZone: 'UTC' });

    const playsByName = new Map(graph.artists.map(artist => [artist.key, artist.plays]));
    expect(playsByName.get('__proto__')).toBe(3);
    expect(playsByName.get('constructor')).toBe(2);
    expect(playsByName.get('toString')).toBe(1);
    expect(playsByName.get('hasOwnProperty')).toBe(1);
    expect(playsByName.get('valueOf')).toBe(1);
    expect(graph.artists).toHaveLength(5);
    expect(graph.artists[0]).toMatchObject({ key: '__proto__', plays: 3 });
    expect(graph.tracks.find(track => track.title === '__proto__')?.plays).toBe(3);
    expect(Object.getPrototypeOf(graph.artists[0])).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).plays).toBeUndefined();
    expect(({} as Record<string, unknown>).artist).toBeUndefined();
    expect(() => assertListeningGraphV1(graph)).not.toThrow();
  });

  it('cleans names: Unicode form, edges, control and direction-override characters', () => {
    const rows = hostile([
      { ts: good, artist: '  Café Noir  ', track: ' Intro\u0000 ' },
      { ts: good + 60_000, artist: 'Café Noir', track: 'Intro' },
      { ts: good + 120_000, artist: '‮detrevnI‬ Name⁦⁩', track: 'Intro' },
      { ts: good + 180_000, artist: '\u0000\u0007‮', track: 'Intro' },
      { ts: good + 240_000, artist: 'להקה חדשה', track: 'שיר' },
    ]);
    const { graph, report } = buildListeningGraph(rows, { analysisTimeZone: 'UTC' });
    expect(report.rejected['invalid-artist']).toBe(1);
    expect(graph.artists.map(artist => [artist.key, artist.plays])).toEqual([
      ['Café Noir', 2],
      ['detrevnI Name', 1],
      ['להקה חדשה', 1],
    ]);
    expect(graph.tracks[0]).toMatchObject({ title: 'Intro', plays: 2 });
  });

  it('turns unusable optional values into unknown instead of numbers', () => {
    const rows = hostile([
      { ts: good, artist: 'Odd', track: 77, album: {}, msPlayed: Number.NaN, skipped: 'yes' },
      { ts: good + 60_000, artist: 'Odd', track: 'Fine', ms_played: -5, skipped: 1 },
      { ts: good + 120_000, artist: 'Odd', track: 'z'.repeat(9000), msPlayed: Number.POSITIVE_INFINITY },
      { ts: good + 180_000, artist: 'Odd', track: '   ' },
    ]);
    const { graph, report } = buildListeningGraph(rows, { analysisTimeZone: 'UTC' });
    expect(report.accepted).toBe(4);
    expect(report.withoutTrack).toBe(3);
    expect(report.discardedOptionalValues).toBe(8);
    expect(graph.capabilities).toEqual({ skips: 'unavailable', duration: 'unavailable', album: 'unavailable' });
    expect(graph.artists[0].skipRate).toBeUndefined();
    expect(graph.tracks).toEqual([{ artistIdx: 0, title: 'Fine', plays: 1, lastPlayed: '2024-01-01' }]);
  });

  it('only ever emits finite numbers', () => {
    const rows = hostile([
      ...threeScenes(),
      { ts: Number.NaN, artist: 'Broken' },
      { ts: good, artist: 'Odd', msPlayed: Number.POSITIVE_INFINITY },
    ]);
    const { graph, report } = buildListeningGraph(rows, { analysisTimeZone: ZONE });
    let seen = 0;
    everyNumber({ graph, report }, value => {
      seen += 1;
      expect(Number.isFinite(value)).toBe(true);
    });
    expect(seen).toBeGreaterThan(200);
  });

  it('rejects a non-array input and an oversized archive with stable codes', () => {
    const codeOf = (run: () => unknown): string => {
      try {
        run();
      } catch (error) {
        return error instanceof DiscoveryInputError ? error.code : 'other';
      }
      return 'no-error';
    };
    expect(codeOf(() => buildListeningGraph('rows' as unknown as ListeningEventInput[], { analysisTimeZone: 'UTC' }))).toBe('invalid-events');
    expect(codeOf(() => buildListeningGraph({ length: 3 } as unknown as ListeningEventInput[], { analysisTimeZone: 'UTC' }))).toBe('invalid-events');
    const sparse = new Array(6_000_000) as ListeningEventInput[];
    expect(codeOf(() => buildListeningGraph(sparse, { analysisTimeZone: 'UTC' }))).toBe('too-many-events');
  });
});

describe('normalizeListeningEvents', () => {
  it('returns clean events with explicit unknowns', () => {
    const { events, report } = normalizeListeningEvents(
      hostile([
        { ts: '2024-01-01T10:00:00Z', artist: ' Clean ', track: 'Song', ms_played: 1500, skipped: false },
        { ts: Date.UTC(2024, 0, 1, 11), artist: 'Bare' },
        { ts: 'soon', artist: 'Never' },
      ]),
    );
    expect(events).toEqual([
      { ts: Date.UTC(2024, 0, 1, 10), artist: 'Clean', track: 'Song', album: null, msPlayed: 1500, skipped: false },
      { ts: Date.UTC(2024, 0, 1, 11), artist: 'Bare', track: null, album: null, msPlayed: null, skipped: null },
    ]);
    expect(report).toMatchObject({ received: 3, accepted: 2, withoutTrack: 1 });
  });

  it('honours a custom plausible range', () => {
    const rows: ListeningEventInput[] = [
      { ts: Date.UTC(2010, 0, 1), artist: 'Old' },
      { ts: Date.UTC(2024, 0, 1), artist: 'Current' },
      { ts: Date.UTC(2031, 0, 1), artist: 'Future' },
    ];
    const { events, report } = normalizeListeningEvents(rows, {
      earliestTimestamp: Date.UTC(2015, 0, 1),
      latestTimestamp: Date.UTC(2026, 11, 31),
    });
    expect(events.map(event => event.artist)).toEqual(['Current']);
    expect(report.rejected['timestamp-out-of-range']).toBe(2);
  });
});

describe('assertListeningGraphV1', () => {
  const build = (): ListeningGraphV1 => buildListeningGraph(threeScenes(), { analysisTimeZone: ZONE }).graph;
  const tamper = (change: (graph: Record<string, unknown>) => void): unknown => {
    const copy = JSON.parse(JSON.stringify(build())) as Record<string, unknown>;
    change(copy);
    return copy;
  };

  it('accepts a graph that survived a JSON round trip', () => {
    expect(() => assertListeningGraphV1(JSON.parse(JSON.stringify(build())))).not.toThrow();
  });

  it('rejects tampered graphs', () => {
    const cases: unknown[] = [
      null,
      [],
      'graph',
      tamper(graph => { graph.schema = 'nova-listening-graph-v0'; }),
      tamper(graph => { graph.analysisTimeZone = ''; }),
      tamper(graph => { (graph.coListen as number[][])[0][1] = 999; }),
      tamper(graph => { (graph.coListen as unknown[][])[0][2] = 'high'; }),
      tamper(graph => { (graph.transitions as number[][])[0][0] = -1; }),
      tamper(graph => { (graph.tracks as Array<Record<string, unknown>>)[0].artistIdx = 1.5; }),
      tamper(graph => { (graph.artists as Array<Record<string, unknown>>)[0].plays = null; }),
      tamper(graph => { (graph.artists as Array<Record<string, unknown>>)[0].lastPlayed = '2024-02-30'; }),
      tamper(graph => { (graph.artists as Array<Record<string, unknown>>)[1].key = 'Ash Meridian'; }),
      tamper(graph => { (graph.artists as Array<Record<string, number[]>>)[0].yearVector.pop(); }),
      tamper(graph => { graph.years = [2019, 2021]; }),
      tamper(graph => { delete graph.capabilities; }),
    ];
    for (const candidate of cases) {
      let code = 'no-error';
      try {
        assertListeningGraphV1(candidate);
      } catch (error) {
        code = error instanceof DiscoveryInputError ? error.code : 'other';
      }
      expect(code).toBe('invalid-graph');
    }
  });
});
