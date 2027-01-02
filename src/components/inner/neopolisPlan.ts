/**
 * The street plan: turns the city model into positions, building volumes and
 * camera framings. The live scene, the still picture, the labels and the hit
 * test all read this one plan, so they can never disagree about a tower.
 *
 * Heights are linear: twice the plays, twice the tower. Districts line a wet
 * avenue in pairs, the lowest ones nearest to the visitor and the tallest at
 * its end; inside a district the most played stand in the back row, beside the
 * avenue, so nobody hides anybody taller.
 */
import { lookAt, multiply, perspective, project, type Mat4, type Vec3 } from '../../scene/math';
import { hashSeed, mulberry32 } from '../../utils/seededRandom';
import { DISTRICT_IDS, type CityModel } from './neopolisModel';

export const CITY = {
  /** Half the width of the avenue. */
  avenue: 6,
  pitchX: 4.1,
  pitchZ: 4.5,
  crossStreet: 5,
  /** Distance from the visitor to the first block. */
  firstRow: 20,
  maxHeight: 42,
  /** One floor: a played artist never disappears into the ground. */
  minHeight: 0.6,
  horizonDepth: 132,
  horizonSpan: 216,
  horizonHeight: 24,
} as const;

export interface PlannedTower {
  index: number;
  district: number;
  x: number;
  /** Distance into the picture; world z is its negative. */
  depth: number;
  halfW: number;
  halfD: number;
  height: number;
}

export interface CityPart {
  tower: number;
  /** Position in DISTRICT_IDS: decides the façade and the light colour. */
  style: number;
  x: number;
  depth: number;
  halfW: number;
  halfD: number;
  y0: number;
  y1: number;
  chamfer: number;
  taper: number;
  seed: number;
}

export interface PlannedDistrict {
  index: number;
  style: number;
  /** -1 left of the avenue, 1 right, 0 closing it. */
  side: -1 | 0 | 1;
  x: number;
  halfWidth: number;
  front: number;
  back: number;
  height: number;
}

export interface HorizonMonth { index: number; x: number; halfW: number; height: number }

export interface CityPlan {
  towers: PlannedTower[];
  parts: CityPart[];
  districts: PlannedDistrict[];
  months: HorizonMonth[];
  /** Distance at which the avenue leaves the last block. */
  end: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

interface Piece { from: number; to: number; scale: number; chamfer?: number; taper?: number; dx?: number }

/** Volumes per district. They are architecture, not data, and the top piece always ends at the true height. */
function piecesOf(style: number, slender: boolean): Piece[] {
  switch (DISTRICT_IDS[style]) {
    case 'core': return slender
      ? [{ from: 0, to: 0.5, scale: 1, chamfer: 0.14 }, { from: 0.5, to: 0.79, scale: 0.8, chamfer: 0.14 }, { from: 0.79, to: 1, scale: 0.58, chamfer: 0.18 }]
      : [{ from: 0, to: 0.68, scale: 1 }, { from: 0.68, to: 1, scale: 0.76 }];
    case 'haze': return [{ from: 0, to: 1, scale: 1, chamfer: 0.58, taper: 0.8 }];
    case 'synth': return [{ from: 0, to: 0.84, scale: 1, chamfer: 0.42 }, { from: 0.84, to: 1, scale: 0.8, chamfer: 0.42 }];
    case 'steel': return [{ from: 0, to: 0.3, scale: 1 }, { from: 0.3, to: 1, scale: 0.78, chamfer: 0.1 }];
    case 'prog': return [{ from: 0, to: 1, scale: 1, chamfer: 0.3, taper: 0.66 }];
    case 'rock': return [{ from: 0, to: 0.64, scale: 0.98, dx: 0 }, { from: 0.64, to: 1, scale: 0.72, dx: -0.24 }];
    case 'emo': return [{ from: 0, to: 0.38, scale: 0.98 }, { from: 0.38, to: 0.72, scale: 0.8, dx: 0.18 }, { from: 0.72, to: 1, scale: 0.72, dx: -0.2 }];
    default: return [{ from: 0, to: 1, scale: 0.94 }];
  }
}

export function planCity(model: CityModel): CityPlan {
  const peak = Math.max(1, model.towers[0]?.plays ?? 1);
  const heightOf = (plays: number) => Math.max(CITY.minHeight, CITY.maxHeight * plays / peak);
  const towers: PlannedTower[] = [];
  const parts: CityPart[] = [];
  const districts: PlannedDistrict[] = [];

  const shapes = model.districts.map(district => {
    const count = district.towers.length;
    const rows = clamp(Math.round(Math.sqrt(count / 2.2)), 1, 6);
    return { rows, cols: Math.ceil(count / rows) };
  });

  // The tallest quarter closes the avenue when it has nobody to face.
  const closing = model.districts.length % 2 === 1 ? model.districts.length - 1 : -1;
  const pairs: number[][] = [];
  for (let index = 0; index < model.districts.length; index += index === closing ? 1 : 2) {
    pairs.push(index === closing ? [index] : [index, index + 1]);
  }

  let front = CITY.firstRow;
  pairs.forEach((pair, order) => {
    const length = Math.max(...pair.map(index => shapes[index].rows)) * CITY.pitchZ;
    const back = front + length;
    pair.forEach((index, position) => {
      const { rows, cols } = shapes[index];
      const tallestOnRight = (pairs.length - 1 - order) % 2 === 0;
      const side = index === closing ? 0 : (position === 1) === tallestOnRight ? 1 : -1;
      const style = DISTRICT_IDS.indexOf(model.districts[index].id);
      const edge = CITY.avenue + 0.9;
      model.districts[index].towers.forEach((towerIndex, slot) => {
        const tower = model.towers[towerIndex];
        const row = Math.floor(slot / cols);
        const col = slot % cols;
        const x = side === 0
          ? (col % 2 === 1 ? 1 : -1) * Math.ceil(col / 2) * CITY.pitchX
          : side * (edge + (col + 0.5) * CITY.pitchX);
        const depth = back - (row + 0.5) * CITY.pitchZ;
        const height = heightOf(tower.plays);
        const random = mulberry32(hashSeed(tower.name));
        const bulk = 1.16 + 0.52 * (height / CITY.maxHeight) ** 0.7;
        const halfW = Math.min(1.74, bulk * (0.94 + random() * 0.12));
        const halfD = Math.min(1.74, bulk * (style === 7 ? 0.74 : 0.9 + random() * 0.14));
        towers.push({ index: towerIndex, district: index, x, depth, halfW, halfD, height });
        for (const piece of piecesOf(style, height > 9)) {
          const w = halfW * piece.scale;
          const d = halfD * piece.scale;
          parts.push({
            tower: towerIndex, style, x: x + (piece.dx ?? 0) * halfW * 0.9, depth,
            halfW: w, halfD: d, y0: height * piece.from, y1: piece.to === 1 ? height : height * piece.to,
            chamfer: (piece.chamfer ?? 0) * Math.min(w, d), taper: piece.taper ?? 1,
            seed: random() * 97,
          });
        }
      });
      const width = cols * CITY.pitchX;
      districts[index] = {
        index, style, side,
        x: side === 0 ? 0 : side * (edge + width / 2),
        halfWidth: width / 2,
        front: back - rows * CITY.pitchZ,
        back,
        height: heightOf(model.towers[model.districts[index].towers[0]].plays),
      };
    });
    front = back + CITY.crossStreet;
  });
  towers.sort((a, b) => a.index - b.index);

  const loudest = Math.max(1, ...model.months.map(month => month.plays));
  const step = CITY.horizonSpan / Math.max(1, model.months.length);
  const months = model.months.map<HorizonMonth>((month, index) => ({
    index,
    x: (index + 0.5) * step - CITY.horizonSpan / 2,
    halfW: Math.min(2.2, step * 0.43),
    height: CITY.horizonHeight * month.plays / loudest,
  }));

  return { towers, parts, districts, months, end: Math.max(front - CITY.crossStreet, CITY.firstRow + 30) };
}

/**
 * An architect's camera: it never tilts, so walls stay vertical, and the frame
 * is composed by shifting the lens instead.
 */
export interface CityView {
  eye: Vec3;
  /** Turn to the right, in radians. */
  yaw: number;
  /** 1 / tan(half the vertical field of view). */
  focal: number;
  shiftX: number;
  /** Screen height of the horizon, -1 bottom .. 1 top. */
  shiftY: number;
}

export interface Framing {
  aspect: number;
  /** Centre of the part of the picture that no text covers, -1..1. */
  slot: number;
  /** Lowest line that no text covers: -1 when the whole height is free. */
  floor?: number;
}

const focalFor = (aspect: number) => (aspect < 1.15 ? 2 : 2.35);
/** Roofs stop here, so a tower never touches the edge of the picture. */
const HEADROOM = 0.78;

/** Lowest and highest place for the horizon, given how much of the picture is free. */
function horizonRange(floor = -1): readonly [number, number] {
  return floor > -0.95 ? [floor + 0.1, floor + 0.42] : [-0.62, -0.14];
}

export function overviewOf(plan: CityPlan, { aspect, slot, floor }: Framing): CityView {
  const focal = focalFor(aspect);
  const [low, high] = horizonRange(floor);
  const eyeY = 9.4;
  const room = Math.min(high, ...plan.districts
    .filter(district => district.height > CITY.maxHeight * 0.6)
    .map(district => 0.9 - focal * (district.height - eyeY) / (district.back - CITY.pitchZ / 2)));
  return { eye: [0, eyeY, 0], yaw: 0, focal, shiftX: slot, shiftY: clamp(room, low, high) };
}

/** How far to step back for a height to fit above the horizon. */
function stepBack(height: number, eyeY: number, framing: Framing, nearest: number): number {
  const [low] = horizonRange(framing.floor);
  return Math.max(nearest, focalFor(framing.aspect) * (height - eyeY) / (HEADROOM - low));
}

/** Aims the lens so that a point at a depth lands in the slot and a height still fits the frame. */
function aim(eye: Vec3, x: number, depth: number, height: number, turn: number, { aspect, slot, floor }: Framing): CityView {
  const focal = focalFor(aspect);
  const [low, high] = horizonRange(floor);
  const dx = x - eye[0];
  const dz = depth + eye[2];
  const bearing = Math.atan2(dx, dz);
  const yaw = bearing * turn;
  const along = Math.hypot(dx, dz) * Math.cos(bearing - yaw);
  return {
    eye, yaw, focal,
    shiftX: clamp(slot - (focal / aspect) * Math.tan(bearing - yaw), -1.1, 1.1),
    shiftY: clamp(HEADROOM - focal * (height - eye[1]) / along, low, high),
  };
}

export function districtViewOf(plan: CityPlan, index: number, framing: Framing): CityView {
  const district = plan.districts[index];
  if (!district) return overviewOf(plan, framing);
  const eyeY = clamp(district.height * 0.3, 5, 9.5);
  const middle = (district.front + district.back) / 2;
  const back = stepBack(district.height, eyeY, framing, 17 + (middle - district.front));
  return aim([-district.side * CITY.avenue * 0.6, eyeY, back - middle], district.x * 0.86, middle, district.height, 0.62, framing);
}

export function towerViewOf(plan: CityPlan, index: number, framing: Framing): CityView {
  const tower = plan.towers[index];
  if (!tower) return overviewOf(plan, framing);
  const eyeY = clamp(tower.height * 0.42, 5.2, 12);
  const back = stepBack(tower.height, eyeY, framing, 15) + 2;
  return aim([clamp(tower.x * 0.4, -CITY.avenue + 1.4, CITY.avenue - 1.4), eyeY, back - tower.depth], tower.x, tower.depth, tower.height, 0.8, framing);
}

export function mixView(a: CityView, b: CityView, t: number): CityView {
  const mix = (from: number, to: number) => from + (to - from) * t;
  return {
    eye: [mix(a.eye[0], b.eye[0]), mix(a.eye[1], b.eye[1]), mix(a.eye[2], b.eye[2])],
    yaw: mix(a.yaw, b.yaw), focal: mix(a.focal, b.focal), shiftX: mix(a.shiftX, b.shiftX), shiftY: mix(a.shiftY, b.shiftY),
  };
}

export const viewDistance = (a: CityView, b: CityView) =>
  Math.hypot(a.eye[0] - b.eye[0], a.eye[1] - b.eye[1], a.eye[2] - b.eye[2]) * 0.05
  + Math.abs(a.yaw - b.yaw) + Math.abs(a.shiftX - b.shiftX) + Math.abs(a.shiftY - b.shiftY) + Math.abs(a.focal - b.focal);

export function cityMatrix(view: CityView, aspect: number): Mat4 {
  const { eye, yaw, focal, shiftX, shiftY } = view;
  const camera = lookAt(eye, [eye[0] + Math.sin(yaw), eye[1], eye[2] - Math.cos(yaw)]);
  const lens = multiply(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, shiftX, shiftY, 0, 1]), perspective(2 * Math.atan(1 / focal), aspect, 0.5, 320));
  return multiply(lens, camera);
}

/** Roof position on the picture, 0..1 from the top left corner, or null when it is out of frame. */
export function roofOnScreen(plan: CityPlan, view: CityView, aspect: number, index: number): { x: number; y: number } | null {
  const tower = plan.towers[index];
  const point = tower && project(cityMatrix(view, aspect), [tower.x, tower.height, -tower.depth]);
  if (!point || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return null;
  return { x: point.x / 2 + 0.5, y: 0.5 - point.y / 2 };
}

/** World direction behind a point of the picture, not normalised. */
export function rayOf(view: CityView, aspect: number, x: number, y: number): Vec3 {
  const across = (x - view.shiftX) * aspect / view.focal;
  const up = (y - view.shiftY) / view.focal;
  const sin = Math.sin(view.yaw);
  const cos = Math.cos(view.yaw);
  return [across * cos + sin, up, across * sin - cos];
}

/** The tower under a point of the picture (-1..1, y upwards), or the nearest roof within `reach`. */
export function pickTower(plan: CityPlan, view: CityView, aspect: number, x: number, y: number, reach = 0): number | null {
  const ray = rayOf(view, aspect, x, y);
  const [ox, oy, oz] = view.eye;
  let best: number | null = null;
  let nearest = Infinity;
  for (const tower of plan.towers) {
    let enter = 0.01;
    let leave = nearest;
    const bounds: [number, number, number, number][] = [
      [ox, ray[0], tower.x - tower.halfW, tower.x + tower.halfW],
      [oy, ray[1], 0, tower.height],
      [oz, ray[2], -tower.depth - tower.halfD, -tower.depth + tower.halfD],
    ];
    for (const [origin, direction, low, high] of bounds) {
      if (Math.abs(direction) < 1e-7) {
        if (origin < low || origin > high) leave = -1;
        continue;
      }
      const a = (low - origin) / direction;
      const b = (high - origin) / direction;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    if (enter < leave) {
      nearest = enter;
      best = tower.index;
    }
  }
  if (best !== null || reach <= 0) return best;
  const matrix = cityMatrix(view, aspect);
  let closest = reach;
  for (const tower of plan.towers) {
    const roof = project(matrix, [tower.x, tower.height, -tower.depth]);
    if (!roof) continue;
    const distance = Math.hypot((roof.x - x) * aspect, roof.y - y);
    if (distance < closest) {
      closest = distance;
      best = tower.index;
    }
  }
  return best;
}

/** Light of each quarter as a mix of two theme colours, shared by the shader, the still and the page. */
export type TintSource = 'cyan' | 'pink' | 'violet' | 'blue' | 'white';
export const DISTRICT_TINTS: readonly (readonly [TintSource, TintSource, number])[] = [
  ['pink', 'white', 0.04], // core
  ['violet', 'white', 0.34], // haze
  ['cyan', 'white', 0.02], // synth
  ['blue', 'white', 0.22], // steel
  ['cyan', 'violet', 0.52], // prog
  ['pink', 'white', 0.36], // rock
  ['violet', 'pink', 0.5], // emo
  ['blue', 'cyan', 0.55], // open
  ['white', 'violet', 0.4], // unmapped
];
const CSS_SOURCE: Record<TintSource, string> = { cyan: 'var(--c1)', pink: 'var(--c2)', violet: 'var(--c3)', blue: 'var(--c4)', white: '#fff' };
export function tintCss(style: number): string {
  const [from, to, amount] = DISTRICT_TINTS[style] ?? DISTRICT_TINTS[8];
  return `color-mix(in srgb, ${CSS_SOURCE[to]} ${Math.round(amount * 100)}%, ${CSS_SOURCE[from]})`;
}
