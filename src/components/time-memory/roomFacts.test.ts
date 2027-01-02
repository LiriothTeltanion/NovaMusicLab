import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import {
  artistCard,
  artistFacts,
  artistSleeve,
  eraAnthem,
  loudestMonth,
  monthsOfYear,
  songCredit,
} from './roomFacts';

// The suite replaces the published archive with a small fixture. These checks
// are about the real one, so it is read from disk.
const readJson = (path: string) => JSON.parse(fs.readFileSync(path, 'utf8'));
const archive = readJson('src/data/music_dna_compiled.json') as MusicDnaData;
const era = (year: number) => archive.yearly_eras.find(item => item.year === year)!;

describe('song of the year', () => {
  it('credits the song to whoever recorded it, not to the artist of the year', () => {
    expect(eraAnthem(archive, era(2017))).toEqual({
      title: 'Vampires', artist: 'The Midnight', plays: 200,
    });
    expect(eraAnthem(archive, era(2018)).artist).toBe('Santa Cruz');
    expect(eraAnthem(archive, era(2020)).artist).toBe('Emarosa');
    expect(eraAnthem(archive, era(2023)).artist).toBe('Magnolia Park');
    expect(eraAnthem(archive, era(2024)).artist).toBe('Drake');
    expect(eraAnthem(archive, era(2026)).artist).toBe('Bad Omens');
  });

  it('prefers the artist of the year when two bands share a title', () => {
    expect(eraAnthem(archive, era(2021)).artist).toBe('Slaves');
  });

  it('does not choose between two bands when nothing points at one of them', () => {
    expect(songCredit(archive, 'Prayers')).toEqual({ title: 'Prayers', artist: null, plays: null });
  });

  it('admits when the archive does not say who recorded it', () => {
    expect(eraAnthem(archive, era(2015))).toEqual({
      title: 'Le Perv', artist: null, plays: null,
    });
  });
});

describe('facts about an artist', () => {
  it('reads position, share, years and records from the archive', () => {
    const facts = artistFacts(archive, 'bilmuri');
    expect(facts.name).toBe('Bilmuri');
    expect(facts.rank).toBe(3);
    expect(facts.yearsLed).toEqual([2024, 2025]);
    expect(facts.oneIn).toBe(Math.round(archive.core_metrics.total_plays / facts.plays!));
    expect(facts.records[0].plays).toBeGreaterThanOrEqual(facts.records.at(-1)!.plays);
  });

  it('leaves every gap empty for someone outside the ranking', () => {
    expect(artistFacts(archive, 'Nobody At All')).toMatchObject({
      rank: null, plays: null, oneIn: null, genre: null, country: null,
      yearsLed: [], records: [], songs: [], card: null,
    });
  });

  it.each(['constructor', 'toString', '__proto__'])('has no card for an artist called %s', name => {
    expect(artistCard(name)).toBeNull();
    expect(artistFacts(archive, name)).toMatchObject({ rank: null, genre: null });
  });

  it('finds the card of a name that the manifest writes without punctuation', () => {
    expect(artistCard('H.E.A.T')?.begin).toBe(2007);
    expect(artistCard('nothing,nowhere.')).toMatchObject({ kind: 'person' });
  });
});

describe('months of a year', () => {
  it('separates a month without data from a silent one', () => {
    const months = monthsOfYear(archive, 2015);
    expect(months).toHaveLength(12);
    expect(months.slice(0, 2)).toEqual([null, null]);
    expect(months[2]).toBeGreaterThan(0);
  });

  it('finds the loudest month and nothing in an empty year', () => {
    expect(loudestMonth([null, 4, 9, 2])).toBe(2);
    expect(loudestMonth([null, 0])).toBeNull();
    expect(loudestMonth(monthsOfYear(archive, 1999))).toBeNull();
  });
});

describe('artistSleeve', () => {
  it('prefers the record that was played most', () => {
    const played = archive.top_albums[0];
    expect(artistSleeve(artistFacts(archive, played.artist))).toMatchObject({ basis: 'most-played', kind: 'album' });
  });

  it('takes the album closest to the year when none was ranked', () => {
    const facts = { ...artistFacts(archive, 'Oliver Tree'), records: [] };
    expect(artistSleeve(facts, 2023)).toMatchObject({ title: 'Alone in a Crowd', basis: 'discography' });
    expect(artistSleeve(facts, 2015)).toMatchObject({ title: 'Ugly Is Beautiful' });
  });

  it('falls back to the name, and says so', () => {
    expect(artistSleeve(artistFacts(archive, 'Nobody We Know'))).toEqual({
      title: 'Nobody We Know', kind: 'album', basis: 'none',
    });
  });
});
