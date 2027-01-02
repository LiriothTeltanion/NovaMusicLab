import type { CSSProperties } from 'react';
import { darkShelf, shelfLayout, short, slotWidth, type PlatformsWall, type ShelfDevice } from './platformsWall';

/**
 * Turns the wall into the few numbers its stylesheet needs. The size of a cover
 * is worked out there, from the width the room really has, so any set of
 * devices fits any screen without measuring anything in script.
 */

/** Narrowest shelf, in covers, that two small devices share on a phone. */
const PHONE_SHELF = 8.6;
/** The same for the four columns of a tablet. */
const TABLET_SHELF = 18;
/** Devices wider than this take a whole line of a phone. */
const HALF_SHELF = 4.1;
/** Widest row, in covers, whose covers are still easy to tell apart on a desktop. */
const LONGEST_SHELF = 32;
/** The whole deal lasts under two and a half seconds, whatever the wall size. */
const DEAL_MS = 2300;
const COVER_MS = 420;

export type ShelfStyle = CSSProperties & Record<`--${string}`, string | number>;

export function takesWholeLine(device: ShelfDevice): boolean {
  return slotWidth(device) > HALF_SHELF;
}

/** Milliseconds between two covers, so that the last one lands in time. */
export function dealStep(covers: number): number {
  return Math.min(60, (DEAL_MS - COVER_MS) / Math.max(1, covers - 1));
}

/** Attributes of the element that holds both the headline and the shelf, so the two line up. */
export function shelfProps(wall: PlatformsWall | null): { 'data-layout': string; style: ShelfStyle } {
  const devices = wall?.devices ?? darkShelf();
  const slots = devices.map(slotWidth);
  const widest = Math.max(...slots);
  const sum = slots.reduce((total, width) => total + width, 0);
  const slot = (width: number) => `calc(${short(width)} * var(--platforms-unit) + var(--platforms-gap))`;
  const layout = wall ? shelfLayout(devices) : 'dark';

  return {
    // Too many devices for one row keep the grid of a tablet on a desktop.
    'data-layout': sum > LONGEST_SHELF ? 'rows' : layout,
    style: {
      '--platforms-phone': short(Math.max(PHONE_SHELF, widest)),
      '--platforms-tablet': short(Math.max(TABLET_SHELF, widest * 2 + 1)),
      '--platforms-sum': short(sum),
      '--platforms-count': devices.length,
      '--platforms-tall': short(Math.max(...devices.map(device => device.box.height))),
      '--platforms-lead': short(slots[0]),
      // The last slot takes what is left, so the shelf always reaches the edge.
      '--platforms-columns': slots
        .map((width, index) => (index === slots.length - 1 ? `minmax(${slot(width)}, 1fr)` : slot(width)))
        .join(' '),
      '--platforms-step': `${short(dealStep(wall?.size ?? 1))}ms`,
      '--platforms-cover-time': `${COVER_MS}ms`,
    },
  };
}
