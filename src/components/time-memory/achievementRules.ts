import type { MusicDnaData } from '../../types';
import { nameKey } from './roomFacts';

export const TIERS = ['legendary', 'platinum', 'gold', 'silver', 'bronze'] as const;
export type Tier = typeof TIERS[number];

export const TIER_POINTS: Record<Tier, number> = {
  legendary: 500,
  platinum: 300,
  gold: 200,
  silver: 100,
  bronze: 50,
};

export type AchievementId =
  | 'scrobble_master' | 'time_lord' | 'explorer' | 'diverse' | 'streak_king' | 'night_owl'
  | 'marathon_runner' | 'peak_year' | 'loyal_fan' | 'consistency' | 'global_citizen' | 'decade_master';

/** Where silver, gold, platinum and legendary begin. Below silver it is bronze. */
const THRESHOLDS: Record<AchievementId, readonly [number, number, number, number]> = {
  scrobble_master: [1_000, 10_000, 25_000, 50_000],
  time_lord: [50, 500, 2_500, 10_000],
  explorer: [100, 1_000, 10_000, 25_000],
  diverse: [500, 5_000, 25_000, 60_000],
  streak_king: [7, 30, 60, 365],
  night_owl: [10, 20, 30, 50],
  marathon_runner: [120, 480, 1_440, 2_880],
  peak_year: [1_000, 3_000, 6_000, 10_000],
  loyal_fan: [100, 500, 5_000, 10_000],
  consistency: [365, 3_000, 5_000, 7_300],
  global_citizen: [10, 50, 100, 150],
  decade_master: [3, 5, 7, 10],
};

/**
 * The metal follows from the archive, so an imported one earns its own. The
 * steps are a rule of the game, not a measure of how good anyone listens.
 */
export function tierFor(id: AchievementId, amount: number): Tier {
  const passed = THRESHOLDS[id].filter(step => amount >= step).length;
  return (['bronze', 'silver', 'gold', 'platinum', 'legendary'] as const)[passed];
}

export function nextStep(id: AchievementId, amount: number): { tier: Tier; at: number } | null {
  const steps = THRESHOLDS[id];
  const index = steps.findIndex(step => amount < step);
  return index === -1
    ? null
    : { tier: (['silver', 'gold', 'platinum', 'legendary'] as const)[index], at: steps[index] };
}

export type ProfileChannel =
  | 'volume' | 'diversity' | 'consistency' | 'exploration' | 'dedication' | 'nostalgia';

export interface ChannelLevel {
  id: ProfileChannel;
  value: number;
  /** End of the scale, so a fader never pretends to be a grade. */
  max: number;
}

const DAY_MS = 86_400_000;

function observedDays(data: MusicDnaData): number | null {
  const from = Date.parse(data.snapshot_freshness?.observedFrom ?? '');
  const through = Date.parse(data.snapshot_freshness?.observedThrough ?? '');
  return Number.isNaN(from) || Number.isNaN(through) || through < from
    ? null
    : Math.round((through - from) / DAY_MS) + 1;
}

/** Whole years between the first and the last observed day. */
export function yearsObserved(data: MusicDnaData): number {
  const days = observedDays(data);
  if (days !== null) return Math.floor(days / 365.25);
  const years = data.yearly_eras.map(era => era.year);
  return years.length === 0 ? 0 : Math.max(...years) - Math.min(...years) + 1;
}

/**
 * Six readings of how this archive listens. Every one is a count or a share
 * that can be checked; a reading the archive cannot support is left out.
 */
export function listeningProfile(data: MusicDnaData): ChannelLevel[] {
  const { total_plays: plays, active_days: active, unique_tracks: tracks } = data.core_metrics;
  if (plays <= 0) return [];
  const levels: ChannelLevel[] = [];
  const days = observedDays(data);

  if (active > 0) levels.push({ id: 'volume', value: plays / active, max: 100 });

  const eraPlays = data.yearly_eras.reduce((sum, era) => sum + era.plays, 0);
  if (eraPlays > 0) {
    const weighted = data.yearly_eras.reduce((sum, era) => sum + era.diversity_index * era.plays, 0);
    levels.push({ id: 'diversity', value: weighted / eraPlays, max: 100 });
  }
  if (days) levels.push({ id: 'consistency', value: Math.min(100, (active / days) * 100), max: 100 });
  levels.push({ id: 'exploration', value: (tracks / plays) * 100, max: 100 });

  const topTen = data.top_artists.slice(0, 10);
  if (topTen.length === 10) {
    levels.push({
      id: 'dedication',
      value: (topTen.reduce((sum, artist) => sum + artist.plays, 0) / plays) * 100,
      max: 100,
    });
    const names = new Set(topTen.map(artist => nameKey(artist.name)));
    const past = [...data.yearly_eras].sort((a, b) => b.year - a.year).slice(2);
    if (past.length > 0) {
      levels.push({
        id: 'nostalgia',
        value: past.filter(era => names.has(nameKey(era.top_artist))).length,
        max: past.length,
      });
    }
  }
  return levels;
}
