import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProvider } from '../../context/AppContext';
import musicData from '../../data/music_dna_compiled.json';
import type { MusicDnaData, SourceSummary } from '../../types';
import storedFacts from './artistFacts.json';
import { CoverTile, LinerNotes } from './kit';
import { artistHeadline, floorPercent, isolate, readArtistStory } from './stories';
import { distanceForArea, readTwoDecks, sharedArea } from './twoDecks';

const data = musicData as unknown as MusicDnaData;
const plain = (text: string) => text.replaceAll(/[\u2068\u2069]/g, '');

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('artist facts', () => {
  it('never ship a photo without its author, licence and source page', () => {
    const photos = Object.values(storedFacts).flatMap(facts => (facts.photo ? [facts.photo] : []));
    expect(photos.length).toBeGreaterThan(0);
    for (const photo of photos) {
      expect(photo.author).toBeTruthy();
      expect(photo.license).toMatch(/^(CC|Public domain)/);
      expect(photo.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
  });
});

describe('artist stories', () => {
  const archive = {
    core_metrics: { total_plays: 1000 },
    top_artists: [
      { name: 'One Record', plays: 100, genre: 'Rock', country: 'Israel' },
      { name: 'Year Leader', plays: 90, genre: 'Pop', country: 'France' },
      { name: 'Quiet', plays: 20, genre: 'Ambient', country: 'Unknown' },
    ],
    top_albums: [
      { artist: 'one record', title: 'The One', plays: 79 },
      { artist: 'Year Leader', title: 'Some', plays: 20 },
    ],
    top_tracks: [{ artist: 'Year Leader', title: 'Hit', plays: 12, genre: 'Pop' }],
    yearly_eras: [{ year: 2020, top_artist: 'Year Leader' }, { year: 2022, top_artist: 'Year Leader' }],
    obsessions: [],
  } as unknown as MusicDnaData;

  it('rounds shares down so a sentence never claims more than the data', () => {
    expect(floorPercent(799, 1000)).toBe(79);
    expect(floorPercent(29, 100)).toBe(29);
    expect(floorPercent(1, 0)).toBe(0);
  });

  it('leads with the record that carries an artist, whatever its letter case', () => {
    const story = readArtistStory(archive, 'ONE RECORD')!;
    expect(story.rank).toBe(1);
    expect(plain(artistHeadline(story, 'en'))).toBe('79% of all One Record plays come from one record, The One');
  });

  it('otherwise names the years an artist led, in each language', () => {
    const story = readArtistStory(archive, 'Year Leader')!;
    expect(plain(artistHeadline(story, 'en'))).toBe('Nobody was played more than Year Leader in 2020 and 2022');
    expect(plain(artistHeadline(story, 'es'))).toBe('En 2020 y 2022 nadie sonó más que Year Leader');
    expect(artistHeadline(story, 'he')).toContain(isolate('Year Leader'));
  });

  it('falls back to how often an artist comes up, and to nothing for a stranger', () => {
    expect(plain(artistHeadline(readArtistStory(archive, 'Quiet')!, 'en')))
      .toBe('About one play in every 50 is Quiet');
    expect(readArtistStory(archive, 'Not here')).toBeNull();
  });

  it('prints only the facts the archive holds', () => {
    window.localStorage.setItem('nml_lang', 'en');
    render(<AppProvider><LinerNotes story={readArtistStory(archive, 'Quiet')!} /></AppProvider>);
    expect(screen.getByText('Genre')).toBeInTheDocument();
    expect(screen.queryByText('From')).not.toBeInTheDocument();
    expect(screen.queryByText('Top record')).not.toBeInTheDocument();
  });
});

describe('two decks', () => {
  const summary = (values: Partial<SourceSummary>) => ({
    lastfm_plays: 0, spotify_plays: 0, youtube_plays: 0, apple_music_plays: 0, listenbrainz_plays: 0,
    spotify_short_plays: 0, cross_source_duplicates: 0, ...values,
  } as SourceSummary);

  it('draws an overlap whose area is the shared plays', () => {
    const model = readTwoDecks(summary({
      lastfm_plays: 500, spotify_plays: 900, spotify_short_plays: 300, youtube_plays: 20, cross_source_duplicates: 350,
    }));
    expect(model.decks.map(deck => [deck.id, deck.counted])).toEqual([['lastfm', 500], ['spotify', 600]]);
    expect(model.singles.map(deck => deck.id)).toEqual(['youtube']);
    expect(sharedArea(model.decks[0].radius, model.decks[1].radius, model.distance)).toBeCloseTo(350, 3);
  });

  it('keeps records apart without shared plays and nested when one holds the other', () => {
    expect(distanceForArea(3, 5, 0)).toBe(8);
    expect(distanceForArea(3, 5, Math.PI * 9)).toBe(2);
  });

  it('never shares more plays than the smaller record has', () => {
    const model = readTwoDecks(summary({ lastfm_plays: 100, spotify_plays: 400, cross_source_duplicates: 999 }));
    expect(model.shared).toBe(100);
  });

  it('shows one record for one service and none for an empty archive', () => {
    expect(readTwoDecks(summary({ lastfm_plays: 10 }))).toMatchObject({ shared: 0, distance: 0 });
    expect(readTwoDecks(summary({})).decks).toEqual([]);
  });
});

describe('cover tile', () => {
  it('prints the title on colour instead of a generic icon when there is no picture', () => {
    const { container } = render(<CoverTile artist="Nobody" title="Unpictured" size={120} />);
    expect(screen.getByRole('img', { name: 'Unpictured, Nobody' })).toBeInTheDocument();
    expect(container.querySelector('.ev-tile__type')).toHaveAttribute('data-title', 'Unpictured');
    expect(container.querySelector('svg')).toBeNull();
  });
});

it('reads every headline of the public archive without a gap', () => {
  for (const artist of data.top_artists.slice(0, 40)) {
    const story = readArtistStory(data, artist.name)!;
    for (const lang of ['en', 'es', 'he'] as const) {
      expect(artistHeadline(story, lang)).toContain(story.name);
      expect(artistHeadline(story, lang)).not.toMatch(/undefined|NaN|null/);
    }
  }
});
