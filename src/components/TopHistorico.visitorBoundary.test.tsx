import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import { AppProvider } from '../context/AppContext';
import musicData from '../data/music_dna_compiled.json';
import type { MusicDnaData } from '../types';
import { getArtistEnrichment } from '../utils/artistEnrichment';
import { getOfflineArtistKnowledge } from '../utils/offlineArtistKnowledge';
import { buildForeignVisitorSpotifyJson, FOREIGN_VISITOR_ACTS } from '../utils/__fixtures__/foreignVisitorArchive';
import { parseMusicSources } from '../utils/parser';
import TopHistorico from './TopHistorico';

/**
 * Regression suite for invariant 4 in the ranking room: flagship-only story
 * must never be presented as derived from a visitor's archive.
 *
 * The curated artist profiles and the offline brain's reviewed notes were
 * written about the flagship archive ("works like a backbone in the archive",
 * the tracks that became "recognizable in your history"). The room used to
 * look them up by artist name alone, so a visitor who shared an act with the
 * flagship was shown that story, and that archive's top tracks, as their own.
 */

const flagship = musicData as unknown as MusicDnaData;
const visitor = parseMusicSources({ spotifyJsonTexts: [buildForeignVisitorSpotifyJson()] }) as MusicDnaData;
const sharedActs = FOREIGN_VISITOR_ACTS.filter(entry => entry.sharedWithFlagship);

/** The first 40 characters of every curated sentence the visitor must not see. */
function flagshipNarrativeFor(artistName: string, lang: 'en' | 'es'): string[] {
  const profile = getArtistEnrichment(artistName);
  const knowledge = getOfflineArtistKnowledge(artistName);
  const sentences = [
    profile?.bio[lang],
    profile?.archive_role[lang],
    profile?.sound_evolution[lang],
    profile?.why_it_matters[lang],
    profile?.status[lang],
    ...(profile?.key_albums.map(album => album.description[lang]) ?? []),
    knowledge?.curated?.description,
    knowledge?.curated?.background,
  ];
  return sentences
    .filter((sentence): sentence is string => typeof sentence === 'string' && sentence.length > 30)
    .map(sentence => sentence.slice(0, 40));
}

async function openArtistDossier(artistName: string) {
  const button = [...document.querySelectorAll('button')].find(candidate => (
    (candidate.textContent ?? '').trim().startsWith(artistName)
    || (candidate.getAttribute('aria-label') ?? '').includes(artistName)
  ));
  expect(button, `a ranking button for ${artistName}`).toBeDefined();
  await act(async () => {
    fireEvent.click(button!);
  });
}

describe('TopHistorico: the visitor boundary', () => {
  beforeAll(() => {
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() { return []; }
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
    document.documentElement.lang = 'es';
    document.documentElement.dir = 'ltr';
    delete document.documentElement.dataset.language;
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('starts from a visitor archive that shares curated acts with the flagship', () => {
    expect(visitor.narrative_scope).toBeUndefined();
    expect(flagship.narrative_scope).toBe('flagship');
    expect(sharedActs.length).toBeGreaterThanOrEqual(2);
    for (const entry of sharedActs) {
      // Without curated text to leak, the cases below would prove nothing.
      expect(flagshipNarrativeFor(entry.artist, 'en').length).toBeGreaterThan(0);
    }
  });

  for (const lang of ['en', 'es'] as const) {
    it(`keeps curated flagship story out of a visitor dossier (${lang})`, async () => {
      localStorage.setItem('nml_lang', lang);
      render(
        <AppProvider>
          <TopHistorico data={visitor} />
        </AppProvider>,
      );
      await screen.findAllByText(/Bring Me the Horizon/);

      for (const entry of sharedActs) {
        await openArtistDossier(entry.artist);
        const text = document.body.textContent ?? '';
        for (const sentence of flagshipNarrativeFor(entry.artist, lang)) {
          expect(text, `${entry.artist}: "${sentence}"`).not.toContain(sentence);
        }
      }
    }, 30_000);
  }

  it('states the visitor standing with the visitor numbers only', async () => {
    localStorage.setItem('nml_lang', 'en');
    render(
      <AppProvider>
        <TopHistorico data={visitor} />
      </AppProvider>,
    );
    await screen.findAllByText(/Bring Me the Horizon/);
    await openArtistDossier('Bring Me the Horizon');

    const bmth = FOREIGN_VISITOR_ACTS.find(entry => entry.artist === 'Bring Me the Horizon')!;
    const rank = [...visitor.top_artists]
      .sort((left, right) => right.plays - left.plays)
      .findIndex(artist => artist.name === bmth.artist) + 1;
    expect(document.body).toHaveTextContent(
      `In your archive it sits at number ${rank}, with ${bmth.plays} recorded plays.`,
    );
  }, 30_000);

  it('gives the flagship exhibition its archive sentence and curated story back', async () => {
    localStorage.setItem('nml_lang', 'en');
    render(
      <AppProvider>
        <TopHistorico data={flagship} />
      </AppProvider>,
    );
    await screen.findByText(/Artist Dossier/i);

    const top = flagship.top_artists[0];
    expect(document.body).toHaveTextContent(
      `In your archive it sits at number 1, with ${top.plays.toLocaleString('en-US')} recorded plays.`,
    );
    expect(document.body).toHaveTextContent(getArtistEnrichment(top.name)!.bio.en.slice(0, 40));
  }, 30_000);
});
