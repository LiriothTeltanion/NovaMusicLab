import { memo, useId, useMemo } from 'react';
import type { NeopolisState } from '../../scene/scenes/neopolis';
import { project, type Vec3 } from '../../scene/math';
import type { CityModel } from './neopolisModel';
import { CITY, cityMatrix, tintCss, type CityPart, type CityPlan } from './neopolisPlan';

interface NeopolisStillProps { model: CityModel; plan: CityPlan; state: NeopolisState; aspect: number }

const HEIGHT = 900;
const FOG_STEPS = 9;
/** Window grid per quarter, a little coarser than the live one: cell width, cell height, lit part of each. */
const CELLS: readonly (readonly [number, number, number, number])[] = [
  [0.62, 0.86, 0.5, 0.62], [0.9, 0.84, 0.8, 0.56], [1.4, 0.9, 0.9, 0.36], [0.7, 0.96, 0.42, 0.42], [0.66, 0.84, 0.6, 0.52],
  [0.8, 0.94, 0.64, 0.46], [0.72, 0.9, 0.54, 0.5], [0.7, 0.9, 0.6, 0.54], [0.8, 1, 0.42, 0.42],
];

interface Face { points: string; fog: number; side: boolean; tower: number }
interface Row { key: string; faces: Face[]; mirror: string[]; lights: { lamp: string; warm: string; mirror: string }; crown: string; style: number; tower: number }

const n = (value: number) => value.toFixed(1);
const noise = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The same city as the live scene, drawn once as vectors from the same plan and camera. */
function drawCity(plan: CityPlan, state: NeopolisState, aspect: number) {
  const width = HEIGHT * aspect;
  const matrix = cityMatrix(state.view, aspect);
  const at = (point: Vec3) => {
    const hit = project(matrix, point);
    return hit && hit.depth > 0.8 ? { x: (hit.x * 0.5 + 0.5) * width, y: (0.5 - hit.y * 0.5) * HEIGHT } : null;
  };
  const quad = (points: readonly Vec3[]) => {
    const found = points.map(at);
    if (found.some(point => point === null)) return null;
    const list = found as { x: number; y: number }[];
    if (list.every(point => point.x < -40) || list.every(point => point.x > width + 40)) return null;
    return list.map(point => `${n(point.x)},${n(point.y)}`).join(' ');
  };
  const [ex, , ez] = state.view.eye;
  const distance = (part: CityPart) => Math.hypot(part.x - ex, part.depth + ez);

  const rows: Row[] = [];
  const sorted = plan.parts.map((part, order) => ({ part, order })).sort((a, b) => b.part.depth - a.part.depth || Math.abs(b.part.x - ex) - Math.abs(a.part.x - ex) || a.part.y0 - b.part.y0);
  for (const { part, order } of sorted) {
    const far = distance(part);
    const fog = Math.round((1 - Math.exp(-((far * 0.0092) ** 1.45))) * FOG_STEPS);
    const top = part.taper;
    const back = -part.depth - part.halfD;
    const front = -part.depth + part.halfD;
    const corner = (sx: number, sz: number, high: boolean): Vec3 => {
      const scale = high ? top : 1;
      return [part.x + sx * part.halfW * scale, high ? part.y1 : part.y0, -part.depth + sz * part.halfD * scale];
    };
    const walls: { from: readonly [number, number]; to: readonly [number, number]; side: boolean; length: number }[] = [];
    if (ez > front) walls.push({ from: [-1, 1], to: [1, 1], side: false, length: part.halfW * 2 });
    if (ex < part.x - part.halfW) walls.push({ from: [-1, -1], to: [-1, 1], side: true, length: part.halfD * 2 });
    if (ex > part.x + part.halfW) walls.push({ from: [1, -1], to: [1, 1], side: true, length: part.halfD * 2 });
    if (ez < back) continue;
    const faces: Face[] = [];
    const mirror: string[] = [];
    let lamp = '';
    let warm = '';
    let wet = '';
    const [cellW, cellH, paneW, paneH] = CELLS[part.style] ?? CELLS[8];
    const height = plan.towers[part.tower].height;
    for (const wall of walls) {
      const corners = [corner(...wall.from, false), corner(...wall.to, false), corner(...wall.to, true), corner(...wall.from, true)] as const;
      const shape = quad(corners);
      if (!shape) continue;
      faces.push({ points: shape, fog, side: wall.side, tower: part.tower });
      const under = quad(corners.map(([x, y, z]) => [x, -y, z] as Vec3));
      if (under) mirror.push(under);
      const unit = HEIGHT * state.view.focal * 0.5 / Math.max(4, far);
      if (unit * cellH < 2.4) continue;
      const columns = Math.max(1, Math.round(wall.length / cellW));
      const count = Math.min(46, Math.round((part.y1 - part.y0) / cellH));
      for (let row = 0; row < count; row += 1) {
        const y = part.y0 + (row + 0.5) * (part.y1 - part.y0) / count;
        const share = y < state.lit * height ? 0.72 : 0.04;
        for (let column = 0; column < columns; column += 1) {
          const seed = noise(part.seed + column * 3.1 + (wall.side ? 40 : 0), row * 1.7 + part.seed);
          if (seed > share || y < 0.9) continue;
          const scale = 1 + (top - 1) * ((y - part.y0) / Math.max(0.1, part.y1 - part.y0));
          const place = (along: number, up: number): Vec3 => [
            part.x + (wall.from[0] + (wall.to[0] - wall.from[0]) * along) * part.halfW * scale, up,
            -part.depth + (wall.from[1] + (wall.to[1] - wall.from[1]) * along) * part.halfD * scale,
          ];
          const middle = (column + 0.5) / columns;
          const halfPane = paneW * 0.5 / columns;
          const a = at(place(middle - halfPane, y + cellH * paneH * 0.5));
          const b = at(place(middle + halfPane, y - cellH * paneH * 0.5));
          if (!a || !b || b.x < 0 || a.x > width) continue;
          const pane = `M${n(a.x)} ${n(a.y)}H${n(b.x)}V${n(b.y)}H${n(a.x)}Z`;
          if (noise(row, column + part.seed) > 0.8) warm += pane; else lamp += pane;
          if (row % 2 === 0) {
            const c = at([place(middle, y)[0], -y, place(middle, y)[2]]);
            if (c) wet += `M${n(c.x - unit * 0.1)} ${n(c.y)}h${n(unit * 0.2)}v${n(unit * 0.34)}h-${n(unit * 0.2)}z`;
          }
        }
      }
    }
    if (!faces.length) continue;
    let crown = '';
    if (Math.abs(part.y1 - height) < 0.001) {
      const roof = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([sx, sz]) => at(corner(sx, sz, true)));
      if (roof.every(Boolean)) crown = `M${roof.map(point => `${n(point!.x)} ${n(point!.y)}`).join('L')}Z`;
    }
    rows.push({ key: `${part.tower}-${order}`, faces, mirror, lights: { lamp, warm, mirror: wet }, crown, style: part.style, tower: part.tower });
  }

  let months = '';
  let chosenMonths = '';
  for (const month of plan.months) {
    const low = at([month.x - month.halfW, 0, -CITY.horizonDepth]);
    const high = at([month.x + month.halfW, month.height, -CITY.horizonDepth]);
    if (!low || !high || high.x < 0 || low.x > width) continue;
    const shape = `M${n(low.x)} ${n(low.y)}V${n(high.y)}H${n(high.x)}V${n(low.y)}Z`;
    if (state.months && month.index >= state.months[0] && month.index <= state.months[1]) chosenMonths += shape; else months += shape;
  }

  const lane = (x: number) => {
    const near = at([x, 0, state.view.eye[2] - 4]);
    const far = at([x, 0, -plan.end]);
    return near && far ? `M${n(near.x)} ${n(near.y)}L${n(far.x)} ${n(far.y)}` : '';
  };
  const horizon = (0.5 - state.view.shiftY * 0.5) * HEIGHT;
  const dawn = at([0, 0, -CITY.horizonDepth]);
  return {
    width, rows, months, chosenMonths, horizon,
    dawn: dawn ? dawn.x : width / 2,
    kerbs: [-CITY.avenue, CITY.avenue].map(lane).join(''),
    middle: lane(0),
  };
}

/** What the visitor sees before the graphics engine arrives, and for good when there is none. */
function NeopolisStill({ model, plan, state, aspect }: NeopolisStillProps) {
  const id = useId().replace(/:/g, '');
  const city = useMemo(() => drawCity(plan, state, aspect), [aspect, plan, state]);
  const district = state.district === null ? null : plan.districts[state.district]?.style ?? null;
  const dim = (row: Row) => {
    if (state.tower !== null) return row.tower === state.tower ? 1 : 1 - state.quiet;
    if (row.tower === state.hover || district === null) return 1;
    return row.style === district ? 1 : 0.34;
  };
  const light = (row: Row) => tintCss(row.style);
  const beams = plan.towers.filter(tower => model.towers[tower.index].yearsLed.length > 0);
  const matrix = cityMatrix(state.view, aspect);

  return (
    <svg className="np-still" viewBox={`0 0 ${n(city.width)} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}sky`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" className="np-still__zenith" />
          <stop offset="0.62" className="np-still__mid" />
          <stop offset="1" className="np-still__low" />
        </linearGradient>
        <radialGradient id={`${id}dawn`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" className="np-still__sun" />
          <stop offset="0.38" className="np-still__glow" />
          <stop offset="1" className="np-still__glow" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}ground`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" className="np-still__wet" />
          <stop offset="1" className="np-still__road" />
        </linearGradient>
        <linearGradient id={`${id}beam`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.8" />
        </linearGradient>
        <filter id={`${id}wet`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.2 9" /></filter>
        <filter id={`${id}glow`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="5" /></filter>
      </defs>
      <rect width={city.width} height={city.horizon} fill={`url(#${id}sky)`} />
      <ellipse cx={city.dawn} cy={city.horizon} rx={city.width * 0.62} ry={HEIGHT * 0.44} fill={`url(#${id}dawn)`} className="np-still__dawn" />
      <path d={city.months} className="np-still__months" />
      <path d={city.chosenMonths} className="np-still__year" />
      <rect y={city.horizon} width={city.width} height={HEIGHT - city.horizon} fill={`url(#${id}ground)`} />
      <g filter={`url(#${id}wet)`} className="np-still__mirror">
        {city.rows.map(row => (
          <g key={row.key} opacity={dim(row)}>
            {row.mirror.map(points => <polygon key={points} points={points} className="np-still__wall" data-fog={row.faces[0].fog} />)}
            <path d={row.lights.mirror} fill={light(row)} />
          </g>
        ))}
      </g>
      <path d={city.kerbs} className="np-still__kerb" />
      <path d={city.middle} className="np-still__lane" />
      {beams.map(tower => {
        const foot = project(matrix, [tower.x, tower.height, -tower.depth]);
        const tip = project(matrix, [tower.x, tower.height + 26, -tower.depth]);
        if (!foot || !tip) return null;
        const x = (foot.x * 0.5 + 0.5) * city.width;
        const bottom = (0.5 - foot.y * 0.5) * HEIGHT;
        const top = (0.5 - tip.y * 0.5) * HEIGHT;
        return <rect key={tower.index} x={x - 1.4} y={top} width={2.8} height={Math.max(0, bottom - top)} fill={`url(#${id}beam)`} opacity={state.tower === null ? 0.3 : state.tower === tower.index ? 0.9 : 0.08} />;
      })}
      {city.rows.map(row => (
        <g key={row.key} opacity={1}>
          {row.faces.map(face => <polygon key={face.points} points={face.points} className={face.side ? 'np-still__wall np-still__wall--side' : 'np-still__wall'} data-fog={face.fog} />)}
          <g opacity={dim(row)}>
            <path d={row.lights.lamp} fill={light(row)} className="np-still__lamp" />
            <path d={row.lights.warm} className="np-still__warm" />
            <path d={row.crown} stroke={light(row)} className="np-still__crown" />
          </g>
        </g>
      ))}
      <g filter={`url(#${id}glow)`} className="np-still__bloom">
        {city.rows.map(row => <path key={row.key} d={row.crown} stroke={light(row)} opacity={dim(row)} />)}
      </g>
    </svg>
  );
}

export default memo(NeopolisStill);
