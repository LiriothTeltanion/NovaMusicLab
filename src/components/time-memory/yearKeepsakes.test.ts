import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import { contactSheet, loopsOfYear, yearStory } from './yearKeepsakes';

const archive = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src/data/music_dna_compiled.json'), 'utf8'),
) as MusicDnaData;
const era = (year: number) => archive.yearly_eras.find(entry => entry.year === year)!;

describe('yearStory', () => {
  it('only compares years that the archive saw whole', () => {
    expect(yearStory(archive, era(2021))).toEqual({ kind: 'loudest' });
    expect(yearStory(archive, era(2015))).toEqual({ kind: 'first' });
    expect(yearStory(archive, era(2016))).toEqual({ kind: 'after-partial', previous: 2015 });
    expect(yearStory(archive, era(2026))).toMatchObject({ kind: 'open' });
    expect(yearStory(archive, era(2019))).toMatchObject({ kind: 'change', previous: 2018 });
  });
});

describe('contactSheet', () => {
  it('fills a whole sheet or none, without repeating a record', () => {
    for (const year of archive.yearly_eras) {
      const sheet = contactSheet(archive, year);
      expect([0, 4, 6, 9]).toContain(sheet.length);
      expect(new Set(sheet.map(cover => `${cover.artist}|${cover.title}`.toLowerCase())).size).toBe(sheet.length);
    }
    expect(contactSheet(archive, era(2021))).toHaveLength(9);
    expect(contactSheet(archive, era(2017))).toHaveLength(0);
  });
});

describe('loopsOfYear', () => {
  it('counts a song once, on its strongest day', () => {
    const loops = loopsOfYear(archive, 2021);
    expect(loops[0]).toMatchObject({ track: 'F.I.N.E.', count: 31 });
    expect(new Set(loops.map(loop => `${loop.artist}|${loop.track}`)).size).toBe(loops.length);
    expect(loops.every(loop => loop.date.startsWith('2021-'))).toBe(true);
  });
});
