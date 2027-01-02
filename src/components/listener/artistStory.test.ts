import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import { buildListenerFacts, serializeListenerFacts } from '../../../scripts/build_listener_facts.mjs';
import { buildArtistStory, getArtistFacts, pickArtistHeadline, type ArtistStory } from './artistStory';
import { wordArtistHeadline } from './listenerCopy';
import { photographerName } from './Portrait';

const archive = {
  core_metrics: { total_plays: 1000 },
  top_artists: [
    { name: 'First Band', plays: 100, genre: 'Metalcore', country: 'Spain' },
    { name: 'One Record Band', plays: 80, genre: 'Ambient', country: 'Chile' },
    { name: 'Two Years', plays: 60, genre: 'Pop', country: 'Japan' },
    { name: 'Quiet', plays: 10, genre: 'Unclassified', country: 'Unknown' },
  ],
  top_albums: [
    { artist: 'one record band', title: 'The One', plays: 56 },
    { artist: 'One Record Band', title: 'The Other', plays: 9 },
    { artist: 'Two Years', title: 'Part', plays: 18 },
    { artist: 'Quiet', title: 'Impossible', plays: 11 },
  ],
  top_tracks: [{ artist: 'First Band', title: 'Song', plays: 20, genre: 'Metalcore' }],
  yearly_eras: [
    { year: 2024, top_artist: 'Two Years' },
    { year: 2023, top_artist: 'Two Years' },
  ],
  obsessions: [
    { artist: 'First Band', track: 'Song', date: '2024-02-01', count: 9 },
    { artist: 'First Band', track: 'Song', date: '2024-03-01', count: 12 },
  ],
} as unknown as MusicDnaData;

const story = (name: string) => buildArtistStory(archive, name) as ArtistStory;
const readJson = (relative: string) => JSON.parse(fs.readFileSync(path.resolve(relative), 'utf8'));

describe('artist story', () => {
  it('reads one artist from the archive without inventing anything', () => {
    expect(story('FIRST BAND')).toMatchObject({
      rank: 1,
      oneIn: 10,
      archiveShare: 0.1,
      record: null,
      song: { title: 'Song', plays: 20, share: 0.2 },
      stuckDay: { track: 'Song', date: '2024-03-01', count: 12 },
      yearsLed: [],
    });
    expect(buildArtistStory(archive, 'Nobody')).toBeNull();
  });

  it('drops a record that claims more plays than its artist', () => {
    expect(story('Quiet').record).toBeNull();
  });

  it('sorts the years an artist led', () => {
    expect(story('Two Years').yearsLed).toEqual([2023, 2024]);
  });

  it('picks the strongest true headline for each artist', () => {
    expect(pickArtistHeadline(story('First Band'), 1).kind).toBe('oneIn');
    expect(pickArtistHeadline(story('One Record Band'), 1)).toEqual({
      kind: 'mostlyOneRecord', artist: 'One Record Band', record: 'The One',
    });
    expect(pickArtistHeadline(story('Two Years'), 1).kind).toBe('yearsRunning');
    expect(pickArtistHeadline(story('Quiet'), 1)).toEqual({ kind: 'plain', artist: 'Quiet', plays: 10 });
  });

  it('words every kind of headline in three languages', () => {
    const headline = pickArtistHeadline(story('First Band'), 1);
    expect(wordArtistHeadline(headline, 'en')).toBe('One in every 10 plays is \u2068First Band\u2069');
    expect(wordArtistHeadline(headline, 'es')).toBe('Una de cada 10 escuchas es de \u2068First Band\u2069');
    expect(wordArtistHeadline(headline, 'he')).toBe('אחת מכל 10 השמעות היא של \u2068First Band\u2069');
  });
});

describe('listener facts', () => {
  const facts = buildListenerFacts({
    manifest: readJson('src/data/artist_knowledge_manifest.json'),
    openPrimaryImages: readJson('src/data/artist_open_primary_images.json'),
  });

  it('matches the reviewed knowledge manifest', () => {
    const stored = fs.readFileSync(path.resolve('src/components/listener/listenerFacts.json'), 'utf8');
    expect(stored, 'Run: node scripts/build_listener_facts.mjs').toBe(serializeListenerFacts(facts));
  });

  it('never dates a solo artist by the year they were born', () => {
    expect(getArtistFacts('Bilmuri').since).toBeUndefined();
    expect(getArtistFacts('Deafheaven').since).toBe(2010);
  });

  it('only offers a photograph with its author, licence and page', () => {
    const photos = Object.values(facts).flatMap(row => (row.photo ? [row.photo] : []));
    expect(photos.length).toBeGreaterThan(0);
    for (const photo of photos) {
      expect(photo.by).toBeTruthy();
      expect(photo.license).toBeTruthy();
      expect(photo.source).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
  });

  it('shows a name for an author stored as a profile address', () => {
    expect(photographerName('https://www.flickr.com/photos/ichliebe')).toBe('ichliebe');
    expect(photographerName('melle , slight crop by User:Wickethewok')).toBe('melle, slight crop by User:Wickethewok');
  });
});
