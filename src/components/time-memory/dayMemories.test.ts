import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import { obsessionsOnThisDay } from '../../utils/onThisDay';
import { calendarDistance, nearestLoops, sessionsOnThisDay, strongestMemory } from './dayMemories';

// The suite replaces the compiled archive with a fixture, so read the real file.
const archive = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/music_dna_compiled.json'), 'utf8'),
) as MusicDnaData;

describe('calendarDistance', () => {
  it('takes the short way round the new year', () => {
    expect(calendarDistance({ month: 12, day: 31 }, { month: 1, day: 1 })).toBe(1);
    expect(calendarDistance({ month: 1, day: 2 }, { month: 12, day: 30 })).toBe(-3);
    expect(calendarDistance({ month: 2, day: 28 }, { month: 3, day: 1 })).toBe(2);
  });
});

describe('nearestLoops', () => {
  it('offers one loop per date, the strongest, and never the chosen day', () => {
    const nearest = nearestLoops(archive.obsessions, { month: 1, day: 2 });
    expect(nearest[0]).toMatchObject({
      daysAway: 1, year: 2017, loop: { track: 'Under Control (feat. Tommy Reeve)', count: 17 },
    });
    expect(new Set(nearest.map(({ calendarDay }) => `${calendarDay.month}-${calendarDay.day}`)).size)
      .toBe(nearest.length);

    const onTheDay = nearestLoops(archive.obsessions, { month: 1, day: 3 });
    expect(onTheDay.every(({ daysAway }) => daysAway !== 0)).toBe(true);
  });

  it('stays empty for an archive without loops', () => {
    expect(nearestLoops(undefined, { month: 1, day: 2 })).toEqual([]);
  });
});

describe('strongestMemory', () => {
  const memoryOf = (month: number, day: number, year?: { year: number; plays: number }) => strongestMemory(
    archive,
    obsessionsOnThisDay(archive.obsessions, { month, day }),
    sessionsOnThisDay(archive.sessions, { month, day }),
    year,
  );

  it('prefers a loop of the date', () => {
    expect(memoryOf(7, 26)).toMatchObject({
      kind: 'loop', artist: 'Too Close To Touch', title: 'F.I.N.E.', year: 2021, amount: 31,
    });
  });

  it('falls back to a long session', () => {
    expect(memoryOf(12, 31)).toMatchObject({ kind: 'session', artist: 'Matisyahu', year: 2016 });
  });

  it('names the artist of the year only when a year had plays that day', () => {
    const era = archive.yearly_eras[0];
    expect(memoryOf(1, 2, { year: era.year, plays: 9 })).toMatchObject({
      kind: 'year', artist: era.top_artist, amount: 9,
    });
    expect(memoryOf(1, 2)).toBeNull();
  });
});
