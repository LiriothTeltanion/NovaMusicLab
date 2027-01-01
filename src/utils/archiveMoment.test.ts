import { describe, expect, it } from 'vitest';
import { archiveTimeZone, formatArchiveMoment } from './archiveMoment';
import { ANALYSIS_TIME_ZONE } from './dataTrust';

const DAY = { day: 'numeric', month: 'short', year: 'numeric' } as const;
const HOUR = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;

describe('formatArchiveMoment', () => {
  it.each(['America/Los_Angeles', 'Asia/Jerusalem', 'Pacific/Kiritimati', undefined])(
    'prints a day as it is written, whatever the clock (%s)',
    (timeZone) => {
      expect(formatArchiveMoment('2021-07-26', 'en-US', DAY, timeZone)).toBe('Jul 26, 2021');
      // The first of a month is where a slipped day also names another month.
      expect(formatArchiveMoment('2026-08-01', 'en-US', { month: 'long', year: 'numeric' }, timeZone)).toBe('August 2026');
    },
  );

  it('places a moment on the requested clock', () => {
    const lateEvening = '2025-09-29T22:30:00.000Z';
    expect(formatArchiveMoment(lateEvening, 'en-US', DAY, 'Asia/Jerusalem')).toBe('Sep 30, 2025');
    expect(formatArchiveMoment(lateEvening, 'en-GB', HOUR, 'Asia/Jerusalem')).toBe('01:30');
    expect(formatArchiveMoment(lateEvening, 'en-US', DAY, 'America/New_York')).toBe('Sep 29, 2025');
    expect(formatArchiveMoment(lateEvening, 'en-GB', HOUR, 'America/New_York')).toBe('18:30');
  });

  it('answers null for text that is neither a day nor a moment', () => {
    expect(formatArchiveMoment('sometime in spring', 'en-US', DAY)).toBeNull();
    expect(formatArchiveMoment('', 'en-US', DAY)).toBeNull();
  });
});

describe('archiveTimeZone', () => {
  it('keeps one clock for the flagship and leaves a visitor on their own', () => {
    expect(archiveTimeZone({ narrative_scope: 'flagship' })).toBe(ANALYSIS_TIME_ZONE);
    expect(archiveTimeZone({})).toBeUndefined();
  });
});
