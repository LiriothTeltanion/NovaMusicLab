import { describe, expect, it, vi } from 'vitest';

import { buildHeroHorizonSeries, buildHeroRanges } from './heroHorizonSeries';
import { STILL_HEIGHT, STILL_WIDTH, buildStillRidges, createTerrainFocusStore, indexAt, peakIndex, placeOf } from './terrainFocus';

const series = buildHeroHorizonSeries({
  monthly_activity: [{ year: 2020, month: 10, plays: 5 }, { year: 2021, month: 1, plays: 9 }],
});
const ranges = buildHeroRanges(series);

describe('terrain focus', () => {
  it('starts on the loudest month, follows the pointer and returns to the chosen month', () => {
    const store = createTerrainFocusStore(peakIndex(series));
    const listener = vi.fn();
    const stop = store.subscribe(listener);

    expect(store.get()).toBe(3);
    store.pick(1);
    store.hover(0);
    expect(store.get()).toBe(0);
    store.hover(null);
    expect(store.get()).toBe(1);
    expect(listener).toHaveBeenCalledTimes(3);

    store.pick(1);
    expect(listener).toHaveBeenCalledTimes(3);
    stop();
    store.pick(2);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('translates between a point and its place in the landscape', () => {
    expect(placeOf(series, ranges, 0)).toEqual({ range: 0, slot: 10 });
    expect(placeOf(series, ranges, 3)).toEqual({ range: 1, slot: 1 });
    expect(placeOf(series, ranges, null)).toBeNull();
    expect(placeOf(series, ranges, 99)).toBeNull();
    series.points.forEach((_, index) => {
      const place = placeOf(series, ranges, index)!;
      expect(indexAt(series, ranges, place.range, place.slot)).toBe(index);
    });
    expect(indexAt(series, ranges, 1, 11)).toBeNull();
    expect(indexAt(series, ranges, 9, 0)).toBeNull();
  });
});

describe('still ridges', () => {
  it('stay inside the picture and give the loudest month the tallest point of its ridge', () => {
    const ridges = buildStillRidges(ranges);
    expect(ridges.map(ridge => ridge.year)).toEqual([2020, 2021]);
    for (const ridge of ridges) {
      const points = ridge.line.slice(1).split('L').map(point => point.split(' ').map(Number));
      expect(points).toHaveLength(12);
      for (const [x, y] of points) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(STILL_WIDTH);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(STILL_HEIGHT);
      }
    }
    const last = ridges[1].line.slice(1).split('L').map(point => Number(point.split(' ')[1]));
    expect(last.indexOf(Math.min(...last))).toBe(1);
  });

  it('draws one peak for a year without months and nothing without years', () => {
    expect(buildStillRidges([{ year: 2020, plays: [10] }])[0].line.split('L')).toHaveLength(3);
    expect(buildStillRidges([])).toEqual([]);
  });
});
