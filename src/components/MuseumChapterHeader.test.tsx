import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import musicData from '../data/music_dna_mock.json';
import type { MusicDnaData } from '../types';
import MuseumChapterHeader, { MUSEUM_CHAPTER_TABS } from './MuseumChapterHeader';

const data = musicData as unknown as MusicDnaData;

describe('MuseumChapterHeader', () => {
  afterEach(cleanup);

  it('turns the active room and real archive values into a cinematic prelude', () => {
    render(<MuseumChapterHeader activeTab="dashboard" data={data} lang="es" />);

    const chapter = screen.getByTestId('museum-chapter');
    expect(chapter).toHaveAttribute('data-chapter', 'dashboard');
    expect(chapter).toHaveAttribute('data-motif', 'atlas');
    expect(chapter).toHaveAttribute('data-density', 'compact');
    expect(screen.getByRole('heading', { name: 'Sala de Control', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText(data.core_metrics.total_plays.toLocaleString('es-ES'))).toHaveLength(1);
    expect(screen.getByText(data.core_metrics.unique_artists.toLocaleString('es-ES'))).toBeInTheDocument();
    expect(screen.getByText('entradas del catálogo')).toBeInTheDocument();
    expect(screen.queryByText('artistas únicos')).not.toBeInTheDocument();
    expect(screen.getAllByRole('definition')).toHaveLength(2);
  });

  it('changes its language, palette identity and data focus with the active chapter', () => {
    const { rerender } = render(<MuseumChapterHeader activeTab="dashboard" data={data} lang="en" />);

    rerender(<MuseumChapterHeader activeTab="eras" data={data} lang="en" />);

    const chapter = screen.getByTestId('museum-chapter');
    const years = data.yearly_eras.map(era => era.year);
    const expectedRange = `${Math.min(...years)}—${Math.max(...years)}`;
    expect(chapter).toHaveAttribute('data-chapter', 'eras');
    expect(chapter).toHaveAttribute('data-motif', 'timeline');
    expect(screen.getByRole('heading', { name: 'The Era Archive', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText(expectedRange)).not.toHaveLength(0);
  });

  it('supports a cinematic expedition portal without changing its room evidence', () => {
    render(<MuseumChapterHeader activeTab="artist" data={data} lang="en" density="cinematic" routePosition={{ current: 7, total: 9 }} />);

    const chapter = screen.getByTestId('museum-chapter');
    expect(chapter).toHaveAttribute('data-density', 'cinematic');
    expect(chapter).toHaveClass('museum-chapter--cinematic');
    expect(screen.getAllByRole('definition')).toHaveLength(2);
    expect(screen.getByText('Chapter 07', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('07 / 9')).toBeInTheDocument();
  });

  it.each([
    ['en', 'time span', 'highest-volume observed year', 'Unavailable'],
    ['es', 'arco temporal', 'año observado con más reproducciones', 'No disponible'],
    ['he', 'טווח הזמן', 'השנה הנצפית עם מספר ההשמעות הגבוה ביותר', 'לא זמין'],
  ] as const)('shows localized unavailable timeline evidence in %s instead of core max_year', (lang, spanLabel, peakLabel, unavailable) => {
    const emptyTimeline: MusicDnaData = {
      ...data,
      core_metrics: { ...data.core_metrics, max_year: 2026 },
      yearly_eras: [],
    };

    render(<MuseumChapterHeader activeTab="eras" data={emptyTimeline} lang={lang} />);

    expect(screen.getByText(spanLabel)).toBeInTheDocument();
    expect(screen.getByText(peakLabel)).toBeInTheDocument();
    expect(screen.getAllByText(unavailable)).toHaveLength(2);
    expect(document.body).not.toHaveTextContent('2026');
    expect(document.body).not.toHaveTextContent(/peak activity year/i);
  });

  it('uses artist origins for the cultural room and never listener-location telemetry', () => {
    const legacyData: MusicDnaData = {
      ...data,
      artist_origin_countries: undefined,
      countries: [{ country: 'Listenerland', plays: data.core_metrics.total_plays }],
      top_artists: [{ ...data.top_artists[0], country: 'Artistland', plays: 99 }],
    };

    render(<MuseumChapterHeader activeTab="cultural" data={legacyData} lang="en" />);

    expect(screen.getByText('Artistland')).toBeInTheDocument();
    expect(screen.queryByText('Listenerland')).not.toBeInTheDocument();
  });

  it('renders the chapter, metrics and accessibility copy in Hebrew RTL', () => {
    render(<MuseumChapterHeader activeTab="dashboard" data={data} lang="he" />);

    const chapter = screen.getByTestId('museum-chapter');
    expect(chapter).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('heading', { name: 'חדר הבקרה', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('פרק 01', { exact: false })).toBeInTheDocument();
    expect(screen.getByLabelText('אותות מהארכיון')).toBeInTheDocument();
    expect(screen.getByText('סך ההשמעות')).toBeInTheDocument();
    expect(screen.getAllByText(data.core_metrics.total_plays.toLocaleString('he-IL'))).toHaveLength(1);
  });

  it('labels Pulse metrics as historical evidence instead of live activity', () => {
    render(<MuseumChapterHeader activeTab="pulse" data={data} lang="en" />);

    expect(screen.getByText('Dated listening signal')).toBeInTheDocument();
    expect(screen.getByText('all-time daily record')).toBeInTheDocument();
    expect(screen.getByText('lifetime active days')).toBeInTheDocument();
    expect(screen.queryByText('Present-tense signal')).not.toBeInTheDocument();
  });

  it('isolates the chapter counter from Hebrew bidirectional reordering', () => {
    const { container } = render(
      <MuseumChapterHeader activeTab="dashboard" data={data} lang="he" routePosition={{ current: 3, total: 10 }} />,
    );

    expect(container.querySelector('.museum-chapter__footer bdi[dir="ltr"]'))
      .toHaveTextContent('03 / 10');
  });

  it('does not present an unclassified bucket as a dominant musical language', () => {
    const fixture: MusicDnaData = {
      ...data,
      top_genres: [{ name: 'Unclassified', plays: data.core_metrics.total_plays }],
      top_artists: data.top_artists.map(artist => ({ ...artist, genre: 'Unclassified' })),
    };

    render(<MuseumChapterHeader activeTab="personality" data={fixture} lang="he" />);

    expect(screen.getByText('לא זמין')).toBeInTheDocument();
    expect(screen.queryByText('לא מסווג')).not.toBeInTheDocument();
    expect(screen.queryByText('Unclassified')).not.toBeInTheDocument();
    expect(fixture.top_genres[0].name).toBe('Unclassified');
  });

  it('keeps every museum room visually distinct and leaves hero/upload unduplicated', () => {
    const motifs = new Set<string>();
    const { rerender } = render(<MuseumChapterHeader activeTab={MUSEUM_CHAPTER_TABS[0]} data={data} lang="es" />);

    MUSEUM_CHAPTER_TABS.forEach(tab => {
      rerender(<MuseumChapterHeader activeTab={tab} data={data} lang="es" />);
      const chapter = screen.getByTestId('museum-chapter');
      motifs.add(chapter.dataset.motif ?? '');
      expect(chapter.querySelectorAll('.nml-dial')).toHaveLength(1);
      expect(chapter.querySelector('.nml-foil')).toHaveAttribute('d');
      expect(chapter.querySelectorAll('.nml-level')).toHaveLength(10);
    });

    expect(motifs.size).toBe(MUSEUM_CHAPTER_TABS.length);

    rerender(<MuseumChapterHeader activeTab="hero" data={data} lang="es" />);
    expect(screen.queryByTestId('museum-chapter')).not.toBeInTheDocument();

    rerender(<MuseumChapterHeader activeTab="upload" data={data} lang="es" />);
    expect(screen.queryByTestId('museum-chapter')).not.toBeInTheDocument();
  });
});
