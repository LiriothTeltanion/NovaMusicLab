import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import fs from 'node:fs';

import { AppProvider } from '../context/AppContext';
import defaultMusicData from '../data/music_dna_compiled.json';
import type { MusicDnaData } from '../types';
import TimeCapsule from './TimeCapsule';

const data = defaultMusicData as unknown as MusicDnaData;
// The suite swaps the published archive for a fixture; some promises of this
// room are about the real one.
const archive = JSON.parse(
  fs.readFileSync('src/data/music_dna_compiled.json', 'utf8'),
) as MusicDnaData;

const renderRoom = (source: MusicDnaData, lang: 'en' | 'es' | 'he' = 'en') => {
  window.localStorage.setItem('nml_lang', lang);
  return render(
    <AppProvider>
      <TimeCapsule data={source} />
    </AppProvider>,
  );
};

/** Names are wrapped in isolation marks, which the eye never sees. */
const plain = (text: string | null) => (text ?? '').replace(/[\u2066-\u2069]/g, '');

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('TimeCapsule accessibility', () => {
  it('exposes dossier and Spotify actions as separate interactive controls', () => {
    const { container } = renderRoom(data);

    expect(screen.getAllByRole('button', { name: /in All-Time Top/i }).length).toBeGreaterThan(0);
    const spotifyLink = screen.getAllByRole('link', { name: /opens in a new tab/i })[0];
    expect(spotifyLink).toHaveAttribute('target', '_blank');
    expect(spotifyLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(container.querySelector('button a, a button, [role="button"] a')).toBeNull();
  });

  it('moves along the crate with the keyboard and keeps one stop for Tab', () => {
    renderRoom(archive);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(10);
    expect(tabs.filter(tab => tab.tabIndex === 0)).toHaveLength(1);

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[9]).toHaveFocus();
    fireEvent.keyDown(tabs[9], { key: 'ArrowRight' });
    expect(tabs[0]).toHaveFocus();
  });

  it('follows the reading direction in Hebrew', async () => {
    renderRoom(archive, 'he');
    const tabs = await screen.findAllByRole('tab');
    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[1]).toHaveFocus();
  });
});

describe('TimeCapsule reading of the archive', () => {
  it('opens on the artist who has fallen furthest since leading a year', () => {
    renderRoom(archive);
    const panel = screen.getByRole('tabpanel');
    const [headline] = within(panel).getAllByRole('heading', { level: 2 });
    expect(plain(headline.textContent)).toBe('Carpenter Brut led 2015 and now ranks number 27');
  });

  it('changes headline, record and artist when another year comes out', () => {
    renderRoom(archive);
    fireEvent.click(screen.getByRole('tab', { name: /^2022/ }));
    const panel = screen.getByRole('tabpanel');
    const headings = within(panel).getAllByRole('heading', { level: 2 }).map(h => plain(h.textContent));
    expect(headings[0]).toBe('Deafheaven led 2022 and still ranks number 2');
    expect(headings[1]).toBe('One in every 41 plays is Deafheaven');
    expect(within(panel).getByRole('img', { name: /^Plays by month in 2022: January / })).toBeInTheDocument();
  });

  it('credits the song of 2017 to The Midnight and not to Alcest', () => {
    renderRoom(archive);
    const row = screen.getByRole('heading', { level: 3, name: 'Alcest' }).closest('li')!;
    expect(plain(row.textContent)).toContain('Vampires by The Midnight');
    expect(within(row).getByRole('button', { name: 'Open dossier: The Midnight — Vampires in All-Time Top' })).toBeInTheDocument();
  });

  it('says which months are missing instead of drawing them as silence', () => {
    renderRoom(archive);
    expect(plain(screen.getByRole('tabpanel').textContent)).toContain(
      'There is no data for January and February.',
    );
  });

  it('keeps the numbers of every capsule on the page', () => {
    renderRoom(archive);
    for (const era of archive.yearly_eras.filter(item => item.year < 2025)) {
      expect(screen.getAllByText(era.plays.toLocaleString('en-US')).length).toBeGreaterThan(0);
      expect(screen.getAllByText(String(era.diversity_index)).length).toBeGreaterThan(0);
    }
  });

  it('names the genre of the artist of each capsule', () => {
    const { container } = renderRoom(archive);
    const rows = [...container.querySelectorAll('.tc-row')];
    for (const era of archive.yearly_eras.slice(0, rows.length)) {
      const genre = archive.top_artists.find(artist => artist.name === era.top_artist)?.genre;
      const row = rows.find(item => item.textContent?.includes(String(era.year)));
      if (genre) expect(row).toHaveTextContent(genre);
    }
  });

  it('invites a young archive to come back instead of inventing capsules', () => {
    renderRoom({ ...archive, yearly_eras: archive.yearly_eras.slice(-2) });
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByText(/Not enough closed eras|closed eras/i)).toBeInTheDocument();
  });

  it('survives an archive without months, records or ranking', () => {
    renderRoom({
      ...archive,
      monthly_activity: undefined,
      top_albums: [],
      top_tracks: [],
      obsessions: [],
      top_artists: archive.top_artists.slice(0, 1),
    });
    const panel = screen.getByRole('tabpanel');
    expect(plain(panel.textContent)).toContain('The archive has no monthly count for 2015.');
    expect(plain(panel.textContent)).toContain('is now outside the top 1');
  });
});
