/**
 * Emotional planetarium engine.
 *
 * Pure and deterministic: the same archive always yields the same sky, so the
 * room can be captured, tested and compared across visits.
 *
 * What the sky says, and what it does not:
 * - a star is an artist of the archive and its size follows its plays;
 * - a constellation is a mood family chosen by Nova's genre and name rules;
 * - constellations hang higher when those rules add more energy and further to
 *   the right when they add more brightness;
 * - inside a figure the order follows plays, never a measured feeling.
 * A year whose leading artist has no star is reported as unplaced instead of
 * receiving a made-up position.
 */
import { randomFromString } from '../utils/seededRandom';

/* ── Archive ────────────────────────────────────────────────────────────── */

export interface GalaxyArtistInput {
  name: string;
  plays: number;
  genre: string;
  moodKey: string;
  color: string;
  /** Rule-based brightness in 0..1 (dark to bright). */
  valence: number;
  /** Rule-based energy in 0..1 (calm to intense). */
  energy: number;
}

export interface GalaxyEraInput {
  year: number;
  plays: number;
  top_artist: string;
  top_track: string;
}

export interface GalaxyStar extends GalaxyArtistInput {
  id: string;
  /** 1-based rank by plays across the whole sky. */
  rank: number;
  /** 1-based rank by plays inside its constellation. */
  familyRank: number;
  /** Stars in its constellation. */
  familyCount: number;
  /** Position on the size scale, 0 (least played shown) to 1 (most played). */
  sizeShare: number;
}

export interface GalaxyFamily {
  moodKey: string;
  color: string;
  /** Star ids, most played first. */
  starIds: string[];
  plays: number;
  /** Play-weighted averages of its stars, 0..1. */
  valence: number;
  energy: number;
}

export interface GalaxyEraStop {
  year: number;
  plays: number;
  topArtist: string;
  topTrack: string;
  /** Share of the busiest year, 0..1. */
  playsShare: number;
  /** Star of the leading artist, or null when that artist has no star. */
  starId: string | null;
}

export interface GalaxyArchive {
  stars: GalaxyStar[];
  families: GalaxyFamily[];
  eras: GalaxyEraStop[];
  maxPlays: number;
  minPlays: number;
  /** Years whose leading artist is among the stars. */
  placedEras: number;
}

export function galaxyKey(name: string): string {
  return name.normalize('NFKC').trim().toLowerCase();
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Drops unusable rows, merges duplicated names (keeping the most played row)
 * and returns the top `limit` artists ordered by plays, then by name.
 */
export function sanitizeGalaxyArtists(artists: readonly GalaxyArtistInput[], limit: number): GalaxyArtistInput[] {
  const byKey = new Map<string, GalaxyArtistInput>();
  for (const artist of artists) {
    if (!artist || typeof artist.name !== 'string') continue;
    const key = galaxyKey(artist.name);
    const plays = finiteOr(artist.plays, 0);
    if (!key || plays <= 0) continue;
    const clean: GalaxyArtistInput = {
      name: artist.name.trim(),
      plays,
      genre: typeof artist.genre === 'string' ? artist.genre.trim() : '',
      moodKey: artist.moodKey,
      color: artist.color,
      valence: clamp(finiteOr(artist.valence, 0.5), 0, 1),
      energy: clamp(finiteOr(artist.energy, 0.5), 0, 1),
    };
    const previous = byKey.get(key);
    if (!previous || previous.plays < clean.plays) byKey.set(key, clean);
  }
  return [...byKey.values()]
    .sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, Math.floor(limit)));
}

/** Groups the artists into constellations and resolves every year against them. */
export function readGalaxyArchive(
  artists: readonly GalaxyArtistInput[],
  eras: readonly GalaxyEraInput[],
  limit = 100,
): GalaxyArchive {
  const clean = sanitizeGalaxyArtists(artists, limit);
  const maxPlays = clean.reduce((max, artist) => Math.max(max, artist.plays), 0);
  const minPlays = clean.reduce((min, artist) => Math.min(min, artist.plays), clean.length > 0 ? Infinity : 0);
  const rootSpan = Math.sqrt(maxPlays) - Math.sqrt(minPlays);

  const members = new Map<string, GalaxyStar[]>();
  const stars = clean.map((artist, index): GalaxyStar => {
    const family = members.get(artist.moodKey) ?? [];
    const star: GalaxyStar = {
      ...artist,
      id: `star-${index}`,
      rank: index + 1,
      familyRank: family.length + 1,
      familyCount: 0,
      sizeShare: rootSpan > 0 ? (Math.sqrt(artist.plays) - Math.sqrt(minPlays)) / rootSpan : 1,
    };
    family.push(star);
    members.set(artist.moodKey, family);
    return star;
  });

  const families: GalaxyFamily[] = [...members].map(([moodKey, group]) => {
    const plays = group.reduce((sum, star) => sum + star.plays, 0);
    for (const star of group) star.familyCount = group.length;
    return {
      moodKey,
      color: group[0].color,
      starIds: group.map(star => star.id),
      plays,
      valence: group.reduce((sum, star) => sum + star.valence * star.plays, 0) / plays,
      energy: group.reduce((sum, star) => sum + star.energy * star.plays, 0) / plays,
    };
  }).sort((a, b) => b.plays - a.plays || a.moodKey.localeCompare(b.moodKey));

  const byKey = new Map(stars.map(star => [galaxyKey(star.name), star]));
  const cleanEras = eras
    .filter(era => era && Number.isFinite(era.year) && typeof era.top_artist === 'string')
    .map(era => ({ ...era, plays: Math.max(0, finiteOr(era.plays, 0)) }))
    .sort((a, b) => a.year - b.year);
  const maxEraPlays = cleanEras.reduce((max, era) => Math.max(max, era.plays), 0);
  const stops = cleanEras.map((era): GalaxyEraStop => ({
    year: era.year,
    plays: era.plays,
    topArtist: era.top_artist,
    topTrack: typeof era.top_track === 'string' ? era.top_track : '',
    playsShare: maxEraPlays > 0 ? era.plays / maxEraPlays : 0,
    starId: byKey.get(galaxyKey(era.top_artist))?.id ?? null,
  }));

  return {
    stars,
    families,
    eras: stops,
    maxPlays,
    minPlays,
    placedEras: stops.filter(stop => stop.starId !== null).length,
  };
}

/**
 * Words for a rule-based position. Thresholds sit around the neutral middle of
 * each scale, so a value close to 0.5 reads as balanced or moderate instead of
 * being forced into one side.
 */
export interface GalaxyPositionWords {
  brightness: 'dark' | 'balanced' | 'bright';
  intensity: 'calm' | 'moderate' | 'intense';
}

export function describeGalaxyPosition(valence: number, energy: number): GalaxyPositionWords {
  const v = clamp(finiteOr(valence, 0.5), 0, 1);
  const e = clamp(finiteOr(energy, 0.5), 0, 1);
  return {
    brightness: v < 0.45 ? 'dark' : v > 0.55 ? 'bright' : 'balanced',
    intensity: e < 0.45 ? 'calm' : e > 0.7 ? 'intense' : 'moderate',
  };
}

/* ── Constellation figures ──────────────────────────────────────────────── */

export interface GalaxyPoint {
  x: number;
  y: number;
}

interface GalaxyFigure {
  /** Width divided by height of the drawn figure. */
  aspect: number;
  /** Unit coordinates, -1..1 on both axes, y grows upwards. */
  nodes: ReadonlyArray<readonly [number, number]>;
  /** Node indices from the brightest place of the figure to the faintest. */
  order: readonly number[];
  lines: ReadonlyArray<readonly [number, number]>;
}

const loop = (from: number, to: number): Array<readonly [number, number]> => {
  const out: Array<readonly [number, number]> = [];
  for (let index = from; index < to; index += 1) out.push([index, index + 1]);
  out.push([to, from]);
  return out;
};

/** One drawing per mood family. The stars of the family sit on its corners. */
const FIGURES: Record<string, GalaxyFigure> = {
  // A crescent moon.
  melancolia: {
    aspect: 0.82,
    nodes: [
      [0.42, 1], [-0.18, 0.92], [-0.72, 0.52], [-0.95, -0.05], [-0.68, -0.6],
      [-0.14, -0.95], [0.5, -0.98], [0.04, -0.52], [-0.22, 0.02], [-0.02, 0.56],
    ],
    order: [3, 0, 6, 8, 2, 4, 1, 5, 9, 7],
    lines: loop(0, 9),
  },
  // A flame with its inner tongue.
  energia: {
    aspect: 0.76,
    nodes: [
      [0.1, 1], [0.46, 0.34], [0.78, -0.22], [0.52, -0.78], [0, -1], [-0.54, -0.76],
      [-0.78, -0.16], [-0.4, 0.22], [-0.22, 0.58], [0.02, -0.12], [0.26, -0.54], [-0.26, -0.54],
    ],
    order: [0, 4, 2, 6, 9, 7, 1, 3, 5, 8, 10, 11],
    lines: [...loop(0, 8), [9, 10], [9, 11], [10, 4], [11, 4]],
  },
  // A sun: four long rays, four short ones.
  dopamina: {
    aspect: 1,
    nodes: [
      [0, 0], [0, 1], [0.36, 0.36], [1, 0], [0.36, -0.36],
      [0, -1], [-0.36, -0.36], [-1, 0], [-0.36, 0.36],
    ],
    order: [0, 1, 5, 3, 7, 2, 6, 4, 8],
    lines: [...loop(1, 8), [0, 1], [0, 3], [0, 5], [0, 7]],
  },
  // Two slow waves.
  calma: {
    aspect: 2.1,
    nodes: [
      [-1, 0.3], [-0.66, 0.66], [-0.33, 0.44], [0, 0.14], [0.33, 0.42], [0.66, 0.68], [1, 0.34],
      [-0.72, -0.5], [-0.36, -0.24], [0, -0.52], [0.36, -0.8], [0.74, -0.5],
    ],
    order: [3, 1, 5, 9, 7, 11, 0, 6, 2, 4, 8, 10],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [7, 8], [8, 9], [9, 10], [10, 11]],
  },
  // An hourglass.
  nostalgia: {
    aspect: 0.74,
    nodes: [
      [-0.8, 1], [0.8, 1], [0.5, 0.42], [0, 0], [0.5, -0.42], [0.8, -1],
      [-0.8, -1], [-0.5, -0.42], [-0.5, 0.42], [0, -0.64], [0, 0.64],
    ],
    order: [3, 0, 5, 1, 6, 9, 10, 2, 7, 4, 8],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 3], [3, 8], [8, 0], [10, 3], [3, 9]],
  },
  // A shield crossed by a bolt.
  rebeldia: {
    aspect: 0.88,
    nodes: [
      [0, 1], [0.82, 0.74], [0.8, 0.02], [0.48, -0.58], [0, -1], [-0.48, -0.58], [-0.8, 0.02], [-0.82, 0.74],
      [0.22, 0.56], [-0.22, 0.02], [0.22, -0.04], [-0.14, -0.56],
    ],
    order: [8, 11, 0, 4, 1, 7, 9, 10, 2, 6, 3, 5],
    lines: [...loop(0, 7), [8, 9], [9, 10], [10, 11]],
  },
  // A planet and its two crossing orbits.
  futurismo: {
    aspect: 1.5,
    nodes: [
      [0, 0],
      [1, 0.3], [0.72, 0.56], [0, 0.48], [-0.72, 0.13], [-1, -0.3], [-0.72, -0.56], [0, -0.48], [0.72, -0.13],
      [0.52, -0.3], [0.34, 0.74], [-0.24, 1], [-0.52, 0.3], [-0.34, -0.74], [0.24, -1],
    ],
    order: [0, 1, 5, 11, 14, 3, 7, 10, 13, 2, 6, 4, 8, 9, 12],
    lines: [...loop(1, 8), ...loop(9, 14)],
  },
  // A heart.
  romanticismo: {
    aspect: 1.08,
    nodes: [
      [0, -1], [-0.52, -0.46], [-0.94, 0.16], [-0.8, 0.74], [-0.36, 0.92],
      [0, 0.46], [0.36, 0.92], [0.8, 0.74], [0.94, 0.16], [0.52, -0.46],
    ],
    order: [3, 0, 7, 5, 8, 2, 4, 6, 1, 9],
    lines: loop(0, 9),
  },
};

const FALLBACK_FIGURE = FIGURES.dopamina;

/** How many stars of a family sit on its figure; the rest surround it. */
export function galaxyFigureSize(moodKey: string): number {
  return (FIGURES[moodKey] ?? FALLBACK_FIGURE).order.length;
}

/* ── Layout ─────────────────────────────────────────────────────────────── */

export interface GalaxyRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PlacedStar extends GalaxyStar, GalaxyPoint {
  /** Radius of the bright core in pixels. */
  radius: number;
  /** True when the star is a corner of its figure. */
  onFigure: boolean;
}

export interface PlacedConstellation extends GalaxyFamily {
  centre: GalaxyPoint;
  /** Half width and half height of the area its stars occupy. */
  reach: GalaxyPoint;
  /** Box of the drawn figure. */
  figure: GalaxyRect;
  lines: Array<{ from: GalaxyPoint; to: GalaxyPoint }>;
}

export interface GalaxyLayout {
  /** Area used, in pixels. `y` grows downwards. */
  width: number;
  height: number;
  stars: PlacedStar[];
  constellations: PlacedConstellation[];
}

export interface GalaxyLayoutOptions {
  minRadius?: number;
  maxRadius?: number;
  /** Height kept under every figure for the name of its constellation. */
  nameHeight?: number;
}

const familyWeight = (family: GalaxyFamily) => 1.7 + Math.sqrt(family.starIds.length);

/** Splits an ordered list into `rows` consecutive groups of similar weight. */
function splitByWeight(families: readonly GalaxyFamily[], rows: number): GalaxyFamily[][] {
  const out: GalaxyFamily[][] = [];
  let rest = [...families];
  for (let row = rows; row > 1; row -= 1) {
    const target = rest.reduce((sum, family) => sum + familyWeight(family), 0) / row;
    let taken = 1;
    let weight = familyWeight(rest[0]);
    while (rest.length - taken > row - 1) {
      const next = familyWeight(rest[taken]);
      // Take one more only while that lands closer to an even split.
      if (Math.abs(weight + next - target) > Math.abs(weight - target)) break;
      weight += next;
      taken += 1;
    }
    out.push(rest.slice(0, taken));
    rest = rest.slice(taken);
  }
  out.push(rest);
  return out;
}

interface Cell {
  family: GalaxyFamily;
  rect: GalaxyRect;
}

/** Rows follow energy (top is the most intense); inside a row, brightness. */
function arrangeCells(families: readonly GalaxyFamily[], width: number, height: number): Cell[] {
  const byEnergy = [...families].sort((a, b) => b.energy - a.energy || a.moodKey.localeCompare(b.moodKey));
  let best: Cell[] = [];
  let bestScore = Infinity;
  for (let rows = 1; rows <= Math.min(4, byEnergy.length); rows += 1) {
    const rowHeight = height / rows;
    const cells: Cell[] = [];
    let score = 0;
    splitByWeight(byEnergy, rows).forEach((group, rowIndex) => {
      const total = group.reduce((sum, family) => sum + familyWeight(family), 0);
      let left = 0;
      [...group]
        .sort((a, b) => a.valence - b.valence || a.moodKey.localeCompare(b.moodKey))
        .forEach(family => {
          const cellWidth = (familyWeight(family) / total) * width;
          cells.push({ family, rect: { left, top: rowIndex * rowHeight, width: cellWidth, height: rowHeight } });
          score += Math.abs(Math.log(cellWidth / rowHeight / 1.3));
          left += cellWidth;
        });
    });
    score /= cells.length;
    if (score < bestScore - 1e-9) {
      best = cells;
      bestScore = score;
    }
  }
  return best;
}

function distanceToSegment(point: GalaxyPoint, from: GalaxyPoint, to: GalaxyPoint): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = dx * dx + dy * dy;
  const t = length > 0 ? clamp(((point.x - from.x) * dx + (point.y - from.y) * dy) / length, 0, 1) : 0;
  return Math.hypot(point.x - (from.x + dx * t), point.y - (from.y + dy * t));
}

/**
 * Places the whole archive inside a `width` by `height` sky. The most played
 * artists of each family take the corners of its figure; the others surround
 * it without ever covering a star, a line or the edge of the sky.
 */
export function layoutGalaxy(
  archive: GalaxyArchive,
  width: number,
  height: number,
  options: GalaxyLayoutOptions = {},
): GalaxyLayout {
  const minRadius = options.minRadius ?? 1.15;
  const maxRadius = options.maxRadius ?? 5.6;
  const nameHeight = options.nameHeight ?? 24;
  const safeWidth = Math.max(40, width);
  const safeHeight = Math.max(40, height);
  const byId = new Map(archive.stars.map(star => [star.id, star]));
  const placed = new Map<string, PlacedStar>();
  const constellations: PlacedConstellation[] = [];
  const radiusOf = (star: GalaxyStar) => minRadius + star.sizeShare * (maxRadius - minRadius);

  const cells = arrangeCells(archive.families, safeWidth, safeHeight);
  const surplus: Array<{ cell: Cell; stars: GalaxyStar[]; figure: GalaxyRect }> = [];

  for (const cell of cells) {
    const { family, rect } = cell;
    const figure = FIGURES[family.moodKey] ?? FALLBACK_FIGURE;
    const members = family.starIds.map(id => byId.get(id)).filter((star): star is GalaxyStar => Boolean(star));
    const onFigure = members.slice(0, figure.order.length);
    const around = members.slice(figure.order.length);
    // A crowded family leaves more room around its drawing.
    const fill = around.length > 8 ? 0.6 : around.length > 0 ? 0.68 : 0.74;
    const roomX = rect.width * fill;
    const roomY = Math.max(30, rect.height - nameHeight) * Math.min(0.9, fill + 0.1);
    const figureHeight = Math.min(roomY, roomX / figure.aspect);
    const figureWidth = figureHeight * figure.aspect;

    // The dome is a little lower towards its sides, and every drawing keeps a
    // small drift of its own so the sky never reads as a grid.
    const drift = randomFromString(`${family.moodKey}|${members[0]?.name ?? ''}`);
    const across = (rect.left + rect.width / 2) / safeWidth * 2 - 1;
    const freeX = (rect.width - figureWidth) / 2;
    const freeY = (rect.height - nameHeight - figureHeight) / 2;
    const centre = {
      x: rect.left + rect.width / 2 + (drift() - 0.5) * freeX * 0.5,
      y: rect.top + (rect.height - nameHeight) / 2 + freeY * clamp(across * across * 0.9 - 0.3 + (drift() - 0.5) * 0.5, -0.8, 0.8),
    };
    const at = ([x, y]: readonly [number, number]): GalaxyPoint => ({
      x: centre.x + (x * figureWidth) / 2,
      y: centre.y - (y * figureHeight) / 2,
    });

    onFigure.forEach((star, index) => {
      placed.set(star.id, { ...star, ...at(figure.nodes[figure.order[index]]), radius: radiusOf(star), onFigure: true });
    });
    const box: GalaxyRect = {
      left: centre.x - figureWidth / 2,
      top: centre.y - figureHeight / 2,
      width: figureWidth,
      height: figureHeight,
    };
    constellations.push({
      ...family,
      centre,
      reach: { x: rect.width / 2, y: rect.height / 2 },
      figure: box,
      lines: figure.lines.map(([from, to]) => ({ from: at(figure.nodes[from]), to: at(figure.nodes[to]) })),
    });
    surplus.push({ cell, stars: around, figure: box });
  }

  const allLines = constellations.flatMap(constellation => constellation.lines);
  for (const { cell, stars, figure } of surplus) {
    if (stars.length === 0) continue;
    const random = randomFromString(`${cell.family.moodKey}|field`);
    const name: GalaxyRect = {
      left: figure.left + figure.width / 2 - 62,
      top: figure.top + figure.height + 2,
      width: 124,
      height: nameHeight,
    };
    for (const star of stars) {
      const radius = radiusOf(star);
      let best: GalaxyPoint | null = null;
      let bestScore = -Infinity;
      for (let attempt = 0; attempt < 44; attempt += 1) {
        // Slightly beyond the cell, so neighbouring fields mix at their edges.
        const point = {
          x: clamp(cell.rect.left + (random() * 1.08 - 0.04) * cell.rect.width, radius + 4, safeWidth - radius - 4),
          y: clamp(cell.rect.top + (random() * 1.04 - 0.02) * cell.rect.height, radius + 4, safeHeight - radius - 4),
        };
        let room = 46;
        for (const other of placed.values()) {
          room = Math.min(room, Math.hypot(point.x - other.x, point.y - other.y) - other.radius - radius);
        }
        for (const line of allLines) {
          room = Math.min(room, (distanceToSegment(point, line.from, line.to) - radius) * 1.5);
        }
        if (point.x > name.left && point.x < name.left + name.width && point.y > name.top && point.y < name.top + name.height) {
          room = Math.min(room, 1);
        }
        const nx = (point.x - (figure.left + figure.width / 2)) / (cell.rect.width / 2);
        const ny = (point.y - (figure.top + figure.height / 2)) / (cell.rect.height / 2);
        const score = room - Math.hypot(nx, ny) * 9;
        if (score > bestScore) {
          best = point;
          bestScore = score;
        }
      }
      if (best) placed.set(star.id, { ...star, ...best, radius, onFigure: false });
    }
  }

  return {
    width: safeWidth,
    height: safeHeight,
    stars: archive.stars.map(star => placed.get(star.id)).filter((star): star is PlacedStar => Boolean(star)),
    constellations,
  };
}

/* ── Camera ─────────────────────────────────────────────────────────────── */

/**
 * A window over the sky. `part` opens it like a curtain: the artist in the
 * middle grows into a portrait and its neighbours step aside, left or right as
 * they already were, instead of hiding behind it.
 */
export interface GalaxyCamera extends GalaxyPoint {
  /** Screen pixels per sky pixel; 1 shows the sky as it was laid out. */
  zoom: number;
  /** Half width kept free around the centre, in screen pixels. */
  part: number;
}

/** Sky point to screen point. `centre` is the screen point the camera looks at. */
export function projectGalaxyPoint(point: GalaxyPoint, camera: GalaxyCamera, centre: GalaxyPoint): GalaxyPoint {
  const dx = (point.x - camera.x) * camera.zoom;
  const dy = (point.y - camera.y) * camera.zoom;
  // The star in the middle stays there; only the others step aside.
  if (camera.part <= 0 || Math.hypot(dx, dy) < 1e-3) return { x: centre.x + dx, y: centre.y + dy };
  return { x: centre.x + (dx < 0 ? -1 : 1) * Math.hypot(dx, camera.part), y: centre.y + dy };
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

/** Camera at `t` (0..1) of a flight. Long trips pull back a little on the way. */
export function flyGalaxyCamera(from: GalaxyCamera, to: GalaxyCamera, t: number): GalaxyCamera {
  const time = clamp(finiteOr(t, 1), 0, 1);
  if (time <= 0) return { ...from };
  if (time >= 1) return { ...to };
  const e = easeInOut(time);
  const mix = (a: number, b: number) => a + (b - a) * e;
  const distance = Math.hypot(to.x - from.x, to.y - from.y) * Math.min(from.zoom, to.zoom);
  const pullBack = 1 - 0.26 * Math.sin(Math.PI * e) * clamp(distance / 420, 0, 1);
  return {
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    zoom: Math.exp(mix(Math.log(from.zoom), Math.log(to.zoom))) * pullBack,
    part: mix(from.part, to.part),
  };
}

/** The stars that hang closest to one star, nearest first. */
export function nearestGalaxyStars(stars: readonly PlacedStar[], id: string, count: number): PlacedStar[] {
  const from = stars.find(star => star.id === id);
  if (!from) return [];
  return stars
    .filter(star => star.id !== id)
    .map(star => ({ star, distance: Math.hypot(star.x - from.x, star.y - from.y) }))
    .sort((a, b) => a.distance - b.distance || a.star.rank - b.star.rank)
    .slice(0, Math.max(0, count))
    .map(entry => entry.star);
}

/** Closest camera on a star that still shows its nearest neighbours. */
export function frameGalaxyStar(
  stars: readonly PlacedStar[],
  id: string,
  view: { width: number; height: number },
  part: number,
  neighbours = 6,
): GalaxyCamera | null {
  const star = stars.find(candidate => candidate.id === id);
  if (!star) return null;
  const near = nearestGalaxyStars(stars, id, neighbours);
  const at = (zoom: number): GalaxyCamera => ({ x: star.x, y: star.y, zoom, part });
  for (let zoom = 3.4; zoom > 1.2; zoom -= 0.2) {
    const fits = near.every(other => {
      const point = projectGalaxyPoint(other, at(zoom), { x: 0, y: 0 });
      return Math.abs(point.x) < view.width / 2 - 24 && Math.abs(point.y) < view.height / 2 - 14;
    });
    if (fits) return at(zoom);
  }
  return at(1.2);
}

/** Camera that fills the view with one constellation and the stars around it. */
export function frameGalaxyFamily(
  constellation: PlacedConstellation,
  view: { width: number; height: number },
): GalaxyCamera {
  const { figure } = constellation;
  const zoom = clamp(
    Math.min(view.width / (figure.width * 1.7 + 40), view.height / (figure.height * 1.35 + 30)),
    1.1,
    2.9,
  );
  return { x: figure.left + figure.width / 2, y: figure.top + figure.height / 2, zoom, part: 0 };
}

/* ── Moving between stars ───────────────────────────────────────────────── */

export type GalaxyDirection = 'left' | 'right' | 'up' | 'down';

/** The nearest star in a direction, or null at the edge of the sky. */
export function starInDirection(
  stars: readonly PlacedStar[],
  fromId: string,
  direction: GalaxyDirection,
): PlacedStar | null {
  const from = stars.find(star => star.id === fromId);
  if (!from) return null;
  let best: PlacedStar | null = null;
  let bestScore = Infinity;
  for (const star of stars) {
    if (star.id === fromId) continue;
    const dx = star.x - from.x;
    const dy = star.y - from.y;
    const along = direction === 'left' ? -dx : direction === 'right' ? dx : direction === 'up' ? -dy : dy;
    const aside = Math.abs(direction === 'left' || direction === 'right' ? dy : dx);
    // Only what is clearly in that direction, within a 60 degree cone each side.
    if (along <= 1 || aside > along * 1.75) continue;
    const score = along + aside * 1.6;
    if (score < bestScore) {
      best = star;
      bestScore = score;
    }
  }
  return best;
}

/** The star under a pointer or a thumb, or null when none is close enough. */
export function starAtPoint(stars: readonly PlacedStar[], point: GalaxyPoint, reach: number): PlacedStar | null {
  let best: PlacedStar | null = null;
  let bestScore = Infinity;
  for (const star of stars) {
    const distance = Math.hypot(star.x - point.x, star.y - point.y) - star.radius;
    if (distance > reach) continue;
    // Between two close stars the larger one wins a tie.
    const score = distance - star.radius * 0.8;
    if (score < bestScore) {
      best = star;
      bestScore = score;
    }
  }
  return best;
}

/* ── Labels ─────────────────────────────────────────────────────────────── */

export type GalaxyLabelSide =
  | 'end' | 'start' | 'above' | 'below' | 'above-end' | 'below-end' | 'above-start' | 'below-start';

export interface GalaxyLabelInput {
  id: string;
  /** Anchor point in pixels (y grows downwards). */
  x: number;
  y: number;
  /** Half width and half height of the mark the label belongs to. */
  reachX: number;
  reachY: number;
  width: number;
  height: number;
  /** A forced label is placed first and always shown. */
  forced?: boolean;
  /** Sides to try, in order. Defaults to every side, starting at the end. */
  sides?: readonly GalaxyLabelSide[];
}

export interface GalaxyLabelBox extends GalaxyRect {
  id: string;
  side: GalaxyLabelSide;
}

export interface GalaxyCircle extends GalaxyPoint {
  id?: string;
  radius: number;
}

export function rectsOverlap(a: GalaxyRect, b: GalaxyRect, gap = 0): boolean {
  return a.left < b.left + b.width + gap && a.left + a.width + gap > b.left
    && a.top < b.top + b.height + gap && a.top + a.height + gap > b.top;
}

function rectHitsCircle(box: GalaxyRect, circle: GalaxyCircle): boolean {
  const nearestX = clamp(circle.x, box.left, box.left + box.width);
  const nearestY = clamp(circle.y, box.top, box.top + box.height);
  return Math.hypot(circle.x - nearestX, circle.y - nearestY) < circle.radius;
}

const LABEL_SIDES: readonly GalaxyLabelSide[] = [
  'end', 'start', 'above', 'below', 'above-end', 'below-end', 'above-start', 'below-start',
];

/** Box of a label on one side of its mark, `away` pixels further out. */
export function galaxyLabelBox(label: GalaxyLabelInput, side: GalaxyLabelSide, away = 0): GalaxyLabelBox {
  const { x, y, width, height } = label;
  const outX = label.reachX + 6 + away;
  const outY = label.reachY + 5 + away;
  const diagonalX = label.reachX * 0.72 + 4 + away * 0.72;
  const diagonalY = label.reachY * 0.72 + 3 + away * 0.72;
  const left = side === 'end' ? x + outX
    : side === 'start' ? x - outX - width
      : side === 'above' || side === 'below' ? x - width / 2
        : side.endsWith('end') ? x + diagonalX : x - diagonalX - width;
  const top = side === 'end' || side === 'start' ? y - height / 2
    : side === 'above' ? y - outY - height
      : side === 'below' ? y + outY
        : side.startsWith('above') ? y - diagonalY - height : y + diagonalY;
  return { id: label.id, side, left, top, width, height };
}

/** A sky with more names than this stops being a picture and becomes a list. */
export const GALAXY_LABEL_LIMIT = 9;

/**
 * Places labels so that no two ever overlap and none leaves `bounds`, enters a
 * reserved box or covers somebody else's star. Forced labels go first, then the
 * rest in the given order (put the most important first). A label that finds no
 * free spot is left out and the room shows that name on demand. A forced label
 * keeps looking further away from its mark before giving up.
 */
export function layoutGalaxyLabels(
  labels: readonly GalaxyLabelInput[],
  bounds: GalaxyRect,
  circles: readonly GalaxyCircle[] = [],
  options: { gap?: number; reserved?: readonly GalaxyRect[]; limit?: number } = {},
): GalaxyLabelBox[] {
  const gap = options.gap ?? 4;
  const reserved = options.reserved ?? [];
  const limit = options.limit ?? Infinity;
  const placed: GalaxyLabelBox[] = [];
  const ordered = [...labels.filter(label => label.forced), ...labels.filter(label => !label.forced)];
  for (const label of ordered) {
    if (placed.length >= limit) break;
    const sides = label.sides ?? LABEL_SIDES;
    const candidates = (label.forced ? [0, 14, 32, 56, 88] : [0]).flatMap(
      away => sides.map(side => galaxyLabelBox(label, side, away)),
    );
    const inside = (box: GalaxyRect) => box.left >= bounds.left && box.top >= bounds.top
      && box.left + box.width <= bounds.left + bounds.width && box.top + box.height <= bounds.top + bounds.height;
    const clear = (box: GalaxyRect) => !placed.some(other => rectsOverlap(box, other, gap))
      && !reserved.some(other => rectsOverlap(box, other, gap));
    let choice = candidates.find(box => inside(box) && clear(box)
      && !circles.some(circle => circle.id !== label.id && rectHitsCircle(box, circle)));
    if (!choice && label.forced) {
      // A forced label never overlaps another label; it may graze a star.
      choice = candidates.find(box => inside(box) && clear(box));
    }
    if (choice) placed.push(choice);
  }
  return placed;
}

/* ── The comet ──────────────────────────────────────────────────────────── */

export interface CometPose extends GalaxyPoint {
  /** 1 on a star, lower while it passes a year without a star of its own. */
  presence: number;
  /** Travelled path from the oldest point to the head. */
  trail: GalaxyPoint[];
}

function catmullRom(p0: GalaxyPoint, p1: GalaxyPoint, p2: GalaxyPoint, p3: GalaxyPoint, t: number): GalaxyPoint {
  // Softer than the textbook tangent: a comet bends, it does not overshoot.
  const tension = 0.38;
  const t2 = t * t;
  const t3 = t2 * t;
  const blend = (a: number, b: number, c: number, d: number) => {
    const m1 = (c - a) * tension;
    const m2 = (d - b) * tension;
    return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c + (t3 - t2) * m2;
  };
  return { x: blend(p0.x, p1.x, p2.x, p3.x), y: blend(p0.y, p1.y, p2.y, p3.y) };
}

/**
 * Samples a smooth path through `points`. `progress` runs from 0 (first point)
 * to `points.length - 1` (last point) and may be fractional.
 */
export function sampleGalaxyPath(points: readonly GalaxyPoint[], progress: number, stepsPerSegment = 16): GalaxyPoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) return [{ x: points[0].x, y: points[0].y }];
  const limit = clamp(finiteOr(progress, 0), 0, points.length - 1);
  const steps = Math.max(2, Math.floor(stepsPerSegment));
  const at = (index: number) => points[clamp(index, 0, points.length - 1)];
  const out: GalaxyPoint[] = [];
  for (let segment = 0; segment < points.length - 1 && segment <= limit; segment += 1) {
    const end = Math.min(1, limit - segment);
    for (let step = segment === 0 ? 0 : 1; step <= steps; step += 1) {
      const t = Math.min(step / steps, end);
      out.push(catmullRom(at(segment - 1), at(segment), at(segment + 1), at(segment + 2), t));
      if (t >= end && end < 1) return out;
    }
  }
  return out;
}

/** Comet path: one point per year that has a star, plus where it comes from. */
export function cometPose(
  eras: readonly GalaxyEraStop[],
  stars: readonly PlacedStar[],
  progress: number,
): CometPose | null {
  const byId = new Map(stars.map(star => [star.id, star]));
  const stops = eras.flatMap((era, index) => {
    const star = era.starId ? byId.get(era.starId) : undefined;
    return star ? [{ index, x: star.x, y: star.y }] : [];
  });
  if (stops.length === 0) return null;
  const limit = clamp(finiteOr(progress, 0), -1, Math.max(0, eras.length - 1));
  const first = stops[0];
  // It enters from outside the sky, above its first star.
  const towards = stops.find(stop => Math.abs(stop.x - first.x) > 1) ?? { x: first.x + 1 };
  const entry = { index: first.index - 1, x: first.x + (towards.x >= first.x ? -210 : 210), y: first.y - 120 };
  const path = [entry, ...stops];

  let position = path.length - 1;
  for (let index = 1; index < path.length; index += 1) {
    if (limit <= path[index].index) {
      const span = path[index].index - path[index - 1].index || 1;
      position = index - 1 + clamp((limit - path[index - 1].index) / span, 0, 1);
      break;
    }
  }
  const trail = sampleGalaxyPath(path, position);
  const head = trail[trail.length - 1];
  const nearest = eras[clamp(Math.round(limit), 0, eras.length - 1)];
  const offset = Math.abs(limit - Math.round(limit)) * 2;
  const presence = nearest?.starId ? 1 : 0.32 + 0.4 * offset;
  return { x: head.x, y: head.y, presence, trail };
}
