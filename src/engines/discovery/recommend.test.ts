// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCENES, ZONE, sceneOf, session, shuffled, threeScenes } from './discoveryFixtures';
import { createDiscoveryIndex } from './discoveryIndex';
import { DiscoveryInputError } from './errors';
import { buildListeningGraph } from './listeningGraph';
import { DISCOVERY_MODES, artistSimilarity, recommend } from './recommend';
import type {
  DiscoveryReason,
  DiscoverySeed,
  ListeningEventInput,
  ListeningGraphV1,
  RecommendOptions,
  RecommendationResult,
} from './types';

afterEach(() => {
  vi.restoreAllMocks();
});

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const CONTRACT_BY_KIND: Record<DiscoveryReason['kind'], DiscoveryReason['contract']> = {
  'co-listened': 'Derived',
  transition: 'Derived',
  'same-era': 'Derived',
  'dormant-favorite': 'Derived',
  'recent-favorite': 'Derived',
  'few-plays': 'Derived',
  'shared-tags': 'Inferred',
  'graph-proximity': 'Inferred',
};

function day(offset: number): string {
  const month = String(1 + Math.floor(offset / 28)).padStart(2, '0');
  const date = String(1 + (offset % 28)).padStart(2, '0');
  return `2024-${month}-${date}T10:00:00Z`;
}

function scenesGraph(): ListeningGraphV1 {
  return buildListeningGraph(threeScenes(), { analysisTimeZone: ZONE }).graph;
}

/** A lead artist heard mostly with one genre and sometimes with another. */
function twoGenreGraph(): { graph: ListeningGraphV1; tags: Map<string, string[]> } {
  const events: ListeningEventInput[] = [];
  let at = 0;
  for (let index = 0; index < 10; index += 1) {
    events.push(...session(day(at++), ['Lead', 'Gaze 1', 'Gaze 2', 'Gaze 3', 'Gaze 4', 'Gaze 5']));
  }
  for (let index = 0; index < 6; index += 1) events.push(...session(day(at++), ['Lead', 'Drift 1', 'Drift 2', 'Drift 3']));
  for (let index = 0; index < 3; index += 1) events.push(...session(day(at++), ['Drift 1', 'Drift 2', 'Drift 3']));
  for (let index = 0; index < 10; index += 1) events.push(...session(day(at++), ['Other A', 'Other B']));
  const tags = new Map<string, string[]>([['Lead', ['blackgaze']]]);
  for (let index = 1; index <= 5; index += 1) tags.set(`Gaze ${index}`, ['blackgaze', 'metal']);
  for (let index = 1; index <= 3; index += 1) tags.set(`Drift ${index}`, ['post-rock']);
  return { graph: buildListeningGraph(events, { analysisTimeZone: 'UTC' }).graph, tags };
}

function expectWellFormed(result: RecommendationResult): void {
  expect(result.schema).toBe('nova-discovery-recommendations-v1');
  result.items.forEach((item, position) => {
    expect(item.rank).toBe(position + 1);
    expect(item.reasons.length).toBeGreaterThanOrEqual(1);
    expect(item.reasons.length).toBeLessThanOrEqual(4);
    expect(item.firstPlayed).toMatch(DATE_PATTERN);
    expect(item.lastPlayed).toMatch(DATE_PATTERN);
    for (const value of [item.score, item.relevance, item.familiarity, item.plays, item.daysSinceLastPlayed]) {
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
    }
    expect(item.score).toBeLessThanOrEqual(1);
    for (const reason of item.reasons) {
      expect(CONTRACT_BY_KIND[reason.kind]).toBe(reason.contract);
      for (const [field, value] of Object.entries(reason.evidence)) {
        if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true);
        if (/^(firstPlayed|lastPlayed|referenceDate)$/.test(field)) expect(value).toMatch(DATE_PATTERN);
        expect(value === undefined || value === null).toBe(false);
      }
    }
  });
  expect(new Set(result.items.map(item => item.key)).size).toBe(result.items.length);
}

describe('recommend: relevance from the listening graph', () => {
  it('recommends scene mates first, with the sessions and transitions as evidence', () => {
    const result = recommend(scenesGraph(), { kind: 'artists', artists: ['Pale Cathedral'] }, { limit: 3 });
    expect(result.status).toBe('ok');
    expect(result.seed.artists).toEqual([{ key: 'Pale Cathedral', name: 'Pale Cathedral' }]);
    expect(result.items.map(item => item.key).sort()).toEqual(['Ash Meridian', 'Glass Monolith', 'Winter Halo']);
    expectWellFormed(result);

    const first = result.items[0];
    expect(first.key).toBe('Winter Halo');
    expect(first.reasons[0]).toEqual({
      kind: 'co-listened',
      contract: 'Derived',
      evidence: { withArtistKey: 'Pale Cathedral', withArtist: 'Pale Cathedral', sessionsTogether: 12, ppmi: 1.273 },
    });
    const transition = first.reasons.find(reason => reason.kind === 'transition');
    expect(transition?.evidence).toMatchObject({ fromArtist: 'Pale Cathedral', toArtist: 'Winter Halo', count: 21 });
    const era = first.reasons.find(reason => reason.kind === 'same-era');
    expect(era?.evidence).toMatchObject({ year: 2019, playsInYear: 16, withArtistPlaysInYear: 16, totalPlays: 24 });
  });

  it('leaves artists unrelated to the seed out of the balanced mode', () => {
    const result = recommend(scenesGraph(), { kind: 'artists', artists: ['Pale Cathedral'] }, { limit: 10 });
    for (const item of result.items) expect(sceneOf(item.key)).toBe('blackgaze');
    const loose = recommend(scenesGraph(), { kind: 'artists', artists: ['Pale Cathedral'] }, { limit: 10, minRelevance: 0 });
    expect(loose.items.length).toBeGreaterThan(result.items.length);
    expectWellFormed(loose);
  });

  it('seeds from an era and explains results with plays in that year', () => {
    const result = recommend(scenesGraph(), { kind: 'era', year: 2021 }, { limit: 4, diversity: 0 });
    expect(result.seed).toMatchObject({ kind: 'era', year: 2021, artists: [] });
    expect(result.items.map(item => item.key).sort()).toEqual([...SCENES.desertRock].sort());
    for (const item of result.items) {
      expect(item.reasons).toContainEqual({
        kind: 'same-era',
        contract: 'Derived',
        evidence: { year: 2021, playsInYear: 6, totalPlays: item.plays },
      });
    }
    expectWellFormed(result);
  });

  it('seeds from the favourites and from caller-supplied weights', () => {
    const graph = scenesGraph();
    const favourites = recommend(graph, { kind: 'favorites', limit: 3 });
    expect(favourites.seed.artists.map(artist => artist.key)).toEqual(['Ash Meridian', 'Glass Monolith', 'Pale Cathedral']);
    expect(favourites.items[0].key).toBe('Winter Halo');
    expect(favourites.items.every(item => !favourites.seed.artists.some(seed => seed.key === item.key))).toBe(true);

    const weighted = recommend(graph, {
      kind: 'weights',
      weights: [
        { artist: 'Night Courier', weight: 3 },
        { artist: 'Chrome Lagoon', weight: 1 },
        { artist: 'Nobody Known', weight: 5 },
        { artist: 'Neon Orchard', weight: Number.NaN },
      ],
    });
    expect(weighted.seed.unresolved).toEqual(['Nobody Known']);
    expect(weighted.items.map(item => item.key).sort()).toEqual(['Neon Orchard', 'Sunset Protocol']);
    expectWellFormed(weighted);
  });

  it('accepts a prepared index and returns the same answer as the graph', () => {
    const graph = scenesGraph();
    const index = createDiscoveryIndex(graph);
    const seed: DiscoverySeed = { kind: 'artists', artists: ['Neon Orchard'] };
    expect(recommend(index, seed)).toEqual(recommend(graph, seed));
  });
});

describe('recommend: named modes', () => {
  const thresholds = { heavyPlays: 10, lightPlays: 5 };

  it('rediscover only returns favourites that went silent for over a year', () => {
    const graph = scenesGraph();
    const result = recommend(
      graph,
      { kind: 'artists', artists: ['Neon Orchard'] },
      { mode: 'rediscover', referenceDate: '2024-06-30', thresholds, limit: 10 },
    );
    expect(result.status).toBe('ok');
    expect(result.referenceDate).toBe('2024-06-30');
    expect(result.items.map(item => item.key).sort()).toEqual([...SCENES.blackgaze].sort());
    for (const item of result.items) {
      expect(item.daysSinceLastPlayed).toBeGreaterThan(365);
      expect(item.plays).toBeGreaterThanOrEqual(10);
      expect(item.reasons[0].kind).toBe('dormant-favorite');
    }
    const halo = result.items.find(item => item.key === 'Winter Halo');
    expect(halo?.reasons[0]).toEqual({
      kind: 'dormant-favorite',
      contract: 'Derived',
      evidence: {
        plays: 24,
        lastPlayed: '2020-12-14',
        daysDormant: 1294,
        referenceDate: '2024-06-30',
        peakYear: 2019,
        peakYearPlays: 16,
      },
    });
    expectWellFormed(result);
  });

  it('rediscover is unavailable when nothing has been dormant long enough', () => {
    // Only the scene that is still playing. This used to pass a date older than
    // the archive, which made everyone look current for the wrong reason.
    const current = threeScenes().filter(event => sceneOf(event.artist) === 'synthwave');
    const result = recommend(
      buildListeningGraph(current, { analysisTimeZone: ZONE }).graph,
      { kind: 'favorites' },
      { mode: 'rediscover', thresholds },
    );
    expect(result.status).toBe('unavailable');
    expect(result.unavailableReason).toBe('no-candidates');
    expect(result.items).toEqual([]);
  });

  it('measures dormancy from the end of the archive unless a date is given', () => {
    const graph = scenesGraph();
    const result = recommend(graph, { kind: 'favorites' }, { mode: 'rediscover', thresholds });
    expect(result.referenceDate).toBe(graph.range?.lastPlayed);
    const later = recommend(graph, { kind: 'favorites' }, { mode: 'rediscover', thresholds, referenceDate: '2026-11-27' });
    expect(later.items.map(item => item.key)).toEqual(expect.arrayContaining([...SCENES.synthwave]));
  });

  it('comfort only returns heavy favourites that are still playing', () => {
    const result = recommend(
      scenesGraph(),
      { kind: 'favorites', limit: 3 },
      { mode: 'comfort', referenceDate: '2024-06-30', thresholds, limit: 10 },
    );
    expect(result.items.map(item => item.key).sort()).toEqual([...SCENES.synthwave].sort());
    for (const item of result.items) {
      expect(item.daysSinceLastPlayed).toBeLessThanOrEqual(180);
      expect(item.reasons[0]).toMatchObject({ kind: 'recent-favorite', contract: 'Derived' });
    }
    expectWellFormed(result);
  });

  it('comfort may return the seed artists themselves', () => {
    const result = recommend(
      scenesGraph(),
      { kind: 'artists', artists: ['Neon Orchard'] },
      { mode: 'comfort', referenceDate: '2024-06-30', thresholds },
    );
    expect(result.items.map(item => item.key)).toContain('Neon Orchard');
    const strict = recommend(
      scenesGraph(),
      { kind: 'artists', artists: ['Neon Orchard'] },
      { mode: 'comfort', referenceDate: '2024-06-30', thresholds, includeSeeds: false },
    );
    expect(strict.items.map(item => item.key)).not.toContain('Neon Orchard');
  });

  it('gems returns barely played artists that sit close to the favourites', () => {
    const events: ListeningEventInput[] = [];
    let at = 0;
    for (let index = 0; index < 12; index += 1) {
      const core = ['Fav 1', 'Fav 2', 'Fav 3', 'Fav 1', 'Fav 2', 'Fav 3'];
      events.push(...session(day(at++), index < 3 ? [...core, 'Hidden Lantern'] : core));
    }
    for (let index = 0; index < 3; index += 1) events.push(...session(day(at++), ['Lone Stranger']));
    for (let index = 0; index < 8; index += 1) events.push(...session(day(at++), ['Other A', 'Other B', 'Other A', 'Other B']));
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });

    const result = recommend(graph, { kind: 'favorites', limit: 3 }, { mode: 'gems', thresholds });
    expect(result.items.map(item => item.key)).toEqual(['Hidden Lantern']);
    const [gem] = result.items;
    expect(gem.plays).toBe(3);
    expect(gem.reasons[0]).toEqual({
      kind: 'few-plays',
      contract: 'Derived',
      evidence: { plays: 3, firstPlayed: '2024-01-01', lastPlayed: '2024-01-03' },
    });
    expect(gem.reasons.filter(reason => reason.kind === 'co-listened').map(reason => reason.evidence.sessionsTogether)).toEqual([3, 3]);
    expectWellFormed(result);

    // With no relevance bar the lone artist may appear, but never ahead and never as co-listened.
    const loose = recommend(graph, { kind: 'favorites', limit: 3 }, { mode: 'gems', thresholds, minRelevance: 0 });
    expect(loose.items[0].key).toBe('Hidden Lantern');
    const stranger = loose.items.find(item => item.key === 'Lone Stranger');
    expect(stranger?.reasons.some(reason => reason.kind === 'co-listened')).toBe(false);
    for (const item of loose.items) expect(item.plays).toBeLessThanOrEqual(5);
  });
});

describe('recommend: a reference date older than the archive', () => {
  const thresholds = { heavyPlays: 20 };

  // Regression: "today" before the last play used to turn every later listen
  // into "0 days ago", so the evidence contradicted itself and artists that
  // had been silent for years were no longer offered as rediscoveries.
  it('never measures from a day before the end of the archive', () => {
    const graph = scenesGraph();
    const lastDay = graph.range?.lastPlayed;
    const current = recommend(graph, { kind: 'favorites' }, { mode: 'rediscover', thresholds });
    const stale = recommend(graph, { kind: 'favorites' }, { mode: 'rediscover', thresholds, referenceDate: '2020-02-01' });

    expect(current.items.length).toBeGreaterThan(0);
    expect(stale.items).toEqual(current.items);
    expect(stale.referenceDate).toBe(lastDay);
    expect(stale.referenceDateAdjusted).toBe(true);
    expect(current.referenceDateAdjusted).toBe(false);
  });

  it('keeps the evidence consistent: nobody was last played after "today"', () => {
    const graph = scenesGraph();
    for (const mode of DISCOVERY_MODES) {
      const result = recommend(graph, { kind: 'favorites' }, { mode, thresholds, referenceDate: '2019-06-01', limit: 50 });
      for (const item of result.items) {
        expect(item.lastPlayed <= (result.referenceDate ?? '')).toBe(true);
        for (const reason of item.reasons) {
          if (reason.kind !== 'dormant-favorite' && reason.kind !== 'recent-favorite') continue;
          expect(reason.evidence.lastPlayed <= reason.evidence.referenceDate).toBe(true);
          expect(reason.evidence.referenceDate).toBe(result.referenceDate);
        }
      }
    }
  });

  it('still honours a later date and the exact last day', () => {
    const graph = scenesGraph();
    const lastDay = graph.range?.lastPlayed as string;
    const exact = recommend(graph, { kind: 'favorites' }, { mode: 'rediscover', thresholds, referenceDate: lastDay });
    const later = recommend(graph, { kind: 'favorites' }, { mode: 'rediscover', thresholds, referenceDate: '2026-11-27' });
    expect(exact.referenceDateAdjusted).toBe(false);
    expect(exact.referenceDate).toBe(lastDay);
    expect(later.referenceDateAdjusted).toBe(false);
    expect(later.referenceDate).toBe('2026-11-27');
  });
});

describe('recommend: novelty and diversity', () => {
  it('leans towards the familiar or the new with the novelty control', () => {
    const events: ListeningEventInput[] = [];
    let at = 0;
    for (let index = 0; index < 6; index += 1) {
      events.push(...session(day(at++), ['Anchor', 'Old Friend', 'Old Friend', 'Old Friend', 'Old Friend', 'Old Friend', 'New Face']));
    }
    for (let index = 0; index < 8; index += 1) events.push(...session(day(at++), ['Other A', 'Other B']));
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    const seed: DiscoverySeed = { kind: 'artists', artists: ['Anchor'] };
    const ranked = (novelty: number): string[] =>
      recommend(graph, seed, { novelty, diversity: 0, minRelevance: 0 }).items.map(item => item.key);

    const familiar = ranked(0);
    const fresh = ranked(1);
    expect(familiar[0]).toBe('Old Friend');
    expect(fresh[0]).toBe('New Face');
    expect(fresh.indexOf('Old Friend')).toBeGreaterThan(fresh.indexOf('New Face'));
    expect(familiar.slice().sort()).toEqual(fresh.slice().sort());

    const items = recommend(graph, seed, { novelty: 0.5, diversity: 0 }).items;
    const old = items.find(item => item.key === 'Old Friend');
    const face = items.find(item => item.key === 'New Face');
    expect(old && face && old.familiarity > face.familiarity).toBe(true);
  });

  it('diversity re-ranking reduces same-genre duplicates', () => {
    const { graph, tags } = twoGenreGraph();
    const seed: DiscoverySeed = { kind: 'artists', artists: ['Lead'] };
    const leadTags = (options: RecommendOptions): string[] =>
      recommend(graph, seed, { limit: 4, tagsByArtist: tags, ...options }).items.map(item => (tags.get(item.key) ?? ['none'])[0]);

    const plain = leadTags({ diversity: 0 });
    const varied = leadTags({ diversity: 0.6 });
    expect(plain).toEqual(['blackgaze', 'blackgaze', 'blackgaze', 'blackgaze']);
    expect(varied.filter(tag => tag === 'blackgaze').length).toBeLessThan(4);
    expect(varied).toContain('post-rock');
    expect(varied[0]).toBe('blackgaze');
    // Variety is chosen among strong matches only: nothing unrelated sneaks in.
    expect(varied).not.toContain('none');
  });

  it('diversity also works without tags, from co-listening alone', () => {
    const { graph } = twoGenreGraph();
    const seed: DiscoverySeed = { kind: 'artists', artists: ['Lead'] };
    const names = (diversity: number): string[] => recommend(graph, seed, { limit: 4, diversity }).items.map(item => item.key);
    expect(names(0).every(name => name.startsWith('Gaze'))).toBe(true);
    expect(names(0.6).some(name => name.startsWith('Drift'))).toBe(true);
  });

  it('explains shared tags with the rarest tags first and labels them as inferred', () => {
    const { graph, tags } = twoGenreGraph();
    tags.set('Lead', ['blackgaze', 'metal', 'shoegaze']);
    tags.set('Gaze 1', ['metal', 'blackgaze', 'shoegaze']);
    const result = recommend(graph, { kind: 'artists', artists: ['Lead'] }, { limit: 8, diversity: 0, tagsByArtist: tags });
    expect(result.diagnostics.tagsAvailable).toBe(true);
    const gaze = result.items.find(item => item.key === 'Gaze 1');
    expect(gaze?.reasons.find(reason => reason.kind === 'shared-tags')).toEqual({
      kind: 'shared-tags',
      contract: 'Inferred',
      evidence: { withArtistKey: 'Lead', withArtist: 'Lead', tags: ['shoegaze', 'blackgaze', 'metal'], sharedCount: 3 },
    });
    const drift = result.items.find(item => item.key === 'Drift 1');
    expect(drift?.reasons.some(reason => reason.kind === 'shared-tags')).toBe(false);
    expectWellFormed(result);
  });

  it('rates tagged artists of the same genre as more alike', () => {
    const { graph, tags } = twoGenreGraph();
    const index = createDiscoveryIndex(graph, { tagsByArtist: tags });
    const at = (name: string): number => index.keyToIndex.get(name) ?? -1;
    expect(artistSimilarity(index, at('Gaze 1'), at('Gaze 2'))).toBeGreaterThan(artistSimilarity(index, at('Gaze 1'), at('Drift 1')));
    expect(artistSimilarity(index, at('Gaze 1'), at('Gaze 1'))).toBe(1);
    expect(artistSimilarity(index, at('Gaze 1'), at('Gaze 2'))).toBe(artistSimilarity(index, at('Gaze 2'), at('Gaze 1')));
  });
});

describe('recommend: explanations', () => {
  it('gives every recommendation at least one reason, in every mode and seed', () => {
    const graphs = [scenesGraph(), twoGenreGraph().graph];
    let checked = 0;
    for (const graph of graphs) {
      const seeds: DiscoverySeed[] = [
        { kind: 'favorites' },
        { kind: 'favorites', limit: 2 },
        { kind: 'artists', artists: [graph.artists[0].key] },
        { kind: 'artists', artists: [graph.artists[graph.artists.length - 1].key] },
        { kind: 'era', year: graph.years[0] },
        { kind: 'weights', weights: [{ artist: graph.artists[1].key, weight: 2 }] },
      ];
      for (const seed of seeds) {
        for (const mode of DISCOVERY_MODES) {
          for (const minRelevance of [0, 0.05]) {
            const result = recommend(graph, seed, {
              mode,
              limit: 25,
              minRelevance,
              thresholds: { heavyPlays: 8, lightPlays: 7 },
              referenceDate: '2025-12-31',
            });
            expect(['ok', 'unavailable']).toContain(result.status);
            if (result.status === 'unavailable') expect(result.unavailableReason).toBeDefined();
            expectWellFormed(result);
            checked += result.items.length;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(150);
  });

  it('names the neighbour a result was reached through when there is no direct link', () => {
    const events: ListeningEventInput[] = [];
    let at = 0;
    for (let index = 0; index < 5; index += 1) events.push(...session(day(at++), ['Start', 'Bridge']));
    for (let index = 0; index < 5; index += 1) events.push(...session(day(at++), ['Bridge', 'Far Side']));
    for (let index = 0; index < 12; index += 1) events.push(...session(day(at++), ['Other A', 'Other B']));
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    const result = recommend(
      graph,
      { kind: 'artists', artists: ['Start'] },
      { diversity: 0, signalWeights: { era: 0, transition: 0 } },
    );
    expect(result.items.map(item => item.key)).toEqual(['Bridge', 'Far Side']);
    expect(result.items[1].reasons).toEqual([
      {
        kind: 'graph-proximity',
        contract: 'Inferred',
        evidence: { relevance: result.items[1].relevance, viaArtistKey: 'Bridge', viaArtist: 'Bridge', sessionsTogether: 5 },
      },
    ]);
  });
});

describe('recommend: honest unavailable states and input checks', () => {
  it('is unavailable for an empty graph or a seed the graph does not hold', () => {
    const empty = buildListeningGraph([], { analysisTimeZone: 'UTC' }).graph;
    expect(recommend(empty, { kind: 'favorites' })).toMatchObject({
      status: 'unavailable',
      unavailableReason: 'empty-graph',
      referenceDate: null,
      items: [],
    });

    const graph = scenesGraph();
    const unknown = recommend(graph, { kind: 'artists', artists: ['Nobody Known', '   '] });
    expect(unknown).toMatchObject({ status: 'unavailable', unavailableReason: 'seed-not-in-graph', items: [] });
    expect(unknown.seed.unresolved).toEqual(['Nobody Known', '   ']);
    expect(recommend(graph, { kind: 'era', year: 1999 })).toMatchObject({
      status: 'unavailable',
      unavailableReason: 'seed-not-in-graph',
    });
  });

  it('never returns excluded artists', () => {
    const result = recommend(
      scenesGraph(),
      { kind: 'artists', artists: ['Pale Cathedral'] },
      { exclude: ['Winter Halo', 'Unknown Name'] },
    );
    expect(result.items.map(item => item.key).sort()).toEqual(['Ash Meridian', 'Glass Monolith']);
  });

  it('rejects malformed options, seeds and graphs with stable codes', () => {
    const graph = scenesGraph();
    const seed: DiscoverySeed = { kind: 'favorites' };
    const codeOf = (run: () => unknown): string => {
      try {
        run();
      } catch (error) {
        return error instanceof DiscoveryInputError ? error.code : 'other';
      }
      return 'no-error';
    };
    expect(codeOf(() => recommend(graph, seed, { limit: 0 }))).toBe('invalid-option');
    expect(codeOf(() => recommend(graph, seed, { limit: 2.5 }))).toBe('invalid-option');
    expect(codeOf(() => recommend(graph, seed, { novelty: Number.NaN }))).toBe('invalid-option');
    expect(codeOf(() => recommend(graph, seed, { diversity: 2 }))).toBe('invalid-option');
    expect(codeOf(() => recommend(graph, seed, { restartProbability: 1 }))).toBe('invalid-option');
    expect(codeOf(() => recommend(graph, seed, { mode: 'party' as never }))).toBe('invalid-option');
    expect(codeOf(() => recommend(graph, seed, { signalWeights: { coListen: 0, transition: 0, era: 0, tags: 0 } }))).toBe('invalid-option');
    expect(codeOf(() => recommend(graph, seed, { thresholds: { heavyPlays: Number.POSITIVE_INFINITY } }))).toBe('invalid-option');
    expect(codeOf(() => recommend(graph, seed, { referenceDate: 'today' }))).toBe('invalid-reference-date');
    expect(codeOf(() => recommend(graph, seed, { referenceDate: '2024-02-30' }))).toBe('invalid-reference-date');
    expect(codeOf(() => recommend(graph, { kind: 'mood' } as never))).toBe('invalid-seed');
    expect(codeOf(() => recommend(graph, null as never))).toBe('invalid-seed');
    expect(codeOf(() => recommend(graph, { kind: 'era', year: 2021.5 }))).toBe('invalid-seed');
    expect(codeOf(() => recommend({ ...graph, coListen: [[0, 99, 1, 2]] }, seed))).toBe('invalid-graph');
    expect(codeOf(() => recommend({} as ListeningGraphV1, seed))).toBe('invalid-graph');
  });

  it('survives hostile seeds and tag sources', () => {
    const rows = ['__proto__', 'constructor', '__proto__', 'constructor', 'toString'].flatMap((artist, index) =>
      session(day(index), [artist, index % 2 === 0 ? 'constructor' : '__proto__']),
    );
    const { graph } = buildListeningGraph(rows, { analysisTimeZone: 'UTC' });
    const tags = [
      ['__proto__', ['polluted', 7, null, 'x'.repeat(900), ' Dark ', 'dark']],
      ['constructor', 'not-a-list'],
      [42, ['number-key']],
      ['Missing Artist', ['ghost']],
      'not-a-pair',
    ] as unknown as RecommendOptions['tagsByArtist'];
    const result = recommend(graph, { kind: 'artists', artists: ['__proto__'] }, { tagsByArtist: tags, minRelevance: 0 });
    expect(result.status).toBe('ok');
    expect(result.seed.artists).toEqual([{ key: '__proto__', name: '__proto__' }]);
    expect(result.items[0].key).toBe('constructor');
    expectWellFormed(result);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const index = createDiscoveryIndex(graph, { tagsByArtist: tags });
    expect(index.tagNames).toEqual(['dark', 'polluted']);
    expect(() => recommend(graph, { kind: 'favorites' }, { tagsByArtist: 'tags' as never })).toThrow(DiscoveryInputError);
  });
});

describe('recommend: determinism', () => {
  it('returns identical results for identical input, whatever the row order', () => {
    const events = threeScenes();
    const graph = buildListeningGraph(events, { analysisTimeZone: ZONE }).graph;
    const shuffledGraph = buildListeningGraph(shuffled(events, 11), { analysisTimeZone: ZONE }).graph;
    const options: RecommendOptions = { mode: 'rediscover', thresholds: { heavyPlays: 10 }, referenceDate: '2025-01-01' };
    for (const seed of [{ kind: 'favorites' }, { kind: 'artists', artists: ['Neon Orchard'] }] as DiscoverySeed[]) {
      const first = JSON.stringify(recommend(graph, seed, options));
      expect(JSON.stringify(recommend(graph, seed, options))).toBe(first);
      expect(JSON.stringify(recommend(shuffledGraph, seed, options))).toBe(first);
      expect(JSON.stringify(recommend(JSON.parse(JSON.stringify(graph)) as ListeningGraphV1, seed, options))).toBe(first);
    }
  });

  it('never reads the clock or a random source', () => {
    const graph = scenesGraph();
    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random is not allowed in the engine');
    });
    vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('Date.now is not allowed in the engine');
    });
    for (const mode of DISCOVERY_MODES) {
      expect(() => recommend(graph, { kind: 'favorites' }, { mode, thresholds: { heavyPlays: 10, lightPlays: 9 } })).not.toThrow();
    }
  });

  it('does not change the graph it reads', () => {
    const graph = scenesGraph();
    const before = JSON.stringify(graph);
    recommend(graph, { kind: 'favorites' }, { mode: 'gems' });
    recommend(graph, { kind: 'era', year: 2019 });
    expect(JSON.stringify(graph)).toBe(before);
  });
});

describe('discovery engine sources', () => {
  const sources = import.meta.glob<string>(['./*.ts', '!./*.test.ts', '!./discoveryFixtures.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  });

  it('use no clock, random source, network or storage', () => {
    const files = Object.entries(sources);
    expect(files.length).toBeGreaterThanOrEqual(8);
    const forbidden = [
      /Math\.random/,
      /Date\.now/,
      /new Date\(\s*\)/,
      /performance\.now/,
      /\bfetch\s*\(/,
      /XMLHttpRequest|WebSocket|EventSource|sendBeacon/,
      /localStorage|sessionStorage|indexedDB/,
      /\bimport\s*\(/,
      /\beval\s*\(|new Function/,
    ];
    for (const [file, text] of files) {
      for (const pattern of forbidden) expect(`${file}: ${pattern.test(text)}`).toBe(`${file}: false`);
    }
  });
});
