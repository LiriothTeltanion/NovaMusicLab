import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import flagship from '../../data/music_dna_mock.json';
import { DISCOVERY_ARCHIVE_SCHEMA, type DiscoveryArchiveV1 } from './archive';
import { syntheticArchive } from './discoveryFixtures';
import { buildListeningGraph } from './listeningGraph';
import type { ArtistMap, DiscoverySource } from './model';
import { createTotalsSource } from './museumTotals';
import { createSessionSource } from './session';
import type { ListeningEventInput } from './types';

const museum = flagship as unknown as MusicDnaData;
const LABEL_HEIGHT = 24;

function archiveOf(rows: ListeningEventInput[]): DiscoveryArchiveV1 {
  const { graph } = buildListeningGraph(rows, { analysisTimeZone: 'Europe/Lisbon' });
  return { schema: DISCOVERY_ARCHIVE_SCHEMA, fingerprint: 'test', graph, tags: [] };
}

const MINUTE = 60_000;
const DAY = 86_400_000;

/** `sessions` evenings in which the two artists take turns. */
function evenings(first: string, second: string, sessions: number, from: string): ListeningEventInput[] {
  const start = Date.parse(from);
  return Array.from({ length: sessions }, (_, evening) => (
    [first, second, first, second].map((artist, position) => ({
      ts: start + evening * DAY + position * 4 * MINUTE,
      artist,
      track: `${artist} ${position}`,
    }))
  )).flat();
}

function expectTidy(map: ArtistMap): void {
  const boxes = map.artists.map(({ x, y, size, labelWidth }) => ({
    left: x - Math.max(size, labelWidth) / 2,
    right: x + Math.max(size, labelWidth) / 2,
    top: y - size / 2,
    bottom: y + size / 2 + LABEL_HEIGHT,
  }));
  boxes.forEach((box, index) => {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(map.frame.width);
    expect(box.bottom).toBeLessThanOrEqual(map.frame.height);
    for (const other of boxes.slice(index + 1)) {
      const apart = box.right <= other.left || other.right <= box.left || box.bottom <= other.top || other.bottom <= box.top;
      expect(apart).toBe(true);
    }
  });
}

const FRAMES = [
  { width: 920, height: 600 },
  { width: 640, height: 520 },
  { width: 358, height: 460 },
  { width: 300, height: 300 },
];

describe('discovery from listening sessions', () => {
  const source = createSessionSource(archiveOf(syntheticArchive(9_000, 7)));

  it('opens with a pair it can count', () => {
    const { headline, basis, totals } = source.overview();
    expect(basis).toBe('sessions');
    expect(totals.sessions).toBeGreaterThan(0);
    expect(headline?.kind).toBe('pair');
    if (headline?.kind !== 'pair' || headline.link.kind !== 'sessions') throw new Error('expected a pair');
    const companions = source.focus(headline.first.key)!.companions;
    expect(companions[0].link).toEqual(headline.link);
    expect(Math.max(...source.map(FRAMES[0]).threads.map(({ link }) => (link.kind === 'sessions' ? link.count : 0))))
      .toBeLessThanOrEqual(headline.link.count);
  });

  it.each(FRAMES)('draws a map without overlaps in $width x $height', frame => {
    const map = source.map(frame);
    expect(map.artists.length).toBeGreaterThan(2);
    expectTidy(map);
    const keys = new Set(map.artists.map(({ key }) => key));
    for (const { from, to } of map.threads) expect(keys.has(from) && keys.has(to)).toBe(true);
    expect(map.artists.every(({ links }) => links > 0)).toBe(true);
    expect(source.map(frame)).toEqual(map);
  });

  it('suggests different artists, each with a reason', () => {
    const { suggestions, asleep } = source.overview();
    const all = [...suggestions, ...asleep];
    expect(new Set(all.map(({ artist }) => artist.key)).size).toBe(all.length);
    for (const suggestion of all) expect(suggestion.reasons.length).toBeGreaterThan(0);
  });

  it('wakes up a favourite that went silent and dates it', () => {
    const rows = [
      ...evenings('Ashen Tide', 'Hollow Parade', 40, '2018-03-01T20:00:00Z'),
      ...evenings('Neon Harbor', 'Glass Meridian', 60, '2024-01-01T20:00:00Z'),
    ];
    const quiet = createSessionSource(archiveOf(rows)).overview();
    const wake = quiet.suggestions.find(({ role }) => role === 'wake');
    expect(['Ashen Tide', 'Hollow Parade']).toContain(wake?.artist.name);
    expect(wake?.reasons[0]).toMatchObject({
      kind: 'dormant-favorite',
      evidence: { plays: 80, lastPlayed: '2018-04-09', peakYear: 2018 },
    });
  });

  it('builds set lists from real songs and says why each one is there', () => {
    const flow = source.setList('flow', source.overview().suggestions[0].artist.key)!;
    expect(flow.entries.length).toBeGreaterThan(5);
    expect(flow.entries[0].note).toMatchObject({ kind: 'link', link: { kind: 'start' } });
    for (const entry of flow.entries) expect(entry.note).not.toBeNull();
    const years = source.setList('years')!;
    expect(years.entries.map(({ note }) => note)).toEqual(
      years.entries.map((_, index) => ({ kind: 'year', year: (years.entries[0].note as { year: number }).year + index })),
    );
    expect(source.setList('flow', 'Nobody Here')).toBeNull();
  });

  it('reads the leaders of a year', () => {
    const rows = [
      ...evenings('Neon Harbor', 'Glass Meridian', 3, '2020-05-01T20:00:00Z'),
      { ts: '2021-05-01T20:00:00Z', artist: 'Night Tram', track: 'Terminal' },
    ];
    const small = createSessionSource(archiveOf(rows));
    expect(small.year(2020)?.artists.map(({ artist, plays }) => [artist.name, plays])).toEqual([
      ['Glass Meridian', 6], ['Neon Harbor', 6],
    ]);
    expect(small.year(2021)?.artists[0].plays).toBe(1);
    expect(small.year(1999)).toBeNull();
  });

  it('stays honest with one artist, with no shared sessions and with nothing', () => {
    const solo = createSessionSource(archiveOf([
      { ts: '2024-05-01T20:00:00Z', artist: 'Night Tram', track: 'Terminal' },
      { ts: '2024-05-02T20:00:00Z', artist: 'Night Tram', track: 'Last Stop' },
    ]));
    expect(solo.overview()).toMatchObject({ headline: { kind: 'only-artist' }, suggestions: [], asleep: [], setLists: [] });
    expect(solo.map(FRAMES[0])).toMatchObject({ artists: [{ name: 'Night Tram', links: 0 }], threads: [] });

    const apart = createSessionSource(archiveOf([
      { ts: '2024-05-01T20:00:00Z', artist: 'Night Tram', track: 'Terminal' },
      { ts: '2024-06-02T20:00:00Z', artist: 'Glass Meridian', track: 'Undertow' },
    ]));
    expect(apart.overview().headline?.kind).toBe('first-artist');
    expect(apart.map(FRAMES[0]).threads).toEqual([]);

    const empty = createSessionSource(archiveOf([]));
    expect(empty.overview()).toMatchObject({ headline: null, suggestions: [], setLists: [], range: null });
    expect(empty.map(FRAMES[0])).toMatchObject({ artists: [], threads: [] });
    expect(empty.focus('x')).toBeNull();
  });

  it('notices an artist who never left', () => {
    const rows = Array.from({ length: 6 }, (_, year) => ({
      ts: `${2018 + year}-04-01T20:00:00Z`, artist: 'Night Tram', track: 'Terminal',
    }));
    const { headline } = createSessionSource(archiveOf([
      ...rows, { ts: '2020-09-01T20:00:00Z', artist: 'Glass Meridian', track: 'Undertow' },
    ])).overview();
    expect(headline).toMatchObject({ kind: 'streak', years: 6, from: 2018, to: 2023, artist: { name: 'Night Tram' } });
  });
});

describe('discovery from published totals', () => {
  const source: DiscoverySource = createTotalsSource(museum);

  it('never mentions a session', () => {
    const everything = JSON.stringify([
      source.overview(),
      source.map(FRAMES[0]),
      ...museum.top_artists.map(({ name }) => source.focus(name)),
    ]);
    expect(everything).not.toContain('"kind":"sessions"');
    expect(everything).not.toContain('co-listened');
    expect(source.overview().totals.sessions).toBeNull();
  });

  it.each(FRAMES)('draws documented links without overlaps in $width x $height', frame => {
    expectTidy(source.map(frame));
  });

  it('only repeats numbers the museum publishes', () => {
    const { suggestions, asleep, setLists } = source.overview();
    for (const { artist, reasons } of [...suggestions, ...asleep]) {
      const published = museum.top_artists.find(({ name }) => name === artist.name);
      expect(artist.plays).toBe(published?.plays);
      for (const reason of reasons) {
        if (reason.kind === 'led-years') {
          expect(reason.evidence.years).toEqual(
            museum.yearly_eras.filter(era => era.top_artist === artist.name).map(era => era.year).sort(),
          );
        }
        if (reason.kind === 'stuck-day') {
          expect(museum.obsessions).toContainEqual(expect.objectContaining({
            artist: artist.name, track: reason.evidence.track, count: reason.evidence.count,
          }));
        }
      }
    }
    expect(setLists.map(({ kind }) => kind)).toEqual(['years', 'repeat', 'leaders']);
  });

  it('never gives a song to the wrong artist', () => {
    const published = new Set([
      ...museum.top_tracks.map(({ artist, title }) => `${artist}|${title}`),
      ...museum.obsessions.map(({ artist, track }) => `${artist}|${track}`),
    ]);
    for (const { entries } of source.overview().setLists) {
      for (const { artist, track } of entries) {
        if (track !== null) expect(published).toContain(`${artist}|${track}`);
      }
    }
  });

  it('copes with an empty and a one-artist museum', () => {
    const empty = createTotalsSource({
      ...museum, top_artists: [], top_tracks: [], top_albums: [], yearly_eras: [], obsessions: [], sessions: [],
      core_metrics: { ...museum.core_metrics, total_plays: 0, unique_artists: 0 },
    });
    expect(empty.overview()).toMatchObject({ headline: null, suggestions: [], asleep: [], setLists: [] });
    expect(empty.map(FRAMES[0]).artists).toEqual([]);

    const [artist] = museum.top_artists;
    const solo = createTotalsSource({
      ...museum, top_artists: [artist], yearly_eras: [], obsessions: [],
      core_metrics: { ...museum.core_metrics, unique_artists: 1 },
    });
    expect(solo.overview().headline).toMatchObject({ kind: 'only-artist', artist: { name: artist.name } });
    expect(solo.map(FRAMES[0]).artists).toHaveLength(1);
  });
});
