/** At most this many names float over the city at once; the artist lists carry all of them. */
export const MAX_LABELS = 7;
export const LABEL_HEIGHT = 26;
const GAP = 12;
const LIFTS = [0, 1, 2, 3, 4].map(step => step * (LABEL_HEIGHT + 6));

export interface LabelAnchor {
  index: number;
  /** Roof position in pixels from the top left corner of the picture. */
  x: number;
  y: number;
  width: number;
}

export interface PlacedLabel {
  index: number;
  /** Pixels from the roof up to the bottom of the name. */
  lift: number;
  /** Pixels the name moves sideways to stay inside the picture. */
  nudge: number;
  width: number;
}

export interface LabelFrame { left: number; right: number; top: number; bottom: number }

/** Generous on purpose: the real width depends on a font that may still be loading. */
export const estimateLabelWidth = (text: string) => Math.ceil([...text].length * 8.6 + 22);

/**
 * Names over roofs without a single overlap. Earlier anchors win; a later one
 * climbs its own line until it finds air, and stays out when there is none.
 */
export function placeLabels(anchors: readonly LabelAnchor[], frame: LabelFrame, max = MAX_LABELS): PlacedLabel[] {
  const boxes: { left: number; right: number; top: number; bottom: number }[] = [];
  const placed: PlacedLabel[] = [];
  for (const anchor of anchors) {
    if (placed.length >= max) break;
    if (anchor.x < frame.left || anchor.x > frame.right || anchor.y < frame.top || anchor.y > frame.bottom) continue;
    if (anchor.width > frame.right - frame.left) continue;
    const half = anchor.width / 2;
    const centre = Math.min(frame.right - half, Math.max(frame.left + half, anchor.x));
    for (const lift of LIFTS) {
      const bottom = anchor.y - GAP - lift;
      const box = { left: centre - half, right: centre + half, top: bottom - LABEL_HEIGHT, bottom };
      if (box.top < frame.top) break;
      // The thin line under a raised name must not cross another name either.
      const clear = boxes.every(other => (box.right + GAP < other.left || box.left - GAP > other.right || box.bottom + 4 < other.top || box.top - 4 > other.bottom)
        && !(anchor.x > other.left - 4 && anchor.x < other.right + 4 && other.top < anchor.y && other.bottom > box.bottom));
      if (!clear) continue;
      boxes.push(box);
      placed.push({ index: anchor.index, lift, nudge: centre - anchor.x, width: anchor.width });
      break;
    }
  }
  return placed;
}
