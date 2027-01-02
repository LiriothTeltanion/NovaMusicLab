import { describe, expect, it } from 'vitest';
import type { MusicDnaData, YearlyEra } from '../../types';
import {
  SPINE_PITCH,
  STACK_WIDTH,
  buildSpines,
  buildYearShelf,
  readEncore,
  readLeaderRecord,
  readLeadership,
  readYearSong,
  spinePaths,
  spineUnit,
  stackHeight,
} from './statsShelf';

const era = (year: number, plays: number, top_artist = '', top_track = ''): YearlyEra => ({
  year, plays, top_artist, top_track,
  unique_artists: 1, unique_tracks: 1, dominant_daypart: '', era_label: '', era_desc: '', diversity_index: 0,
});

const archive = (patch: Partial<MusicDnaData> = {}) => ({
  yearly_eras: [], top_albums: [], top_tracks: [], top_artists: [], obsessions: [],
  ...patch,
}) as unknown as MusicDnaData;

describe('spineUnit', () => {
  it('picks a round number that keeps the loudest year inside the shelf', () => {
    expect(spineUnit(12872)).toBe(250);
    expect(spineUnit(7275)).toBe(200);
    expect(spineUnit(300)).toBe(10);
  });

  it('never splits a play', () => {
    expect(spineUnit(40)).toBe(1);
    expect(spineUnit(120)).toBe(5);
    for (const loudest of [1, 53, 99, 131, 1040, 5200, 52001, 987654]) {
      const unit = spineUnit(loudest);
      expect(Number.isInteger(unit)).toBe(true);
      expect(Math.ceil(loudest / unit)).toBeLessThanOrEqual(52);
    }
  });

  it('answers something for an archive without plays', () => {
    expect(spineUnit(0)).toBe(1);
    expect(spineUnit(Number.NaN)).toBe(1);
  });
});

describe('buildSpines', () => {
  it('draws one spine per unit and a thinner one for the rest', () => {
    const spines = buildSpines(2021, 12872, 250);
    expect(spines).toHaveLength(52);
    expect(spines[0].y + SPINE_PITCH).toBeCloseTo(stackHeight(12872, 250));
    expect(spines.at(-1)?.y).toBeCloseTo(0);
    expect(spines.at(-1)!.height).toBeLessThan(spines[0].height);
  });

  it('keeps whole stacks whole', () => {
    expect(buildSpines(2020, 2500, 250)).toHaveLength(10);
    expect(buildSpines(2020, 0, 250)).toHaveLength(0);
  });

  it('stays inside its column and never prints two neighbours in one ink', () => {
    const spines = buildSpines(2018, 11061, 250);
    spines.forEach((spine, index) => {
      expect(spine.x).toBeGreaterThanOrEqual(0);
      expect(spine.x + spine.width).toBeLessThanOrEqual(STACK_WIDTH);
      if (index) expect(spine.ink).not.toBe(spines[index - 1].ink);
    });
    expect(buildSpines(2018, 11061, 250)).toEqual(spines);
  });

  it('writes every spine into the path of its ink', () => {
    const spines = buildSpines(2018, 11061, 250);
    const subpaths = spinePaths(spines).flatMap(path => path.d.match(/M/g) ?? []);
    expect(subpaths).toHaveLength(spines.length);
  });
});

describe('records and songs of a year', () => {
  const data = archive({
    top_albums: [{ artist: 'Slaves', title: 'To Better Days', plays: 594 }],
    top_tracks: [
      { artist: 'Santa Cruz', title: 'Breathe', plays: 99, genre: '' },
      { artist: 'Oliver Tree', title: 'Alien Boy', plays: 40, genre: '' },
    ],
  });

  it('prefers a record, then a song, then says there is none', () => {
    expect(readLeaderRecord(data, 'slaves ')).toMatchObject({ title: 'To Better Days', kind: 'album' });
    expect(readLeaderRecord(data, 'Oliver Tree')).toMatchObject({ title: 'Alien Boy', kind: 'track' });
    expect(readLeaderRecord(data, 'Nobody Here')).toBeNull();
    expect(readLeaderRecord(data, '')).toBeNull();
  });

  it('credits the song to its own artist, not to the leader of the year', () => {
    expect(readYearSong(data, era(2018, 10, 'Hayehudim', 'Breathe'))).toEqual({ title: 'Breathe', artist: 'Santa Cruz' });
    expect(readYearSong(data, era(2015, 10, 'Carpenter Brut', 'Le Perv'))).toEqual({ title: 'Le Perv', artist: null });
    expect(readYearSong(data, era(2015, 10, 'Carpenter Brut', ''))).toBeNull();
  });
});

describe('readEncore', () => {
  const track = (title: string, plays: number) => ({ artist: 'Somebody', title, plays, genre: '' });

  it('finds the song with the most plays in whatever order the list comes', () => {
    expect(readEncore({ top_tracks: [track('Twice', 2), track('Often', 9)] })?.title).toBe('Often');
  });

  it('has none when nothing played more than once', () => {
    expect(readEncore({ top_tracks: [track('Once', 1)] })).toBeNull();
    expect(readEncore({ top_tracks: [] })).toBeNull();
  });
});

describe('buildYearShelf', () => {
  it('orders the years, finds both ends and keeps heights proportional', () => {
    const shelf = buildYearShelf(archive({
      yearly_eras: [era(2022, 500, 'B'), era(2020, 1000, 'A'), era(2021, 250, 'A')],
    }), 2022);
    expect(shelf.years.map(item => item.year)).toEqual([2020, 2021, 2022]);
    expect(shelf.loudest?.year).toBe(2020);
    expect(shelf.quietest?.year).toBe(2021);
    expect(shelf.years[1].height / shelf.years[0].height).toBeCloseTo(0.25);
    expect(shelf.years.map(item => item.toDate)).toEqual([false, false, true]);
  });

  it('never calls an unfinished year the quietest', () => {
    const shelf = buildYearShelf(archive({
      yearly_eras: [era(2020, 1000, 'A'), era(2021, 900, 'A'), era(2022, 5, 'B')],
    }), 2022);
    expect(shelf.quietest?.year).toBe(2021);
  });

  it('survives an empty archive and a single year', () => {
    expect(buildYearShelf(archive())).toMatchObject({ years: [], loudest: null, quietest: null, height: 0 });
    const single = buildYearShelf(archive({ yearly_eras: [era(2024, 12, 'A')] }));
    expect(single.loudest?.year).toBe(2024);
    expect(single.quietest).toBeNull();
  });

  it('lists who led the most years first and skips unnamed years', () => {
    const shelf = buildYearShelf(archive({
      yearly_eras: [era(2020, 10, 'A'), era(2021, 10, 'B'), era(2022, 10, 'b'), era(2023, 10, '')],
    }));
    expect(readLeadership(shelf.years)).toEqual([
      { name: 'B', years: [2021, 2022] },
      { name: 'A', years: [2020] },
    ]);
  });
});
