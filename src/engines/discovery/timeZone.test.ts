// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DiscoveryInputError } from './errors';
import { parseIsoInstant } from './normalizeEvents';
import {
  civilFromDays,
  createZoneClock,
  daysFromCivil,
  formatDayNumber,
  localDateInTimeZone,
  parseLocalDate,
} from './timeZone';

const HOUR = 3_600_000;

describe('calendar maths', () => {
  it('round-trips day numbers across leap years and centuries', () => {
    expect(daysFromCivil(1970, 1, 1)).toBe(0);
    expect(formatDayNumber(0)).toBe('1970-01-01');
    for (const [year, month, day] of [
      [2000, 2, 29],
      [2019, 12, 31],
      [2024, 2, 29],
      [2026, 11, 27],
      [2100, 3, 1],
    ]) {
      expect(civilFromDays(daysFromCivil(year, month, day))).toEqual({ year, month, day });
    }
    expect(daysFromCivil(2024, 3, 1) - daysFromCivil(2024, 2, 28)).toBe(2);
    expect(daysFromCivil(2023, 3, 1) - daysFromCivil(2023, 2, 28)).toBe(1);
  });

  it('parses strict local dates only', () => {
    expect(parseLocalDate('2024-02-29')).toBe(daysFromCivil(2024, 2, 29));
    expect(parseLocalDate('2023-02-29')).toBeNull();
    expect(parseLocalDate('2024-13-01')).toBeNull();
    expect(parseLocalDate('2024-1-1')).toBeNull();
    expect(parseLocalDate('yesterday')).toBeNull();
    expect(parseLocalDate(20240101)).toBeNull();
  });
});

describe('parseIsoInstant', () => {
  it('reads instants that carry a zone', () => {
    expect(parseIsoInstant('2024-03-29T00:00:00Z')).toBe(Date.UTC(2024, 2, 29));
    expect(parseIsoInstant('2024-03-29T02:30:00+02:00')).toBe(Date.UTC(2024, 2, 29, 0, 30));
    expect(parseIsoInstant('2024-03-29 02:30:15.250+0200')).toBe(Date.UTC(2024, 2, 29, 0, 30, 15, 250));
    expect(parseIsoInstant('2024-03-28T19:30-05:00')).toBe(Date.UTC(2024, 2, 29, 0, 30));
  });

  it('rejects ambiguous or impossible instants', () => {
    expect(parseIsoInstant('2024-03-29T02:30:00')).toBeNull();
    expect(parseIsoInstant('2024-03-29')).toBeNull();
    expect(parseIsoInstant('2023-02-30T10:00:00Z')).toBeNull();
    expect(parseIsoInstant('2024-03-29T25:00:00Z')).toBeNull();
    expect(parseIsoInstant('2024-03-29T10:00:00+15:00')).toBeNull();
    expect(parseIsoInstant('March 29, 2024')).toBeNull();
    expect(parseIsoInstant(`2024-03-29T10:00:00Z${' '.repeat(100)}`)).toBeNull();
  });
});

describe('zone clock', () => {
  it('follows daylight saving changes to the minute', () => {
    // Israel moved to summer time on 2024-03-29 at 02:00 local (00:00 UTC).
    const change = Date.UTC(2024, 2, 29);
    const clock = createZoneClock('Asia/Jerusalem', Date.UTC(2024, 0, 1), Date.UTC(2024, 11, 31));
    expect(clock.offsetAt(change - 1000)).toBe(2 * HOUR);
    expect(clock.offsetAt(change)).toBe(3 * HOUR);
    expect(clock.offsetAt(Date.UTC(2024, 6, 1))).toBe(3 * HOUR);
    // Back to winter time on 2024-10-27 at 02:00 local (2024-10-26 23:00 UTC).
    const back = Date.UTC(2024, 9, 26, 23);
    expect(clock.offsetAt(back - 1000)).toBe(3 * HOUR);
    expect(clock.offsetAt(back)).toBe(2 * HOUR);
  });

  it('answers out-of-order lookups and instants outside the prepared range', () => {
    const clock = createZoneClock('Asia/Jerusalem', Date.UTC(2024, 0, 1), Date.UTC(2024, 11, 31));
    expect(clock.offsetAt(Date.UTC(2024, 6, 1))).toBe(3 * HOUR);
    expect(clock.offsetAt(Date.UTC(2024, 0, 15))).toBe(2 * HOUR);
    expect(clock.offsetAt(Date.UTC(2019, 6, 1))).toBe(3 * HOUR);
    expect(clock.offsetAt(Date.UTC(2030, 0, 15))).toBe(2 * HOUR);
  });

  it('handles zones with half-hour and negative offsets', () => {
    const kolkata = createZoneClock('Asia/Kolkata', Date.UTC(2024, 0, 1), Date.UTC(2024, 0, 2));
    expect(kolkata.offsetAt(Date.UTC(2024, 0, 1, 12))).toBe(5.5 * HOUR);
    const newYork = createZoneClock('America/New_York', Date.UTC(2024, 0, 1), Date.UTC(2024, 0, 2));
    expect(newYork.offsetAt(Date.UTC(2024, 0, 1, 12))).toBe(-5 * HOUR);
    const utc = createZoneClock('UTC', Date.UTC(2024, 0, 1), Date.UTC(2024, 0, 2));
    expect(utc.offsetAt(Date.UTC(2024, 0, 1, 12))).toBe(0);
  });

  it('gives the local date of an instant in the requested zone', () => {
    const instant = Date.UTC(2023, 11, 31, 22, 30);
    expect(localDateInTimeZone(instant, 'Asia/Jerusalem')).toBe('2024-01-01');
    expect(localDateInTimeZone(instant, 'UTC')).toBe('2023-12-31');
    expect(localDateInTimeZone(instant, 'America/New_York')).toBe('2023-12-31');
  });

  it('rejects a missing or unknown zone with a stable code', () => {
    for (const zone of ['', '   ', 'Mars/Olympus_Mons', undefined as unknown as string]) {
      let caught: unknown;
      try {
        createZoneClock(zone, 0, 1);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DiscoveryInputError);
      expect((caught as DiscoveryInputError).code).toBe('invalid-time-zone');
    }
  });
});
