import type { PropsWithChildren } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AppProvider } from '../context/AppContext';
import { ExperienceProvider } from '../context/ExperienceContext';
import musicData from '../data/music_dna_compiled.json';
import type { MusicDnaData } from '../types';
import {
  EXPERIENCE_DEPTH_STORAGE_KEY,
  type ExperienceDepth,
} from './shell/museumNavigation';
import ArtistIdentity from './ArtistIdentity';
import CulturalMap from './CulturalMap';
import DataQualityCenter from './DataQualityCenter';
import EmotionalMap from './EmotionalMap';
import EraExplorer from './EraExplorer';
import HiddenInsights from './HiddenInsights';
import PersonalityRadar from './PersonalityRadar';
import SpotifyVsLastfm from './SpotifyVsLastfm';
import TopHistorico from './TopHistorico';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('html-to-image', () => ({ toPng: vi.fn() }));
vi.mock('recharts', () => {
  const Container = ({ children }: PropsWithChildren) => <div>{children}</div>;
  const Empty = () => null;

  return {
    ResponsiveContainer: Container,
    BarChart: Container,
    RadarChart: Container,
    ScatterChart: Container,
    AreaChart: Container,
    Bar: Empty,
    XAxis: Empty,
    YAxis: Empty,
    Tooltip: Empty,
    Cell: Empty,
    Area: Empty,
    CartesianGrid: Empty,
    Treemap: Empty,
    PolarGrid: Empty,
    PolarAngleAxis: Empty,
    Radar: Empty,
    Scatter: Empty,
    ZAxis: Empty,
  };
});

const data = musicData as unknown as MusicDnaData;

function renderInLang(
  ui: React.ReactElement,
  lang: 'es' | 'en',
  experienceDepth: ExperienceDepth = 'explore',
) {
  localStorage.setItem('nml_lang', lang);
  localStorage.setItem(EXPERIENCE_DEPTH_STORAGE_KEY, experienceDepth);
  return render(
    <AppProvider>
      <ExperienceProvider>{ui}</ExperienceProvider>
    </AppProvider>,
  );
}

describe('bilingual dataset text', () => {
  beforeAll(() => {
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });

    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
  });

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('translates deep dataset prose in English mode', () => {
    renderInLang(<EraExplorer data={data} />, 'en');
    expect(screen.getByText(/alternative rap-pop and modern high-energy sounds/i)).toBeInTheDocument();
    expect(screen.queryByText(/rap-pop alternativo/i)).not.toBeInTheDocument();

    cleanup();
    renderInLang(<PersonalityRadar data={data} />, 'en');
    expect(screen.getByRole('button', { name: 'Texture (16)' })).toBeInTheDocument();
    expect(screen.getByText(/Recurring listening of dense expressive textures, led by Deafheaven/i)).toBeInTheDocument();
    expect(screen.queryByText(/Escucha recurrente de texturas emocionales densas/i)).not.toBeInTheDocument();

    cleanup();
    renderInLang(<ArtistIdentity data={data} />, 'en');
    expect(screen.getAllByText(/A fusion of Post-Hardcore and Melodic Metalcore/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Noise Portal/i)).toBeInTheDocument();
    expect(screen.getByText('Sonic Gene Matrix')).toBeInTheDocument();
    expect(screen.getByText('Expandable Artist Dossier')).toBeInTheDocument();
    expect(screen.queryByText(/Fusión de Post-Hardcore/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Portal de Ruido/i)).not.toBeInTheDocument();
  });

  it('renders the expanded artist dossier in Spanish', () => {
    renderInLang(<ArtistIdentity data={data} />, 'es');

    expect(screen.getByText('Matriz de genes sonoros')).toBeInTheDocument();
    expect(screen.getByText('Dossier expandible del artista')).toBeInTheDocument();
    expect(screen.getByText('Arquitectura sonora')).toBeInTheDocument();
    expect(screen.queryByText('Expandable Artist Dossier')).not.toBeInTheDocument();
  });

  it('renders the expanded Emotional Map observatory in both languages', () => {
    renderInLang(<EmotionalMap data={data} />, 'en');

    expect(screen.getByText('Heuristic emotional mix')).toBeInTheDocument();
    expect(screen.getByText('Leading estimated mode')).toBeInTheDocument();
    expect(screen.getByText('Heuristic distribution')).toBeInTheDocument();
    expect(screen.getByText('Emotional Quadrant Guide')).toBeInTheDocument();
    expect(screen.getByText('Selected Interpretive Dossier')).toBeInTheDocument();
    expect(screen.getByText('Listening Prompts')).toBeInTheDocument();
    expect(screen.getByText('Worldbuilding')).toBeInTheDocument();

    cleanup();
    renderInLang(<EmotionalMap data={data} />, 'es');

    expect(screen.getByText('Mezcla emocional heurística')).toBeInTheDocument();
    expect(screen.getByText('Modo estimado principal')).toBeInTheDocument();
    expect(screen.getByText('Distribución heurística')).toBeInTheDocument();
    expect(screen.getByText('Guía de cuadrantes emocionales')).toBeInTheDocument();
    expect(screen.getByText('Dossier interpretativo seleccionado')).toBeInTheDocument();
    expect(screen.getByText('Propuestas de escucha')).toBeInTheDocument();
    expect(screen.getByText('Construcción de mundos')).toBeInTheDocument();
  });

  // This integration case mounts the full chart-heavy artist dossier twice.
  // Keep its budget local so parallel full-suite runs do not become flaky.
  it('renders the enriched artist encyclopedia in Top Historico in both languages', async () => {
    renderInLang(<TopHistorico data={data} />, 'en');
    await screen.findByText('Sheffield, England');

    expect(screen.getByText('Artist Dossier')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'All-Time Top' })).not.toBeInTheDocument();
    expect(screen.getByText('Top 20 Comparison').closest('details')).not.toHaveAttribute('open');
    expect(screen.getByText('Emotional filter')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Artists', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Archive role')).toBeInTheDocument();
    expect(screen.getByText('Emotional engine')).toBeInTheDocument();
    expect(screen.getByText('Extended emotional biography')).toBeInTheDocument();
    expect(screen.getByText('Catalog footprint')).toBeInTheDocument();
    expect(screen.getByText('Deep listening path')).toBeInTheDocument();
    expect(screen.getByText('Archive anchor')).toBeInTheDocument();
    expect(screen.getByText('Legal listening station')).toBeInTheDocument();
    expect(screen.getByText('Source status')).toBeInTheDocument();
    expect(screen.getByText('Quick actions')).toBeInTheDocument();
    expect(screen.getByText('Connected artists in your archive')).toBeInTheDocument();
    expect(screen.getByText('Sheffield, England')).toBeInTheDocument();
    expect(screen.getByText('Sempiternal')).toBeInTheDocument();
    expect(screen.getByText('2013')).toBeInTheDocument();

    cleanup();
    renderInLang(<TopHistorico data={data} />, 'es');

    expect(screen.getByText('Dossier de artista')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Top Histórico' })).not.toBeInTheDocument();
    expect(screen.getByText('Filtro emocional')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Artistas', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Rol en el archivo')).toBeInTheDocument();
    expect(screen.getByText('Motor emocional')).toBeInTheDocument();
    expect(screen.getByText('Biografía emocional extendida')).toBeInTheDocument();
    expect(screen.getByText('Huella de catálogo')).toBeInTheDocument();
    expect(screen.getByText('Ruta de escucha profunda')).toBeInTheDocument();
    expect(screen.getByText('Ancla del archivo')).toBeInTheDocument();
    expect(screen.getByText('Estación de escucha legal')).toBeInTheDocument();
    expect(screen.getByText('Estado de fuentes')).toBeInTheDocument();
    expect(screen.getByText('Accesos rápidos')).toBeInTheDocument();
    expect(screen.getByText('Artistas conectados en tu archivo')).toBeInTheDocument();
    expect(screen.getByText('Sheffield, Inglaterra')).toBeInTheDocument();
    expect(screen.queryByText('Artist Dossier')).not.toBeInTheDocument();
  }, 45_000);

  it('renders the album dossier in Top Historico in both languages', async () => {
    const english = renderInLang(<TopHistorico data={data} />, 'en');
    const englishAlbums = english.container.querySelector<HTMLButtonElement>('[data-top-tab="albums"]');
    expect(englishAlbums).not.toBeNull();
    if (!englishAlbums) return;

    fireEvent.click(englishAlbums);
    expect(await screen.findByText('Album Dossier')).toBeInTheDocument();
    expect(screen.getByText('Emotional lens')).toBeInTheDocument();
    expect(screen.getByText('Suggested ritual')).toBeInTheDocument();
    expect(screen.getByText('Extended album reading')).toBeInTheDocument();
    expect(screen.getByText('Album context')).toBeInTheDocument();
    expect(screen.getByText('Artist tracks in your archive')).toBeInTheDocument();
    expect(screen.getByText('Open artist dossier')).toBeInTheDocument();

    cleanup();
    localStorage.clear();
    const spanish = renderInLang(<TopHistorico data={data} />, 'es');
    const spanishAlbums = spanish.container.querySelector<HTMLButtonElement>('[data-top-tab="albums"]');
    expect(spanishAlbums).not.toBeNull();
    if (!spanishAlbums) return;

    fireEvent.click(spanishAlbums);
    expect(await screen.findByText('Dossier de álbum')).toBeInTheDocument();
    expect(screen.getByText('Lente emocional')).toBeInTheDocument();
    expect(screen.getByText('Ritual sugerido')).toBeInTheDocument();
    expect(screen.getByText('Lectura extendida del álbum')).toBeInTheDocument();
    expect(screen.getByText('Contexto del álbum')).toBeInTheDocument();
    expect(screen.getByText('Canciones del artista en tu archivo')).toBeInTheDocument();
    expect(screen.getByText('Abrir dossier de artista')).toBeInTheDocument();
  }, 45_000);

  it('renders the track dossier in Top Historico in both languages', async () => {
    const english = renderInLang(<TopHistorico data={data} />, 'en');
    const englishTracks = english.container.querySelector<HTMLButtonElement>('[data-top-tab="canciones"]');
    expect(englishTracks).not.toBeNull();
    if (!englishTracks) return;

    fireEvent.click(englishTracks);
    expect(await screen.findByText('Track Dossier')).toBeInTheDocument();
    expect(screen.getByText('Emotional lens')).toBeInTheDocument();
    expect(screen.getByText('Suggested ritual')).toBeInTheDocument();
    expect(screen.getByText('Extended track reading')).toBeInTheDocument();
    expect(screen.getByText('Track reading')).toBeInTheDocument();
    expect(screen.getByText('Replay role')).toBeInTheDocument();
    expect(screen.getByText('More tracks by this artist')).toBeInTheDocument();
    expect(screen.getByText('Artist albums in your archive')).toBeInTheDocument();

    cleanup();
    localStorage.clear();
    const spanish = renderInLang(<TopHistorico data={data} />, 'es');
    const spanishTracks = spanish.container.querySelector<HTMLButtonElement>('[data-top-tab="canciones"]');
    expect(spanishTracks).not.toBeNull();
    if (!spanishTracks) return;

    fireEvent.click(spanishTracks);
    expect(await screen.findByText('Dossier de canción')).toBeInTheDocument();
    expect(screen.getByText('Lente emocional')).toBeInTheDocument();
    expect(screen.getByText('Ritual sugerido')).toBeInTheDocument();
    expect(screen.getByText('Lectura extendida de canción')).toBeInTheDocument();
    expect(screen.getByText('Lectura de la canción')).toBeInTheDocument();
    expect(screen.getByText('Rol de repetición')).toBeInTheDocument();
    expect(screen.getByText('Más canciones de este artista')).toBeInTheDocument();
    expect(screen.getByText('Álbumes del artista en tu archivo')).toBeInTheDocument();
  }, 60_000);

  it('localizes Cultural DNA labels and scene chips in both languages', () => {
    renderInLang(<CulturalMap data={data} />, 'en');
    expect(screen.getAllByText('English').length).toBeGreaterThan(0);
    expect(screen.getByText(/Synthwave France\/USA/i)).toBeInTheDocument();
    expect(screen.queryByText('Inglés')).not.toBeInTheDocument();

    cleanup();
    renderInLang(<CulturalMap data={data} />, 'es');
    expect(screen.getAllByText('Estados Unidos').length).toBeGreaterThan(0);
    expect(screen.getByText(/Synthwave Francia\/USA/i)).toBeInTheDocument();
    expect(screen.queryByText(/Internet Culture/i)).not.toBeInTheDocument();
  });

  it('shows the Deep Dive source quality note in Spanish wherever it appears', () => {
    const spanishNote = /Last\.fm es la línea temporal verificada principal/i;
    const englishLeak = /primary verified timeline/i;

    renderInLang(<DataQualityCenter data={data} />, 'es', 'deep-dive');
    expect(screen.getByText(spanishNote)).toBeInTheDocument();
    expect(screen.getByText('🧠 Cobertura del Cerebro Offline')).toBeInTheDocument();
    expect(screen.queryByText('🧠 Offline Brain Coverage')).not.toBeInTheDocument();
    expect(screen.queryByText(englishLeak)).not.toBeInTheDocument();

    cleanup();
    renderInLang(<HiddenInsights data={data} />, 'es', 'deep-dive');
    expect(screen.getByText(spanishNote)).toBeInTheDocument();
    expect(screen.queryByText(englishLeak)).not.toBeInTheDocument();

    cleanup();
    renderInLang(<SpotifyVsLastfm data={data} />, 'es', 'deep-dive');
    expect(screen.getByText(spanishNote)).toBeInTheDocument();
    expect(screen.queryByText(englishLeak)).not.toBeInTheDocument();
  });
});
