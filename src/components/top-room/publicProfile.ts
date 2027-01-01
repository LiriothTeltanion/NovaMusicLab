import type { ArtistEnrichment, LocalizedText } from '../../utils/artistEnrichmentCore';

const UNSAID: LocalizedText = { es: '', en: '', he: '' };

/**
 * A curated artist profile as a visitor may read it.
 *
 * The profiles were written about the flagship archive ("works like a backbone
 * in the archive"), so their sentences tell that archive's story and nobody
 * else's. What is public about the artist stays: aliases, origin, country,
 * starting year, moods, album titles and years. Every sentence becomes empty,
 * and an empty sentence is one the room does not print.
 */
export function profileForVisitors(profile: ArtistEnrichment): ArtistEnrichment {
  return {
    ...profile,
    status: UNSAID,
    bio: UNSAID,
    archive_role: UNSAID,
    sound_evolution: UNSAID,
    why_it_matters: UNSAID,
    key_albums: profile.key_albums.map(album => ({ ...album, description: UNSAID })),
  };
}
