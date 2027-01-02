import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import { listeningProfile, nextStep, tierFor, yearsObserved } from './achievementRules';
import { buildAchievements } from './achievements';

const archive = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/music_dna_compiled.json'), 'utf8'),
) as MusicDnaData;
const disc = (id: string, data = archive) => buildAchievements(data, 'en').find(entry => entry.id === id);

describe('tiers', () => {
  it('follow the archive and say where the next metal starts', () => {
    expect(tierFor('scrobble_master', 999)).toBe('bronze');
    expect(tierFor('scrobble_master', 50_000)).toBe('legendary');
    expect(nextStep('consistency', 2_938)).toEqual({ tier: 'gold', at: 3_000 });
    expect(nextStep('scrobble_master', 82_661)).toBeNull();
  });

  it('keep the metals that the published exhibition already had', () => {
    expect(Object.fromEntries(buildAchievements(archive, 'en').map(({ id, tier }) => [id, tier]))).toEqual({
      scrobble_master: 'legendary',
      peak_year: 'legendary',
      decade_master: 'legendary',
      time_lord: 'platinum',
      streak_king: 'platinum',
      loyal_fan: 'gold',
      explorer: 'gold',
      diverse: 'gold',
      marathon_runner: 'gold',
      consistency: 'silver',
      night_owl: 'silver',
      global_citizen: 'silver',
    });
  });
});

describe('buildAchievements', () => {
  it('names who earned each disc for a reason the archive holds', () => {
    expect(disc('peak_year')).toMatchObject({ value: '2021', earner: { artist: 'Slaves' } });
    expect(disc('marathon_runner')?.earner?.artist).toBe('nothing,nowhere.');
    expect(disc('streak_king')?.reason).toContain('led 2018, the year of the streak');
    expect(disc('night_owl')?.earner).toBeNull();
  });

  it('counts the countries artists come from, not the places of listening', () => {
    expect(disc('global_citizen')).toMatchObject({
      value: String(archive.artist_origin_countries!.length),
      unit: 'countries of origin of your artists',
    });
  });

  it('gives a short archive only what it can back', () => {
    const short: MusicDnaData = {
      ...archive,
      core_metrics: { ...archive.core_metrics, total_plays: 300, listening_hours: 0 },
      yearly_eras: archive.yearly_eras.slice(0, 2),
      snapshot_freshness: {
        ...archive.snapshot_freshness!, observedFrom: '2025-01-01', observedThrough: '2026-06-30',
      },
    };
    expect(yearsObserved(short)).toBe(1);
    expect(disc('decade_master', short)).toBeUndefined();
    expect(disc('time_lord', short)).toBeUndefined();
    expect(disc('scrobble_master', short)?.tier).toBe('bronze');
  });
});

describe('listeningProfile', () => {
  it('reads six channels from the published archive', () => {
    const levels = Object.fromEntries(listeningProfile(archive).map(level => [level.id, level]));
    const { total_plays: plays, active_days: days } = archive.core_metrics;
    expect(levels.volume.value).toBeCloseTo(plays / days, 5);
    expect(levels.consistency.value).toBeGreaterThan(60);
    expect(levels.consistency.value).toBeLessThan(80);
    expect(levels.nostalgia.max).toBe(archive.yearly_eras.length - 2);
    expect(Object.keys(levels)).toHaveLength(6);
  });

  it('leaves out a reading the archive cannot support', () => {
    const levels = listeningProfile({
      ...archive, snapshot_freshness: undefined, top_artists: archive.top_artists.slice(0, 3),
    });
    expect(levels.map(level => level.id)).toEqual(['volume', 'diversity', 'exploration']);
  });
});
