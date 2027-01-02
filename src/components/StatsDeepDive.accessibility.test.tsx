import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StatsDeepDive from './StatsDeepDive';
import { AppProvider } from '../context/AppContext';
import defaultMusicData from '../data/music_dna_compiled.json';
import type { MusicDnaData } from '../types';
import { buildGenreDistribution } from '../utils/chartIntegrity';

vi.mock('recharts', () => {
  const Container = ({ children }: PropsWithChildren) => <div>{children}</div>;
  const Empty = () => null;
  return {
    ResponsiveContainer: Container,
    BarChart: Container,
    Bar: Container,
    XAxis: Empty,
    YAxis: Empty,
    Tooltip: Empty,
    Cell: Empty,
    RadarChart: Container,
    PolarGrid: Empty,
    PolarAngleAxis: Empty,
    Radar: Empty,
    AreaChart: Container,
    Area: Empty,
    CartesianGrid: Empty,
    Treemap: Empty,
  };
});
vi.mock('./DailyHeatmap', () => ({ default: () => null }));
vi.mock('./YearlyErasTable', () => ({ default: () => null }));
vi.mock('./GenreArt', () => ({ default: () => null }));
vi.mock('./CountUp', () => ({ default: ({ target }: { target: number }) => <>{target}</> }));
vi.mock('./SectionNarrative', () => ({ default: () => null }));
vi.mock('./chartKit', () => ({
  axisProps: () => ({}),
  gridStroke: () => '#000',
  useChartAnimation: () => ({ isAnimationActive: false }),
  ChartFrame: ({ children }: PropsWithChildren) => <div>{children}</div>,
  ChartCanvas: ({ children }: PropsWithChildren) => <div>{children}</div>,
  ChartSwap: ({ children }: PropsWithChildren) => <div>{children}</div>,
}));

const data = defaultMusicData as unknown as MusicDnaData;

describe('StatsDeepDive monthly matrix accessibility', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('uses one keyboard stop per year instead of one per month', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <StatsDeepDive data={data} />
      </AppProvider>,
    );

    const yearRows = screen.getAllByRole('button', { name: /Show \d{4} monthly breakdown/i });
    const monthCells = Array.from(document.querySelectorAll('[title*="plays"]'));
    expect(yearRows).toHaveLength(data.yearly_eras.length);
    expect(monthCells).toHaveLength(data.yearly_eras.length * 12);
    expect(monthCells.every(cell => !cell.hasAttribute('tabindex'))).toBe(true);
    expect(monthCells.every(cell => cell.getAttribute('aria-hidden') === 'true')).toBe(true);

    const targetRow = yearRows[0];
    targetRow.focus();
    await user.keyboard('{Enter}');
    expect(targetRow).toHaveAttribute('aria-pressed', 'true');
  });

  it('labels each annual stop in Spanish', () => {
    window.localStorage.setItem('nml_lang', 'es');
    render(
      <AppProvider>
        <StatsDeepDive data={data} />
      </AppProvider>,
    );

    expect(screen.getAllByRole('button', { name: /Ver desglose mensual de \d{4}/i }))
      .toHaveLength(data.yearly_eras.length);
  });

  it('describes the full-catalog ratio as artist-name entries while preserving annual artist counts', () => {
    render(
      <AppProvider>
        <StatsDeepDive data={data} />
      </AppProvider>,
    );

    expect(screen.getByText('Artist-name entries per 1,000 plays')).toBeInTheDocument();
    expect(screen.getByText('Distinct artist names')).toBeInTheDocument();
    expect(screen.queryByText('Artists per 1000 plays')).not.toBeInTheDocument();
  });

  it('keeps Unclassified separate and names the grouped genre tail in Spanish', () => {
    window.localStorage.setItem('nml_lang', 'es');
    render(
      <AppProvider>
        <StatsDeepDive data={data} />
      </AppProvider>,
    );

    const distribution = buildGenreDistribution(
      data.top_genres,
      data.core_metrics.total_plays,
      20,
    );
    expect(screen.getByTestId('stats-genre-treemap'))
      .toHaveAttribute('data-grouped-family-count', String(distribution.groupedFamilyCount));
    expect(screen.getByTestId('stats-genre-treemap'))
      .toHaveAttribute('data-grouped-plays', String(distribution.groupedPlays));
    expect(screen.getByTestId('stats-genre-treemap-summary'))
      .toHaveTextContent(`${distribution.groupedFamilyCount} familias clasificadas más pequeñas`);
    expect(screen.getByTestId('stats-genre-treemap-summary'))
      .toHaveTextContent('“Sin clasificar” permanece separado');
    expect(screen.getByTestId('stats-genre-treemap-summary')).not.toHaveTextContent('incluye Otros');
  });
});

describe('StatsDeepDive shelf of years', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('holds one button per year inside a single labelled region that a keyboard can scroll', () => {
    render(
      <AppProvider>
        <StatsDeepDive data={data} />
      </AppProvider>,
    );

    const region = screen.getByRole('region', { name: 'Shelf of years, scrolls sideways' });
    expect(region).toHaveAttribute('tabindex', '0');
    const piles = within(region).getAllByRole('button');
    expect(piles).toHaveLength(data.yearly_eras.length);
    expect(piles.filter(pile => pile.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
  });

  it('keeps the shelf, the month rows and the year buttons on the same year', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <StatsDeepDive data={data} />
      </AppProvider>,
    );

    const { year } = data.yearly_eras[0];
    await user.click(screen.getByRole('button', { name: `Show ${year} monthly breakdown` }));
    const region = screen.getByRole('region', { name: 'Shelf of years, scrolls sideways' });
    const picker = screen.getByRole('group', { name: 'Choose a year' });
    expect(within(region).getByRole('button', { name: new RegExp(`^${year}:`) })).toHaveAttribute('aria-pressed', 'true');
    expect(within(picker).getByRole('button', { name: String(year) })).toHaveAttribute('aria-pressed', 'true');
    expect(within(picker).getAllByRole('button', { pressed: true })).toHaveLength(1);
  });

  it('opens with the years and leaves the whole-archive figures for later', () => {
    render(
      <AppProvider>
        <StatsDeepDive data={data} />
      </AppProvider>,
    );

    const figure = screen.getByText('Consistency');
    const region = screen.getByRole('region', { name: 'Shelf of years, scrolls sideways' });
    expect(region.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const label of ['Consistency', 'Catalog breadth', 'Obsession', 'Peak Year']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });
});
