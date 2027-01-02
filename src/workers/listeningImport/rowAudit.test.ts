import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseAppleMusicCsvRows, parseLastfmCsvRows, parseMusicSources } from '../../utils/parser';
import {
  appleCsv,
  CATALOGUE_ARTIST,
  lastfmCsv,
  listenBrainzItem,
  spotifyItem,
  syntheticListens,
  youtubeHtml,
  youtubeItem,
} from './listeningImportFixtures';
import { auditCsv, auditHtml, auditJson, countListens, forEachCsvRow, type AuditedPlay } from './rowAudit';

const essentials = (plays: readonly AuditedPlay[]) => plays.map(({ ts, artist, track, album, source, msPlayed }) => (
  { ts, artist, track, album, source, msPlayed }
));

describe('row audit', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 1, 12) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads quoted cells, doubled quotes, line breaks inside a cell and blank rows', () => {
    const rows: string[][] = [];
    forEachCsvRow('a,"b ""x"", y",c\r\n\r\n"line\none",,z\n , ,\nlast,1,2', row => rows.push(row));
    expect(rows).toEqual([['a', 'b "x", y', 'c'], ['line\none', '', 'z'], ['last', '1', '2']]);
  });

  it('accepts the same Last.fm rows as the parser and names every other one', () => {
    const csv = lastfmCsv(syntheticListens(400, 3), [
      'Neon Harbor,Only Three,Cells',
      ',Album,No Artist,03 Feb 2020 18:04',
      'Neon Harbor,Album,,03 Feb 2020 18:04',
      'Neon Harbor,Album,No Date,yesterday evening',
      'Neon Harbor,Album,Only Digits,1580752800',
      'Neon Harbor,Album,Epoch,01 Jan 1970 00:00',
      'Neon Harbor,Album,Invented Month,03 Foo 2020 18:04',
      '"Salt, Smoke","Album, Two","A ""Quoted"" Song",2021-04-05T10:00:00Z',
    ]);
    const audit = auditCsv(csv);
    const parsed = parseLastfmCsvRows(csv);

    expect(essentials(audit.plays)).toEqual(parsed.map(play => ({
      ts: play.ts.getTime(),
      artist: play.artist,
      track: play.track,
      album: play.album,
      source: 'lastfm',
      msPlayed: 0,
    })));
    expect(audit.plays).toHaveLength(401);
    expect(audit.skipped).toEqual({
      'too-few-columns': 1,
      'missing-name': 2,
      'unreadable-date': 3,
      'implausible-date': 1,
    });
    expect(audit.rowsRead).toBe(408);
  });

  it('accepts the same Apple Music rows as the parser', () => {
    const csv = appleCsv(syntheticListens(300, 5), [
      ',Album,NATURAL_END_OF_TRACK,2024-02-03T20:00:00Z,210000,180000,Lone Title',
      ',Album,NATURAL_END_OF_TRACK,2024-02-03T20:10:00Z,210000,180000,Night Tram - Last Stop',
      'Night Tram,Album,NATURAL_END_OF_TRACK,,210000,180000,No Date',
      'Night Tram,Album,NATURAL_END_OF_TRACK,1999-02-03T20:10:00Z,210000,180000,Too Early',
      'Night Tram,Album,NATURAL_END_OF_TRACK,2024-02-03T20:10:00Z,210000,180000,',
    ]);
    const audit = auditCsv(csv);
    expect(essentials(audit.plays)).toEqual(parseAppleMusicCsvRows(csv).map(play => ({
      ts: play.ts.getTime(),
      artist: play.artist,
      track: play.track,
      album: play.album,
      source: 'apple_music',
      msPlayed: play.ms_played,
    })));
    expect(audit.skipped).toEqual({
      unattributed: 1,
      'unreadable-date': 1,
      'implausible-date': 1,
      'missing-name': 1,
    });
  });

  it('tells podcasts, nameless rows and rows that are not listens apart', () => {
    const [listen] = syntheticListens(1, 7);
    const audit = auditJson([
      spotifyItem(listen, 1),
      { ts: '2024-05-01T10:00:00Z', ms_played: 900_000, episode_name: 'Episode 4', episode_show_name: 'A Show' },
      { ts: '2024-05-01T11:00:00Z', ms_played: 30_000, master_metadata_track_name: null },
      { trackName: 'No Time', artistName: 'Night Tram' },
      { endTime: 'not a date', trackName: 'Bad Time', artistName: 'Night Tram' },
      { listened_at: 1_700_000_000, track_metadata: { artist_name: 'Night Tram' } },
      { some: 'setting' },
      null,
      42,
    ]);
    expect(audit.plays).toHaveLength(1);
    expect(audit.skipped).toEqual({
      podcast: 1,
      'missing-name': 2,
      'unreadable-date': 2,
      'not-a-listen': 3,
    });
    expect(audit.rowsRead).toBe(9);
    expect(audit.recognized).toBe(true);
  });

  it('recognises a settings file as something without a history', () => {
    expect(auditJson({ username: 'x', country: 'PT' })).toMatchObject({ recognized: false, rowsRead: 0 });
    expect(auditJson([{ a: 1 }, { b: 2 }])).toMatchObject({ recognized: false, skipped: { 'not-a-listen': 2 } });
  });

  it('never turns an unattributed video into a listen', () => {
    const ts = Date.UTC(2023, 4, 5, 20);
    const items = [
      youtubeItem('Glass Meridian - Undertow (Official Video)', 'Glass Meridian', ts),
      youtubeItem('Undertow', 'Glass Meridian - Topic', ts + 400_000),
      youtubeItem(`${CATALOGUE_ARTIST} - Something Live`, 'A Fan Channel', ts + 800_000),
      youtubeItem('How Glass Is Made - A Documentary', 'Science Weekly', ts + 1_200_000),
      youtubeItem('My holiday', 'A Friend', ts + 1_600_000),
    ];
    const audit = auditJson(items);
    const parsed = parseMusicSources({ spotifyJsonTexts: [JSON.stringify(items)] });
    expect(audit.plays).toHaveLength(parsed.source_summary?.youtube_plays ?? -1);
    expect(audit.plays).toHaveLength(3);
    expect(audit.skipped).toEqual({ 'not-music': 2 });
  });

  it('reads the older YouTube HTML export like the parser does', () => {
    const html = youtubeHtml([
      { title: 'Velvet Static - Afterglow (Official Audio)', channel: 'Velvet Static', date: 'May 5, 2023, 8:14:00 PM' },
      { title: 'Afterglow', channel: 'Velvet Static - Topic', date: '5 may 2023, 20:30:11' },
      { title: 'Ten hours of rain', channel: 'Calm Sounds', date: 'May 6, 2023, 8:14:00 PM' },
      { title: 'Night Tram - Terminal (Official Video)', channel: 'Night Tram', date: 'no date here' },
    ]);
    const audit = auditHtml(html);
    const parsed = parseMusicSources({ youtubeHtmlTexts: [html] });
    expect(audit.plays).toHaveLength(2);
    expect(parsed.source_summary?.youtube_plays).toBe(2);
    expect(audit.skipped).toEqual({ 'not-music': 1, 'unreadable-date': 1 });
  });

  it('counts a mixed archive exactly like the parser', () => {
    const listens = syntheticListens(6_000, 11);
    const spotify = listens.filter((_, index) => index % 3 !== 2);
    // One in six listens was scrobbled to a second service a few seconds later.
    const scrobbled = listens.filter((_, index) => index % 6 === 0).map(listen => ({ ...listen, ts: listen.ts + 20_000 }));
    const csv = lastfmCsv([...listens.filter((_, index) => index % 3 === 2), ...scrobbled]);
    const spotifyJson = JSON.stringify(spotify.map(spotifyItem));
    const brainzJson = JSON.stringify({ payload: { listens: syntheticListens(500, 12).map(listenBrainzItem) } });

    const accepted = [
      ...auditCsv(csv).plays,
      ...auditJson(JSON.parse(spotifyJson)).plays,
      ...auditJson(JSON.parse(brainzJson)).plays,
    ];
    const counted = countListens(accepted);
    const museum = parseMusicSources({ csvTexts: [csv], spotifyJsonTexts: [spotifyJson, brainzJson] });

    expect(counted.plays).toHaveLength(museum.core_metrics.total_plays);
    expect(counted.merged).toBe(museum.source_summary?.cross_source_duplicates);
    expect(counted.merged).toBeGreaterThan(300);
    expect(counted.shortPlays).toBe(museum.source_summary?.spotify_short_plays);
    expect(new Set(counted.plays.map(play => play.artist)).size).toBe(museum.core_metrics.unique_artists);
    const perArtist = new Map<string, number>();
    for (const play of counted.plays) perArtist.set(play.artist, (perArtist.get(play.artist) ?? 0) + 1);
    for (const artist of museum.top_artists) expect(perArtist.get(artist.name)).toBe(artist.plays);
  });

  it('keeps an upload that only holds short plays', () => {
    const [listen] = syntheticListens(1, 2);
    const counted = countListens(auditJson([spotifyItem(listen, 0)]).plays);
    expect(counted).toMatchObject({ shortPlays: 0, merged: 0 });
    expect(counted.plays).toHaveLength(1);
  });

  it('reports rows while reading and settles on the real number', () => {
    let found = 0;
    let read = 0;
    const steps: number[] = [];
    const csv = lastfmCsv(syntheticListens(5_000, 4), ['"a cell\nwith a line break",b,c,03 Feb 2020 18:04']);
    const audit = auditCsv(csv, {
      onRowsFound: rows => { found += rows; },
      onRowsRead: rows => {
        read += rows;
        steps.push(read);
      },
    });
    expect(steps.length).toBeGreaterThan(2);
    expect(read).toBe(audit.rowsRead);
    expect(found).toBe(audit.rowsRead);
    expect(audit.rowsRead).toBe(5_001);
  });
});
