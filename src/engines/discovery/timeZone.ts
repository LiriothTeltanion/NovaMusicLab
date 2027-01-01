/**
 * Calendar maths in an explicit IANA time zone.
 *
 * The engine never reads the machine's zone. A zone clock samples the zone's
 * UTC offset once per day across the archive range, pins every change to the
 * minute, and then answers `offsetAt` with a lookup, so a large archive costs a
 * few thousand formatter calls instead of one per event.
 */
import { DiscoveryInputError } from './errors';

export const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

/** Days since 1970-01-01 for a proleptic Gregorian date. */
export function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146_097 + dayOfEra - 719_468;
}

export interface CivilDate {
  year: number;
  month: number;
  day: number;
}

/** Inverse of `daysFromCivil`. */
export function civilFromDays(dayNumber: number): CivilDate {
  const z = dayNumber + 719_468;
  const era = Math.floor(z / 146_097);
  const dayOfEra = z - era * 146_097;
  const yearOfEra = Math.floor(
    (dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36_524) - Math.floor(dayOfEra / 146_096)) / 365,
  );
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthIndex = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthIndex + 2) / 5) + 1;
  const month = monthIndex < 10 ? monthIndex + 3 : monthIndex - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

/** Formats a day number as `YYYY-MM-DD`. */
export function formatDayNumber(dayNumber: number): string {
  const { year, month, day } = civilFromDays(dayNumber);
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses a strict `YYYY-MM-DD` date into a day number, or null when invalid. */
export function parseLocalDate(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = LOCAL_DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dayNumber = daysFromCivil(year, month, day);
  const roundTrip = civilFromDays(dayNumber);
  if (roundTrip.year !== year || roundTrip.month !== month || roundTrip.day !== day) return null;
  return dayNumber;
}

function createFormatter(timeZone: string): Intl.DateTimeFormat {
  if (typeof timeZone !== 'string' || timeZone.trim() === '') {
    throw new DiscoveryInputError('invalid-time-zone', 'An explicit IANA analysis time zone is required.');
  }
  try {
    return new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    throw new DiscoveryInputError('invalid-time-zone', 'The analysis time zone is not a known IANA zone.');
  }
}

/** UTC offset of the zone at an instant, in milliseconds (east is positive). */
function offsetWithFormatter(formatter: Intl.DateTimeFormat, ts: number): number {
  const wholeSecond = Math.floor(ts / 1000) * 1000;
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const part of formatter.formatToParts(wholeSecond)) {
    switch (part.type) {
      case 'year':
        year = Number(part.value);
        break;
      case 'month':
        month = Number(part.value);
        break;
      case 'day':
        day = Number(part.value);
        break;
      case 'hour':
        hour = Number(part.value) % 24;
        break;
      case 'minute':
        minute = Number(part.value);
        break;
      case 'second':
        second = Number(part.value);
        break;
      default:
        break;
    }
  }
  return daysFromCivil(year, month, day) * DAY_MS + hour * 3_600_000 + minute * MINUTE_MS + second * 1000 - wholeSecond;
}

export interface ZoneClock {
  timeZone: string;
  /** UTC offset in milliseconds for an instant inside the prepared range. */
  offsetAt(ts: number): number;
}

/**
 * Prepares offset lookups for every instant between `fromTs` and `toTs`.
 * Instants outside the range fall back to an exact (slower) formatter call.
 */
export function createZoneClock(timeZone: string, fromTs: number, toTs: number): ZoneClock {
  const formatter = createFormatter(timeZone);
  if (!Number.isFinite(fromTs) || !Number.isFinite(toTs) || toTs < fromTs) {
    throw new DiscoveryInputError('invalid-option', 'The zone clock needs a finite, ordered range.');
  }

  const rangeStart = Math.floor(fromTs / DAY_MS) * DAY_MS - DAY_MS;
  const rangeEnd = Math.floor(toTs / DAY_MS) * DAY_MS + 2 * DAY_MS;
  const starts: number[] = [rangeStart];
  const offsets: number[] = [offsetWithFormatter(formatter, rangeStart)];

  let previousTs = rangeStart;
  let previousOffset = offsets[0];
  for (let sample = rangeStart + DAY_MS; sample <= rangeEnd; sample += DAY_MS) {
    const offset = offsetWithFormatter(formatter, sample);
    if (offset !== previousOffset) {
      // Pin the change to the minute. Offsets change at most once per day.
      let low = previousTs;
      let high = sample;
      while (high - low > MINUTE_MS) {
        const middle = low + Math.floor((high - low) / (2 * MINUTE_MS)) * MINUTE_MS;
        if (offsetWithFormatter(formatter, middle) === previousOffset) low = middle;
        else high = middle;
      }
      starts.push(high);
      offsets.push(offsetWithFormatter(formatter, high));
      previousOffset = offsets[offsets.length - 1];
    }
    previousTs = sample;
  }

  let cursor = 0;
  return {
    timeZone,
    offsetAt(ts: number): number {
      if (ts < rangeStart || ts > rangeEnd) return offsetWithFormatter(formatter, ts);
      // Events arrive in order, so the previous segment is almost always right.
      if (ts >= starts[cursor] && (cursor + 1 === starts.length || ts < starts[cursor + 1])) {
        return offsets[cursor];
      }
      let low = 0;
      let high = starts.length - 1;
      while (low < high) {
        const middle = (low + high + 1) >> 1;
        if (starts[middle] <= ts) low = middle;
        else high = middle - 1;
      }
      cursor = low;
      return offsets[low];
    },
  };
}

/** Local calendar date (`YYYY-MM-DD`) of an instant in an explicit zone. */
export function localDateInTimeZone(ts: number, timeZone: string): string {
  if (!Number.isFinite(ts)) {
    throw new DiscoveryInputError('invalid-option', 'A finite instant is required.');
  }
  const offset = offsetWithFormatter(createFormatter(timeZone), ts);
  return formatDayNumber(Math.floor((ts + offset) / DAY_MS));
}
