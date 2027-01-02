import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import { BLOCK_HUES, FULL_WALL, HALF_WALL, readShareCard, wallSize } from './shareCard';
import { artistLine, creditLine, noteText, shareWords, sleeveNote } from './shareCopy';
import { buildWhatsAppUrl, normalizeShareUrl } from './shareLinks';

const plain = (text: string) => text.replaceAll(/[\u2068\u2069]/g, '');

/** A museum with this many records, each played once less than the one before it. */
function museum(count: number, albums: Array<{ artist: string; title: string; plays: number }> = []) {
  return {
    core_metrics: { total_plays: 5_000 },
    top_artists: [{ name: 'Example Band', plays: 400, genre: 'Dream Pop', country: 'Israel' }],
    top_albums: [
      ...albums,
      ...Array.from({ length: count }, (_, index) => ({
        artist: index ? `Band ${index}` : 'Example Band', title: `Record ${index}`, plays: 200 - index,
      })),
    ],
    top_tracks: [],
    yearly_eras: [{ year: 2021, top_artist: 'Example Band' }],
    obsessions: [],
  } as unknown as MusicDnaData;
}

describe('covers of the invitation', () => {
  it('is a whole wall, half a wall or none, never one with holes', () => {
    expect([0, 9, 10, 27, 28, 100].map(wallSize)).toEqual([0, 0, HALF_WALL, HALF_WALL, FULL_WALL, FULL_WALL]);
  });

  it('fills a front of six by six around a first cover of three by three', () => {
    expect(3 * 3 + (HALF_WALL - 1)).toBe(6 * 3);
    expect(3 * 3 + (FULL_WALL - 1)).toBe(6 * 6);
  });

  it('has a blue block for every small cover, never two alike side by side', () => {
    expect(BLOCK_HUES).toHaveLength(FULL_WALL - 1);
    expect(Math.min(...BLOCK_HUES)).toBeGreaterThanOrEqual(186);
    expect(Math.max(...BLOCK_HUES)).toBeLessThanOrEqual(240);
    for (let index = 1; index < BLOCK_HUES.length; index += 1) {
      expect(Math.abs(BLOCK_HUES[index] - BLOCK_HUES[index - 1])).toBeGreaterThan(15);
    }
  });

  it('puts the most played record first and knows its artist', () => {
    const card = readShareCard(museum(40, [{ artist: 'Late', title: 'But louder', plays: 900 }]))!;
    expect(card.records).toHaveLength(FULL_WALL);
    expect(card.records[0]).toEqual({ artist: 'Late', title: 'But louder', plays: 900 });
    expect(card.story).toBeNull();
    expect(readShareCard(museum(40))!.story).toMatchObject({ name: 'Example Band', plays: 400, yearsLed: [2021] });
  });

  it('prints a record once when the archive holds it in two letter cases', () => {
    const card = readShareCard(museum(12, [
      { artist: 'H.E.A.T', title: 'Address the Nation', plays: 300 },
      { artist: 'H.e.a.t', title: 'Address The Nation', plays: 250 },
    ]))!;
    expect(card.records.filter(record => /address the nation/i.test(record.title))).toHaveLength(1);
  });

  it('leaves out records without a name or without plays, and an empty museum has no card', () => {
    const blank = [{ artist: ' ', title: 'No band', plays: 999 }, { artist: 'Silent', title: 'Zero', plays: 0 }];
    expect(readShareCard(museum(10, blank))!.records[0].title).toBe('Record 0');
    expect(readShareCard(museum(3))).toBeNull();
    expect(readShareCard({ ...museum(0), top_albums: undefined } as unknown as MusicDnaData)).toBeNull();
  });
});

describe('words on the sleeve', () => {
  const line = (lang: 'en' | 'es' | 'he') => creditLine({ plays: 82_661, tracks: 20_908, artists: 6_593 }, lang)
    .map(part => (typeof part === 'string' ? part : `${part.figure} ${part.unit}`)).join('');

  it('prints the three public totals as one sentence in each language', () => {
    expect(line('en')).toBe('82,661 plays, 20,908 songs, and 6,593 artist names');
    expect(line('es')).toBe('82.661 reproducciones, 20.908 canciones y 6.593 nombres de artistas');
    expect(line('he')).toBe('82,661 השמעות, 20,908 שירים ו־6,593 שמות אמנים');
  });

  it('says why that record is on the label and how much of its artist it is', () => {
    const card = readShareCard(museum(40))!;
    expect(plain(sleeveNote(card, 'es'))).toBe(
      'Va en la etiqueta porque es el disco más oído del museo público, con 200 reproducciones. '
      + 'De ahí sale el 50 % de todo lo que sonó de Example Band. La portada está hecha con los 28 más oídos.',
    );
    expect(plain(sleeveNote({ ...card, story: null }, 'en'))).toBe(
      'It is on the label because it is the most played record of the public museum, with 200 plays. '
      + 'The cover is made of the 28 most played ones.',
    );
    expect(sleeveNote(card, 'he')).toContain('\u2068Example Band\u2069');
  });

  it('prints only the facts there are about the artist', () => {
    const facts = { name: 'Example Band', genre: 'Dream Pop', country: 'Israel', active: { begin: 2010, end: null }, yearsLed: [2021] };
    expect(plain(artistLine(facts, 'en'))).toBe('Example Band: Dream Pop, Israel, active since 2010, most played in 2021.');
    expect(plain(artistLine({ ...facts, active: { begin: 1990, end: 2004 } }, 'es')))
      .toBe('Example Band: Dream Pop, Israel, en activo de 1990 a 2004, lo más oído de 2021.');
    expect(plain(artistLine({ ...facts, genre: '', country: 'Unknown', active: null, yearsLed: [] }, 'he')))
      .toBe('Example Band');
  });

  it('opens the room with a sentence about the public museum, whatever the language', () => {
    for (const lang of ['en', 'es', 'he'] as const) {
      const headline = shareWords(lang).headline('20,908');
      expect(headline).toContain('20,908');
      expect(headline).not.toContain(shareWords(lang).title);
      expect(headline).not.toMatch(/undefined|[!¡—–]/);
    }
  });
});

describe('links and notes', () => {
  it('only lets web addresses out', () => {
    expect(normalizeShareUrl('https://example.com/museum')).toBe('https://example.com/museum');
    for (const address of ['', 'museum', 'javascript:alert(1)', 'file:///private/archive.json', 'data:text/html,hi']) {
      expect(normalizeShareUrl(address)).toBeNull();
    }
  });

  it('writes the whole note, and the questions when nobody has answered them', () => {
    const words = shareWords('en');
    const empty = noteText(words.note('Nova Music Lab', 'Listener', '   ', 'https://example.com/'));
    expect(empty.split('\n').slice(0, 4)).toEqual(['Nova Music Lab — feedback', 'Perspective: Listener', '', 'What I enjoyed:']);
    expect(empty.endsWith('\n\nMuseum: https://example.com/')).toBe(true);
    const written = noteText(words.note('Nova Music Lab', 'Musician', ' Clear & bright ', 'https://example.com/'));
    expect(written).toContain('\n\nClear & bright\n\n');
    expect(new URL(buildWhatsAppUrl(written)).searchParams.get('text')).toBe(written);
  });
});
