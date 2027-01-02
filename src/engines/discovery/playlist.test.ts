// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCENES, ZONE, sceneOf, session, threeScenes } from './discoveryFixtures';
import { createDiscoveryIndex } from './discoveryIndex';
import { DiscoveryInputError } from './errors';
import { buildListeningGraph } from './listeningGraph';
import { buildPlaylist } from './playlist';
import type { ListeningEventInput, ListeningGraphV1, PlaylistResult } from './types';

afterEach(() => {
  vi.restoreAllMocks();
});

function scenesGraph(): ListeningGraphV1 {
  return buildListeningGraph(threeScenes(), { analysisTimeZone: ZONE }).graph;
}

function transitionCount(graph: ListeningGraphV1, from: string, to: string): number {
  const a = graph.artists.findIndex(artist => artist.key === from);
  const b = graph.artists.findIndex(artist => artist.key === to);
  return graph.transitions.find(edge => edge[0] === a && edge[1] === b)?.[2] ?? 0;
}

function names(result: PlaylistResult): string[] {
  return result.steps.map(step => step.key);
}

describe('buildPlaylist', () => {
  it('walks the archive transitions and cites each one', () => {
    const graph = scenesGraph();
    const result = buildPlaylist(graph, { start: 'Neon Orchard', length: 4 });

    expect(result).toMatchObject({ schema: 'nova-discovery-playlist-v1', status: 'ok', requestedLength: 4 });
    expect(names(result).slice().sort()).toEqual([...SCENES.synthwave].sort());
    expect(result.steps[0]).toMatchObject({ position: 1, key: 'Neon Orchard', link: { kind: 'start', contract: 'Derived', evidence: { plays: 21 } } });
    for (let position = 1; position < result.steps.length; position += 1) {
      const step = result.steps[position];
      const previous = result.steps[position - 1];
      expect(step.position).toBe(position + 1);
      expect(step.link.kind).toBe('transition');
      expect(step.link.contract).toBe('Derived');
      if (step.link.kind === 'transition') {
        expect(step.link.evidence.fromArtistKey).toBe(previous.key);
        expect(step.link.evidence.count).toBe(transitionCount(graph, previous.key, step.key));
        expect(step.link.evidence.count).toBeGreaterThan(0);
      }
    }
  });

  it('never repeats an artist and marks a change of scene as an inferred jump', () => {
    const graph = scenesGraph();
    const result = buildPlaylist(graph, { start: 'Neon Orchard', length: 12 });
    expect(result.status).toBe('ok');
    expect(new Set(names(result)).size).toBe(12);

    const jumps = result.steps.filter(step => step.link.kind === 'jump');
    expect(jumps.length).toBeGreaterThanOrEqual(1);
    for (const jump of jumps) {
      expect(jump.link.contract).toBe('Inferred');
      if (jump.link.kind === 'jump') {
        expect(jump.link.evidence.relevance).toBeGreaterThanOrEqual(0);
        expect(jump.link.evidence.relevance).toBeLessThanOrEqual(1);
      }
    }
    // Scenes stay together: the walk only changes scene when one is used up.
    const scenes = names(result).map(name => sceneOf(name));
    const changes = scenes.filter((scene, position) => position > 0 && scene !== scenes[position - 1]).length;
    expect(changes).toBe(2);
  });

  it('stops honestly when the constraints leave nobody to play', () => {
    const graph = scenesGraph();
    const result = buildPlaylist(graph, { start: 'Neon Orchard', length: 40 });
    expect(result.status).toBe('partial');
    expect(result.requestedLength).toBe(40);
    expect(result.steps).toHaveLength(graph.artists.length);
  });

  it('lets an artist return after the configured gap', () => {
    const events = [
      ...session('2024-01-01T10:00:00Z', ['A', 'B', 'C', 'A', 'B', 'C', 'A', 'B', 'C']),
      ...session('2024-01-02T10:00:00Z', ['A', 'B', 'C', 'A', 'B', 'C']),
    ];
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    const result = buildPlaylist(graph, { start: 'A', length: 7, minArtistGap: 2 });
    expect(names(result)).toEqual(['A', 'B', 'C', 'A', 'B', 'C', 'A']);
    expect(result.status).toBe('ok');
  });

  it('cuts a run of artists that share the same leading tag', () => {
    const events: ListeningEventInput[] = [];
    for (let day = 1; day <= 6; day += 1) {
      events.push(...session(`2024-01-0${day}T10:00:00Z`, ['Gaze A', 'Gaze B', 'Gaze C', 'Gaze D']));
    }
    for (let day = 1; day <= 2; day += 1) events.push(...session(`2024-02-0${day}T10:00:00Z`, ['Gaze B', 'Synth E', 'Synth F']));
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    const tags = new Map<string, string[]>([
      ['Gaze A', ['blackgaze']],
      ['Gaze B', ['blackgaze']],
      ['Gaze C', ['blackgaze', 'metal']],
      ['Gaze D', ['blackgaze']],
      ['Synth E', ['synthwave']],
      ['Synth F', ['synthwave']],
    ]);

    const free = buildPlaylist(graph, { start: 'Gaze A', length: 4 });
    expect(names(free)).toEqual(['Gaze A', 'Gaze B', 'Gaze C', 'Gaze D']);

    const constrained = buildPlaylist(graph, { start: 'Gaze A', length: 6, tagsByArtist: tags, maxSameTagRun: 2 });
    expect(names(constrained).slice(0, 3)).toEqual(['Gaze A', 'Gaze B', 'Synth E']);
    const lead = names(constrained).map(name => (tags.get(name) ?? ['none'])[0]);
    for (let position = 2; position < lead.length; position += 1) {
      expect(lead[position] === lead[position - 1] && lead[position] === lead[position - 2]).toBe(false);
    }
    expect(constrained.status).toBe('ok');
  });

  it('hands out real tracks, most played first, and null when none is left', () => {
    const events = [
      ...session('2024-01-01T10:00:00Z', ['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B']),
      ...session('2024-01-02T10:00:00Z', ['A', 'B', 'A', 'B']),
    ];
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    const result = buildPlaylist(graph, { start: 'A', length: 9, minArtistGap: 1 });
    const tracksOfA = result.steps.filter(step => step.key === 'A').map(step => step.track?.title ?? null);
    const known = graph.tracks.filter(track => graph.artists[track.artistIdx].key === 'A');
    expect(tracksOfA.slice(0, known.length)).toEqual(known.map(track => track.title));
    expect(tracksOfA[known.length]).toBeNull();
    expect(result.steps[0].track).toEqual({ title: known[0].title, plays: known[0].plays, lastPlayed: known[0].lastPlayed });

    const noTracks = buildListeningGraph(events, { analysisTimeZone: 'UTC', maxTracks: 0 }).graph;
    expect(buildPlaylist(noTracks, { start: 'A', length: 2 }).steps.every(step => step.track === null)).toBe(true);
  });

  it('falls back to a co-listening neighbour when no transition is left', () => {
    const events: ListeningEventInput[] = [];
    for (let day = 1; day <= 4; day += 1) events.push(...session(`2024-01-0${day}T10:00:00Z`, ['A', 'B', 'C']));
    for (let day = 5; day <= 9; day += 1) events.push(...session(`2024-01-0${day}T10:00:00Z`, ['X', 'Y']));
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    // C has no outgoing transition; A is its strongest unused neighbour.
    const result = buildPlaylist(graph, { start: 'B', length: 3 });
    expect(names(result)).toEqual(['B', 'C', 'A']);
    expect(result.steps[2].link).toEqual({
      kind: 'co-listened',
      contract: 'Derived',
      evidence: { fromArtistKey: 'C', fromArtist: 'C', sessionsTogether: 4, ppmi: expect.any(Number) },
    });
  });

  it('is deterministic, and a variant gives another stable walk', () => {
    const events: ListeningEventInput[] = [];
    for (let day = 1; day <= 9; day += 1) {
      const order = ['Hub', `Spoke ${day % 3}`, 'Hub', `Spoke ${(day + 1) % 3}`, 'Hub', `Spoke ${(day + 2) % 3}`];
      events.push(...session(`2024-03-0${day}T10:00:00Z`, order));
    }
    const { graph } = buildListeningGraph(events, { analysisTimeZone: 'UTC' });
    const index = createDiscoveryIndex(graph);
    const canonical = buildPlaylist(index, { start: 'Hub', length: 4 });
    expect(buildPlaylist(index, { start: 'Hub', length: 4 })).toEqual(canonical);
    expect(buildPlaylist(graph, { start: 'Hub', length: 4, variant: 0 })).toEqual(canonical);

    const walks = new Set<string>();
    for (let variant = 0; variant <= 12; variant += 1) {
      const walk = buildPlaylist(index, { start: 'Hub', length: 4, variant });
      expect(buildPlaylist(index, { start: 'Hub', length: 4, variant })).toEqual(walk);
      expect(new Set(names(walk)).size).toBe(4);
      walks.add(names(walk).join('>'));
    }
    expect(walks.size).toBeGreaterThan(1);
  });

  it('never reads the clock or a random source', () => {
    const graph = scenesGraph();
    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random is not allowed in the engine');
    });
    vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('Date.now is not allowed in the engine');
    });
    expect(() => buildPlaylist(graph, { start: 'Ash Meridian', length: 10, variant: 3 })).not.toThrow();
  });

  it('is unavailable for an unknown start or an empty graph', () => {
    expect(buildPlaylist(scenesGraph(), { start: 'Nobody Known' })).toMatchObject({
      status: 'unavailable',
      unavailableReason: 'start-not-in-graph',
      steps: [],
    });
    const empty = buildListeningGraph([], { analysisTimeZone: 'UTC' }).graph;
    expect(buildPlaylist(empty, { start: 'Anyone' })).toMatchObject({ status: 'unavailable', unavailableReason: 'empty-graph' });
  });

  it('rejects malformed options with a stable code', () => {
    const graph = scenesGraph();
    const codeOf = (run: () => unknown): string => {
      try {
        run();
      } catch (error) {
        return error instanceof DiscoveryInputError ? error.code : 'other';
      }
      return 'no-error';
    };
    expect(codeOf(() => buildPlaylist(graph, { start: 'Ash Meridian', length: 0 }))).toBe('invalid-option');
    expect(codeOf(() => buildPlaylist(graph, { start: 'Ash Meridian', length: 500 }))).toBe('invalid-option');
    expect(codeOf(() => buildPlaylist(graph, { start: 'Ash Meridian', variant: -1 }))).toBe('invalid-option');
    expect(codeOf(() => buildPlaylist(graph, { start: 'Ash Meridian', minArtistGap: 0.5 }))).toBe('invalid-option');
    expect(codeOf(() => buildPlaylist(graph, null as never))).toBe('invalid-option');
    expect(buildPlaylist(graph, { start: 42 as never }).unavailableReason).toBe('start-not-in-graph');
  });
});
