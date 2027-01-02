/**
 * Draws the horizon. The same towers are painted twice: as channels for the
 * moving sky (windows, depth, hue and coverage) and in real colours for the
 * still picture.
 */
import { mulberry32, randomFromString } from '../../utils/seededRandom';
import type { SkylineDistrict, StageFrame } from './planetariumView';
import { css, type Rgb } from './planetariumLight';

export interface CityBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Brush {
  /** `depth` 0 is the nearest row of houses, 1 the haze at the back. */
  wall: (x: number, y: number, width: number, height: number, depth: number) => void;
  window: (x: number, y: number, size: number, light: number, hue: number, depth: number) => void;
  beacon: (x: number, y: number) => void;
}

/** Everything stands on the horizon; `x` and `y` are stage pixels. */
function buildCity(districts: readonly SkylineDistrict[], frame: StageFrame, brush: Brush) {
  // Far roofs: atmosphere, the same for every archive.
  for (const [depth, seed, tall] of [[1, 'far', 0.52], [0.62, 'middle', 0.4]] as const) {
    const random = randomFromString(`horizon-${seed}`);
    let x = -6;
    while (x < frame.width + 6) {
      const width = 7 + random() * (depth === 1 ? 26 : 18);
      const swell = 0.45 + 0.55 * Math.abs(Math.sin(x * 0.0061 + depth * 4));
      const height = frame.skyline * tall * (0.24 + random() * 0.76) * swell;
      brush.wall(x, frame.horizon - height, width, height + 1, depth);
      if (random() < 0.5) {
        brush.window(x + width * random(), frame.horizon - height * (0.15 + random() * 0.7), 1, 0.3 + random() * 0.4, random(), depth);
      }
      x += width + (random() < 0.2 ? random() * 9 : 0);
    }
  }
  for (const district of districts) {
    for (const tower of district.towers) {
      const random = mulberry32(Math.floor(tower.seed * 4294967295));
      const top = frame.horizon - tower.height;
      const peak = top <= district.peak.y + 0.5;
      brush.wall(tower.left, top, tower.width, tower.height + 1, 0);
      if (peak) {
        // The tower that carries the data is the only one with a mast.
        brush.wall(tower.left + tower.width * 0.28, top - 4, tower.width * 0.44, 5, 0);
        brush.wall(district.peak.x - 0.6, top - 13, 1.2, 10, 0);
        brush.beacon(district.peak.x, top - 13);
      } else if (random() < 0.3) {
        brush.wall(tower.left + tower.width * 0.2, top - 3, tower.width * 0.36, 4, 0);
      }
      const size = tower.width > 12 ? 1.5 : 1.2;
      const step = peak ? 3.4 : 3.9;
      for (let y = top + 4; y < frame.horizon - 3; y += step) {
        for (let x = tower.left + 2; x < tower.left + tower.width - 1.6; x += step) {
          if (random() < (peak ? 0.78 : 0.34)) brush.window(x, y, size, 0.35 + random() * 0.65, random(), 0);
        }
      }
    }
  }
}

export function cityBox(frame: StageFrame): CityBox {
  const height = frame.skyline + 18;
  return { left: 0, top: frame.horizon - height, width: frame.width, height };
}

/** Red: window light. Green: depth. Blue: hue of the lamp. Alpha: wall. */
export function paintCityChannels(districts: readonly SkylineDistrict[], frame: StageFrame, scale: number): HTMLCanvasElement | null {
  const box = cityBox(frame);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(box.width * scale));
  canvas.height = Math.max(1, Math.round(box.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  ctx.translate(-box.left, -box.top);
  const byte = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 255);
  buildCity(districts, frame, {
    wall: (x, y, width, height, depth) => {
      ctx.fillStyle = `rgb(0 ${byte(depth)} 0)`;
      ctx.fillRect(x, y, width, height);
    },
    window: (x, y, size, light, hue, depth) => {
      ctx.fillStyle = `rgb(${byte(light)} ${byte(depth)} ${byte(hue)})`;
      ctx.fillRect(x, y, size, size);
    },
    beacon: (x, y) => {
      ctx.fillStyle = 'rgb(255 0 255)';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    },
  });
  return canvas;
}

/** Lamp colours, mostly ice white, some in the two accents of the theme. */
export function lampColour(hue: number, accents: readonly [Rgb, Rgb]): Rgb {
  return hue < 0.62 ? [0.78, 0.9, 1] : hue < 0.84 ? accents[0] : accents[1];
}

export function paintCityStill(
  ctx: CanvasRenderingContext2D,
  districts: readonly SkylineDistrict[],
  frame: StageFrame,
  accents: readonly [Rgb, Rgb],
  litYear: number | null,
) {
  const lit = districts.find(district => district.year === litYear);
  const light = (x: number) => (lit && x >= lit.left && x <= lit.left + lit.width ? 1 : 0.3);
  const near: Rgb = [0.02, 0.03, 0.075];
  const far: Rgb = [0.075, 0.1, 0.23];
  buildCity(districts, frame, {
    wall: (x, y, width, height, depth) => {
      ctx.fillStyle = css([0, 1, 2].map(i => near[i] + (far[i] - near[i]) * depth) as unknown as Rgb);
      ctx.fillRect(x, y, width, height);
    },
    window: (x, y, size, glow, hue, depth) => {
      ctx.fillStyle = css(lampColour(hue, accents), glow * light(x) * (1 - depth * 0.5));
      ctx.fillRect(x, y, size, size);
    },
    beacon: (x, y) => {
      ctx.fillStyle = css(accents[1], light(x));
      ctx.fillRect(x - 1, y - 1, 2, 2);
    },
  });
}
