/**
 * Geometry of the planetarium: where the sky, the city, the year keys and the
 * names go for a given stage size. Everything here is pure and in pixels of
 * the stage, so the room can prove that no two names ever overlap.
 */
import {
  frameGalaxyFamily,
  frameGalaxyStar,
  GALAXY_LABEL_LIMIT,
  layoutGalaxyLabels,
  nearestGalaxyStars,
  projectGalaxyPoint,
  type GalaxyCamera,
  type GalaxyEraStop,
  type GalaxyLabelBox,
  type GalaxyLabelInput,
  type GalaxyLayout,
  type GalaxyPoint,
  type GalaxyRect,
  type PlacedConstellation,
  type PlacedStar,
} from '../../engines/emotionalGalaxy';
import { randomFromString } from '../../utils/seededRandom';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/* ── Stage ──────────────────────────────────────────────────────────────── */

export interface StageFrame {
  width: number;
  height: number;
  /** True when the text stands beside the sky instead of above it. */
  wide: boolean;
  /** Ground kept quiet for the text. */
  text: GalaxyRect;
  /** Where the stars live. */
  sky: GalaxyRect;
  /** Screen point the camera looks at. */
  centre: GalaxyPoint;
  /** Line between the city and its wet ground. */
  horizon: number;
  /** Height of the tallest tower. */
  skyline: number;
  /** Row of year keys. */
  keys: GalaxyRect;
  keyWidth: number;
  /** Size of the whole sky; on a phone it is wider than the screen. */
  dome: { width: number; height: number };
  /** Diameter of the portrait a star grows into. */
  portrait: number;
}

export interface StageInput {
  width: number;
  height: number;
  /** Measured height of the headline when it stands above the sky. */
  band: number;
  years: number;
  families: number;
  rtl: boolean;
}

const WIDE_FROM = 880;

export function planStageFrame({ width, height, band, years, families, rtl }: StageInput): StageFrame {
  const wide = width >= WIDE_FROM;
  const margin = wide ? 24 : width >= 600 ? 20 : 12;
  const dock = wide ? 96 : 116;
  const horizon = height - dock;
  const skyline = wide ? clamp(height * 0.145, 56, 104) : 46;
  const keysLeft = wide ? margin + 60 : margin;
  const keys: GalaxyRect = { left: keysLeft, top: horizon + 14, width: width - keysLeft - margin, height: 46 };
  const textWidth = wide ? clamp(width * 0.275, 264, 372) : width - margin * 2;
  const text: GalaxyRect = {
    left: rtl && wide ? width - margin - textWidth : margin,
    top: wide ? 24 : 18,
    width: textWidth,
    height: wide ? horizon - skyline - 32 : band,
  };
  const top = wide ? 14 : text.top + band + 6;
  const bottom = horizon - skyline - 4;
  const sky: GalaxyRect = {
    left: wide ? (rtl ? 12 : text.left + text.width + 20) : 0,
    top,
    width: wide ? width - textWidth - margin - 32 : width,
    height: Math.max(120, bottom - top),
  };
  const columns = Math.ceil(Math.max(1, families) / 2);
  return {
    width,
    height,
    wide,
    text,
    sky,
    centre: { x: sky.left + sky.width / 2, y: sky.top + sky.height / 2 },
    horizon,
    skyline,
    keys,
    keyWidth: years > 0 ? keys.width / years : keys.width,
    dome: { width: wide ? sky.width : Math.max(sky.width, columns * 196), height: sky.height },
    portrait: Math.round(clamp(sky.height * (wide ? 0.47 : 0.38), 92, 184)),
  };
}

/* ── Camera ─────────────────────────────────────────────────────────────── */

export type SkyFocus =
  | { kind: 'sky' }
  | { kind: 'star'; id: string }
  | { kind: 'family'; moodKey: string };

export const WHOLE_SKY: SkyFocus = { kind: 'sky' };

/** Keeps the edge of the sky from entering the screen while it is turned. */
export function clampSkyTurn(x: number, frame: StageFrame): number {
  const half = frame.sky.width / 2;
  return frame.dome.width <= frame.sky.width
    ? frame.dome.width / 2
    : clamp(x, half, frame.dome.width - half);
}

export function skyCamera(focus: SkyFocus, layout: GalaxyLayout, frame: StageFrame, turn: number): GalaxyCamera {
  if (focus.kind === 'star') {
    const part = frame.portrait / 2 + (frame.wide ? 34 : 12);
    const camera = frameGalaxyStar(layout.stars, focus.id, frame.sky, part);
    if (camera) return camera;
  }
  if (focus.kind === 'family') {
    const constellation = layout.constellations.find(item => item.moodKey === focus.moodKey);
    if (constellation) return frameGalaxyFamily(constellation, frame.sky);
  }
  return { x: clampSkyTurn(turn, frame), y: frame.dome.height / 2, zoom: 1, part: 0 };
}

/* ── Names ──────────────────────────────────────────────────────────────── */

export interface LabelSize {
  width: number;
  height: number;
}

export interface SkyLabelRequest {
  layout: GalaxyLayout;
  frame: StageFrame;
  camera: GalaxyCamera;
  focus: SkyFocus;
  /** Star whose tag is shown over the whole sky: under the pointer, or the comet's. */
  tagged: string | null;
  familySize: (moodKey: string) => LabelSize;
  nameSize: (starId: string) => LabelSize;
  tagSize: (starId: string) => LabelSize;
  /** Text under the portrait: name, plays and photo credit. */
  captionSize: LabelSize;
  hasPhoto: boolean;
}

export interface SkyLabelPlan {
  families: GalaxyLabelBox[];
  names: GalaxyLabelBox[];
  tag: GalaxyLabelBox | null;
  /** Square of the portrait and the block under it, when a star is chosen. */
  portrait: GalaxyRect | null;
  caption: GalaxyRect | null;
}

/** Radius of a star on screen. Coming closer makes it grow, less than the sky. */
export function starScreenRadius(star: PlacedStar, zoom: number): number {
  return star.radius * Math.sqrt(Math.max(0.25, zoom));
}

/** Where the portrait and its caption stand when the camera rests on a star. */
export function portraitPlace(frame: StageFrame, caption: LabelSize, hasPhoto: boolean): { portrait: GalaxyRect; caption: GalaxyRect } {
  const size = hasPhoto ? frame.portrait : Math.round(frame.portrait * 0.42);
  const gap = hasPhoto ? 10 : 2;
  const block = size + gap + caption.height;
  const top = clamp(frame.centre.y - block / 2, frame.sky.top, Math.max(frame.sky.top, frame.sky.top + frame.sky.height - block));
  return {
    portrait: { left: frame.centre.x - size / 2, top, width: size, height: size },
    caption: { left: frame.centre.x - caption.width / 2, top: top + size + gap, width: caption.width, height: caption.height },
  };
}

function familyLabel(constellation: PlacedConstellation, camera: GalaxyCamera, frame: StageFrame, size: LabelSize): GalaxyLabelInput {
  const { figure } = constellation;
  const centre = projectGalaxyPoint(
    { x: figure.left + figure.width / 2, y: figure.top + figure.height / 2 },
    camera,
    frame.centre,
  );
  return {
    id: constellation.moodKey,
    x: centre.x,
    y: centre.y,
    reachX: (figure.width / 2) * camera.zoom,
    reachY: (figure.height / 2) * camera.zoom,
    ...size,
    sides: ['below', 'above', 'below-end', 'below-start', 'above-end', 'above-start', 'end', 'start'],
  };
}

/**
 * Names over the sky. Whole sky: every constellation and one star. Close to a
 * star: its portrait, its constellation and the six artists next to it. Close
 * to a constellation: its name and its most played artists. Never more than
 * nine, and never one on top of another.
 */
export function planSkyLabels(request: SkyLabelRequest): SkyLabelPlan {
  const { layout, frame, camera, focus, tagged } = request;
  const bounds: GalaxyRect = {
    left: frame.sky.left + 4,
    top: frame.sky.top,
    width: frame.sky.width - 8,
    height: frame.sky.height + 2,
  };
  const project = (star: PlacedStar) => {
    const point = projectGalaxyPoint(star, camera, frame.centre);
    return { id: star.id, x: point.x, y: point.y, radius: starScreenRadius(star, camera.zoom) };
  };
  const spots = new Map(layout.stars.map(star => [star.id, project(star)]));
  const circles = [...spots.values()].map(spot => ({ ...spot, radius: spot.radius + 1.5 }));
  const nameOf = (star: PlacedStar): GalaxyLabelInput[] => {
    const spot = spots.get(star.id);
    if (!spot) return [];
    return [{ id: star.id, x: spot.x, y: spot.y, reachX: spot.radius + 2, reachY: spot.radius + 2, ...request.nameSize(star.id) }];
  };
  const isFamily = new Set(layout.constellations.map(item => item.moodKey));
  const split = (boxes: GalaxyLabelBox[]) => ({
    families: boxes.filter(box => isFamily.has(box.id)),
    names: boxes.filter(box => !isFamily.has(box.id)),
  });

  if (focus.kind === 'star') {
    const star = layout.stars.find(candidate => candidate.id === focus.id);
    if (star) {
      const place = portraitPlace(frame, request.captionSize, request.hasPhoto);
      const near = nearestGalaxyStars(layout.stars, star.id, 6).flatMap(nameOf);
      const boxes = layoutGalaxyLabels(near, bounds, circles.filter(circle => circle.id !== star.id), {
        gap: 6,
        reserved: [place.portrait, place.caption],
        limit: GALAXY_LABEL_LIMIT - 1,
      });
      return { families: [], names: boxes, tag: null, ...place };
    }
  }

  if (focus.kind === 'family') {
    const constellation = layout.constellations.find(item => item.moodKey === focus.moodKey);
    if (constellation) {
      const members = constellation.starIds
        .map(id => layout.stars.find(star => star.id === id))
        .filter((star): star is PlacedStar => Boolean(star))
        .slice(0, GALAXY_LABEL_LIMIT - 1);
      const boxes = layoutGalaxyLabels(
        [familyLabel(constellation, camera, frame, request.familySize(constellation.moodKey)), ...members.flatMap(nameOf)],
        bounds,
        circles,
        { gap: 6, limit: GALAXY_LABEL_LIMIT },
      );
      return { ...split(boxes), tag: null, portrait: null, caption: null };
    }
  }

  // Constellations first and on their own: their names must not jump around
  // while a pointer moves over the stars. Each one in view is always named,
  // even when that means grazing one of its own small stars.
  const inView = (label: GalaxyLabelInput) => label.x > bounds.left && label.x < bounds.left + bounds.width;
  const families = layoutGalaxyLabels(
    layout.constellations
      .map(item => familyLabel(item, camera, frame, request.familySize(item.moodKey)))
      .filter(inView)
      .map(label => ({ ...label, forced: true })),
    bounds,
    circles,
    { gap: 6, limit: GALAXY_LABEL_LIMIT - 1 },
  );
  const spot = tagged ? spots.get(tagged) : undefined;
  const visible = spot && spot.x > bounds.left && spot.x < bounds.left + bounds.width;
  const [tag] = spot && visible
    ? layoutGalaxyLabels(
      [{ id: spot.id, x: spot.x, y: spot.y, reachX: spot.radius + 7, reachY: spot.radius + 7, ...request.tagSize(spot.id), forced: true }],
      bounds,
      circles,
      { gap: 5, reserved: families, limit: 1 },
    )
    : [];
  return { families, names: [], tag: tag ?? null, portrait: null, caption: null };
}

/* ── City ───────────────────────────────────────────────────────────────── */

export interface SkylineTower {
  left: number;
  width: number;
  height: number;
  /** Seed for its windows. */
  seed: number;
}

export interface SkylineDistrict {
  year: number;
  left: number;
  width: number;
  /** Roof of the tower whose height follows the plays of that year. */
  peak: GalaxyPoint;
  towers: SkylineTower[];
}

/**
 * The horizon is a chart: above every year key stands a district and its
 * tallest tower follows the plays of that year. The lower roofs around it are
 * only company.
 */
export function planSkyline(eras: readonly GalaxyEraStop[], frame: StageFrame): SkylineDistrict[] {
  return eras.map((era, index) => {
    const random = randomFromString(`district-${era.year}`);
    const left = frame.keys.left + index * frame.keyWidth;
    const peakHeight = frame.skyline * (0.3 + 0.7 * era.playsShare);
    const peakWidth = clamp(frame.keyWidth * 0.17, 7, 17);
    const centre = left + frame.keyWidth / 2;
    const towers: SkylineTower[] = [];
    let x = left;
    while (x < left + frame.keyWidth - 3) {
      const width = Math.min(clamp(frame.keyWidth * (0.07 + random() * 0.11), 5, 19), left + frame.keyWidth - x);
      towers.push({ left: x, width, height: peakHeight * (0.2 + random() * 0.46), seed: random() });
      x += width + (random() < 0.24 ? 1 + random() * 3 : 0);
    }
    towers.push({ left: centre - peakWidth / 2, width: peakWidth, height: peakHeight, seed: random() });
    return { year: era.year, left, width: frame.keyWidth, peak: { x: centre, y: frame.horizon - peakHeight }, towers };
  });
}
