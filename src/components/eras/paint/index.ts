import { paletteOf, type WorldKey } from './palettes';
import { square, telescope, theatre, wheel } from './scenesPlace';
import { arcade, coast, train, tunnel } from './scenesRoad';
import { neutral, platform, snow, storm, sunrise } from './scenesWeather';
import { createStage, Pace, type SceneNumbers, type Stage } from './toolkit';

export { paletteOf, WORLD_KEYS, WORLD_PALETTES, type WorldKey } from './palettes';
export type { SceneNumbers, ScenePalette } from './toolkit';

const PAINTERS: Readonly<Record<WorldKey, (stage: Stage) => Promise<void>>> = {
  coast, train, telescope, theatre, tunnel, square, storm, snow, arcade, wheel, platform, sunrise, neutral,
};

export interface WorldBrief {
  world: WorldKey;
  /** Which of the world's ink sets to use. */
  variant: number;
  /** Anything that identifies the year; the same seed always paints the same sheet. */
  seed: string;
  numbers: SceneNumbers;
}

export interface PaintOptions {
  signal?: AbortSignal;
  /** Longest stretch of work before the browser gets a turn. */
  sliceMs?: number;
}

/** Paints one cover onto a canvas whose size the caller has already chosen (2:3). */
export async function paintWorld(
  canvas: HTMLCanvasElement,
  brief: WorldBrief,
  { signal, sliceMs = 12 }: PaintOptions = {},
): Promise<void> {
  const stage = createStage(
    canvas,
    `${brief.world}:${brief.variant}:${brief.seed}`,
    paletteOf(brief.world, brief.variant),
    brief.numbers,
    new Pace(sliceMs, signal),
  );
  await PAINTERS[brief.world](stage);
}
