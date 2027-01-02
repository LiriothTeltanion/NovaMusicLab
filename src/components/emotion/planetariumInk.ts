/**
 * What belongs to the archive, drawn sharp over the haze: the lines of every
 * constellation, one star per artist, the comet and its tail.
 */
import {
  projectGalaxyPoint,
  type GalaxyCamera,
  type GalaxyPoint,
  type GalaxyRect,
  type PlacedConstellation,
  type PlacedStar,
} from '../../engines/emotionalGalaxy';
import { css, type Rgb } from './planetariumLight';
import { starScreenRadius, type StageFrame } from './planetariumView';

export interface InkMoment {
  time: number;
  frame: StageFrame;
  camera: GalaxyCamera;
  stars: readonly PlacedStar[];
  constellations: readonly PlacedConstellation[];
  tints: ReadonlyMap<string, Rgb>;
  /** 0..1, how far the stars have come out after the lights went down. */
  dark: number;
  /** Constellation in the spotlight, if any. */
  family: string | null;
  /** Star in the middle of a close view and how far its portrait has grown. */
  chosen: string | null;
  grown: number;
  /** The chosen star has no photograph: it shines instead. */
  shines: boolean;
  /** Star under the pointer or the keyboard. */
  marked: string | null;
  comet: { trail: readonly GalaxyPoint[]; x: number; y: number; light: number } | null;
  /** Areas with words; stars fade when they get there. */
  quiet: readonly GalaxyRect[];
}

export interface Ink {
  resize: (frame: StageFrame, scale: number) => void;
  paint: (moment: InkMoment) => void;
}

const ICE: Rgb = [0.8, 0.94, 1];
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function glowSprite(tint: Rgb): HTMLCanvasElement | null {
  const sprite = document.createElement('canvas');
  sprite.width = 128;
  sprite.height = 128;
  const ctx = sprite.getContext('2d');
  if (!ctx) return null;
  const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, css(mix(tint, [1, 1, 1], 0.72), 0.95));
  light.addColorStop(0.1, css(mix(tint, [1, 1, 1], 0.35), 0.62));
  light.addColorStop(0.26, css(tint, 0.26));
  light.addColorStop(0.55, css(tint, 0.07));
  light.addColorStop(1, css(tint, 0));
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 128, 128);
  return sprite;
}

/** Null when the browser has no 2D canvas; the room then keeps its DOM stars. */
export function createInk(canvas: HTMLCanvasElement): Ink | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const sprites = new Map<string, HTMLCanvasElement | null>();
  const sprite = (key: string, tint: Rgb) => {
    const name = `${key}|${tint.map(value => value.toFixed(3)).join()}`;
    if (!sprites.has(name)) sprites.set(name, glowSprite(tint));
    return sprites.get(name) ?? null;
  };
  let ratio = 1;

  const glow = (image: HTMLCanvasElement | null, x: number, y: number, radius: number, alpha: number) => {
    if (!image || alpha <= 0.004) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
  };

  const spikes = (x: number, y: number, length: number, tint: Rgb, alpha: number) => {
    for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
      const ray = ctx.createLinearGradient(x - dx * length, y - dy * length, x + dx * length, y + dy * length);
      ray.addColorStop(0, css(tint, 0));
      ray.addColorStop(0.5, css(mix(tint, [1, 1, 1], 0.7), alpha));
      ray.addColorStop(1, css(tint, 0));
      ctx.strokeStyle = ray;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x - dx * length, y - dy * length);
      ctx.lineTo(x + dx * length, y + dy * length);
      ctx.stroke();
    }
  };

  return {
    resize(frame, scale) {
      ratio = scale;
      canvas.width = Math.max(1, Math.round(frame.width * scale));
      canvas.height = Math.max(1, Math.round(frame.height * scale));
    },

    paint(moment) {
      const { frame, camera, time, dark } = moment;
      const see = (point: GalaxyPoint) => projectGalaxyPoint(point, camera, frame.centre);
      const tintOf = (key: string): Rgb => moment.tints.get(key) ?? ICE;
      const floor = frame.horizon - frame.skyline * 0.5;
      const calm = (x: number, y: number) => {
        let alpha = smooth(floor + 26, floor - 18, y);
        for (const box of moment.quiet) {
          const gap = Math.hypot(Math.max(0, box.left - x, x - box.left - box.width), Math.max(0, box.top - y, y - box.top - box.height));
          alpha *= 0.06 + 0.94 * smooth(0, 20, gap);
        }
        return alpha;
      };

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, frame.width, frame.height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, frame.width, frame.horizon);
      ctx.clip();

      // The dome: a few hairlines that turn with the sky.
      ctx.globalAlpha = 0.055 * dark;
      ctx.strokeStyle = css(ICE);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let column = -1; column <= 9; column += 1) {
        for (let step = 0; step <= 14; step += 1) {
          const v = step / 14;
          const u = column / 8 + (v - 0.5) * (column / 8 - 0.5) * 0.34;
          const point = see({ x: u * frame.dome.width, y: -frame.dome.height * 0.2 + v * frame.dome.height * 1.5 });
          if (step === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        }
      }
      for (let row = 0; row <= 3; row += 1) {
        for (let step = 0; step <= 30; step += 1) {
          const u = step / 30;
          const point = see({
            x: (u * 1.2 - 0.1) * frame.dome.width,
            y: (row / 3) * frame.dome.height + (1 - ((u - 0.5) * 2) ** 2) * -frame.dome.height * 0.14,
          });
          if (step === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        }
      }
      ctx.stroke();

      // Figures. They draw themselves while the lights go down.
      const drawn = smooth(0.35, 1, dark);
      ctx.lineCap = 'round';
      for (const constellation of moment.constellations) {
        const tint = tintOf(constellation.moodKey);
        const lit = moment.family === constellation.moodKey;
        const strength = (moment.family && !lit ? 0.16 : lit ? 0.78 : 0.36) * drawn;
        for (const line of constellation.lines) {
          const from = see(line.from);
          const to = see(line.to);
          const length = Math.hypot(to.x - from.x, to.y - from.y);
          if (length < 2) continue;
          const gap = Math.min(7, length * 0.16) / length;
          const end = gap + (1 - gap * 2) * drawn;
          const middle = calm((from.x + to.x) / 2, (from.y + to.y) / 2);
          ctx.globalAlpha = strength * middle;
          ctx.strokeStyle = css(mix(tint, [1, 1, 1], lit ? 0.4 : 0.2));
          ctx.lineWidth = lit ? 1.4 : 1;
          ctx.beginPath();
          ctx.moveTo(from.x + (to.x - from.x) * gap, from.y + (to.y - from.y) * gap);
          ctx.lineTo(from.x + (to.x - from.x) * end, from.y + (to.y - from.y) * end);
          ctx.stroke();
        }
      }

      // The road of the comet through the years, then its tail.
      ctx.globalCompositeOperation = 'lighter';
      const { comet } = moment;
      if (comet && comet.trail.length > 1 && comet.light > 0.01) {
        const path = comet.trail.map(see);
        const travelled: number[] = [0];
        for (let index = 1; index < path.length; index += 1) {
          travelled.push(travelled[index - 1] + Math.hypot(path[index].x - path[index - 1].x, path[index].y - path[index - 1].y));
        }
        const total = travelled[travelled.length - 1];
        ctx.lineWidth = 1;
        for (let index = 1; index < path.length; index += 1) {
          const a = path[index - 1];
          const b = path[index];
          const age = total - travelled[index];
          const veil = calm(b.x, b.y);
          ctx.globalAlpha = 0.1 * comet.light * veil * dark;
          ctx.strokeStyle = css(ICE);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          const tail = 1 - age / 190;
          if (tail > 0) {
            ctx.globalAlpha = tail * tail * 0.5 * comet.light * veil;
            ctx.strokeStyle = css(mix([0.72, 0.42, 1], ICE, tail));
            ctx.lineWidth = 0.8 + tail * tail * 5;
            ctx.stroke();
            ctx.lineWidth = 1;
          }
        }
      }

      // Artists.
      for (const star of moment.stars) {
        const point = see(star);
        if (point.x < -60 || point.x > frame.width + 60 || point.y < -60) continue;
        const isChosen = star.id === moment.chosen;
        const tint = tintOf(star.moodKey);
        const out = smooth(0, 0.34, dark * 1.34 - (1 - star.sizeShare) * 0.6 - ((star.rank * 7) % 10) * 0.016);
        const veil = isChosen ? 1 : calm(point.x, point.y);
        const faded = moment.family && moment.family !== star.moodKey ? 0.34 : 1;
        const alpha = out * veil * faded;
        if (alpha <= 0.01) continue;
        const breath = 1 + 0.085 * Math.sin(time * (0.7 + (star.rank % 7) * 0.16) + star.rank * 2.4);
        let radius = starScreenRadius(star, camera.zoom);
        if (isChosen) radius += moment.grown * (moment.shines ? 9 : 2);
        const marked = star.id === moment.marked;
        const halo = radius * (5.2 + star.sizeShare * 2.2) * breath * (marked ? 1.3 : 1);
        glow(sprite(star.moodKey, tint), point.x, point.y, halo, alpha * (marked ? 1 : 0.82));
        if (star.sizeShare > 0.42 || (isChosen && moment.shines)) {
          ctx.globalAlpha = 1;
          const reach = radius * (isChosen ? 7.5 : 4.4) * breath;
          spikes(point.x, point.y, reach, tint, 0.55 * alpha);
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = css(mix(tint, [1, 1, 1], 0.82));
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius * 0.82, 0, Math.PI * 2);
        ctx.fill();
      }

      if (comet && comet.light > 0.01) {
        const head = see(comet);
        const veil = calm(head.x, head.y) * comet.light;
        const ice = sprite('comet', ICE);
        glow(ice, head.x, head.y, 34, 0.85 * veil);
        glow(ice, head.x, head.y, 13, veil);
        ctx.globalAlpha = veil;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(head.x, head.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // A pointer ring, like the one the lecturer moves over the dome.
      const marked = moment.marked && moment.marked !== moment.chosen ? moment.stars.find(star => star.id === moment.marked) : undefined;
      if (marked) {
        const point = see(marked);
        const ring = starScreenRadius(marked, camera.zoom) + 8;
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = css(mix(tintOf(marked.moodKey), [1, 1, 1], 0.55));
        ctx.lineWidth = 1.3;
        for (let quarter = 0; quarter < 4; quarter += 1) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, ring, quarter * (Math.PI / 2) + 0.28, (quarter + 1) * (Math.PI / 2) - 0.28);
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    },
  };
}
