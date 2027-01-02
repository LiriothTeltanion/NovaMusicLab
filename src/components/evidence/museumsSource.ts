import { useCallback, useEffect, useRef, useState } from 'react';
import type { ArtistGenreCatalogEntry, MusicDnaData } from '../../types';
import { parseExport } from '../../utils/datasetStorage';
import { parseMusicSources, ParseError } from '../../utils/parser';
import { expandZipArchives } from '../../utils/zipArchive';

/**
 * Where the second museum comes from: a file the visitor drops, or the public
 * museum when they brought an archive of their own. Files are read in the
 * browser and nothing here sends, saves or replaces anything.
 */

export interface SecondMuseum {
  data: MusicDnaData;
  /** Name written by the file itself. Empty when it has none. */
  label: string;
  origin: 'flagship' | 'upload';
}

/** What went wrong, kept as a reason so the message follows the interface language. */
export type SourceProblem =
  | 'flagship'
  | 'noFiles'
  | 'invalidJson'
  | 'noRows'
  | 'failed'
  | { message: string };

const NO_FILES = 'no-supported-files';
const READ_ERROR = 'read-error';

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = event => resolve(event.target?.result as string);
    reader.onerror = () => reject(new Error(READ_ERROR));
    reader.readAsText(file);
  });
}

function problemOf(error: unknown): SourceProblem {
  if (error instanceof ParseError) return error.code === 'INVALID_JSON' ? 'invalidJson' : 'noRows';
  if (error instanceof SyntaxError) return 'invalidJson';
  if (!(error instanceof Error) || !error.message || error.message === READ_ERROR) return 'failed';
  return error.message === NO_FILES ? 'noFiles' : { message: error.message };
}

/** "1200× Spotify + 300× Last.fm", or empty when the file does not say. */
function describeSources(data: MusicDnaData): string {
  const source = data.source_summary;
  return [
    source?.lastfm_plays ? `${source.lastfm_plays}× Last.fm` : null,
    source?.apple_music_plays ? `${source.apple_music_plays}× Apple Music` : null,
    source?.spotify_plays ? `${source.spotify_plays}× Spotify` : null,
    source?.youtube_plays ? `${source.youtube_plays}× YouTube` : null,
    source?.listenbrainz_plays ? `${source.listenbrainz_plays}× ListenBrainz` : null,
  ].filter(Boolean).join(' + ');
}

/** Reads a museum out of the files a visitor chose. Throws when none of them holds one. */
async function readMuseum(incoming: File[]): Promise<SecondMuseum> {
  // Comparing against a friend's museum has to accept the same Spotify .zip
  // the importer does, otherwise the feature is only usable by whoever
  // already unzipped their export by hand.
  const { files } = await expandZipArchives(incoming);
  const csvFiles = files.filter(file => file.name.toLowerCase().endsWith('.csv'));
  const jsonFiles = files.filter(file => file.name.toLowerCase().endsWith('.json'));
  const htmlFiles = files.filter(file => /\.html?$/i.test(file.name));
  if (!csvFiles.length && !jsonFiles.length && !htmlFiles.length) throw new Error(NO_FILES);

  const [csvTexts, jsonTexts, htmlTexts] = await Promise.all([
    Promise.all(csvFiles.map(readFileAsText)),
    Promise.all(jsonFiles.map(readFileAsText)),
    Promise.all(htmlFiles.map(readFileAsText)),
  ]);

  for (const text of jsonTexts) {
    if (!text.slice(0, 300).includes('"nova_music_export"')) continue;
    const exported = parseExport(JSON.parse(text));
    if (exported) return { data: exported.data, label: exported.source_label ?? '', origin: 'upload' };
  }

  const data = parseMusicSources({ csvTexts, spotifyJsonTexts: jsonTexts, youtubeHtmlTexts: htmlTexts });
  return { data, label: describeSources(data), origin: 'upload' };
}

interface SecondMuseumOptions {
  data: MusicDnaData;
  isPersonalArchive: boolean;
  loadFlagshipCatalog?: () => Promise<ArtistGenreCatalogEntry[]>;
  loadFlagshipDataset?: () => Promise<MusicDnaData>;
}

/**
 * Holds the second museum and everything that can happen while it arrives. Each
 * attempt takes a ticket, so a slow file never overwrites a newer choice.
 */
export function useSecondMuseum({
  data,
  isPersonalArchive,
  loadFlagshipCatalog,
  loadFlagshipDataset,
}: SecondMuseumOptions) {
  const [museum, setMuseum] = useState<SecondMuseum | null>(null);
  const [loading, setLoading] = useState<SecondMuseum['origin'] | null>(null);
  const [problem, setProblem] = useState<SourceProblem | null>(null);
  const [primaryCatalog, setPrimaryCatalog] = useState<ArtistGenreCatalogEntry[] | null>(null);
  const ticketRef = useRef(0);
  const autoLoadedArchiveRef = useRef<MusicDnaData | null>(null);

  const arrive = useCallback(async (
    origin: SecondMuseum['origin'],
    read: () => Promise<SecondMuseum>,
    explain: (error: unknown) => SourceProblem,
  ) => {
    const ticket = ++ticketRef.current;
    setLoading(origin);
    setProblem(null);
    try {
      const next = await read();
      if (ticket === ticketRef.current) setMuseum(next);
    } catch (error) {
      if (ticket === ticketRef.current) setProblem(explain(error));
    } finally {
      if (ticket === ticketRef.current) setLoading(null);
    }
  }, []);

  const loadFlagship = useCallback(async () => {
    if (!loadFlagshipDataset) return;
    await arrive('flagship', async () => {
      const flagship = await loadFlagshipDataset();
      let catalog: ArtistGenreCatalogEntry[] | null = null;
      if (loadFlagshipCatalog) {
        try {
          catalog = await loadFlagshipCatalog();
        } catch {
          // The public top-list remains a valid partial comparison if the
          // optional full catalog chunk cannot be loaded.
        }
      }
      return {
        data: catalog?.length ? { ...flagship, artist_genre_catalog: catalog } : flagship,
        label: '',
        origin: 'flagship',
      };
    }, () => 'flagship');
  }, [arrive, loadFlagshipCatalog, loadFlagshipDataset]);

  const readFiles = useCallback(
    (files: File[]) => arrive('upload', () => readMuseum(files), problemOf),
    [arrive],
  );

  const clear = useCallback(() => {
    ticketRef.current += 1;
    setMuseum(null);
    setProblem(null);
    setLoading(null);
  }, []);

  useEffect(() => {
    if (!isPersonalArchive || !loadFlagshipDataset || autoLoadedArchiveRef.current === data) return;
    autoLoadedArchiveRef.current = data;
    void loadFlagship();
  }, [data, isPersonalArchive, loadFlagship, loadFlagshipDataset]);

  // Whatever is still on its way when the visitor leaves the room arrives to
  // nobody, so coming back has to be able to ask for it again.
  useEffect(() => () => {
    ticketRef.current += 1;
    autoLoadedArchiveRef.current = null;
  }, []);

  useEffect(() => {
    if (isPersonalArchive || !loadFlagshipCatalog) return undefined;
    let active = true;
    void loadFlagshipCatalog()
      .then(catalog => {
        if (active) setPrimaryCatalog(catalog);
      })
      .catch(() => {
        if (active) setPrimaryCatalog(null);
      });
    return () => {
      active = false;
    };
  }, [isPersonalArchive, loadFlagshipCatalog]);

  return {
    museum,
    loading,
    problem,
    // The public catalogue only describes the public museum, never a visitor's.
    primaryCatalog: isPersonalArchive || !loadFlagshipCatalog ? null : primaryCatalog,
    loadFlagship,
    readFiles,
    clear,
  };
}
