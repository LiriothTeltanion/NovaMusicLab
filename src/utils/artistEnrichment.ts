import artistProfiles from '../data/artist_enrichment.json';
import type { MusicDnaData } from '../types';
import {
  subscribeToHebrewArtistEnrichment,
  type HebrewArtistEnrichment,
} from './artistEnrichmentHebrew';
import { normalizeCatalogName } from './catalogName';

export {
  isHebrewArtistEnrichmentLoaded,
  loadHebrewArtistEnrichment,
} from './artistEnrichmentHebrew';
export { normalizeCatalogName } from './catalogName';

export * from './artistEnrichmentCore';
import { artistMatchesProfile, artistMatchesAnyName, type ArtistEnrichment, type ArtistAlbumEnrichment, type LocalizedList, type LocalizedText, type RelatedArchiveArtist } from './artistEnrichmentCore';

type BaseLocalizedText = Omit<LocalizedText, 'he'>;
type BaseLocalizedList = Omit<LocalizedList, 'he'>;

interface BaseArtistAlbumEnrichment extends Omit<ArtistAlbumEnrichment, 'description'> {
  description: BaseLocalizedText;
}

interface BaseArtistEnrichment extends Omit<
  ArtistEnrichment,
  | 'origin'
  | 'country'
  | 'status'
  | 'bio'
  | 'archive_role'
  | 'sound_evolution'
  | 'why_it_matters'
  | 'signature_moods'
  | 'key_albums'
> {
  origin: BaseLocalizedText;
  country: BaseLocalizedText;
  status: BaseLocalizedText;
  bio: BaseLocalizedText;
  archive_role: BaseLocalizedText;
  sound_evolution: BaseLocalizedText;
  why_it_matters: BaseLocalizedText;
  signature_moods: BaseLocalizedList;
  key_albums: BaseArtistAlbumEnrichment[];
}

const withEnglishFallback = (text: BaseLocalizedText): LocalizedText => ({
  ...text,
  // AppProvider preloads the Hebrew overlay before rendering HE. Keeping this
  // fallback makes the synchronous API safe for tests and non-React callers.
  he: text.en,
});

const profiles = (artistProfiles as BaseArtistEnrichment[]).map<ArtistEnrichment>(profile => ({
  ...profile,
  origin: withEnglishFallback(profile.origin),
  country: withEnglishFallback(profile.country),
  status: withEnglishFallback(profile.status),
  bio: withEnglishFallback(profile.bio),
  archive_role: withEnglishFallback(profile.archive_role),
  sound_evolution: withEnglishFallback(profile.sound_evolution),
  why_it_matters: withEnglishFallback(profile.why_it_matters),
  signature_moods: {
    ...profile.signature_moods,
    he: profile.signature_moods.en,
  },
  key_albums: profile.key_albums.map(album => ({
    ...album,
    description: withEnglishFallback(album.description),
  })),
}));

function installHebrewArtistEnrichment(overlay: HebrewArtistEnrichment[]) {
  const overlayByName = new Map(overlay.map(profile => [profile.name, profile]));
  if (overlayByName.size !== profiles.length) {
    throw new Error(
      `Hebrew artist enrichment profile mismatch: expected ${profiles.length}, received ${overlayByName.size}.`,
    );
  }

  const validatedProfiles = profiles.map(profile => {
    const hebrew = overlayByName.get(profile.name);
    if (!hebrew) throw new Error(`Missing Hebrew artist enrichment for ${profile.name}.`);
    const albumOverlayByTitle = new Map(
      hebrew.key_albums.map(album => [album.title, album.description]),
    );
    if (albumOverlayByTitle.size !== profile.key_albums.length) {
      throw new Error(`Hebrew album enrichment mismatch for ${profile.name}.`);
    }
    for (const album of profile.key_albums) {
      const description = albumOverlayByTitle.get(album.title);
      if (!description) {
        throw new Error(`Missing Hebrew enrichment for ${profile.name} / ${album.title}.`);
      }
    }
    return { profile, hebrew, albumOverlayByTitle };
  });

  for (const { profile, hebrew, albumOverlayByTitle } of validatedProfiles) {
    profile.origin.he = hebrew.origin;
    profile.country.he = hebrew.country;
    profile.status.he = hebrew.status;
    profile.bio.he = hebrew.bio;
    profile.archive_role.he = hebrew.archive_role;
    profile.sound_evolution.he = hebrew.sound_evolution;
    profile.why_it_matters.he = hebrew.why_it_matters;
    profile.signature_moods.he = hebrew.signature_moods;
    for (const album of profile.key_albums) {
      album.description.he = albumOverlayByTitle.get(album.title)!;
    }
  }
}

subscribeToHebrewArtistEnrichment(installHebrewArtistEnrichment);

export function getArtistEnrichment(artistName: string) {
  return profiles.find(profile => artistMatchesProfile(artistName, profile));
}

const lowSignalGenreTokens = new Set([
  'and', 'the', 'with', 'modern', 'alternative', 'rock', 'metal', 'pop',
  'music', 'core', 'unknown', 'unclassified',
]);

const missingCountryKeys = new Set(['', 'unknown', 'unavailable', 'not available', 'n a']);

function genreTokens(genre: string) {
  return normalizeCatalogName(genre)
    .split(' ')
    .filter(token => token.length > 2 && !lowSignalGenreTokens.has(token));
}

export function getRelatedArchiveArtists(
  data: MusicDnaData,
  artistName: string,
  profile?: ArtistEnrichment,
  limit = 6,
): RelatedArchiveArtist[] {
  const selectedArtist = data.top_artists.find(artist => artistMatchesAnyName(artist.name, artistName, profile));
  if (!selectedArtist) return [];

  const selectedTokens = new Set(genreTokens(selectedArtist.genre));
  const selectedCountry = normalizeCatalogName(selectedArtist.country);
  const selectedCountryKnown = !missingCountryKeys.has(selectedCountry);

  return data.top_artists
    .filter(artist => !artistMatchesAnyName(artist.name, artistName, profile))
    .map(artist => {
      const sharedGenres = genreTokens(artist.genre).filter(token => selectedTokens.has(token));
      const candidateCountry = normalizeCatalogName(artist.country);
      const sameCountry = selectedCountryKnown
        && !missingCountryKeys.has(candidateCountry)
        && candidateCountry === selectedCountry;
      const hasProfile = Boolean(getArtistEnrichment(artist.name));
      const score = (sharedGenres.length * 4)
        + (sameCountry ? 1.6 : 0)
        + (hasProfile ? 0.6 : 0)
        + Math.log10(Math.max(artist.plays, 1));

      return { artist, sharedGenres, sameCountry, hasProfile, score };
    })
    .filter(item => item.sharedGenres.length > 0 || item.sameCountry)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
