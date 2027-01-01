import { afterEach, describe, expect, it } from 'vitest';

import { isMusicDnaData } from './datasetStorage';
import {
  ParseError,
  parseLastfmCsvRows,
  parseMusicSources,
  resolveAnalysisTimeZone,
  type ParseFileIssue,
} from './parser';
import type { MusicDnaData } from '../types';

/**
 * Names that exist on every plain object. A tally kept in an object literal
 * returns a function for some of them before anything has been counted, and
 * silently drops `__proto__` altogether.
 */
const HOSTILE_NAMES = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf'];

function lastfmRow(artist: string, album: string, track: string, when: string): string {
  return [artist, album, track, when].map(cell => `"${cell.replace(/"/g, '""')}"`).join(',');
}

/** Everything in a dataset except the two fields that record when it was built. */
function withoutBuildClock(data: MusicDnaData) {
  const { generated_at: _generatedAt, snapshot_freshness: freshness, ...rest } = data;
  return {
    ...rest,
    snapshot_freshness: freshness ? { ...freshness, datasetGeneratedAt: 'ignored' } : freshness,
  };
}

function sumRow(row: number[] | undefined): number {
  return (row ?? []).reduce((total, value) => total + value, 0);
}

describe('parser: names that collide with object internals', () => {
  it('counts artists, tracks and albums named after object internals exactly', () => {
    const rows: string[] = [];
    // Each hostile name gets a distinct count so a merged or dropped tally
    // cannot hide behind an equal neighbour.
    HOSTILE_NAMES.forEach((name, position) => {
      const plays = position + 2;
      for (let play = 0; play < plays; play += 1) {
        const minute = String(play * 4).padStart(2, '0');
        rows.push(lastfmRow(name, name, name, `0${position + 1} Feb 2024 10:${minute}`));
      }
    });
    rows.push(lastfmRow('Muse', 'Absolution', 'Hysteria', '09 Feb 2024 10:00'));

    const data = parseMusicSources({ csvTexts: [rows.join('\n')], analysisTimeZone: 'UTC' });
    const expectedTotal = HOSTILE_NAMES.reduce((sum, _name, position) => sum + position + 2, 0) + 1;

    expect(data.core_metrics.total_plays).toBe(expectedTotal);
    expect(data.core_metrics.unique_artists).toBe(HOSTILE_NAMES.length + 1);
    expect(data.core_metrics.unique_tracks).toBe(HOSTILE_NAMES.length + 1);
    expect(data.core_metrics.unique_albums).toBe(HOSTILE_NAMES.length + 1);

    HOSTILE_NAMES.forEach((name, position) => {
      const plays = position + 2;
      const artist = data.top_artists.find(entry => entry.name === name);
      expect(artist, name).toEqual({ name, plays, genre: 'Unclassified', country: 'Unknown' });
      expect(data.top_tracks.find(entry => entry.artist === name && entry.title === name)?.plays, name).toBe(plays);
      expect(data.top_albums.find(entry => entry.artist === name && entry.title === name)?.plays, name).toBe(plays);
      expect(data.artist_genre_catalog?.find(entry => entry.name === name), name)
        .toMatchObject({ artistKey: name, plays, source: 'unclassified', country: 'Unknown' });
      expect(data.artist_first_listens?.find(entry => entry.name === name), name)
        .toEqual({ name, first_date: `2024-02-0${position + 1}`, plays });
    });

    // Every count that leaves the parser is an integer, never a string built
    // by adding 1 to an inherited function.
    const everyCount = [
      ...data.top_artists.map(entry => entry.plays),
      ...data.top_tracks.map(entry => entry.plays),
      ...data.top_albums.map(entry => entry.plays),
      ...data.top_genres.map(entry => entry.plays),
      ...(data.artist_genre_catalog ?? []).map(entry => entry.plays),
      ...data.yearly_eras.flatMap(era => [era.plays, era.unique_artists, era.unique_tracks]),
    ];
    expect(everyCount.every(Number.isInteger)).toBe(true);
    expect((data.artist_genre_catalog ?? []).reduce((sum, entry) => sum + entry.plays, 0)).toBe(expectedTotal);
    expect(data.top_genres.reduce((sum, entry) => sum + entry.plays, 0)).toBe(expectedTotal);

    // The busiest name wins the year and its session, as a name.
    const busiest = HOSTILE_NAMES[HOSTILE_NAMES.length - 1];
    expect(data.yearly_eras).toHaveLength(1);
    expect(data.yearly_eras[0].top_artist).toBe(busiest);
    expect(data.yearly_eras[0].top_track).toBe(busiest);
    expect(data.sessions[0].top_artist).toBe(busiest);
    expect(data.sessions[0].top_track).toBe(busiest);
    expect(data.obsessions.map(entry => entry.artist).sort())
      .toEqual(HOSTILE_NAMES.filter((_name, position) => position + 2 >= 5).sort());

    // The result is still a dataset the storage layer accepts and can be
    // written to JSON and read back without losing a hostile name.
    expect(isMusicDnaData(data)).toBe(true);
    const revived = JSON.parse(JSON.stringify(data)) as MusicDnaData;
    expect(revived.top_artists.map(entry => entry.name)).toEqual(data.top_artists.map(entry => entry.name));
    expect(Object.getPrototypeOf(revived.daily_plays ?? {})).toBe(Object.prototype);
  });

  it('keeps the published order of a tie, artists named with a number included', () => {
    // Counts used to live in plain objects, which list whole-number keys first
    // and in ascending order whatever order they arrived in. Published rankings
    // were built that way, so a tie between "Muse", "82" and "3" keeps it.
    const order = ['Muse', '82', 'Deafheaven', '3', '007', '1414', 'Slaves'];
    const csv = order
      .map((name, position) => lastfmRow(name, name, name, `0${position + 1} Feb 2024 10:00`))
      .join('\n');
    const data = parseMusicSources({ csvTexts: [csv], analysisTimeZone: 'UTC' });

    const expected = ['3', '82', '1414', 'Muse', 'Deafheaven', '007', 'Slaves'];
    expect(data.top_artists.map(entry => entry.name)).toEqual(expected);
    expect(data.top_tracks.map(entry => entry.title)).toEqual(order);
  });

  it('keeps platform and country tallies numeric for hostile or malformed Spotify fields', () => {
    const base = {
      master_metadata_album_artist_name: 'Muse',
      master_metadata_track_name: 'Hysteria',
      master_metadata_album_album_name: 'Absolution',
      ms_played: 200_000,
    };
    const rows = [
      { ...base, ts: '2024-02-01T10:00:00Z', platform: '__proto__', conn_country: '__proto__' },
      { ...base, ts: '2024-02-01T11:00:00Z', platform: 'constructor', conn_country: 'constructor' },
      { ...base, ts: '2024-02-01T12:00:00Z', platform: 'constructor', conn_country: 'constructor' },
      { ...base, ts: '2024-02-01T13:00:00Z', platform: 42, conn_country: { nested: true } },
      { ...base, ts: '2024-02-01T14:00:00Z', platform: ['android'], conn_country: 7 },
    ];

    const data = parseMusicSources({ spotifyJsonTexts: [JSON.stringify(rows)], analysisTimeZone: 'UTC' });

    expect(data.core_metrics.total_plays).toBe(5);
    expect(data.platform_breakdown?.every(entry => Number.isInteger(entry.plays))).toBe(true);
    expect(data.platform_breakdown?.reduce((sum, entry) => sum + entry.plays, 0)).toBe(5);
    expect(data.countries.every(entry => typeof entry.country === 'string' && Number.isInteger(entry.plays))).toBe(true);
    expect(data.countries.find(entry => entry.country === 'CONSTRUCTOR')?.plays).toBe(2);
    expect(data.countries.find(entry => entry.country === '__PROTO__')?.plays).toBe(1);
    expect(isMusicDnaData(data)).toBe(true);
  });

  it('does not mistake an inherited property for a catalogued artist or a month', () => {
    // "constructor" is not in the bundled artist catalogue. A lookup on a plain
    // object said it was, which let an unmarked YouTube title through as music.
    const watchHistory = [
      {
        header: 'YouTube',
        title: 'Watched constructor - A Documentary About Bridges',
        titleUrl: 'https://www.youtube.com/watch?v=one',
        subtitles: [{ name: 'Some Channel' }],
        time: '2024-02-01T10:00:00Z',
      },
      {
        header: 'YouTube',
        title: 'Watched Real Song',
        titleUrl: 'https://www.youtube.com/watch?v=two',
        subtitles: [{ name: 'constructor - Topic' }],
        time: '2024-02-01T11:00:00Z',
      },
    ];

    const data = parseMusicSources({ spotifyJsonTexts: [JSON.stringify(watchHistory)], analysisTimeZone: 'UTC' });
    expect(data.source_summary?.youtube_plays).toBe(1);
    expect(data.top_artists).toEqual([{ name: 'constructor', plays: 1, genre: 'Unclassified', country: 'Unknown' }]);
    expect(data.top_tracks[0]).toMatchObject({ artist: 'constructor', title: 'Real Song', plays: 1 });

    // A month name that is really an inherited property is not a month.
    expect(parseLastfmCsvRows('Muse,Absolution,Hysteria,01 constructor 2024 10:00')).toEqual([]);
    expect(parseLastfmCsvRows('Muse,Absolution,Hysteria,01 Feb 2024 10:00')).toHaveLength(1);
  });
});

describe('parser: an explicit analysis time zone', () => {
  const originalTz = process.env.TZ;

  afterEach(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  // One instant, three places: Saturday night in UTC and Los Angeles, already
  // Sunday in Jerusalem.
  const saturdayNightUtc = JSON.stringify([{
    ts: '2024-03-09T22:30:00Z',
    master_metadata_album_artist_name: 'Muse',
    master_metadata_track_name: 'Hysteria',
    master_metadata_album_album_name: 'Absolution',
    ms_played: 200_000,
  }]);

  it('files the same play under the day and hour of the requested zone', () => {
    const expectations = [
      { zone: 'UTC', date: '2024-03-09', hour: 22, weekday: 5 },
      { zone: 'Asia/Jerusalem', date: '2024-03-10', hour: 0, weekday: 6 },
      { zone: 'America/Los_Angeles', date: '2024-03-09', hour: 14, weekday: 5 },
      { zone: 'Asia/Kolkata', date: '2024-03-10', hour: 4, weekday: 6 },
    ];

    for (const { zone, date, hour, weekday } of expectations) {
      const data = parseMusicSources({ spotifyJsonTexts: [saturdayNightUtc], analysisTimeZone: zone });
      expect(data.daily_plays, zone).toEqual({ [date]: 1 });
      expect(data.heatmap[hour][weekday], zone).toBe(1);
      expect(data.heatmap.flat().reduce((sum, value) => sum + value, 0), zone).toBe(1);
      expect(data.artist_first_listens?.[0].first_date, zone).toBe(date);
      expect(data.snapshot_freshness?.observedFrom, zone).toBe(date);
      expect(data.records?.max_day_date, zone).toBe(date);
    }
  });

  it('rolls the year and month over with the requested zone, not with UTC', () => {
    const newYearsEve = JSON.stringify([{
      ts: '2023-12-31T23:30:00Z',
      master_metadata_album_artist_name: 'Muse',
      master_metadata_track_name: 'Hysteria',
      ms_played: 200_000,
    }]);

    const jerusalem = parseMusicSources({ spotifyJsonTexts: [newYearsEve], analysisTimeZone: 'Asia/Jerusalem' });
    expect(jerusalem.yearly_eras.map(era => era.year)).toEqual([2024]);
    expect(jerusalem.monthly_activity).toEqual([{ year: 2024, month: 0, plays: 1 }]);

    const losAngeles = parseMusicSources({ spotifyJsonTexts: [newYearsEve], analysisTimeZone: 'America/Los_Angeles' });
    expect(losAngeles.yearly_eras.map(era => era.year)).toEqual([2023]);
    expect(losAngeles.monthly_activity).toEqual([{ year: 2023, month: 11, plays: 1 }]);
    expect(losAngeles.yearly_eras[0].dominant_daypart).toBe('Tarde 12-17');
    expect(jerusalem.yearly_eras[0].dominant_daypart).toBe('Madrugada 00-05');
  });

  it('gives the same aggregate whatever zone the machine running it is in', () => {
    // A mixed import: zoned instants, a legacy zone-less Spotify row, a Last.fm
    // scrobble, an Apple row without a zone and localized YouTube dates. The
    // last three used to be read with the machine's own clock.
    const inputs = {
      csvTexts: [
        [
          lastfmRow('Muse', 'Absolution', 'Hysteria', '28 Mar 2024 22:45'),
          lastfmRow('Muse', 'Absolution', 'Time Is Running Out', '2024-03-30 23:50'),
        ].join('\n'),
        [
          'Track Description,Artist Name,Container Description,Event Start Timestamp,Play Duration Milliseconds,Media Duration In Milliseconds,End Reason Type',
          'Citizen Erased,Muse,Origin of Symmetry,2024-03-29T01:15:00,210000,420000,NATURAL_END_OF_TRACK',
        ].join('\n'),
      ],
      spotifyJsonTexts: [JSON.stringify([
        { ts: '2024-03-09T22:30:00Z', master_metadata_album_artist_name: 'Deafheaven', master_metadata_track_name: 'In Blur', ms_played: 300_000 },
        { endTime: '2021-03-01 23:30', artistName: 'Deafheaven', trackName: 'Honeycomb', msPlayed: 300_000 },
      ])],
      youtubeHtmlTexts: [`
        Has visto <a href="https://www.youtube.com/watch?v=a1">Metallica - Battery (Official Audio)</a><br>
        <a href="https://www.youtube.com/channel/x1">Metallica</a><br>
        29 mar 2024, 3:30:00 a.m. IDT<br>
        Has visto <a href="https://www.youtube.com/watch?v=a2">In Blur</a><br>
        <a href="https://www.youtube.com/channel/x2">Deafheaven - Topic</a><br>
        3 jul 2026, 5:00:15 p.m. IDT<br>
      `],
      analysisTimeZone: 'Asia/Jerusalem',
    };

    const machineZones = ['Asia/Jerusalem', 'UTC', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Australia/Lord_Howe'];
    const results = machineZones.map(zone => {
      process.env.TZ = zone;
      // Guards the test itself: if the runtime ignored the change, comparing
      // the runs below would prove nothing.
      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone, zone).toBe(zone);
      return withoutBuildClock(parseMusicSources(inputs));
    });

    const [reference, ...others] = results;
    others.forEach((result, position) => {
      expect(result, machineZones[position + 1]).toEqual(reference);
    });

    // And the reference is right, not merely stable: wall-clock inputs keep
    // the hour they were written with.
    expect(reference.core_metrics.total_plays).toBe(7);
    expect(reference.daily_plays).toEqual({
      '2021-03-01': 1,
      '2024-03-10': 1,
      '2024-03-29': 3,
      '2024-03-30': 1,
      '2026-07-03': 1,
    });
    expect(sumRow(reference.heatmap[23])).toBe(2); // 23:30 legacy Spotify and 23:50 zone-less CSV
    expect(sumRow(reference.heatmap[17])).toBe(1); // 5:00 p.m. YouTube
    expect(sumRow(reference.heatmap[3])).toBe(1); // 3:30 a.m. YouTube
    expect(sumRow(reference.heatmap[1])).toBe(1); // 01:15 Apple Music
    expect(sumRow(reference.heatmap[0])).toBe(2); // 22:45 UTC scrobble and 22:30 UTC stream, both after midnight locally
  });

  it('uses the runtime zone, by name, when none is requested', () => {
    for (const machineZone of ['America/Los_Angeles', 'Asia/Jerusalem']) {
      process.env.TZ = machineZone;
      expect(resolveAnalysisTimeZone()).toBe(machineZone);

      const implicit = withoutBuildClock(parseMusicSources({ spotifyJsonTexts: [saturdayNightUtc] }));
      const explicit = withoutBuildClock(parseMusicSources({
        spotifyJsonTexts: [saturdayNightUtc],
        analysisTimeZone: machineZone,
      }));
      expect(implicit, machineZone).toEqual(explicit);
    }
  });

  it('canonicalizes a known zone name and refuses an unknown one', () => {
    expect(resolveAnalysisTimeZone(' asia/jerusalem ')).toBe('Asia/Jerusalem');
    expect(resolveAnalysisTimeZone('UTC')).toBe('UTC');
    expect(() => resolveAnalysisTimeZone('Mars/Olympus_Mons')).toThrow(RangeError);
    expect(() => parseMusicSources({ spotifyJsonTexts: [saturdayNightUtc], analysisTimeZone: 'Not/AZone' }))
      .toThrow(RangeError);
  });

  it('keeps a streak unbroken across a daylight-saving change', () => {
    // Israel moved its clocks forward on 29 March 2024. One play a day around
    // noon local time, expressed as UTC instants on both sides of the change.
    const rows = [
      '2024-03-27T10:00:00Z', '2024-03-28T10:00:00Z', '2024-03-29T09:00:00Z',
      '2024-03-30T09:00:00Z', '2024-03-31T09:00:00Z',
    ].map(ts => ({
      ts,
      master_metadata_album_artist_name: 'Muse',
      master_metadata_track_name: 'Hysteria',
      ms_played: 200_000,
    }));

    process.env.TZ = 'America/Los_Angeles';
    const data = parseMusicSources({ spotifyJsonTexts: [JSON.stringify(rows)], analysisTimeZone: 'Asia/Jerusalem' });

    expect(Object.keys(data.daily_plays ?? {})).toEqual([
      '2024-03-27', '2024-03-28', '2024-03-29', '2024-03-30', '2024-03-31',
    ]);
    expect(sumRow(data.heatmap[12])).toBe(5);
    expect(data.records?.longest_streak_days).toBe(5);
    expect(data.records?.longest_streak_start).toBe('2024-03-27');
    expect(data.records?.longest_streak_end).toBe('2024-03-31');
  });

  it('reads zone-less Last.fm rows in the requested zone and zoned rows as instants', () => {
    const csv = [
      'Muse,Absolution,Hysteria,2024-06-15 23:30',
      'Muse,Absolution,Hysteria,2024-06-15T23:30:00+09:00',
      'Muse,Absolution,Hysteria,15 Jun 2024 23:30',
    ].join('\n');

    const inLisbon = parseLastfmCsvRows(csv, { analysisTimeZone: 'Europe/Lisbon' }).map(play => play.ts_str);
    expect(inLisbon).toEqual([
      '2024-06-15T22:30:00.000Z', // wall clock in Lisbon (UTC+1 in summer)
      '2024-06-15T14:30:00.000Z', // carried its own offset
      '2024-06-15T23:30:00.000Z', // the classic export format is UTC by convention
    ]);

    const inTokyo = parseLastfmCsvRows(csv, { analysisTimeZone: 'Asia/Tokyo' }).map(play => play.ts_str);
    expect(inTokyo).toEqual([
      '2024-06-15T14:30:00.000Z',
      '2024-06-15T14:30:00.000Z',
      '2024-06-15T23:30:00.000Z',
    ]);
  });
});

describe('parser: one unreadable file among good ones', () => {
  const goodJson = JSON.stringify([{
    ts: '2024-02-01T10:00:00Z',
    master_metadata_album_artist_name: 'Muse',
    master_metadata_track_name: 'Hysteria',
    ms_played: 200_000,
  }]);

  it('still aborts on the first malformed file when no listener is given', () => {
    try {
      parseMusicSources({ spotifyJsonTexts: ['{ not json', goodJson] });
      expect.unreachable('a malformed file must abort a strict import');
    } catch (error) {
      expect(error).toBeInstanceOf(ParseError);
      expect((error as ParseError).code).toBe('INVALID_JSON');
    }
  });

  it('reports the unreadable file and keeps the readable ones when asked to', () => {
    const issues: ParseFileIssue[] = [];
    const data = parseMusicSources({
      spotifyJsonTexts: ['{ not json', goodJson, '[1, 2,'],
      onFileIssue: issue => issues.push(issue),
    });

    expect(issues).toEqual([
      { code: 'INVALID_JSON', input: 'spotifyJsonTexts', index: 0 },
      { code: 'INVALID_JSON', input: 'spotifyJsonTexts', index: 2 },
    ]);
    expect(data.core_metrics.total_plays).toBe(1);
    expect(data.top_artists[0].name).toBe('Muse');
  });

  it('keeps a good CSV when the only JSON file is unreadable', () => {
    const issues: ParseFileIssue[] = [];
    const data = parseMusicSources({
      csvTexts: ['Muse,Absolution,Hysteria,01 Feb 2024 10:00'],
      spotifyJsonTexts: ['<html>not json</html>'],
      onFileIssue: issue => issues.push(issue),
    });

    expect(issues).toHaveLength(1);
    expect(data.source_summary?.source_type).toBe('lastfm');
    expect(data.core_metrics.total_plays).toBe(1);
  });

  it('names the real cause when every file was unreadable', () => {
    const issues: ParseFileIssue[] = [];
    try {
      parseMusicSources({ spotifyJsonTexts: ['{', '['], onFileIssue: issue => issues.push(issue) });
      expect.unreachable('an import with nothing readable must fail');
    } catch (error) {
      expect(error).toBeInstanceOf(ParseError);
      expect((error as ParseError).code).toBe('INVALID_JSON');
    }
    expect(issues).toHaveLength(2);
  });
});
