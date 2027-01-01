import { describe, expect, it } from 'vitest';
import { createNameSearch } from './nameSearch';
import { readQuestion } from './questions';

const names = ['Neon Harbor', 'Paper', 'Paper Lanterns', 'Björk', 'מגדל אור', 'With', 'Salt & Cedar'];
const find = createNameSearch(names.map(name => ({ key: name, name })));
const read = (text: string) => readQuestion(text, find);

describe('artist names inside a question', () => {
  it('takes the longest whole name, whatever its accents and case', () => {
    expect(find('what goes with paper lanterns?')).toBe('Paper Lanterns');
    expect(find('BJORK please')).toBe('Björk');
    expect(find('newspapers')).toBeNull();
    expect(find('מה הולך עם מגדל אור?')).toBe('מגדל אור');
    expect(find('salt & cedar')).toBe('Salt & Cedar');
  });

  it('does not take a question word for a band', () => {
    expect(find('who goes with it')).toBeNull();
  });
});

describe('question rules', () => {
  it.each([
    ['What goes with Neon Harbor?', { kind: 'companions', artist: 'Neon Harbor' }],
    ['¿Qué va con Neon Harbor?', { kind: 'companions', artist: 'Neon Harbor' }],
    ['מי הולך עם Neon Harbor?', { kind: 'companions', artist: 'Neon Harbor' }],
    ['Make me a playlist from Björk', { kind: 'set-list', artist: 'Björk', wake: false }],
    ['Hazme una lista con lo olvidado', { kind: 'set-list', artist: null, wake: true }],
    ['פלייליסט', { kind: 'set-list', artist: null, wake: false }],
    ['Who have I forgotten?', { kind: 'wake' }],
    ['¿Quiénes están dormidos?', { kind: 'wake' }],
    ['מי נרדם?', { kind: 'wake' }],
    ['אילו אמנים נרדמו?', { kind: 'wake' }],
    ['תמליץ לי על משהו', { kind: 'next' }],
    ['What did 2019 sound like?', { kind: 'year', year: 2019 }],
    ['Something I barely played', { kind: 'deeper' }],
    ['What should I play next?', { kind: 'next' }],
    ['¿Qué me recomiendas?', { kind: 'next' }],
    ['Tell me about Neon Harbor', { kind: 'artist', artist: 'Neon Harbor' }],
    ['How many plays are there?', { kind: 'unknown' }],
  ])('%s', (text, expected) => {
    expect(read(text)).toEqual(expected);
  });
});
