// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { shuffled, syntheticArchive } from './discoveryFixtures';
import { createDiscoveryIndex } from './discoveryIndex';
import { assertListeningGraphV1, buildListeningGraph } from './listeningGraph';
import { buildPlaylist } from './playlist';
import { recommend } from './recommend';

/**
 * Budgets are deliberately loose: they catch an accidental quadratic step, not
 * a slow continuous-integration machine. Typical times are far below them.
 */
const BUILD_BUDGET_MS = 15_000;
const QUERY_BUDGET_MS = 3_000;

function timed<T>(run: () => T): { value: T; ms: number } {
  const start = performance.now();
  const value = run();
  return { value, ms: performance.now() - start };
}

describe('discovery engine on a 200,000-event synthetic archive', () => {
  const events = syntheticArchive(200_000);

  it('builds the graph, answers queries and stays deterministic within budget', () => {
    const build = timed(() => buildListeningGraph(events, { analysisTimeZone: 'Asia/Jerusalem' }));
    const { graph, report } = build.value;
    expect(build.ms).toBeLessThan(BUILD_BUDGET_MS);
    expect(report.accepted).toBe(200_000);
    expect(report.inputWasOrdered).toBe(true);
    expect(graph.totals.events).toBe(200_000);
    expect(graph.artists.length).toBeGreaterThan(4000);
    expect(graph.coListen.length).toBeGreaterThan(10_000);
    expect(graph.coListen.length).toBeLessThanOrEqual(graph.artists.length * 20);
    expect(graph.tracks).toHaveLength(2000);
    expect(graph.capabilities).toEqual({ skips: 'available', duration: 'available', album: 'available' });
    expect(() => assertListeningGraphV1(graph)).not.toThrow();

    const prepared = timed(() => createDiscoveryIndex(graph));
    expect(prepared.ms).toBeLessThan(QUERY_BUDGET_MS);
    const index = prepared.value;

    const similar = timed(() => recommend(index, { kind: 'artists', artists: [graph.artists[0].key] }, { limit: 20 }));
    expect(similar.ms).toBeLessThan(QUERY_BUDGET_MS);
    expect(similar.value.status).toBe('ok');
    expect(similar.value.items).toHaveLength(20);
    expect(similar.value.diagnostics.converged).toBe(true);
    expect(similar.value.items.every(item => item.reasons.length > 0)).toBe(true);

    for (const mode of ['rediscover', 'gems', 'comfort'] as const) {
      const run = timed(() => recommend(index, { kind: 'favorites' }, { mode, limit: 20, referenceDate: '2026-11-27' }));
      expect(run.ms).toBeLessThan(QUERY_BUDGET_MS);
      expect(run.value.items.every(item => item.reasons.length > 0)).toBe(true);
    }

    const playlist = timed(() => buildPlaylist(index, { start: graph.artists[0].key, length: 100 }));
    expect(playlist.ms).toBeLessThan(QUERY_BUDGET_MS);
    expect(playlist.value.steps).toHaveLength(100);
    expect(new Set(playlist.value.steps.map(step => step.key)).size).toBe(100);

    // The same archive in a random row order yields the same graph.
    const reordered = timed(() => buildListeningGraph(shuffled(events, 3), { analysisTimeZone: 'Asia/Jerusalem' }));
    expect(reordered.ms).toBeLessThan(BUILD_BUDGET_MS);
    expect(reordered.value.report.inputWasOrdered).toBe(false);
    expect(JSON.stringify(reordered.value.graph)).toBe(JSON.stringify(graph));
  });
});
