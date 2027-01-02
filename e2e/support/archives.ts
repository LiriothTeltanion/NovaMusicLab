import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { prepareVisit } from './museum';

/**
 * Invented listening histories. Never a real one: the artists are real names
 * because the faults only show when a visitor shares a band with Kevin.
 */
const line = (artist: string, album: string, track: string, when: string) =>
  [artist, album, track, when].map(value => (value.includes(',') ? `"${value}"` : value)).join(',');

export const SHARED_TASTE = [
  line('Bring Me the Horizon', 'Sempiternal', 'Shadow Moses', '01 Mar 2024 10:00'),
  line('Bring Me the Horizon', 'Sempiternal', 'Sleepwalking', '02 Mar 2024 10:00'),
  line('Bring Me the Horizon', 'amo', 'MANTRA', '03 Mar 2024 10:00'),
  line('Deafheaven', 'Sunbather', 'Dream House', '04 Mar 2024 11:00'),
  line('Deafheaven', 'Infinite Granite', 'In Blur', '05 Mar 2024 11:00'),
  line('The Midnight', 'Endless Summer', 'Sunset', '06 Mar 2024 12:00'),
].join('\n');

export const ONE_SONG = line('The Midnight', 'Endless Summer', 'Sunset', '03 Jan 2026 12:00');

/** Names that are also words of the programming language. Each one is, or could be, a real band. */
export const AWKWARD_NAMES = [
  line('constructor', 'valueOf', 'toString', '01 Mar 2024 10:00'),
  line('constructor', 'valueOf', 'toString', '02 Mar 2024 10:00'),
  line('__proto__', 'hasOwnProperty', 'constructor', '03 Mar 2024 10:00'),
  line('toString', 'constructor', '__proto__', '04 Mar 2024 10:00'),
].join('\n');

/** Two plays at the two ends of one day. Last.fm writes its exports in UTC, so each country sees its own dates. */
export const AROUND_MIDNIGHT = [
  line('The Midnight', 'Endless Summer', 'Sunset', '15 Mar 2024 00:10'),
  line('The Midnight', 'Endless Summer', 'Jason', '15 Mar 2024 23:50'),
].join('\n');

export async function enterWithOwnArchive(page: Page, csv: string, lang: 'en' | 'es' | 'he' = 'en') {
  await prepareVisit(page, { lang, depth: 'deep-dive' });
  await page.goto('/#/upload');
  await page.locator('input[type="file"][accept*=".csv"]').first().setInputFiles({
    name: 'visitor.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  });
  await expect(page.getByTestId('persistence-notice')).toHaveAttribute('data-notice-tone', 'success');
}

interface PublicArchive {
  core_metrics: Record<string, number>;
  top_artists: { name: string; plays: number }[];
  top_tracks: { title: string; plays: number }[];
  top_albums: { title: string; plays: number }[];
}

/** Kevin's own published figures, as each language writes them. None belongs in a visitor's museum. */
export function kevinsFigures(): { meaning: string; written: string[] }[] {
  const data = JSON.parse(readFileSync(
    new URL('../../src/data/music_dna_compiled.json', import.meta.url), 'utf8',
  )) as PublicArchive;
  const figures = [
    ...['total_plays', 'unique_artists', 'unique_tracks', 'unique_albums', 'listening_hours']
      .map(key => ({ meaning: key.replace('_', ' '), value: data.core_metrics[key] })),
    ...data.top_artists.slice(0, 40).map(({ name, plays }) => ({ meaning: `plays of ${name}`, value: plays })),
    ...data.top_albums.slice(0, 20).map(({ title, plays }) => ({ meaning: `plays of ${title}`, value: plays })),
  ];
  // Short numbers could be anything, so only figures of a thousand and up count as proof.
  return figures.filter(({ value }) => value >= 1_000).map(({ meaning, value }) => ({
    meaning,
    written: [...new Set([
      value.toLocaleString('en-US'), value.toLocaleString('de-DE'),
      // Without its separator, 2011 plays and the year 2011 look the same.
      ...(value >= 1900 && value < 2100 ? [] : [String(value)]),
    ])],
  }));
}
