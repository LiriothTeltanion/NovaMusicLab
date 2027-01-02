import type { MusicDnaData, Obsession, Session } from '../../types';
import { monthDayKey, parseDateKey, type CalendarDay, type YearOnThisDay } from '../../utils/onThisDay';
import { artistFacts, artistSleeve, songCredit } from './roomFacts';

const DAYS_IN_LEAP_YEAR = 366;
const DAY_MS = 86_400_000;

/** What opens the room: the strongest thing the archive kept for a date. */
export interface DayMemory {
  kind: 'loop' | 'session' | 'year';
  year: number;
  artist: string;
  /** Record or song on the cover. */
  title: string;
  cover: 'track' | 'album';
  /** Repeats of the loop, minutes of the session or plays of that day. */
  amount: number;
}

export interface NearbyLoop {
  loop: Obsession;
  calendarDay: CalendarDay;
  year: number;
  /** Negative before the chosen day, positive after it. */
  daysAway: number;
}

function dayOfLeapYear({ month, day }: CalendarDay): number {
  return Math.round((Date.UTC(2024, month - 1, day) - Date.UTC(2024, 0, 1)) / DAY_MS);
}

/** Shortest way round the calendar, so 31 December is one day before 1 January. */
export function calendarDistance(from: CalendarDay, to: CalendarDay): number {
  const ahead = (dayOfLeapYear(to) - dayOfLeapYear(from) + DAYS_IN_LEAP_YEAR) % DAYS_IN_LEAP_YEAR;
  return ahead > DAYS_IN_LEAP_YEAR / 2 ? ahead - DAYS_IN_LEAP_YEAR : ahead;
}

/** Long sessions that began on this date. The archive stores their start in UTC. */
export function sessionsOnThisDay(
  sessions: readonly Session[] | undefined,
  calendarDay: CalendarDay,
): Session[] {
  const suffix = `-${monthDayKey(calendarDay)}`;
  return (sessions ?? [])
    .filter(session => session.start.slice(0, 10).endsWith(suffix))
    .sort((a, b) => b.duration_min - a.duration_min);
}

/** The dated loops closest to a day, one per date, nearest first. */
export function nearestLoops(
  obsessions: readonly Obsession[] | undefined,
  calendarDay: CalendarDay,
  limit = 6,
): NearbyLoop[] {
  const strongest = new Map<string, NearbyLoop>();
  for (const loop of obsessions ?? []) {
    const date = parseDateKey(loop.date.slice(0, 10));
    if (!date) continue;
    const loopDay = { month: date.month, day: date.day };
    const daysAway = calendarDistance(calendarDay, loopDay);
    if (daysAway === 0) continue;
    const key = monthDayKey(loopDay);
    const known = strongest.get(key);
    if (!known || loop.count > known.loop.count) {
      strongest.set(key, { loop, calendarDay: loopDay, year: date.year, daysAway });
    }
  }
  return [...strongest.values()]
    .sort((a, b) => Math.abs(a.daysAway) - Math.abs(b.daysAway) || b.loop.count - a.loop.count)
    .slice(0, limit);
}

/**
 * A loop says most about a date, then a long session. Without either, the room
 * can only name the artist who led the whole year that played loudest on it,
 * and the copy has to say that it is about the year.
 */
export function strongestMemory(
  data: MusicDnaData,
  loops: readonly Obsession[],
  sessions: readonly Session[],
  loudest: YearOnThisDay | undefined,
): DayMemory | null {
  const loop = [...loops].sort((a, b) => b.count - a.count)[0];
  if (loop) {
    return {
      kind: 'loop',
      year: Number(loop.date.slice(0, 4)),
      artist: loop.artist,
      title: loop.track,
      cover: 'track',
      amount: loop.count,
    };
  }

  const session = sessions[0];
  if (session) {
    const song = songCredit(data, session.top_track, session.top_artist, session.start);
    const ownSong = song.artist === session.top_artist;
    const sleeve = artistSleeve(artistFacts(data, session.top_artist), Number(session.start.slice(0, 4)));
    return {
      kind: 'session',
      year: Number(session.start.slice(0, 4)),
      artist: session.top_artist,
      title: ownSong ? song.title : sleeve.title,
      cover: ownSong ? 'track' : sleeve.kind,
      amount: session.duration_min,
    };
  }

  const era = loudest && data.yearly_eras.find(entry => entry.year === loudest.year);
  if (!era) return null;
  const sleeve = artistSleeve(artistFacts(data, era.top_artist), era.year);
  return {
    kind: 'year',
    year: era.year,
    artist: era.top_artist,
    title: sleeve.title,
    cover: sleeve.kind,
    amount: loudest.plays,
  };
}
