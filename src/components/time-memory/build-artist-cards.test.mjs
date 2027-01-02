import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildArtistCards } from './build-artist-cards.mjs';

const readJson = path => JSON.parse(fs.readFileSync(path, 'utf8'));
const committed = readJson('src/components/time-memory/artistCards.json');

describe('artist cards', () => {
  it('stay in step with the knowledge manifest', () => {
    // When this fails: node src/components/time-memory/build-artist-cards.mjs
    expect(buildArtistCards(
      readJson('src/data/artist_knowledge_manifest.json'),
      readJson('src/data/album_images.json'),
    )).toEqual(committed);
  });

  it('never store the birth, death or birthplace of a person', () => {
    const people = Object.values(committed).filter(card => card.kind === 'person');
    expect(people.length).toBeGreaterThan(0);
    for (const person of people) {
      expect(Object.keys(person).filter(key => key !== 'records')).toEqual(['kind']);
    }
  });

  it('keep a short shelf of dated records without repeats', () => {
    const shelves = Object.values(committed).flatMap(card => (card.records ? [card.records] : []));
    expect(shelves.length).toBeGreaterThan(80);
    for (const shelf of shelves) {
      expect(shelf.length).toBeLessThanOrEqual(6);
      expect(new Set(shelf.map(([title]) => title.toLowerCase())).size).toBe(shelf.length);
      expect(shelf.every(([, year]) => Number.isInteger(year))).toBe(true);
    }
  });

  it('list a line-up only for bands that are still together', () => {
    for (const card of Object.values(committed)) {
      if (card.end) expect(card.members).toBeUndefined();
    }
  });
});
