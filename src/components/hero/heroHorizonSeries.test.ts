import { describe, expect, it } from 'vitest';

import musicData from '../../data/music_dna_compiled.json';
import type { MusicDnaData } from '../../types';
import { buildHeroHorizonSeries, buildHeroRanges } from './heroHorizonSeries';

const flagship = musicData as unknown as MusicDnaData;
const playsIn = (series: ReturnType<typeof buildHeroHorizonSeries>) => series.points.map(point => point.plays);

describe('buildHeroHorizonSeries', () => {
  it('uses observed months, fills silent months with zero and keeps every play', () => {
    const series = buildHeroHorizonSeries({
      monthly_activity: [
        { year: 2020, month: 10, plays: 5 },
        { year: 2021, month: 1, plays: 9 },
        { year: 2020, month: 10, plays: 2 },
      ],
    });

    expect(series.unit).toBe('month');
    expect(series.points.map(point => [point.year, point.month])).toEqual([[2020, 10], [2020, 11], [2021, 0], [2021, 1]]);
    expect(playsIn(series)).toEqual([7, 0, 0, 9]);
    expect(series.total).toBe(16);
    expect(series.peak).toEqual({ year: 2021, month: 1, plays: 9 });
  });

  it('falls back to observed years and never to an estimated monthly shape', () => {
    const series = buildHeroHorizonSeries({
      monthly_activity: [],
      yearly_eras: [{ year: 2019, plays: 40 }, { year: 2017, plays: 10 }],
    });

    expect(series.unit).toBe('year');
    expect(playsIn(series)).toEqual([10, 0, 40]);
    expect(series.points.every(point => point.month === undefined)).toBe(true);
    expect(series.peak).toEqual({ year: 2019, plays: 40 });
  });

  it('keeps the first occurrence as the peak on a tie', () => {
    const series = buildHeroHorizonSeries({ yearly_eras: [{ year: 2015, plays: 8 }, { year: 2016, plays: 8 }] });
    expect(series.peak?.year).toBe(2015);
  });

  it('returns an empty series, not a shape, when nothing was played', () => {
    for (const source of [
      undefined,
      {},
      { monthly_activity: [{ year: 2026, month: 3, plays: 0 }], yearly_eras: [{ year: 2026, plays: 0 }] },
      { monthly_activity: [{ year: Number.NaN, month: 3, plays: 10 }, { year: 2026, month: 14, plays: 10 }] },
    ]) {
      expect(buildHeroHorizonSeries(source)).toEqual({ unit: null, points: [], peak: null, total: 0 });
    }
  });

  it('draws the bundled archive from whichever observed series it carries', () => {
    // The test setup swaps the bundled dataset for its compact mock, so this
    // checks the rule rather than one archive's numbers.
    const series = buildHeroHorizonSeries(flagship);
    const monthly = flagship.monthly_activity ?? [];
    const rows = monthly.length > 0 ? monthly : flagship.yearly_eras;
    expect(series.unit).toBe(monthly.length > 0 ? 'month' : 'year');
    expect(series.total).toBe(rows.reduce((sum, row) => sum + Math.max(0, row.plays), 0));
    expect(series.peak?.plays).toBe(Math.max(...rows.map(row => row.plays)));
  });
});

describe('buildHeroRanges', () => {
  it('gives each year twelve slots and leaves months outside the archive unknown', () => {
    const ranges = buildHeroRanges(buildHeroHorizonSeries({
      monthly_activity: [{ year: 2020, month: 10, plays: 5 }, { year: 2021, month: 1, plays: 9 }],
    }));

    expect(ranges.map(range => range.year)).toEqual([2020, 2021]);
    expect(ranges[0].plays).toEqual([...Array(10).fill(null), 5, 0]);
    expect(ranges[1].plays).toEqual([0, 9, ...Array(10).fill(null)]);
  });

  it('keeps one slot per year when only yearly totals exist', () => {
    const ranges = buildHeroRanges(buildHeroHorizonSeries({ yearly_eras: [{ year: 2019, plays: 4 }, { year: 2020, plays: 6 }] }));
    expect(ranges).toEqual([{ year: 2019, plays: [4] }, { year: 2020, plays: [6] }]);
  });
});
