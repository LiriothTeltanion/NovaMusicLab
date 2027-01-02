import type { ScenePalette } from './toolkit';

/** Every place the painter knows. `neutral` is for a year the archive cannot describe. */
export const WORLD_KEYS = [
  'coast', 'train', 'telescope', 'theatre', 'tunnel', 'square',
  'storm', 'snow', 'arcade', 'wheel', 'platform', 'sunrise', 'neutral',
] as const;

export type WorldKey = (typeof WORLD_KEYS)[number];

const inks = (deep: string, dark: string, mid: string, hot: string, light: string, accent: string): ScenePalette => (
  { deep, dark, mid, hot, light, accent }
);

/**
 * The first set of each world is its own; the others are for archives that
 * return to the same place, so two covers never share place and ink.
 */
export const WORLD_PALETTES: Readonly<Record<WorldKey, readonly ScenePalette[]>> = {
  coast: [
    inks('#0a0620', '#2a0f52', '#8a1e8f', '#ff3d8b', '#ffd9a0', '#2ee6ff'),
    inks('#04101c', '#0b3050', '#157a8c', '#ff7a4d', '#ffeec2', '#7dffe0'),
    inks('#12040f', '#4a0d2e', '#a3274a', '#ff8a3d', '#ffe0a8', '#b28bff'),
  ],
  train: [
    inks('#040814', '#0d2036', '#2f6f9f', '#ff4d6d', '#e8f6ff', '#7df9ff'),
    inks('#0b0616', '#2a174a', '#6b4bb0', '#ffb04d', '#f6efff', '#ff6fd0'),
  ],
  telescope: [
    inks('#03101c', '#0b2b3d', '#1f6f78', '#f08a3c', '#ffe3b0', '#7fffd4'),
    inks('#0a0718', '#26164a', '#5f3f9a', '#ff6f91', '#ffe3ee', '#8fd6ff'),
  ],
  theatre: [
    inks('#120307', '#3d0b12', '#8e1b1f', '#ff9b3d', '#fff0c9', '#ffd36b'),
    inks('#04101a', '#0a2f45', '#14687f', '#ffb15c', '#fff3d6', '#6ff0e0'),
  ],
  tunnel: [
    inks('#05070b', '#141c26', '#3b4d5c', '#e0202f', '#ffd0c0', '#9fd8ff'),
    inks('#060512', '#1d1740', '#4c3f95', '#22d3ee', '#e6fbff', '#ff7ac8'),
  ],
  square: [
    inks('#0b1020', '#25304a', '#6d7fa3', '#ffb057', '#f3e9e2', '#ffd98a'),
    inks('#100b1a', '#392a4f', '#8d6c9f', '#ff8f7a', '#ffe9e0', '#ffd0a0'),
  ],
  storm: [
    inks('#07040f', '#21123f', '#5a35a8', '#b98cff', '#f4ecff', '#58f0ff'),
    inks('#04100f', '#0c3330', '#1f7a6c', '#8dffcf', '#effff8', '#ffd76a'),
  ],
  snow: [
    inks('#050a18', '#12284a', '#3a6ea5', '#ffb238', '#f2fbff', '#ff4fa3'),
    inks('#0a0718', '#2a1b4d', '#6a4fa0', '#ff7fb0', '#f8f0ff', '#4fe8ff'),
  ],
  arcade: [
    inks('#1a1030', '#4b3a78', '#b57edc', '#ff9ecb', '#fff6e9', '#9ff3e6'),
    inks('#07142a', '#1d3f6e', '#4f8fc4', '#ffc07a', '#f6fbff', '#ff9ed2'),
  ],
  wheel: [
    inks('#06131a', '#14323c', '#4a8b8f', '#ff7eb6', '#fff1d6', '#ffe27a'),
    inks('#0c0a20', '#2c2858', '#6f6ab8', '#ff9d5c', '#fff0e0', '#7ff0ff'),
  ],
  platform: [
    inks('#02080c', '#08222b', '#1c5560', '#ff2d2d', '#ffd7c2', '#6fe3ff'),
    inks('#070613', '#1c1b3f', '#454a8c', '#ff8a2d', '#ffe9c9', '#9fa8ff'),
  ],
  sunrise: [
    inks('#0c1230', '#3b2a63', '#c0567a', '#ff8a4a', '#ffe9a8', '#7fe3ff'),
    inks('#071426', '#1e3a5c', '#5f7fa0', '#ff9f8a', '#fff0dc', '#ffe066'),
  ],
  neutral: [
    inks('#050b18', '#0f2140', '#2f5d8a', '#8b7bff', '#dff4ff', '#3ee8ff'),
  ],
};

export function paletteOf(world: WorldKey, variant = 0): ScenePalette {
  const sets = WORLD_PALETTES[world];
  return sets[((variant % sets.length) + sets.length) % sets.length];
}
