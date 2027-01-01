import { hashSeed } from '../../utils/seededRandom';
import { castOf, type CastMember } from './cast';
import { buildEraYears, loudestMonth, type EraSource, type EraYear } from './eraYears';
import { ridgeOf, weeksOf, type RidgePaths } from './geometry';
import { headlineFor, type EraHeadline } from './headline';
import { paletteOf } from './paint/palettes';
import type { SceneNumbers, ScenePalette } from './paint/toolkit';
import { assignWorlds, sceneNumbers, type EraWorld } from './worlds';

/** One year as an issue of the magazine: facts only, no words. */
export interface EraIssue {
  year: number;
  artist: string;
  record: EraYear;
  previous: EraYear | undefined;
  headline: EraHeadline;
  cast: CastMember[];
  place: EraWorld;
  palette: ScenePalette;
  numbers: SceneNumbers;
  ridge: RidgePaths;
  weeks: number[];
  /** Changes when anything the painted cover depends on changes. */
  fingerprint: string;
}

export interface EraShelf {
  issues: EraIssue[];
  loudest: number;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

export function buildShelf(data: EraSource, hasPortrait?: (name: string) => boolean): EraShelf {
  const years = buildEraYears(data);
  const worlds = assignWorlds(data, years);
  const loudest = loudestMonth(years);
  const loudestYear = Math.max(1, ...years.map(year => year.era.plays));
  const issues = years.map<EraIssue>((record, index) => {
    const place = worlds[index];
    const numbers = sceneNumbers(record, loudestYear);
    const inks = { ...numbers, months: numbers.months.map(round), power: round(numbers.power), variety: round(numbers.variety) };
    return {
      year: record.year,
      artist: record.era.top_artist?.trim() ?? '',
      record,
      previous: years[index - 1],
      headline: headlineFor(years, index),
      cast: castOf(data, record, 3, hasPortrait),
      place,
      palette: paletteOf(place.world, place.variant),
      numbers: inks,
      ridge: ridgeOf(record, years[index - 1], years[index + 1], loudest),
      weeks: weeksOf(data.daily_plays, record.year),
      fingerprint: hashSeed(JSON.stringify([place.world, place.variant, record.year, inks])).toString(36),
    };
  });
  return { issues, loudest };
}
