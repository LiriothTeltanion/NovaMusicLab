/**
 * Everything the city of Neópolis Nova is allowed to say, read from the loaded
 * archive: one tower per artist, one district per group of genres, one lit
 * window share per hour, one leader per year and one horizon building per month.
 * Nothing here estimates; a field the archive does not carry stays empty.
 */
import type { MusicDnaData } from '../../types';
import { normalizeGenre } from '../../utils/analytics';
import { canonicalGenreFamily, type GenreFamilyId } from '../../utils/genreTaxonomy';

export const DISTRICT_IDS = ['core', 'haze', 'synth', 'steel', 'prog', 'rock', 'emo', 'open', 'unmapped'] as const;
export type DistrictId = typeof DISTRICT_IDS[number];

/** The museum's own grouping of the 36 genre families into quarters. Typed as complete on purpose. */
export const DISTRICT_OF_FAMILY: Record<GenreFamilyId, DistrictId> = {
  'Metalcore': 'core',
  'Post-Hardcore': 'core',
  'Alt-Metal': 'core',
  'Post-Metal / Blackgaze': 'haze',
  'Black Metal': 'haze',
  'Post-Rock': 'haze',
  'Ambient / Lo-Fi': 'haze',
  'Synthwave / Darksynth': 'synth',
  'Electronic / EDM': 'synth',
  'Gothic / Industrial': 'synth',
  'Heavy Metal': 'steel',
  'Power / Speed Metal': 'steel',
  'Death Metal': 'steel',
  'Folk Metal': 'steel',
  'Symphonic / Gothic Metal': 'steel',
  'Progressive Metal': 'prog',
  'Progressive Rock': 'prog',
  'Jazz': 'prog',
  'Classical / Orchestral': 'prog',
  'Soundtrack / Score': 'prog',
  'Hard Rock': 'rock',
  'Rock': 'rock',
  'Israeli Rock': 'rock',
  'Pop Punk / Emo': 'emo',
  'Punk / New Wave': 'emo',
  'Emo Rap / Trap': 'emo',
  'Hip-Hop / Rap': 'emo',
  'R&B / Soul': 'emo',
  'Alternative': 'open',
  'Alternative Rock': 'open',
  'Pop / Indie': 'open',
  'K-Pop / J-Pop': 'open',
  'Latin': 'open',
  'Folk / Country': 'open',
  'World / Regional': 'open',
  'Unclassified': 'unmapped',
};

export interface CityTower {
  name: string;
  plays: number;
  /** 1 for the most played artist. */
  rank: number;
  /** Part of every play in the archive, 0..1, or null when the total is unknown. */
  share: number | null;
  /** Genre exactly as the archive writes it. */
  genre: string | null;
  family: GenreFamilyId;
  country: string | null;
  /** Years in which this was the most played artist. */
  yearsLed: number[];
  district: number;
}

export interface CityDistrict {
  id: DistrictId;
  families: GenreFamilyId[];
  /** Indexes into `towers`, most played first. */
  towers: number[];
  plays: number;
  share: number | null;
}

export interface CityHours { plays: number[]; peak: number; quiet: number; total: number }
export interface CityYear { year: number; plays: number; leader: string; tower: number | null }
export interface CityMonth { year: number; month: number; plays: number }

export interface CityModel {
  towers: CityTower[];
  /** Ordered by their tallest tower, lowest first: the order in which a visitor walks them. */
  districts: CityDistrict[];
  hours: CityHours | null;
  years: CityYear[];
  months: CityMonth[];
  totalPlays: number;
}

type CitySource = Partial<Pick<MusicDnaData, 'top_artists' | 'yearly_eras' | 'heatmap' | 'monthly_activity' | 'core_metrics'>>;

const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
const keyOf = (name: string) => name.normalize('NFC').trim();
const UNKNOWN_COUNTRY = /^(unknown|n\/a|-)?$/i;

function familyOf(genre: string | undefined): GenreFamilyId {
  const exact = canonicalGenreFamily(genre);
  return exact === 'Unclassified' ? canonicalGenreFamily(normalizeGenre(genre ?? '')) : exact;
}

function readHours(heatmap: CitySource['heatmap']): CityHours | null {
  if (!Array.isArray(heatmap) || heatmap.length !== 24) return null;
  const plays = heatmap.map(row => (Array.isArray(row) ? row.reduce((sum, value) => sum + (positive(value) ? value : 0), 0) : 0));
  const total = plays.reduce((sum, value) => sum + value, 0);
  if (total === 0) return null;
  return { plays, total, peak: plays.indexOf(Math.max(...plays)), quiet: plays.indexOf(Math.min(...plays)) };
}

export function buildCityModel(data: CitySource | null | undefined): CityModel {
  const totalPlays = positive(data?.core_metrics?.total_plays) ? data.core_metrics.total_plays : 0;
  const shareOf = (plays: number) => (totalPlays >= plays && totalPlays > 0 ? plays / totalPlays : null);
  const seen = new Set<string>();
  const artists = (data?.top_artists ?? [])
    .filter(artist => {
      const key = keyOf(artist?.name ?? '');
      if (!key || !positive(artist.plays) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .toSorted((a, b) => b.plays - a.plays);
  const indexOf = new Map(artists.map((artist, index) => [keyOf(artist.name), index]));

  const years = (data?.yearly_eras ?? [])
    .filter(era => positive(era.year) && positive(era.plays))
    .map<CityYear>(era => ({
      year: era.year,
      plays: era.plays,
      leader: keyOf(era.top_artist ?? ''),
      tower: indexOf.get(keyOf(era.top_artist ?? '')) ?? null,
    }))
    .sort((a, b) => a.year - b.year);

  const groups = new Map<DistrictId, { families: Set<GenreFamilyId>; towers: number[] }>();
  const placed = artists.map((artist, index) => {
    const family = familyOf(artist.genre);
    const id = DISTRICT_OF_FAMILY[family];
    const group = groups.get(id) ?? { families: new Set<GenreFamilyId>(), towers: [] };
    group.families.add(family);
    group.towers.push(index);
    groups.set(id, group);
    return { artist, family, id };
  });

  const districts = [...groups]
    .map<CityDistrict>(([id, group]) => {
      const plays = group.towers.reduce((sum, index) => sum + artists[index].plays, 0);
      return { id, families: [...group.families], towers: group.towers, plays, share: shareOf(plays) };
    })
    .sort((a, b) => artists[a.towers[0]].plays - artists[b.towers[0]].plays || DISTRICT_IDS.indexOf(b.id) - DISTRICT_IDS.indexOf(a.id));
  const districtIndex = new Map(districts.map((district, index) => [district.id, index]));

  const towers = placed.map<CityTower>(({ artist, family, id }, index) => ({
    name: keyOf(artist.name),
    plays: artist.plays,
    rank: index + 1,
    share: shareOf(artist.plays),
    genre: artist.genre?.trim() && family !== 'Unclassified' ? artist.genre.trim() : null,
    family,
    country: UNKNOWN_COUNTRY.test(artist.country?.trim() ?? '') ? null : artist.country.trim(),
    yearsLed: years.filter(year => year.tower === index).map(year => year.year),
    district: districtIndex.get(id) ?? 0,
  }));

  const months = (data?.monthly_activity ?? [])
    .filter(entry => positive(entry.year) && entry.month >= 0 && entry.month <= 11 && Number.isFinite(entry.plays) && entry.plays >= 0)
    .map<CityMonth>(({ year, month, plays }) => ({ year, month, plays }))
    .sort((a, b) => a.year - b.year || a.month - b.month);

  return { towers, districts, hours: readHours(data?.heatmap), years, months, totalPlays };
}

/** Height of the light when an archive carries no hours: scenery, and the page says so. */
const UNMEASURED_LIGHT = 0.55;

/**
 * How far the light climbs up every tower at an hour: plays of that hour against
 * plays of the busiest one, so the busiest hour reaches the roofs.
 */
export function lightLevel(hours: CityHours | null, hour: number): number {
  if (!hours) return UNMEASURED_LIGHT;
  return (hours.plays[hour] ?? 0) / Math.max(1, hours.plays[hours.peak]);
}
