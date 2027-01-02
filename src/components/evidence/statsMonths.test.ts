import { describe, expect, it } from 'vitest';
import type { MusicDnaData, YearlyEra } from '../../types';
import { buildYearLine } from './statsLine';
import { buildMonthGrid, peakYearOf, readBusiestDay, readWeek } from './statsMonths';

const era = (year: number, plays: number, patch: Partial<YearlyEra> = {}): YearlyEra => ({
  year, plays, top_artist: '', top_track: '', unique_artists: 0, unique_tracks: 0,
  dominant_daypart: '', era_label: '', era_desc: '', diversity_index: 0, ...patch,
});

const archive = (patch: Partial<MusicDnaData>) => ({ yearly_eras: [], heatmap: [], ...patch }) as unknown as MusicDnaData;

describe('buildMonthGrid', () => {
  const data = archive({
    yearly_eras: [era(2021, 30), era(2020, 104)],
    monthly_activity: [
      { year: 2020, month: 2, plays: 4 },
      { year: 2020, month: 4, plays: 100 },
      { year: 2021, month: 0, plays: 30 },
    ],
    daily_plays: { '2020-03-10': 4, '2020-05-01': 100, '2021-01-31': 30 },
  });

  it('gives every year twelve months in calendar order', () => {
    const grid = buildMonthGrid(data);
    expect(grid.rows.map(row => row.year)).toEqual([2020, 2021]);
    expect(grid.rows.every(row => row.months.length === 12)).toBe(true);
    expect(grid.estimated).toBe(false);
    expect(grid.loudest).toEqual({ year: 2020, month: 4, plays: 100 });
    expect(grid.rows[1].peak?.month).toBe(0);
  });

  it('draws plays by area, so a quarter of the plays is half the diameter', () => {
    const [row] = buildMonthGrid(data).rows;
    expect(row.months[4].size).toBe(1);
    expect(row.months[2].size).toBeCloseTo(0.2);
  });

  it('tells a silent month from one that was never recorded', () => {
    const [first, second] = buildMonthGrid(data).rows;
    expect(first.months[0].state).toBe('outside');
    expect(first.months[3].state).toBe('silent');
    expect(second.months[1].state).toBe('outside');
    expect(buildMonthGrid(data).silent[0]).toEqual({ year: 2020, month: 3 });
  });

  it('says when the months are only an estimate and never names silent ones then', () => {
    const grid = buildMonthGrid(archive({ yearly_eras: [era(2020, 1200)] }));
    expect(grid.estimated).toBe(true);
    expect(grid.silent).toEqual([]);
    expect(grid.rows[0].months.every(cell => cell.state === 'played')).toBe(true);
  });

  it('survives an archive without years or plays', () => {
    expect(buildMonthGrid(archive({}))).toMatchObject({ rows: [], most: 0, loudest: null });
    const silent = buildMonthGrid(archive({ yearly_eras: [era(2020, 0)] }));
    expect(silent.loudest).toBeNull();
    expect(silent.rows[0].peak).toBeNull();
    expect(silent.rows[0].months.every(cell => cell.size === 0)).toBe(true);
  });
});

describe('readWeek', () => {
  const week = (...days: number[]) => [days, ...Array.from({ length: 23 }, () => Array(7).fill(0))];

  it('finds both ends of the week', () => {
    expect(readWeek(week(1, 2, 3, 4, 5, 6, 9))).toMatchObject({ most: 9, top: 6, low: 0 });
  });

  it('has no ends without plays, and no quietest day when all are equal', () => {
    expect(readWeek([])).toMatchObject({ most: 0, top: null, low: null });
    expect(readWeek(week(3, 3, 3, 3, 3, 3, 3))).toMatchObject({ top: 0, low: null });
  });
});

describe('yearly peaks and busiest day', () => {
  it('reads each measure on its own', () => {
    const eras = [
      era(2018, 10, { unique_artists: 9, diversity_index: 20 }),
      era(2019, 30, { unique_artists: 4, diversity_index: 45 }),
    ];
    expect(peakYearOf(eras, 'plays')?.year).toBe(2019);
    expect(peakYearOf(eras, 'artistas')?.year).toBe(2018);
    expect(peakYearOf(eras, 'diversidad')?.year).toBe(2019);
    expect(peakYearOf([era(2020, 5)], 'artistas')).toBeNull();
  });

  it('prefers the stored days to the stored record', () => {
    const records = { max_day_date: '2020-01-01', max_day_plays: 50 } as MusicDnaData['records'];
    expect(readBusiestDay({ daily_plays: { '2021-02-03': 7, '2021-02-04': 9 }, records })).toEqual({ day: '2021-02-04', plays: 9 });
    expect(readBusiestDay({ records })).toEqual({ day: '2020-01-01', plays: 50 });
    expect(readBusiestDay({})).toBeNull();
  });
});

describe('buildYearLine', () => {
  it('starts at zero and puts each year in the middle of its column', () => {
    const line = buildYearLine([50, 100]);
    expect(line.points).toEqual([{ x: 25, y: 50 }, { x: 75, y: 100 }]);
    expect(line.line).toBe('M25 50 L75 0');
    expect(line.tail).toBe('');
    expect(line.top).toBe(1);
  });

  it('draws the stretch to an unfinished year apart', () => {
    const line = buildYearLine([10, 20, 5], true);
    expect(line.line.match(/[ML]/g)).toHaveLength(2);
    expect(line.tail.match(/[ML]/g)).toHaveLength(2);
  });

  it('needs two years to draw a line and a value to name a top', () => {
    expect(buildYearLine([7])).toMatchObject({ line: '', field: '', top: 0 });
    expect(buildYearLine([0, 0]).top).toBeNull();
    expect(buildYearLine([])).toMatchObject({ points: [], top: null });
  });
});
