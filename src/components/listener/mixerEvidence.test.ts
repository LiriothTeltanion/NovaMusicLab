import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import mock from '../../data/music_dna_mock.json';
import { buildArchetypes, buildPersonalityMatrix } from '../../utils/identityEngine';
import { artistsOfArchetype, proveSignal, SIGNAL_KEYS, strongestSignal, VARIETY } from './mixerEvidence';

const artists = (mock as unknown as MusicDnaData).top_artists;
const plays = artists.reduce((sum, artist) => sum + artist.plays, 0);

describe('mixer evidence', () => {
  it('lists artists whose counted plays add up to the published score', () => {
    const matrix = buildPersonalityMatrix(artists, 'en');
    for (const key of SIGNAL_KEYS.filter(signal => signal !== VARIETY)) {
      const counted = proveSignal(artists, key).reduce((sum, row) => sum + row.counted, 0);
      expect(Math.abs((counted / plays) * 100 - matrix[key].score)).toBeLessThanOrEqual(1);
    }
  });

  it('gives shares that add up to one and come strongest first', () => {
    const proven = SIGNAL_KEYS.map(key => proveSignal(artists, key)).filter(rows => rows.length > 0);
    expect(proven.length).toBeGreaterThan(0);
    for (const rows of proven) {
      expect(rows.reduce((sum, row) => sum + row.share, 0)).toBeCloseTo(1, 6);
      expect(rows.map(row => row.counted)).toEqual(rows.map(row => row.counted).sort((a, b) => b - a));
    }
  });

  it('never names a band for variety and never calls an empty archive strong', () => {
    expect(proveSignal(artists, VARIETY)).toEqual([]);
    expect(strongestSignal(buildPersonalityMatrix([], 'en'))).toBeNull();
  });

  it('finds artists for every archetype shown', () => {
    for (const archetype of buildArchetypes(artists, 'en')) {
      expect(artistsOfArchetype(artists, archetype.name).length).toBeGreaterThan(0);
    }
  });
});
