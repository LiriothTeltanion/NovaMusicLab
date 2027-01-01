/**
 * Places connected artists inside a frame whose size is known, portrait and
 * name together. The same artists in the same frame always give the same
 * picture, and two of them never overlap: when they do not all fit, the ones
 * with the fewest plays are left out.
 */
import type { MapFrame } from './model';

export interface ConstellationArtist {
  label: string;
  /** 0..1, sets the size of the portrait. */
  weight: number;
}

export interface ConstellationThread {
  from: number;
  to: number;
  /** 0..1, pulls the two artists together. */
  strength: number;
}

export interface PlacedArtist {
  x: number;
  y: number;
  size: number;
  labelWidth: number;
}

const LABEL_HEIGHT = 24;
const GAP = 10;
const STEPS = 320;
const SEPARATION_PASSES = 400;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function measure(artist: ConstellationArtist, frame: MapFrame): { size: number; labelWidth: number } {
  const narrow = frame.width < 560;
  const [smallest, largest] = narrow ? [40, 68] : [46, 104];
  const weight = Math.min(1, Math.max(0, artist.weight));
  return {
    size: Math.round(smallest + (largest - smallest) * Math.sqrt(weight)),
    labelWidth: Math.round(Math.min(narrow ? 96 : 128, 14 + artist.label.length * 7.4)),
  };
}

/** Returns one place per artist, or null when they cannot all fit. */
function place(
  artists: readonly ConstellationArtist[],
  threads: readonly ConstellationThread[],
  frame: MapFrame,
): PlacedArtist[] | null {
  const count = artists.length;
  const boxes = artists.map(artist => measure(artist, frame));
  const halfWidth = boxes.map(box => Math.max(box.size, box.labelWidth) / 2 + GAP / 2);
  const above = boxes.map(box => box.size / 2 + GAP / 2);
  const below = boxes.map(box => box.size / 2 + LABEL_HEIGHT + GAP / 2);
  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const moveX = new Float64Array(count);
  const moveY = new Float64Array(count);
  const centreX = frame.width / 2;
  const centreY = (frame.height - LABEL_HEIGHT) / 2;

  const clamp = (node: number) => {
    x[node] = Math.min(frame.width - halfWidth[node], Math.max(halfWidth[node], x[node]));
    y[node] = Math.min(frame.height - below[node], Math.max(above[node], y[node]));
  };

  // A sunflower seed head, heaviest artist in the middle.
  for (let node = 0; node < count; node += 1) {
    const reach = Math.sqrt((node + 0.35) / count);
    x[node] = centreX + Math.cos(node * GOLDEN_ANGLE) * reach * frame.width * 0.42;
    y[node] = centreY + Math.sin(node * GOLDEN_ANGLE) * reach * frame.height * 0.4;
    clamp(node);
  }

  const ideal = Math.sqrt((frame.width * frame.height) / Math.max(1, count));
  for (let step = 0; step < STEPS; step += 1) {
    moveX.fill(0);
    moveY.fill(0);
    for (let a = 0; a < count; a += 1) {
      for (let b = a + 1; b < count; b += 1) {
        const dx = x[a] - x[b] || 0.01 * (a - b);
        const dy = y[a] - y[b] || 0.01;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const push = (ideal * ideal) / distance;
        moveX[a] += (dx / distance) * push;
        moveY[a] += (dy / distance) * push;
        moveX[b] -= (dx / distance) * push;
        moveY[b] -= (dy / distance) * push;
      }
    }
    for (const { from, to, strength } of threads) {
      const dx = x[from] - x[to];
      const dy = y[from] - y[to];
      const distance = Math.max(1, Math.hypot(dx, dy));
      const pull = ((distance * distance) / ideal) * (0.35 + 0.65 * strength);
      moveX[from] -= (dx / distance) * pull;
      moveY[from] -= (dy / distance) * pull;
      moveX[to] += (dx / distance) * pull;
      moveY[to] += (dy / distance) * pull;
    }
    const heat = ideal * 0.22 * (1 - step / STEPS) + 0.4;
    for (let node = 0; node < count; node += 1) {
      moveX[node] += (centreX - x[node]) * 0.9 * (frame.height / frame.width);
      moveY[node] += (centreY - y[node]) * 0.9 * (frame.width / frame.height);
      const length = Math.hypot(moveX[node], moveY[node]);
      if (length > 0) {
        x[node] += (moveX[node] / length) * Math.min(length, heat);
        y[node] += (moveY[node] / length) * Math.min(length, heat);
      }
      clamp(node);
    }
  }

  // Portraits and names are boxes, so they are separated as boxes.
  for (let pass = 0; pass < SEPARATION_PASSES; pass += 1) {
    let touching = false;
    for (let a = 0; a < count; a += 1) {
      for (let b = a + 1; b < count; b += 1) {
        const overlapX = halfWidth[a] + halfWidth[b] - Math.abs(x[a] - x[b]);
        const overlapY = y[a] <= y[b]
          ? below[a] + above[b] - (y[b] - y[a])
          : below[b] + above[a] - (y[a] - y[b]);
        if (overlapX <= 0.01 || overlapY <= 0.01) continue;
        touching = true;
        if (overlapX < overlapY) {
          const shift = (overlapX / 2 + 0.02) * (x[a] <= x[b] ? 1 : -1);
          x[a] -= shift;
          x[b] += shift;
        } else {
          const shift = (overlapY / 2 + 0.02) * (y[a] <= y[b] ? 1 : -1);
          y[a] -= shift;
          y[b] += shift;
        }
        clamp(a);
        clamp(b);
      }
    }
    if (!touching) {
      return boxes.map((box, node) => ({
        x: Math.round(x[node] * 10) / 10,
        y: Math.round(y[node] * 10) / 10,
        size: box.size,
        labelWidth: box.labelWidth,
      }));
    }
  }
  return null;
}

/** How many artists a frame can show without crowding it. */
function capacity(frame: MapFrame): number {
  const perArtist = frame.width < 560 ? 13_500 : 16_500;
  return Math.min(36, Math.max(1, Math.floor((frame.width * frame.height) / perArtist)));
}

/**
 * The leading artists that have somebody to be joined to. An artist whose only
 * threads lead off the map gives its place to the next one.
 */
function chooseConnected(count: number, threads: readonly ConstellationThread[], limit: number): number[] {
  const neighbours = Array.from({ length: count }, () => new Set<number>());
  for (const { from, to } of threads) {
    neighbours[from].add(to);
    neighbours[to].add(from);
  }
  const chosen = new Set(Array.from({ length: Math.min(limit, count) }, (_, artist) => artist));
  let next = chosen.size;
  for (;;) {
    const alone = [...chosen].filter(artist => ![...neighbours[artist]].some(other => chosen.has(other)));
    for (const artist of alone) chosen.delete(artist);
    if (!alone.length || next >= count) break;
    for (let added = 0; added < alone.length && next < count; added += 1, next += 1) chosen.add(next);
  }
  return [...chosen].sort((a, b) => a - b);
}

export interface Constellation {
  /** Positions in the list of artists given, in the same order. */
  shown: number[];
  places: PlacedArtist[];
  /** The threads drawn, as positions in `shown`. */
  threads: Array<ConstellationThread & { source: number }>;
}

/**
 * Chooses, joins and places as many leading artists as the frame can hold.
 * `artists` comes most played first and `threads` strongest first. Without a
 * single thread the map is the first artist alone.
 */
export function arrangeConstellation(
  artists: readonly ConstellationArtist[],
  threads: readonly ConstellationThread[],
  frame: MapFrame,
  threadsPerArtist: number,
): Constellation {
  for (let limit = Math.min(artists.length, capacity(frame)); limit > 0; limit -= 1) {
    const connected = chooseConnected(artists.length, threads, limit);
    const shown = connected.length ? connected : [0];
    const slot = new Map(shown.map((artist, position) => [artist, position]));
    const used = new Array<number>(shown.length).fill(0);
    const drawn: Constellation['threads'] = [];
    threads.forEach(({ from, to, strength }, source) => {
      const a = slot.get(from);
      const b = slot.get(to);
      if (a === undefined || b === undefined) return;
      // Each artist keeps its own strongest threads, so no one ends up alone.
      if (used[a] >= threadsPerArtist && used[b] >= threadsPerArtist) return;
      used[a] += 1;
      used[b] += 1;
      drawn.push({ from: a, to: b, strength, source });
    });
    const places = place(shown.map(artist => artists[artist]), drawn, frame);
    if (places) return { shown, places, threads: drawn };
  }
  return { shown: [], places: [], threads: [] };
}
