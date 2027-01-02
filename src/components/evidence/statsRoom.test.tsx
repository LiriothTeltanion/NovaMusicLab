import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider } from '../../context/AppContext';
import defaultMusicData from '../../data/music_dna_compiled.json';
import type { MusicDnaData } from '../../types';
import StatsDeepDive from '../StatsDeepDive';

const fixture = defaultMusicData as unknown as MusicDnaData;
const BROKEN = /undefined|NaN|Infinity|\[object/;

/** A visitor with nothing but the shape of an archive. */
const emptyArchive: MusicDnaData = {
  ...fixture,
  narrative_scope: undefined,
  core_metrics: {
    ...fixture.core_metrics,
    total_plays: 0, unique_artists: 0, unique_tracks: 0, unique_albums: 0, active_days: 0,
  },
  top_artists: [], top_tracks: [], top_albums: [], top_genres: [], yearly_eras: [], sessions: [], obsessions: [],
  heatmap: [], records: undefined,
};

/** One year, one artist outside every list, and a year that is still open. */
const oneYear: MusicDnaData = {
  ...emptyArchive,
  core_metrics: { ...emptyArchive.core_metrics, total_plays: 40, unique_artists: 1, unique_tracks: 8, active_days: 2 },
  yearly_eras: [{ ...fixture.yearly_eras[0], year: 2026, plays: 40, unique_artists: 1, unique_tracks: 8, top_artist: 'Nobody Known', top_track: 'A Song' }],
  monthly_activity: [{ year: 2026, month: 0, plays: 30 }, { year: 2026, month: 1, plays: 10 }],
  daily_plays: { '2026-01-04': 30, '2026-02-02': 10 },
};

const show = (data: MusicDnaData, lang?: 'es' | 'he') => {
  if (lang) window.localStorage.setItem('nml_lang', lang);
  return render(<AppProvider><StatsDeepDive data={data} /></AppProvider>);
};

const shelf = (name: RegExp = /shelf of years/i) => screen.getByRole('region', { name });

describe('the statistics room with its real pieces', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('opens with a sentence about a year and the artist who led it', () => {
    show(fixture);
    const [first] = screen.getAllByRole('heading', { level: 2 });
    expect(first).toHaveTextContent(/2021 was the loudest year, and .*Slaves.* led it/);
    expect(within(shelf()).getAllByRole('button')).toHaveLength(fixture.yearly_eras.length);
  });

  it('lets a pile choose the year for the rest of the room', async () => {
    const user = userEvent.setup();
    show(fixture);
    const pile = within(shelf()).getByRole('button', { name: /^2018: 5,327 plays/ });
    expect(pile).toHaveAttribute('aria-pressed', 'false');

    await user.click(pile);
    expect(pile).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Show 2018 monthly breakdown' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'Monthly Breakdown 2018' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Plays per month in 2018' })).toBeInTheDocument();
    expect(screen.getByText('plays in 2018')).toBeInTheDocument();
  });

  it('marks months that were only estimated', () => {
    show(fixture);
    expect(screen.getAllByText('estimated months').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: /only has yearly totals/ })).toBeInTheDocument();
  });

  it('lists every genre of the map in an exact table', () => {
    const { container } = show(fixture);
    const map = screen.getByTestId('stats-genre-treemap');
    const tiles = within(map).getAllByRole('listitem');
    const table = screen.getByRole('columnheader', { name: 'Most played artist' }).closest('table') as HTMLTableElement;
    expect(within(table).getAllByRole('row')).toHaveLength(tiles.length + 1);
    expect(container.textContent).not.toMatch(BROKEN);
  });

  it('lights the largest genre even when more plays have no genre at all', () => {
    const { container } = show({
      ...fixture,
      top_genres: [{ name: 'Unclassified', plays: 9000 }, { name: 'Metalcore', plays: 500 }, { name: 'Rock', plays: 100 }],
      core_metrics: { ...fixture.core_metrics, total_plays: 9600 },
    });
    expect(container.querySelectorAll('.stats-genres > li[data-first="true"]')).toHaveLength(1);
    expect(container.querySelector('.stats-genres > li[data-first="true"]')).toHaveTextContent('Metalcore');
    expect(screen.getByRole('heading', { level: 2, name: /Metalcore.* is the most played genre, and .*Bring Me the Horizon.* leads it/ })).toBeInTheDocument();
  });

  it('keeps the yearly measure, its buttons and its table in step', async () => {
    const user = userEvent.setup();
    show(fixture);
    await user.click(screen.getByRole('button', { name: 'Diversity %' }));
    expect(screen.getByRole('button', { name: 'Diversity %' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: /Plays & Artist Discovery 2015–2026/ })).toBeInTheDocument();
    expect(screen.getByText(/has the highest diversity % value in this view/)).toBeInTheDocument();
  });

  it('closes with the song that came back the most, next to the figures', () => {
    const { container } = show(fixture);
    const most = fixture.top_tracks.toSorted((left, right) => right.plays - left.plays)[0];
    expect(screen.getByText(/^No song came back more often than/)).toHaveTextContent(most.title);
    expect(container.querySelectorAll('.stats-encore .studio-sleeve')).toHaveLength(1);
  });

  it('draws nothing it does not have for an empty archive', () => {
    const { container } = show(emptyArchive);
    expect(screen.getByRole('heading', { name: 'No year has any plays yet' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /shelf of years/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId('stats-genre-treemap')).not.toBeInTheDocument();
    expect(screen.queryByTestId('weekday-comparison')).not.toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(container.querySelector('.stats-encore')).toBeNull();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(BROKEN);
  });

  it('tells one open year of an unknown artist without inventing a record', () => {
    const { container } = show(oneYear);
    expect(screen.getByRole('heading', { level: 2, name: /2026 is the only year here, and .*Nobody Known/ })).toBeInTheDocument();
    expect(screen.getByText('so far')).toBeInTheDocument();
    expect(screen.getByText('Year to date, until February 2, 2026')).toBeInTheDocument();
    expect(screen.getByText('A Song')).toBeInTheDocument();
    expect(screen.queryByText('Most played record, whole archive')).not.toBeInTheDocument();
    expect(screen.getByText('All 40 plays are listed as unclassified.')).toBeInTheDocument();
    expect(document.querySelectorAll('[title*="outside the recorded dates"]')).toHaveLength(10);
    expect(container.textContent).not.toMatch(BROKEN);
  });

  it('speaks Hebrew around Latin names, and keeps its charts left to right', async () => {
    const { container } = show(fixture, 'he');
    expect(await screen.findByRole('region', { name: 'מדף השנים, נגלל לצדדים' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('הייתה השנה העמוסה ביותר במוזיקה');
    for (const chart of ['.stats-shelf', '.stats-months', '.stats-bars', '.stats-genres', '.stats-desk', '.stats-years']) {
      expect(container.querySelector(chart)).toHaveAttribute('dir', 'ltr');
    }
    expect(container.textContent).not.toMatch(BROKEN);
  });
});
