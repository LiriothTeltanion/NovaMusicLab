import { StrictMode } from 'react';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MuseumComparator from './MuseumComparator';
import { AppProvider } from '../context/AppContext';
import defaultMusicData from '../data/music_dna_compiled.json';
import type { MusicDnaData } from '../types';

const primary = defaultMusicData as unknown as MusicDnaData;

describe('MuseumComparator', () => {
  // Assertions below are Spanish copy - pin the language explicitly instead
  // of relying on whatever the app's default language happens to be.
  beforeEach(() => {
    window.localStorage.setItem('nml_lang', 'es');
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('shows the upload placeholder before a second museum is loaded', () => {
    render(
      <AppProvider>
        <MuseumComparator data={primary} primaryLabel="Museo de prueba" />
      </AppProvider>
    );

    expect(screen.getByText('Museo de prueba')).toBeInTheDocument();
    expect(screen.getByText('Sube un segundo museo')).toBeInTheDocument();
    expect(screen.queryByText('Coincidencia de nombres de artista')).toBeNull();
  });

  it("automatically compares a visitor archive with Kevin's public flagship", async () => {
    const artistCatalog = primary.top_artists.slice(0, 2).map(artist => ({
      artistKey: artist.name,
      name: artist.name,
      plays: artist.plays,
      automaticGenre: artist.genre || 'Unclassified',
      automaticFamily: artist.genre || 'Unclassified',
      country: artist.country || 'Unknown',
      source: artist.genre ? 'catalog' as const : 'unclassified' as const,
    }));
    const visitor = {
      ...primary,
      project: 'Visitor archive',
      core_metrics: { ...primary.core_metrics, unique_artists: 2 },
      top_artists: primary.top_artists.slice(0, 2),
      artist_genre_catalog: artistCatalog,
    };
    const flagship = {
      ...primary,
      core_metrics: { ...primary.core_metrics, unique_artists: 2 },
      top_artists: primary.top_artists.slice(0, 2),
    };

    render(
      <AppProvider>
        <MuseumComparator
          data={visitor}
          isPersonalArchive
          loadFlagshipCatalog={async () => artistCatalog}
          loadFlagshipDataset={async () => flagship}
          primaryLabel="Museo de Danny"
        />
      </AppProvider>
    );

    expect((await screen.findAllByText('Museo público de Kevin')).length).toBeGreaterThan(0);
    expect(screen.getByText('Referencia pública')).toBeInTheDocument();
    expect(screen.getByText('Coincidencia de nombres de artista')).toBeInTheDocument();
    expect(screen.getByText(/Cobertura completa · 2 vs 2 claves normalizadas de nombres de artista/)).toBeInTheDocument();
  });

  it('keeps the valid flagship comparison when the optional full catalog fails', async () => {
    const visitor = {
      ...primary,
      project: 'Visitor archive',
      core_metrics: { ...primary.core_metrics, unique_artists: 2 },
      top_artists: primary.top_artists.slice(0, 2),
    };
    const flagship = {
      ...primary,
      core_metrics: { ...primary.core_metrics, unique_artists: 6_413 },
      top_artists: primary.top_artists.slice(0, 2),
    };

    render(
      <AppProvider>
        <MuseumComparator
          data={visitor}
          isPersonalArchive
          loadFlagshipCatalog={async () => {
            throw new Error('catalog chunk unavailable');
          }}
          loadFlagshipDataset={async () => flagship}
          primaryLabel="Museo de Danny"
        />
      </AppProvider>
    );

    expect((await screen.findAllByText('Museo público de Kevin')).length).toBeGreaterThan(0);
    expect(screen.getByText('Referencia pública')).toBeInTheDocument();
    expect(screen.getByText(/Alcance visible solamente · 2\/2 vs 2\/6\.?413 entradas de nombres de artista/)).toBeInTheDocument();
    expect(screen.queryByText(/no se pudo cargar/i)).not.toBeInTheDocument();
  });

  it('computes and renders the comparison once a second CSV is uploaded', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <MuseumComparator data={primary} primaryLabel="Museo de prueba" />
      </AppProvider>
    );

    // "Bring Me the Horizon" is the primary dataset's top artist, so this row
    // guarantees at least one shared artist for the overlap section.
    const csv = [
      `Bring Me the Horizon,Album,Track One,01 Jan 2026 10:00`,
      `Brand New Artist,Album,Track Two,01 Jan 2026 11:00`,
    ].join('\n');
    const file = new File([csv], 'lastfm-export.csv', { type: 'text/csv' });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;

    await user.upload(input, file);

    await waitFor(() => expect(screen.getByText('Coincidencia de nombres de artista')).toBeInTheDocument());
    expect(screen.getByText('Moods Enfrentados')).toBeInTheDocument();
    expect(screen.getByText('Métricas Lado a Lado')).toBeInTheDocument();
    expect(screen.getByText(/1 claves normalizadas aparecen en ambos museos/)).toBeInTheDocument();
  });

  it('clears the second museum and returns to the placeholder', async () => {
    const user = userEvent.setup();
    render(
      <AppProvider>
        <MuseumComparator data={primary} primaryLabel="Museo de prueba" />
      </AppProvider>
    );

    const csv = 'Bring Me the Horizon,Album,Track One,01 Jan 2026 10:00';
    const file = new File([csv], 'lastfm-export.csv', { type: 'text/csv' });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, file);
    await waitFor(() => expect(screen.getByText('Coincidencia de nombres de artista')).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Quitar museo B' }));

    expect(screen.getByText('Sube un segundo museo')).toBeInTheDocument();
    expect(screen.queryByText('Coincidencia de nombres de artista')).toBeNull();
  });

  it('uses RTL composition without altering archive names in Hebrew', async () => {
    window.localStorage.setItem('nml_lang', 'he');
    const { container } = render(
      <AppProvider>
        <MuseumComparator data={primary} primaryLabel="Kevin Music Museum" />
      </AppProvider>
    );

    expect(await screen.findByText('העלה מוזיאון שני')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('dir', 'rtl');
    expect(screen.getByText('Kevin Music Museum')).toBeInTheDocument();
    expect(screen.getByText(primary.top_artists[0].name)).toBeInTheDocument();
  });
});

describe('MuseumComparator, two covers face to face', () => {
  const csvFile = (rows: string[], name = 'lastfm-export.csv') => new File([rows.join('\n')], name, { type: 'text/csv' });
  /** One play a minute, so that no two rows are the same listen. */
  const plays = (artist: string, album: string, track: string, count: number, month = 'Jan') => (
    Array.from({ length: count }, (_, index) => (
      `${artist},${album},${track},01 ${month} 2026 10:${String(index).padStart(2, '0')}`
    ))
  );
  const friend = [
    ...plays('Deafheaven', 'Infinite Granite', 'In Blur', 9),
    ...plays('Bring Me the Horizon', 'amo', 'mantra', 5, 'Feb'),
    ...plays('Nobody Else Hears', 'Unpictured', 'Alone', 3, 'Mar'),
  ];
  const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;
  const dropZone = () => document.querySelector('.museums-facing') as HTMLElement;

  function renderRoom(props: Partial<React.ComponentProps<typeof MuseumComparator>> = {}, lang = 'es') {
    window.localStorage.setItem('nml_lang', lang);
    return render(
      <AppProvider>
        <MuseumComparator data={primary} primaryLabel="Museo de prueba" {...props} />
      </AppProvider>,
    );
  }
  async function renderPair(rows = friend, lang = 'es', props: Partial<React.ComponentProps<typeof MuseumComparator>> = {}) {
    const view = renderRoom(props, lang);
    // Hebrew is a lazy catalogue, so the room can be a moment late.
    await waitFor(() => expect(fileInput()).not.toBeNull());
    await userEvent.setup().upload(fileInput(), csvFile(rows));
    await waitFor(() => expect(view.container.querySelector('[data-comparison-scope]')).not.toBeNull());
    return view;
  }

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('opens with the most played record and a sentence about its artist', () => {
    renderRoom();

    const [record] = primary.top_albums;
    expect(screen.getByRole('img', { name: `${record.title}, ${record.artist}` })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent(record.artist);
    expect(screen.getByText('Plays totales')).toBeInTheDocument();
  });

  it('opens the file dialog from the keyboard', async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    renderRoom();

    const button = screen.getByRole('button', { name: /Sube un segundo museo/ });
    expect(button).toHaveAccessibleDescription(/Arrastra un backup de Nova/);
    button.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('takes a file dropped on the sleeve and says so while it hovers', async () => {
    renderRoom();
    const leaveTowards = (target: Element) => {
      const event = createEvent.dragLeave(dropZone());
      // jsdom has no DragEvent, so the element the pointer goes to is set by hand.
      Object.defineProperty(event, 'relatedTarget', { value: target });
      fireEvent(dropZone(), event);
    };

    fireEvent.dragEnter(dropZone(), { dataTransfer: { files: [] } });
    expect(dropZone()).toHaveAttribute('data-over', 'true');
    expect(screen.getByText('Suelta el archivo aquí')).toBeInTheDocument();
    // Moving onto a child of the sleeve is not leaving it.
    leaveTowards(screen.getByText('Sube un segundo museo'));
    expect(dropZone()).toHaveAttribute('data-over', 'true');
    leaveTowards(document.body);
    expect(dropZone()).toHaveAttribute('data-over', 'false');

    fireEvent.drop(dropZone(), { dataTransfer: { files: [csvFile(friend)] } });
    expect(await screen.findByText('Coincidencia de nombres de artista')).toBeInTheDocument();
  });

  it('tells what went wrong on the sleeve and keeps it ready for another file', async () => {
    renderRoom();

    fireEvent.drop(dropZone(), { dataTransfer: { files: [new File(['hola'], 'notas.txt', { type: 'text/plain' })] } });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/sube un CSV de Last\.fm/);
    expect(dropZone()).toContainElement(alert);

    fireEvent.drop(dropZone(), { dataTransfer: { files: [new File(['{'], 'roto.json', { type: 'application/json' })] } });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/no tiene un formato válido|registros válidos/));

    fireEvent.drop(dropZone(), { dataTransfer: { files: [csvFile(friend)] } });
    expect(await screen.findByText('Coincidencia de nombres de artista')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('announces the public museum while it opens, and offers it again when it fails', async () => {
    let fail: (reason: Error) => void = () => undefined;
    const loadFlagshipDataset = vi.fn()
      .mockImplementationOnce(() => new Promise<MusicDnaData>((_, reject) => { fail = reject; }))
      .mockResolvedValueOnce(primary);
    renderRoom({ isPersonalArchive: true, loadFlagshipDataset });

    expect(within(dropZone()).getByRole('status')).toHaveTextContent('Abriendo el museo público de Kevin para comparar…');
    expect(screen.queryByRole('button', { name: 'Comparar con el museo público de Kevin' })).not.toBeInTheDocument();

    fail(new Error('offline'));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el museo público de Kevin');
    expect(dropZone()).toContainElement(screen.getByRole('button', { name: 'Comparar con el museo público de Kevin' }));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Comparar con el museo público de Kevin' }));
    expect(await screen.findByText('Referencia pública')).toBeInTheDocument();
    expect(loadFlagshipDataset).toHaveBeenCalledTimes(2);
  });

  it('still opens the public museum when the room is mounted twice, as in development', async () => {
    window.localStorage.setItem('nml_lang', 'es');
    render(
      <StrictMode>
        <AppProvider>
          <MuseumComparator
            data={primary}
            isPersonalArchive
            loadFlagshipDataset={async () => primary}
            primaryLabel="Museo de prueba"
          />
        </AppProvider>
      </StrictMode>,
    );
    expect(await screen.findByText('Referencia pública')).toBeInTheDocument();
  });

  it('meets in the middle: one sentence, one count and the shared covers', async () => {
    await renderPair();

    // Both most played records are the same one, which says more than any total.
    expect(screen.getAllByRole('heading', { level: 2 })[0])
      .toHaveTextContent(/El disco más oído es el mismo en los dos museos, .Infinite Granite. de .Deafheaven./);
    expect(screen.getByText('nombres a la vista suenan en los dos museos')).toBeInTheDocument();
    const couples = screen.getByRole('list', { name: 'Nombres compartidos' });
    expect(within(couples).getAllByRole('listitem')).toHaveLength(2);
    expect(couples.querySelectorAll('.ev-tile')).toHaveLength(4);
  });

  it('keeps every shared artist reachable as a chart, a link and a table', async () => {
    await renderPair();

    const table = screen.getByRole('region', { name: /Tabla de artistas en común/, hidden: true });
    const row = within(table).getByRole('row', { name: /Deafheaven/, hidden: true });
    const total = primary.top_artists.find(artist => artist.name === 'Deafheaven')!.plays;
    expect(row).toHaveTextContent(total.toLocaleString('es-ES', { useGrouping: 'always' }));
    expect(row).toHaveTextContent('Infinite Granite');
    expect(screen.getAllByRole('button', { name: 'Deafheaven' }).length).toBeGreaterThan(0);
    // A museum thousands of times bigger would flatten every other bar.
    expect(screen.getByText(/cada barra muestra qué parte de su propio museo ocupa cada artista/)).toBeInTheDocument();
  });

  it('links only to the artist rooms the active museum has', async () => {
    const catalog = [...primary.top_artists.slice(0, 3), { name: 'Deep Cut', plays: 2, genre: '', country: '' }]
      .map(artist => ({
        artistKey: artist.name,
        name: artist.name,
        plays: artist.plays,
        automaticGenre: artist.genre || 'Unclassified',
        automaticFamily: artist.genre || 'Unclassified',
        country: artist.country || 'Unknown',
        source: 'catalog' as const,
      }));
    await renderPair([...friend, ...plays('Deep Cut', 'Basement', 'Tape', 7, 'Apr')], 'es', {
      loadFlagshipCatalog: async () => catalog,
    });

    await waitFor(() => expect(screen.getAllByText('Deep Cut').length).toBeGreaterThan(1));
    expect(screen.getAllByRole('button', { name: 'Deafheaven' }).length).toBeGreaterThan(0);
    // Ranked nowhere in this museum: a link would open on somebody else.
    expect(screen.queryByRole('button', { name: 'Deep Cut' })).not.toBeInTheDocument();
  });

  it('marks the scope once, in code and in plain words', async () => {
    const { container } = await renderPair();
    const scope = container.querySelectorAll('[data-comparison-scope]');
    expect(scope).toHaveLength(1);
    expect(scope[0]).toHaveAttribute('data-comparison-scope', 'partial');
    expect(screen.getByText(/puede haber más artistas en común de los que ves aquí/)).toBeInTheDocument();
  });

  it('shows what only one museum plays without calling it exclusive', async () => {
    await renderPair();
    expect(screen.getByRole('heading', { level: 2, name: /Entre los nombres a la vista/ })).toHaveTextContent('Nobody Else Hears');
    expect(screen.getByRole('heading', { level: 3, name: /Solo en .*Last\.fm.*: 1 nombre$/ })).toBeInTheDocument();
  });

  it('warns that an artist written two ways can stand on both sides, when both sides have one', async () => {
    const note = /un artista escrito de dos formas/;
    await renderPair();
    expect(screen.getByText(note)).toBeInTheDocument();
    cleanup();

    // Everything this friend plays is also in the first museum, so there is no second side to warn about.
    await renderPair(plays('Deafheaven', 'Infinite Granite', 'In Blur', 9));
    expect(screen.queryByText(note)).toBeNull();
  });

  it('says it plainly when the two museums have nothing in common', async () => {
    const { container } = await renderPair(plays('Nobody Else Hears', 'Unpictured', 'Alone', 4));

    expect(container.querySelector('.museums-stage')).toHaveAttribute('data-state', 'apart');
    expect(screen.getByText('Ningún nombre de artista se repite entre ambos museos todavía.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /^Se compararon .* nombres del museo A con 1 del museo B$/ })).toBeInTheDocument();
    expect(container.querySelector('.museums-wings')).toBeNull();
    expect(screen.getByText('Coincidencia de nombres de artista')).toBeInTheDocument();
    expect(screen.getByText('Métricas Lado a Lado')).toBeInTheDocument();
  });

  it('hands the keyboard to what replaces the control that was pressed', async () => {
    const { container } = await renderPair();
    await waitFor(() => expect(container.querySelector('.museums-stage')).toHaveFocus());

    await userEvent.setup().click(screen.getByRole('button', { name: 'Quitar museo B' }));
    expect(screen.getByRole('button', { name: /Sube un segundo museo/ })).toHaveFocus();
  });

  it('follows the interface language after the public museum has arrived', async () => {
    renderRoom({ isPersonalArchive: true, loadFlagshipDataset: async () => primary }, 'en');
    expect((await screen.findAllByText("Kevin's public flagship")).length).toBeGreaterThan(0);
    // One heading per museum: the charts repeat the names without adding headings.
    expect(screen.getAllByRole('heading', { name: "Kevin's public flagship" })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { name: 'Museo de prueba' })).toHaveLength(1);
  });

  it('reads right to left in Hebrew with every name and number in place', async () => {
    const { container } = await renderPair(friend, 'he');

    expect(container.firstElementChild).toHaveAttribute('dir', 'rtl');
    expect(screen.getByText('חפיפת שמות אמנים')).toBeInTheDocument();
    expect(screen.getAllByText('Deafheaven').length).toBeGreaterThan(1);
    expect(container.textContent).not.toMatch(/undefined|NaN|null|\[object/);
    for (const bars of container.querySelectorAll('.museums-metrics__bars')) expect(bars).toHaveClass('nova-data-ltr');
  });

  it('looks intentional with an empty museum, and with one that is a single artist', async () => {
    const empty = {
      ...primary,
      core_metrics: Object.fromEntries(Object.keys(primary.core_metrics).map(key => [key, 0])),
      top_artists: [], top_albums: [], top_tracks: [], yearly_eras: [], obsessions: [],
    } as unknown as MusicDnaData;
    const first = renderRoom({ data: empty });
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Este museo todavía no tiene música que mostrar');
    expect(screen.getByText('Aquí todavía no ha sonado nada')).toBeInTheDocument();
    expect(first.container.textContent).not.toMatch(/undefined|NaN/);
    await userEvent.setup().upload(fileInput(), csvFile(friend));
    expect(await screen.findByRole('heading', { level: 2, name: 'Solo el museo B tiene música para comparar' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Todavía no hay dos moods que comparar' })).toBeInTheDocument();
    const sentences = screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent);
    expect(new Set(sentences).size).toBe(sentences.length);
    expect(first.container.textContent).not.toMatch(/undefined|NaN/);
    first.unmount();

    const [only] = primary.top_artists;
    renderRoom({
      data: {
        ...primary,
        core_metrics: { ...primary.core_metrics, total_plays: only.plays, unique_artists: 1 },
        top_artists: [only],
        top_albums: primary.top_albums.filter(album => album.artist === only.name),
        top_tracks: primary.top_tracks.filter(track => track.artist === only.name),
      },
    });
    expect(screen.getByRole('heading', { level: 2, name: /Todo lo que suena en este museo es de/ })).toHaveTextContent(only.name);
  });

  it('shows the finished picture at once in a still museum', () => {
    // Nothing ever comes into view here, as in a print or a screenshot tool.
    vi.stubGlobal('IntersectionObserver', class {
      observe() { return undefined; }
      disconnect() { return undefined; }
    });
    const stage = () => document.querySelector('.museums-stage');
    const moving = renderRoom();
    expect(stage()).toHaveAttribute('data-arrived', 'false');
    moving.unmount();

    window.localStorage.setItem('nml_lang', 'es');
    render(
      <div data-motion="static">
        <AppProvider>
          <MuseumComparator data={primary} primaryLabel="Museo de prueba" />
        </AppProvider>
      </div>,
    );
    expect(stage()).toHaveAttribute('data-arrived', 'true');
  });
});
