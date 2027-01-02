import type { EraSource, EraYear } from './eraYears';

/** One dated or counted reason why an artist belongs to a year. */
export type CastProof =
  | { kind: 'lead' }
  /** The year's top song carries no artist in the archive; the name comes from an exact, unambiguous title match. */
  | { kind: 'song'; title: string }
  | { kind: 'repeat'; title: string; count: number; date: string }
  | { kind: 'marathon'; minutes: number; songs: number; date: string }
  | { kind: 'arrival'; date: string };

export interface CastMember {
  name: string;
  /** Strongest first. Never empty. */
  proofs: CastProof[];
  /** Plays across the whole archive when the artist is in its top list. Never a yearly figure. */
  archivePlays: number | null;
}

const keyOf = (value: string) => value.normalize('NFC').trim().toLowerCase();

/** Artist of a year's top song, only when the archive leaves no doubt. */
export function artistOfTopSong(data: EraSource, year: EraYear): string | null {
  const title = keyOf(year.era.top_track ?? '');
  if (!title) return null;
  const names = new Map<string, string>();
  for (const row of data.top_tracks ?? []) if (keyOf(row.title) === title) names.set(keyOf(row.artist), row.artist);
  for (const row of data.obsessions ?? []) if (keyOf(row.track) === title) names.set(keyOf(row.artist), row.artist);
  const lead = keyOf(year.era.top_artist ?? '');
  if (names.has(lead)) return names.get(lead) ?? null;
  return names.size === 1 ? [...names.values()][0] : null;
}

/**
 * The people of a year: whoever led it, whoever sang its song, and whoever
 * filled its longest nights or its most repeated days. Returns fewer than
 * `limit` when the archive proves fewer.
 */
export function castOf(data: EraSource, year: EraYear, limit = 3, hasPortrait: (name: string) => boolean = () => false): CastMember[] {
  const totals = new Map((data.top_artists ?? []).map(artist => [keyOf(artist.name), artist.plays]));
  const people = new Map<string, { name: string; weight: number; proofs: Array<{ weight: number; proof: CastProof }> }>();
  const add = (name: string | null | undefined, weight: number, proof: CastProof) => {
    const clean = name?.trim();
    if (!clean) return;
    const key = keyOf(clean);
    const person = people.get(key) ?? { name: clean, weight: 0, proofs: [] };
    person.weight += weight;
    person.proofs.push({ weight, proof });
    people.set(key, person);
  };

  add(year.era.top_artist, 1000, { kind: 'lead' });
  const singer = artistOfTopSong(data, year);
  if (singer) add(singer, 500, { kind: 'song', title: year.era.top_track });
  const inYear = (day: string) => Number(day.slice(0, 4)) === year.year;
  for (const row of data.obsessions ?? []) {
    if (inYear(row.date)) add(row.artist, row.count / 20, { kind: 'repeat', title: row.track, count: row.count, date: row.date.slice(0, 10) });
  }
  for (const row of data.sessions ?? []) {
    if (inYear(row.start)) add(row.top_artist, row.duration_min / 600, { kind: 'marathon', minutes: row.duration_min, songs: row.tracks_count, date: row.start.slice(0, 10) });
  }
  // Newcomers only fill a place nobody else has earned.
  for (const row of data.artist_first_listens ?? []) {
    if (inYear(row.first_date)) add(row.name, Math.min(0.2, row.plays / 5000), { kind: 'arrival', date: row.first_date.slice(0, 10) });
  }

  return [...people.entries()]
    .map(([key, person]) => ({ key, ...person, weight: person.weight + (hasPortrait(person.name) ? 0.35 : 0) }))
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name, 'en'))
    .slice(0, limit)
    .map(person => {
      // One line per kind of proof: the longest night, the most repeated day.
      const kinds = new Set<CastProof['kind']>();
      const proofs = person.proofs
        .sort((a, b) => b.weight - a.weight)
        .map(item => item.proof)
        .filter(proof => !kinds.has(proof.kind) && Boolean(kinds.add(proof.kind)));
      return { name: person.name, proofs, archivePlays: totals.get(person.key) ?? null };
    });
}
