import { describe, expect, it } from 'vitest';
import type { MusicDnaData } from '../../types';
import type { Lang } from '../../utils/i18n';
import {
  dayHeadline,
  encoreSentence,
  genreMapWords,
  genresHeadline,
  leadersHeadline,
  monthsHeadline,
  peaksHeadline,
  pickedSentence,
  repeatHeadline,
  shelfCaption,
  shelfHeadline,
  silentMonths,
  stackLabel,
  weekHeadline,
  weekSentence,
  yearCounts,
  yearHeadline,
} from './statsCopy';
import { buildMonthGrid, readWeek } from './statsMonths';
import { buildYearShelf } from './statsShelf';

const LANGS: Lang[] = ['en', 'es', 'he'];
/** Invisible marks that keep a Latin name whole inside Hebrew. */
const plain = (text: string) => text.replace(/[\u2068\u2069]/g, '');

const era = (year: number, plays: number, top_artist = '') => ({
  year, plays, top_artist, top_track: '', unique_artists: 1, unique_tracks: 1,
  dominant_daypart: '', era_label: '', era_desc: '', diversity_index: 0,
});

const archive = (patch: Partial<MusicDnaData> = {}) => ({
  yearly_eras: [], top_albums: [], top_tracks: [], top_artists: [], obsessions: [], heatmap: [], ...patch,
}) as unknown as MusicDnaData;

const threeYears = archive({
  yearly_eras: [era(2020, 400, 'Deafheaven'), era(2021, 1200, 'Slaves'), era(2022, 300, 'Nevertel')],
  top_albums: [{ artist: 'Slaves', title: 'To Better Days', plays: 594 }],
});

describe('the shelf in words', () => {
  it('opens with the loudest year and who led it', () => {
    const shelf = buildYearShelf(threeYears);
    expect(plain(shelfHeadline(shelf, 'en'))).toBe('2021 was the loudest year, and Slaves led it');
    expect(plain(shelfHeadline(shelf, 'es'))).toBe('2021 fue el año que más sonó, con Slaves al frente');
    expect(plain(shelfHeadline(shelf, 'he'))).toBe('2021 הייתה השנה העמוסה ביותר במוזיקה, ובראשה Slaves');
  });

  it('has its own sentence for no years, one year, an open year and a year without a leader', () => {
    const say = (data: MusicDnaData, open: number | null = null) => plain(shelfHeadline(buildYearShelf(data, open), 'en'));
    expect(say(archive())).toBe('No year has any plays yet');
    expect(say(archive({ yearly_eras: [era(2024, 9, 'Ghost')] }))).toBe('2024 is the only year here, and Ghost led it');
    expect(say(threeYears, 2021)).toBe('2021 is already the loudest year, with Slaves on top');
    expect(say(archive({ yearly_eras: [era(2023, 1), era(2024, 9)] }))).toBe('2024 was the loudest year');
  });

  it('adds something new for the picked year instead of repeating the headline', () => {
    const shelf = buildYearShelf(threeYears, 2022);
    const [first, loudest, open] = shelf.years;
    expect(pickedSentence(shelf, loudest, null, 'en')).toBe('The quietest year was 2020, with 400.');
    expect(plain(pickedSentence(shelf, first, null, 'en'))).toBe('Deafheaven led that year. It was 800 plays below 2021.');
    expect(plain(pickedSentence(shelf, open, '2022-08-06', 'es'))).toContain('El archivo termina el 6 de agosto de 2022');
  });

  it('states the unit, and explains a plain sleeve only when there is one', () => {
    const all = archive({ yearly_eras: [era(2021, 1200, 'Slaves')], top_albums: threeYears.top_albums });
    expect(shelfCaption(buildYearShelf(all), 'en')).toMatch(/^Each spine is 25 plays\./);
    expect(shelfCaption(buildYearShelf(all), 'en')).not.toContain('plain sleeve');
    expect(shelfCaption(buildYearShelf(threeYears), 'en')).toContain('plain sleeve');
    expect(shelfCaption(buildYearShelf(archive({ yearly_eras: [era(2021, 30)] })), 'es')).toContain('es una reproducción');
  });

  it('reads a stack out loud with its plays, its leader and its record', () => {
    const shelf = buildYearShelf(threeYears, 2022);
    expect(plain(stackLabel(shelf.years[1], 'en'))).toBe('2021: 1,200 plays, led by Slaves. On top: To Better Days');
    expect(plain(stackLabel(shelf.years[2], 'es'))).toBe('2022: 300 reproducciones hasta ahora, lideró Nevertel');
  });
});

describe('months, week and days in words', () => {
  const exact = buildMonthGrid(archive({
    yearly_eras: [era(2020, 104)],
    monthly_activity: [{ year: 2020, month: 0, plays: 4 }, { year: 2020, month: 2, plays: 100 }],
    daily_plays: { '2020-01-10': 4, '2020-03-01': 100 },
  }));
  const estimated = buildMonthGrid(archive({ yearly_eras: [era(2020, 1200)] }));

  it('names the loudest month only when months were counted', () => {
    expect(monthsHeadline(exact, 'en')).toBe('March 2020 was the loudest month, with 100 plays');
    expect(monthsHeadline(exact, 'es')).toBe('Marzo de 2020 fue el mes que más sonó, con 100 reproducciones');
    expect(monthsHeadline(estimated, 'en')).toContain('estimate');
    expect(yearHeadline(2020, 'Ghost', estimated.rows[0], true, 'en')).not.toMatch(/month/);
  });

  it('names silent months and never guesses why they are silent', () => {
    expect(silentMonths(exact, 'en')).toBe('February 2020 has no plays on record.');
    expect(silentMonths(estimated, 'en')).toBe('');
  });

  it('speaks of the chosen year with what it has', () => {
    const [row] = exact.rows;
    expect(plain(yearHeadline(2020, 'Ghost', row, false, 'en'))).toBe('Ghost led 2020, and March was its busiest month');
    expect(yearHeadline(2020, '', row, false, 'es')).toBe('Marzo fue el mes más intenso de 2020');
    expect(yearHeadline(2020, '', undefined, false, 'he')).toBe('2020, חודש אחרי חודש');
    expect(yearCounts(0, 12, 'en')).toBe('');
  });

  it('finds both ends of the week', () => {
    const week = readWeek([[1, 2, 3, 4, 5, 6, 90]]);
    expect(weekHeadline(week, 'en')).toBe('Sunday is the loudest day, and Monday the quietest');
    expect(weekHeadline(week, 'es')).toBe('El domingo es el día que más suena, y el lunes el que menos');
    expect(weekHeadline(week, 'he')).toBe('יום ראשון הוא היום העמוס ביותר, ויום שני הוא השקט ביותר');
    expect(weekSentence(week, 'en')).toContain('89 fewer plays than Sunday');
    expect(weekSentence(readWeek([]), 'en')).toBe('');
  });
});

describe('peaks, leaders and repeats in words', () => {
  it('groups the measures a single year won', () => {
    expect(peaksHeadline({ plays: 2021, artists: 2018, variety: 2019 }, 'en'))
      .toBe('2021 had the most plays, 2018 the most artists, and 2019 the most variety');
    expect(peaksHeadline({ plays: 2021, artists: 2018, variety: 2019 }, 'es'))
      .toBe('En 2021 sonó más música, en 2018 hubo más artistas y en 2019 hubo más variedad');
    expect(peaksHeadline({ plays: 2021, artists: 2021, variety: 2019 }, 'es'))
      .toBe('En 2021 sonó más música y hubo más artistas, y en 2019 hubo más variedad');
    expect(peaksHeadline({ plays: 2021, artists: null, variety: null }, 'en')).toBe('2021 had the most plays');
  });

  it('only calls somebody the only one when nobody else repeats', () => {
    const say = (...leaders: Array<[string, number[]]>) =>
      plain(leadersHeadline(leaders.map(([name, years]) => ({ name, years })), 'en'));
    expect(say(['Bilmuri', [2024, 2025]], ['Slaves', [2021]])).toBe('Only Bilmuri led more than one year: 2024 and 2025');
    expect(say(['A', [2020, 2021]], ['B', [2022, 2023]])).toBe('A and B led 2 years each');
    expect(say(['A', [2019, 2020, 2021]], ['B', [2022, 2023]])).toBe('A led more years than anyone: 2019, 2020, and 2021');
    expect(say(['A', [2020]], ['B', [2021]])).toBe('2 years, and a different artist led each one');
    expect(say(['A', [2020]])).toBe('One year, and A led it');
    expect(say()).toBe('Every year, in numbers');
  });

  it('counts repeats exactly and never from missing data', () => {
    expect(repeatHeadline(100, 40, 'en')).toBe('60 of 100 plays went to a song that had played before');
    expect(repeatHeadline(0, 0, 'en')).toBe('There are no plays to measure yet');
  });
});

describe('every sentence, in every language', () => {
  it('never prints a hole, and keeps names whole inside Hebrew', () => {
    const empty = buildYearShelf(archive());
    const shelf = buildYearShelf(threeYears, 2022);
    const grid = buildMonthGrid(threeYears);
    for (const lang of LANGS) {
      const sentences = [
        shelfHeadline(empty, lang), shelfHeadline(shelf, lang), shelfCaption(shelf, lang),
        ...shelf.years.map(item => pickedSentence(shelf, item, '2022-08-06', lang)),
        ...shelf.years.map(item => stackLabel(item, lang)),
        monthsHeadline(grid, lang), monthsHeadline(buildMonthGrid(archive()), lang),
        weekHeadline(readWeek([]), lang), dayHeadline(null, lang), dayHeadline({ day: '2025-12-02', plays: 219 }, lang),
        genresHeadline(null, 0, null, lang), genresHeadline('Rock', 5, null, lang),
        genresHeadline('Rock', 5, { name: 'Ghost', plays: 3, record: null }, lang),
        genreMapWords({ totalPlays: 82661, groupedFamilyCount: 1, groupedPlays: 40 }, lang).summary,
        leadersHeadline([{ name: 'Ghost', years: [2020, 2021] }], lang),
        peaksHeadline({ plays: null, artists: null, variety: null }, lang),
        encoreSentence({ title: 'Breathe', artist: 'Santa Cruz', plays: 1200 }, lang),
      ];
      for (const sentence of sentences) {
        expect(sentence).not.toMatch(/undefined|NaN|null|Infinity/);
        expect(sentence.trim()).toBe(sentence);
        expect(sentence.length).toBeGreaterThan(5);
      }
    }
    expect(shelfHeadline(shelf, 'he')).toContain('\u2068Slaves\u2069');
  });
});
