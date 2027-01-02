/**
 * Invented exports in the real formats, used only by tests. The artists do not
 * exist, except for one catalogue name that YouTube attribution depends on.
 */
import artistMetaJson from '../../data/artist_meta.json';

const SCENES = [
  ['Neon Harbor', 'Glass Meridian', 'Velvet Static', 'Night Tram'],
  ['Cinder Choir', 'Iron Lullaby', 'Ashen Tide', 'Hollow Parade'],
  ['Paper Lanterns', 'Salt & Cedar', 'Quiet Orchard', 'מגדל אור'],
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export interface SyntheticListen {
  ts: number;
  artist: string;
  track: string;
  album: string;
}

/** Sessions of one scene at a time, spread from 2015 to 2026. */
export function syntheticListens(count: number, seed: number): SyntheticListen[] {
  const random = createRandom(seed);
  const pick = (size: number) => Math.floor(random() * size);
  const start = Date.UTC(2015, 1, 3, 18);
  const span = Date.UTC(2026, 9, 20, 18) - start;
  const sessionSize = 18;
  const listens: SyntheticListen[] = [];
  while (listens.length < count) {
    const scene = SCENES[pick(SCENES.length)];
    let ts = start + Math.floor((listens.length / count) * span) + pick(3_600_000);
    for (let index = 0; index < sessionSize && listens.length < count; index += 1) {
      const artist = scene[pick(scene.length)];
      const number = 1 + pick(40);
      listens.push({ ts, artist, track: `${artist} Song ${number}`, album: `${artist} Album ${number % 4}` });
      ts += 150_000 + pick(120_000);
    }
  }
  return listens;
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** "03 Feb 2015 18:04", the way Last.fm exporters write it, in UTC. */
function lastfmDate(ts: number): string {
  const date = new Date(ts);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getUTCDate())} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()} `
    + `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

export function lastfmCsv(listens: readonly SyntheticListen[], extraRows: readonly string[] = []): string {
  const rows = listens.map(({ artist, album, track, ts }) => (
    [artist, album, track, lastfmDate(ts)].map(csvCell).join(',')
  ));
  return ['artist,album,track,date', ...rows, ...extraRows].join('\n');
}

export function appleCsv(listens: readonly SyntheticListen[], extraRows: readonly string[] = []): string {
  const header = [
    'Artist Name', 'Container Description', 'End Reason Type', 'Event Start Timestamp',
    'Media Duration In Milliseconds', 'Play Duration Milliseconds', 'Track Description',
  ].join(',');
  const rows = listens.map(({ artist, album, track, ts }, index) => [
    artist, album, index % 7 === 0 ? 'MANUALLY_SELECTED_PLAYBACK_OF_A_DIFF_ITEM' : 'NATURAL_END_OF_TRACK',
    new Date(ts).toISOString(), '210000', index % 5 === 0 ? '0' : '180000', track,
  ].map(csvCell).join(','));
  return [header, ...rows, ...extraRows].join('\r\n');
}

/** Every eleventh play lasts 12 seconds, as in a real extended history. */
export function spotifyItem({ artist, album, track, ts }: SyntheticListen, index: number): object {
  const isShort = index % 11 === 0;
  return {
    ts: new Date(ts).toISOString().replace('.000Z', 'Z'),
    platform: index % 3 === 0 ? 'Android OS 14 API 34' : 'Windows 11',
    ms_played: isShort ? 12_000 : 201_000,
    conn_country: 'PT',
    master_metadata_track_name: track,
    master_metadata_album_artist_name: artist,
    master_metadata_album_album_name: album,
    skipped: isShort,
  };
}

export function listenBrainzItem({ artist, album, track, ts }: SyntheticListen): object {
  return {
    listened_at: Math.floor(ts / 1000),
    track_metadata: { artist_name: artist, track_name: track, release_name: album, additional_info: {} },
  };
}

export const CATALOGUE_ARTIST = Object.keys(artistMetaJson)[0];

export function youtubeItem(title: string, channel: string, ts: number): object {
  return {
    header: 'YouTube',
    title: `Watched ${title}`,
    titleUrl: 'https://www.youtube.com/watch?v=invented0000',
    subtitles: [{ name: channel }],
    time: new Date(ts).toISOString(),
    products: ['YouTube'],
  };
}

export function youtubeHtml(entries: ReadonlyArray<{ title: string; channel: string; date: string }>): string {
  return `<html><body>${entries.map(({ title, channel, date }) => (
    `<div class="content-cell">Watched&nbsp;<a href="https://www.youtube.com/watch?v=x">${title}</a><br>`
    + `<a href="https://www.youtube.com/channel/x">${channel}</a><br>${date}<br></div>`
  )).join('')}</body></html>`;
}

export function textFile(name: string, text: string): File {
  return new File([text], name, { type: 'text/plain' });
}
