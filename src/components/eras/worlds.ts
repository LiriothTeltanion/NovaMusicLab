import artistMeta from '../../data/artist_meta.json';
import type { EraSource, EraYear } from './eraYears';
import { WORLD_PALETTES, type WorldKey } from './paint/palettes';
import type { SceneHour, SceneNumbers } from './paint/toolkit';

const META = artistMeta as Record<string, { genre: string; country: string }>;
const keyOf = (value: string) => value.normalize('NFC').trim().toLowerCase();

/** Reviewed corrections first, then the archive's catalogue, then the bundled one. */
export function genreOf(data: EraSource, artist: string): string | null {
  const key = keyOf(artist);
  if (!key) return null;
  const listed = (data.top_artists ?? []).find(row => keyOf(row.name) === key)?.genre;
  const catalogued = (data.artist_genre_catalog ?? []).find(row => keyOf(row.name) === key)?.automaticGenre;
  const genre = [listed, catalogued, META[key]?.genre].find(value => value?.trim() && !/^(unclassified|unknown)$/i.test(value.trim()));
  return genre?.trim() ?? null;
}

/**
 * Where each kind of music takes place, most fitting first. The order of the
 * rules matters: "post-hardcore" must be read before "hardcore", and "k-pop"
 * before "pop".
 */
const PLACES: ReadonlyArray<readonly [RegExp, readonly WorldKey[]]> = [
  [/blackgaze|black metal/i, ['snow', 'telescope', 'storm']],
  [/synthwave|darksynth|retrowave|chillwave|vaporwave/i, ['coast', 'arcade', 'sunrise']],
  [/shoegaze|post-metal|post-rock|dream pop|slowcore|doom|drone/i, ['telescope', 'platform', 'snow']],
  [/post-hardcore|screamo/i, ['storm', 'tunnel', 'platform']],
  [/emo rap|trap|hip-hop|hip hop|rap\b|drill|grime/i, ['arcade', 'tunnel', 'square']],
  [/emo groove|alt-metal|alternative metal|nu metal|post-grunge/i, ['wheel', 'platform', 'square']],
  [/metalcore|deathcore|djent|hardcore|electronicore/i, ['tunnel', 'square', 'storm']],
  [/israeli rock|hard rock|arena rock|glam metal|blues|rock en español|rock venezolano/i, ['theatre', 'storm', 'square']],
  [/progressive|art rock|math rock/i, ['telescope', 'train', 'platform']],
  [/death metal|thrash|heavy metal|power metal|viking|folk metal|symphonic|gothic|industrial|metal/i, ['storm', 'theatre', 'snow']],
  [/ambient|classical|orchestral|soundtrack|score|downtempo|idm|lo-fi|instrumental/i, ['platform', 'telescope', 'snow']],
  [/jazz|soul|r&b|funk|disco/i, ['theatre', 'arcade', 'square']],
  [/reggaeton|latin|corrido|salsa|bachata|cumbia|mediterranean/i, ['coast', 'sunrise', 'wheel']],
  [/house|techno|edm|trance|electronic|electro|dance|drum and bass|dubstep/i, ['tunnel', 'coast', 'arcade']],
  [/folk|country|acoustic|singer-songwriter|americana/i, ['wheel', 'square', 'train']],
  [/alternative rock|alternative pop|alternative|indie|britpop|grunge|new wave|emo/i, ['sunrise', 'wheel', 'train']],
  [/k-pop|j-pop|pop punk|pop|punk|rock/i, ['train', 'sunrise', 'wheel']],
];

export function placesFor(genre: string | null): readonly WorldKey[] {
  if (!genre) return ['neutral'];
  return PLACES.find(([pattern]) => pattern.test(genre))?.[1] ?? ['neutral'];
}

export interface EraWorld {
  world: WorldKey;
  variant: number;
  genre: string | null;
}

/**
 * Gives every year a place, oldest first. A place returns only when all the
 * ones that fit the genre are taken, and then it returns in other inks.
 */
export function assignWorlds(data: EraSource, years: readonly EraYear[]): EraWorld[] {
  const visits = new Map<WorldKey, number>();
  return years.map(year => {
    const genre = genreOf(data, year.era.top_artist ?? '');
    const places = placesFor(genre);
    const world = [...places].sort((a, b) => (visits.get(a) ?? 0) - (visits.get(b) ?? 0) || places.indexOf(a) - places.indexOf(b))[0];
    const visit = visits.get(world) ?? 0;
    visits.set(world, visit + 1);
    return { world, variant: visit % WORLD_PALETTES[world].length, genre };
  });
}

const HOURS: ReadonlyArray<readonly [RegExp, SceneHour]> = [
  [/madrugada|late|dawn|night owl/i, 'night'],
  [/mañana|manana|morning/i, 'dawn'],
  [/tarde|afternoon/i, 'dusk'],
  [/noche|evening|night/i, 'night'],
];

/** The year's own numbers in the 0..1 form the painter works with. */
export function sceneNumbers(year: EraYear, loudestYear: number): SceneNumbers {
  const top = Math.max(1, ...year.months.map(value => value ?? 0));
  return {
    months: year.months.map(value => (value ?? 0) / top),
    peak: year.peakMonth ?? 6,
    active: year.hasMonths ? year.activeMonths : year.recordedMonths,
    power: Math.sqrt(Math.min(1, year.era.plays / Math.max(1, loudestYear))),
    variety: Math.min(1, Math.max(0, (year.era.diversity_index ?? 30) / 100)),
    hour: HOURS.find(([pattern]) => pattern.test(year.era.dominant_daypart ?? ''))?.[1] ?? 'night',
  };
}
