import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { MusicDnaData, YearlyEra } from '../types';
import { AppProvider } from '../context/AppContext';
import WrappedCard from './WrappedCard';

// The card celebrates a year change and can export itself as a PNG; neither
// side effect belongs in a unit test, so both are replaced with inert doubles
// and the assertions stay on what Kevin actually reads on the card.
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('html-to-image', () => ({ toPng: vi.fn(async () => 'data:image/png;base64,') }));

const eras: YearlyEra[] = [
  {
    year: 2024,
    plays: 1234,
    unique_artists: 56,
    unique_tracks: 789,
    top_artist: 'Neon Orchard',
    top_track: 'Glass Comet',
    dominant_daypart: 'evening',
    era_label: 'Fictional wave era',
    era_desc: 'A fictional year used only by this test.',
    diversity_index: 42.5,
  },
  {
    year: 2025,
    plays: 4321,
    unique_artists: 98,
    unique_tracks: 876,
    top_artist: 'Velvet Circuit',
    top_track: 'Midnight Antenna',
    dominant_daypart: 'night',
    era_label: 'Analog glow era',
    era_desc: 'Another fictional year used only by this test.',
    diversity_index: 57.5,
  },
];

function renderWrapped(yearlyEras: YearlyEra[]) {
  window.localStorage.setItem('nml_lang', 'en');
  const data = { yearly_eras: yearlyEras } as unknown as MusicDnaData;
  return render(
    <AppProvider>
      <WrappedCard data={data} />
    </AppProvider>,
  );
}

describe('WrappedCard', () => {
  beforeAll(() => {
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('opens on the year with the most plays and shows its artist, anthem and counts', () => {
    renderWrapped(eras);

    // 2025 has more plays than 2024, so it is the default card.
    expect(screen.getByRole('heading', { level: 3, name: /2025/ })).toBeInTheDocument();
    expect(screen.getAllByText('Velvet Circuit').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Midnight Antenna').length).toBeGreaterThan(0);
    expect(screen.getByText('4,321')).toBeInTheDocument();
    expect(screen.getAllByText('98').length).toBeGreaterThan(0);
    expect(screen.getAllByText('876').length).toBeGreaterThan(0);
    expect(screen.getByText('57.5%')).toBeInTheDocument();
    // The other year stays one tap away, it is not merged into this card.
    expect(screen.queryByText('Glass Comet')).not.toBeInTheDocument();
  });

  it('switches the whole card when another year pill is chosen', async () => {
    renderWrapped(eras);

    fireEvent.click(screen.getByRole('button', { name: '2024' }));

    expect(await screen.findByText('Glass Comet')).toBeInTheDocument();
    expect(screen.getAllByText('Neon Orchard').length).toBeGreaterThan(0);
    expect(screen.getByText('1,234')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Midnight Antenna')).not.toBeInTheDocument());
  });

  it('renders nothing instead of inventing a year when the archive has no eras', () => {
    const { container } = renderWrapped([]);
    expect(container).toBeEmptyDOMElement();
  });
});
