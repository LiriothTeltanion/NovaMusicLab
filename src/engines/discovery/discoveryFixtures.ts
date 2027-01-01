/**
 * Synthetic listening scenes for the discovery tests. Every artist and track
 * here is invented: no real archive is used as a fixture.
 */
import type { ListeningEventInput } from './types';

export const ZONE = 'Asia/Jerusalem';

export const SCENES = {
  blackgaze: ['Ash Meridian', 'Pale Cathedral', 'Winter Halo', 'Glass Monolith'],
  synthwave: ['Neon Orchard', 'Night Courier', 'Chrome Lagoon', 'Sunset Protocol'],
  desertRock: ['Desert Radio', 'Negev Echo', 'Harbor Lights', 'Stone Garden'],
} as const;

export type SceneName = keyof typeof SCENES;

export function sceneOf(artist: string): SceneName | null {
  for (const scene of Object.keys(SCENES) as SceneName[]) {
    if ((SCENES[scene] as readonly string[]).includes(artist)) return scene;
  }
  return null;
}

/** Events a few minutes apart, starting at an ISO instant with an explicit zone. */
export function session(startIso: string, artists: readonly string[], stepMinutes = 4): ListeningEventInput[] {
  const start = Date.parse(startIso);
  return artists.map((artist, index) => ({
    ts: start + index * stepMinutes * 60_000,
    artist,
    track: `${artist} song ${(index % 3) + 1}`,
  }));
}

function isoDay(year: number, month: number, day: number, hour: number): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:00:00Z`;
}

function rotate<T>(list: readonly T[], by: number): T[] {
  return list.map((_, index) => list[(index + by) % list.length]);
}

/**
 * Three scenes that never share a session, each living in its own years:
 * blackgaze in 2019-2020 (heavy, then silent), desert rock in 2021 and
 * synthwave in 2023-2024 (still playing). One mixed session adds noise.
 */
export function threeScenes(): ListeningEventInput[] {
  const events: ListeningEventInput[] = [];

  for (let week = 0; week < 12; week += 1) {
    const year = week < 8 ? 2019 : 2020;
    const members = rotate(SCENES.blackgaze, week);
    events.push(...session(isoDay(year, 1 + (week % 12), 3 + week, 20), [...members, ...members]));
  }
  for (let week = 0; week < 6; week += 1) {
    events.push(...session(isoDay(2021, 2 + week, 5 + week, 9), rotate(SCENES.desertRock, week)));
  }
  for (let week = 0; week < 10; week += 1) {
    const year = week < 5 ? 2023 : 2024;
    const members = rotate(SCENES.synthwave, week);
    events.push(...session(isoDay(year, 1 + (week % 6), 7 + week, 14), [...members, ...members]));
  }
  // A single mixed session: below the support threshold, so it adds no edge.
  events.push(...session('2022-05-05T10:00:00Z', ['Ash Meridian', 'Neon Orchard', 'Desert Radio']));
  return events;
}

/** Small deterministic generator for shuffles and large synthetic archives. */
export function createLcg(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

export function shuffled<T>(items: readonly T[], seed: number): T[] {
  const next = createLcg(seed);
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(next() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

/**
 * A large synthetic archive: scenes of artists with a long-tailed popularity,
 * sessions of mixed length spread over eleven years, some cross-scene picks.
 */
export function syntheticArchive(eventTarget: number, seed = 7): ListeningEventInput[] {
  const next = createLcg(seed);
  const sceneCount = 40;
  const artistsPerScene = 150;
  const events: ListeningEventInput[] = [];
  let clock = Date.UTC(2015, 0, 1, 8);
  const span = Date.UTC(2026, 0, 1) - clock;
  const averageSession = 14;
  const sessionStep = span / (eventTarget / averageSession);

  while (events.length < eventTarget) {
    const scene = Math.floor(next() * sceneCount);
    const length = 3 + Math.floor(next() * 23);
    let at = clock;
    for (let play = 0; play < length && events.length < eventTarget; play += 1) {
      const fromScene = next() < 0.12 ? Math.floor(next() * sceneCount) : scene;
      // Squaring the draw gives a long tail: a few artists take most plays.
      const rank = Math.floor(next() * next() * artistsPerScene);
      const skipped = next() < 0.3;
      events.push({
        ts: at,
        artist: `Scene ${fromScene} Artist ${rank}`,
        track: `Track ${Math.floor(next() * next() * 30)}`,
        album: `Album ${Math.floor(next() * 4)}`,
        ms_played: skipped ? 20_000 : 210_000,
        skipped,
      });
      at += 180_000 + Math.floor(next() * 120_000);
    }
    clock += sessionStep * (0.5 + next());
  }
  return events;
}
