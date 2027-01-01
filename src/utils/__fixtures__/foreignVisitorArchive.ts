/**
 * A synthetic archive that belongs to nobody.
 *
 * It exists to answer one question in tests: when a visitor loads their own
 * history, does anything the museum knows about its flagship exhibition end up
 * on their screen as if it were theirs? To make that question sharp, the
 * archive deliberately contains two acts that also top the flagship ranking,
 * next to three invented ones, and gives them play counts and positions that
 * differ from the flagship's on purpose.
 *
 * Every row is generated, deterministic and free of personal data.
 */

export interface ForeignVisitorAct {
  artist: string;
  album: string;
  tracks: string[];
  /** Counted plays this fixture produces for the act. */
  plays: number;
  /** True when the flagship exhibition also ranks this act. */
  sharedWithFlagship: boolean;
}

export const FOREIGN_VISITOR_ACTS: ForeignVisitorAct[] = [
  { artist: 'Lantern Harbor', album: 'Low Tide Signals', tracks: ['Breakwater', 'Salt Lines', 'Pilot Light'], plays: 9, sharedWithFlagship: false },
  { artist: 'Paper Satellites', album: 'Orbit Drafts', tracks: ['Fold One', 'Fold Two'], plays: 6, sharedWithFlagship: false },
  { artist: 'Bring Me the Horizon', album: 'Sempiternal', tracks: ['Can You Feel My Heart', 'Sleepwalking'], plays: 4, sharedWithFlagship: true },
  { artist: 'Glass Orchard', album: 'Windfall', tracks: ['Graft'], plays: 3, sharedWithFlagship: false },
  { artist: 'TesseracT', album: 'Altered State', tracks: ['Of Matter - Proxy', 'Of Matter - Retrospect'], plays: 5, sharedWithFlagship: true },
];

const FIRST_PLAY_UTC = Date.UTC(2023, 2, 4, 18, 0, 0);
const MINUTES_BETWEEN_PLAYS = 7;

/** Rows in the shape of a Spotify extended streaming history export. */
export function buildForeignVisitorSpotifyRows(): Array<Record<string, unknown>> {
  const rows: Array<Record<string, unknown>> = [];
  let cursor = FIRST_PLAY_UTC;

  for (const act of FOREIGN_VISITOR_ACTS) {
    for (let play = 0; play < act.plays; play += 1) {
      rows.push({
        ts: new Date(cursor).toISOString(),
        master_metadata_album_artist_name: act.artist,
        master_metadata_track_name: act.tracks[play % act.tracks.length],
        master_metadata_album_album_name: act.album,
        ms_played: 215_000,
        platform: 'android',
        conn_country: 'PT',
        skipped: false,
      });
      cursor += MINUTES_BETWEEN_PLAYS * 60_000;
    }
  }

  return rows;
}

export function buildForeignVisitorSpotifyJson(): string {
  return JSON.stringify(buildForeignVisitorSpotifyRows());
}
