/**
 * The one sentence the archive can prove about an artist or about the sky.
 * Every rule reads counts that exist in the active archive; when none applies
 * the room keeps a plain title instead of filling the gap.
 */
import { galaxyKey, type GalaxyArchive } from '../../engines/emotionalGalaxy';
import type { MusicDnaData } from '../../types';

export type ArtistFinding =
  | { kind: 'record'; title: string; share: number }
  | { kind: 'years'; years: number[] }
  | { kind: 'song'; title: string; share: number }
  | { kind: 'day'; title: string; count: number; date: string }
  | { kind: 'share'; every: number };

type FindingSource = Pick<MusicDnaData, 'top_albums' | 'top_tracks' | 'yearly_eras' | 'obsessions' | 'core_metrics'>;

/** Facts about one artist, strongest first. */
export function artistFindings(data: FindingSource, name: string, plays: number): ArtistFinding[] {
  const key = galaxyKey(name);
  const mine = <T extends { artist: string }>(items: readonly T[] | undefined) =>
    (items ?? []).filter(item => item && typeof item.artist === 'string' && galaxyKey(item.artist) === key);
  const out: ArtistFinding[] = [];
  if (!(plays > 0)) return out;

  const record = mine(data.top_albums).sort((a, b) => b.plays - a.plays)[0];
  // More plays than the artist itself has would mean two counts that do not match.
  if (record?.title && record.plays <= plays && record.plays / plays >= 0.35) {
    out.push({ kind: 'record', title: record.title, share: record.plays / plays });
  }
  const years = (data.yearly_eras ?? [])
    .filter(era => typeof era.top_artist === 'string' && galaxyKey(era.top_artist) === key)
    .map(era => era.year)
    .sort((a, b) => a - b);
  if (years.length > 0) out.push({ kind: 'years', years });

  const song = mine(data.top_tracks).sort((a, b) => b.plays - a.plays)[0];
  if (song?.title && song.plays <= plays && song.plays / plays >= 0.15) {
    out.push({ kind: 'song', title: song.title, share: song.plays / plays });
  }
  const day = mine(data.obsessions).sort((a, b) => b.count - a.count)[0];
  if (day?.track && day.count >= 8 && Number.isFinite(Date.parse(day.date))) {
    out.push({ kind: 'day', title: day.track, count: day.count, date: day.date });
  }
  const total = data.core_metrics?.total_plays ?? 0;
  if (total > plays) out.push({ kind: 'share', every: Math.round(total / plays) });
  return out;
}

export type SkyFinding =
  | { kind: 'empty' }
  | { kind: 'lone'; name: string }
  | { kind: 'single'; moodKey: string }
  | { kind: 'half'; moodKey: string; share: number }
  | { kind: 'pair'; moodKeys: [string, string]; share: number }
  | { kind: 'largest'; moodKey: string; share: number };

/** Who owns the sky: one constellation, two of them, or nobody in particular. */
export function skyFinding(archive: GalaxyArchive): SkyFinding {
  const { families, stars } = archive;
  if (stars.length === 0) return { kind: 'empty' };
  if (stars.length === 1) return { kind: 'lone', name: stars[0].name };
  if (families.length === 1) return { kind: 'single', moodKey: families[0].moodKey };
  const total = families.reduce((sum, family) => sum + family.plays, 0);
  const [first, second] = families;
  if (first.plays / total >= 0.5) return { kind: 'half', moodKey: first.moodKey, share: first.plays / total };
  const pair = (first.plays + second.plays) / total;
  if (pair >= 0.5 && families.length > 2) return { kind: 'pair', moodKeys: [first.moodKey, second.moodKey], share: pair };
  return { kind: 'largest', moodKey: first.moodKey, share: first.plays / total };
}
