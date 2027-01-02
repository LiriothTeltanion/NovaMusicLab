import { describe, expect, it } from 'vitest';

import offlineKnowledge from '../data/offline_artist_knowledge.json';
import { buildForeignVisitorSpotifyJson, FOREIGN_VISITOR_ACTS } from './__fixtures__/foreignVisitorArchive';
import { buildArtistBiography, resolveArchiveStanding } from './artistBiography';
import type { ArtistBiographyOptions } from './artistBiography';
import { getOfflineArtistKnowledge } from './offlineArtistKnowledge';
import type { OfflineArtistKnowledge } from './offlineArtistKnowledge';
import { parseMusicSources } from './parser';

/**
 * Regression suite for a privacy-boundary bug.
 *
 * The offline knowledge base is compiled from the flagship exhibition, and each
 * entry carries that archive's own rank and play count. The biography used to
 * print them under "In your archive…" for whoever opened the dossier, so a
 * visitor who had loaded their own history and happened to share an act with
 * the flagship was shown somebody else's numbers as their own.
 *
 * These cases fail if any flagship-only figure reaches a visitor biography.
 */

const LANGS = ['en', 'es', 'he'] as const;
const FLAGSHIP_ENTRIES = (offlineKnowledge as { artists: OfflineArtistKnowledge[] }).artists;

/** Every way a locale may print the same integer: 2596, 2,596, 2.596, 2 596. */
function printedForms(value: number): string[] {
  const digits = String(value);
  const grouped = (separator: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
  return [...new Set([digits, grouped(','), grouped('.'), grouped(' '), grouped(' '), grouped(' ')])];
}

const visitorArchive = parseMusicSources({ spotifyJsonTexts: [buildForeignVisitorSpotifyJson()] });
const sharedActs = FOREIGN_VISITOR_ACTS.filter(act => act.sharedWithFlagship);

describe('artist biography: the visitor boundary', () => {
  it('starts from an archive that is unmistakably a visitor archive', () => {
    expect(visitorArchive.narrative_scope).toBeUndefined();
    expect(visitorArchive.core_metrics.total_plays)
      .toBe(FOREIGN_VISITOR_ACTS.reduce((sum, act) => sum + act.plays, 0));
    expect(sharedActs.length).toBeGreaterThanOrEqual(2);

    for (const act of sharedActs) {
      const flagship = getOfflineArtistKnowledge(act.artist);
      const standing = resolveArchiveStanding(visitorArchive.top_artists, act.artist);
      // The fixture is only useful while its numbers differ from the flagship's.
      expect(flagship, act.artist).toBeDefined();
      expect(standing, act.artist).not.toBeNull();
      expect(standing!.plays, act.artist).toBe(act.plays);
      expect(standing!.plays, act.artist).not.toBe(flagship!.archive.plays);
      expect(standing!.rank, act.artist).not.toBe(flagship!.archive.rank);
    }
  });

  it('prints no archive figure at all when the caller supplies no standing', () => {
    for (const act of sharedActs) {
      const knowledge = getOfflineArtistKnowledge(act.artist)!;

      for (const lang of LANGS) {
        // The call the artist room made when the leak shipped: knowledge looked
        // up by name, with nothing said about whose archive is on screen.
        const biography = buildArtistBiography(knowledge, { lang, displayName: act.artist });
        const label = `${act.artist} (${lang})`;
        const text = (biography?.paragraphs ?? []).map(paragraph => paragraph.text).join('\n');

        expect(biography, label).not.toBeNull();
        expect(biography!.paragraphs.some(paragraph => paragraph.id === 'archive'), label).toBe(false);
        expect(biography!.sources, label).not.toContain('archive');
        for (const form of printedForms(knowledge.archive.plays)) {
          expect(text, label).not.toContain(form);
        }
      }
    }
  });

  it('prints the visitor figures, and only those, when the standing comes from the visitor archive', () => {
    for (const act of sharedActs) {
      const knowledge = getOfflineArtistKnowledge(act.artist)!;
      const standing = resolveArchiveStanding(visitorArchive.top_artists, act.artist)!;

      for (const lang of LANGS) {
        const biography = buildArtistBiography(knowledge, {
          lang,
          displayName: act.artist,
          archive: standing,
        });
        const label = `${act.artist} (${lang})`;
        const archiveParagraph = biography?.paragraphs.find(paragraph => paragraph.id === 'archive');
        const text = (biography?.paragraphs ?? []).map(paragraph => paragraph.text).join('\n');

        expect(archiveParagraph, label).toBeDefined();
        expect(archiveParagraph!.evidence, label).toEqual(['archive']);
        // Every number in the sentence is the visitor's rank or play count.
        const numbers = (archiveParagraph!.text.match(/\d[\d.,   ]*\d|\d/g) ?? [])
          .map(run => Number(run.replace(/\D/g, '')));
        expect([...numbers].sort((a, b) => a - b), label)
          .toEqual([standing.rank, standing.plays].sort((a, b) => a - b));
        for (const form of printedForms(knowledge.archive.plays)) {
          expect(text, label).not.toContain(form);
        }
      }
    }
  });

  it('gives the same biography whatever the knowledge base says about the flagship archive', () => {
    // The strongest form of the guarantee: replace every flagship statistic in
    // every entry with a sentinel and require the output not to move. A future
    // edit that reads `knowledge.archive` again fails here for all 100 acts.
    const sentinelRank = 918273;
    const sentinelPlays = 64738291;
    const sentinels = [
      'Flagshipland', 'FLAGSHIP-GENRE-SENTINEL', 'FLAGSHIP-TRACK-SENTINEL', 'FLAGSHIP-ALBUM-SENTINEL',
      ...printedForms(sentinelRank), ...printedForms(sentinelPlays),
    ];
    const optionSets: Array<Omit<ArtistBiographyOptions, 'lang'>> = [
      {},
      { editorial: 'Curated line.' },
      { archive: { rank: 7, plays: 13, country: 'Visitorland' } },
    ];

    expect(FLAGSHIP_ENTRIES.length).toBeGreaterThanOrEqual(100);

    for (const entry of FLAGSHIP_ENTRIES) {
      const poisoned: OfflineArtistKnowledge = {
        ...entry,
        archive: {
          rank: sentinelRank,
          plays: sentinelPlays,
          genre: 'FLAGSHIP-GENRE-SENTINEL',
          country: 'Flagshipland',
          topTracks: ['FLAGSHIP-TRACK-SENTINEL'],
          topAlbums: ['FLAGSHIP-ALBUM-SENTINEL'],
        },
      };

      for (const lang of LANGS) {
        for (const options of optionSets) {
          const label = `${entry.name} (${lang}) ${JSON.stringify(options)}`;
          const fromPoisoned = buildArtistBiography(poisoned, { lang, ...options });
          const fromOriginal = buildArtistBiography(entry, { lang, ...options });

          expect(fromPoisoned, label).toEqual(fromOriginal);
          const serialized = JSON.stringify(fromPoisoned);
          for (const sentinel of sentinels) {
            expect(serialized.includes(sentinel), `${label} leaked ${sentinel}`).toBe(false);
          }
          if (!options.archive) {
            expect(fromPoisoned?.sources ?? [], label).not.toContain('archive');
          }
        }
      }
    }
  });

  it('never ranks an act the visitor archive does not contain', () => {
    const flagshipOnly = FLAGSHIP_ENTRIES
      .map(entry => entry.name)
      .filter(name => !FOREIGN_VISITOR_ACTS.some(act => act.artist === name));
    expect(flagshipOnly.length).toBeGreaterThan(90);

    for (const name of flagshipOnly) {
      expect(resolveArchiveStanding(visitorArchive.top_artists, name), name).toBeNull();
    }
  });
});
