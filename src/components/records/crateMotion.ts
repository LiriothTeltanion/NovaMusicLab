/**
 * The mechanics of a crate of records, without a browser: distances are counted
 * in records, lengths in sleeve widths, angles in degrees and time in seconds.
 * Everything a sleeve does is a function of how far it stands from the opening,
 * so dragging, wheel, keys and springs all move the same physical object.
 */

/** Angle of a sleeve resting against its neighbours. */
const REST_ANGLE = 64;
/** Centre of the first resting sleeve, and the pitch of the ones behind it. */
const FIRST_GAP = 0.62;
const PITCH = 0.225;
/** How far the disc travels out of its sleeve, and how much room it asks for. */
export const DISC_TRAVEL = 0.62;
const DISC_ROOM = 0.66;
const PAIR_SHIFT = 0.29;

export interface SleevePose {
  x: number;
  z: number;
  angle: number;
  /** 0 in the light, 1 deep in the rack. */
  shade: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** Ease with no velocity at either end: a sleeve leaves and reaches its rest without a jolt. */
const settle = (value: number) => value * value * (3 - 2 * value);

/** How much of the disc is out of the sleeve standing `distance` records from the opening. */
export function discExtension(distance: number, out: number): number {
  return clamp(out, 0, 1) * settle(clamp(1 - Math.abs(distance) * 2.2, 0, 1));
}

/**
 * Where one sleeve stands. `out` is the extension of the disc in the opening:
 * the sleeves after it step aside to make room, exactly as far as the disc needs.
 * `drift` is the speed of the whole crate, which makes the sleeves trail behind.
 */
export function sleevePose(distance: number, out = 0, drift = 0): SleevePose {
  const away = Math.abs(distance);
  const side = Math.sign(distance);
  const turned = settle(Math.min(1, away));
  const behind = Math.max(0, away - 1);
  const room = distance > 0 ? out * DISC_ROOM * turned : 0;
  return {
    x: side * (turned * FIRST_GAP + behind * PITCH) + room - out * PAIR_SHIFT,
    z: 0.14 * (1 - turned) - 0.3 * turned - behind * 0.035,
    angle: -side * REST_ANGLE * turned - clamp(drift * 1.6, -9, 9) * turned,
    shade: clamp(turned * 0.26 + behind * 0.085, 0, 0.82),
  };
}

export interface SpringState { value: number; velocity: number }
export interface SpringSpec { stiffness: number; damping: number }

/** A sleeve is light and stops against the next one: just short of critical damping. */
export const CRATE_SPRING: SpringSpec = { stiffness: 150, damping: 21 };
/** The disc leaves slowly, drawn by a hand, and goes back in before the sleeve turns. */
export const DISC_OUT_SPRING: SpringSpec = { stiffness: 34, damping: 11.4 };
export const DISC_IN_SPRING: SpringSpec = { stiffness: 260, damping: 32 };

/** Advances a damped spring in small fixed slices, so a slow frame never makes it explode. */
export function stepSpring(state: SpringState, target: number, spec: SpringSpec, seconds: number): SpringState {
  let { value, velocity } = state;
  let left = clamp(seconds, 0, 0.064);
  while (left > 0) {
    const slice = Math.min(left, 0.004);
    velocity += ((target - value) * spec.stiffness - velocity * spec.damping) * slice;
    value += velocity * slice;
    left -= slice;
  }
  return { value, velocity };
}

export function isAtRest(state: SpringState, target: number): boolean {
  return Math.abs(target - state.value) < 0.0015 && Math.abs(state.velocity) < 0.012;
}

export const clampIndex = (index: number, count: number) => clamp(Math.round(index), 0, Math.max(0, count - 1));

/** The record a flick lands on: friction eats the speed, and the crate has two ends. */
export function flickTarget(position: number, velocity: number, count: number): number {
  const glide = clamp(velocity * 0.17, -9, 9);
  const landing = clampIndex(position + glide, count);
  const here = clampIndex(position, count);
  // A short, decided flick always turns at least one sleeve.
  if (landing === here && Math.abs(velocity) > 1.6) return clampIndex(here + Math.sign(velocity), count);
  return landing;
}

/** Past either end the crate resists the hand instead of stopping dead. */
export function resistEnds(position: number, count: number): number {
  const last = Math.max(0, count - 1);
  if (position < 0) return -0.42 * (1 - Math.exp(position * 1.4));
  if (position > last) return last + 0.42 * (1 - Math.exp((last - position) * 1.4));
  return position;
}

/** First and last record worth keeping in the document around the opening. */
export function crateWindow(nearest: number, count: number, reach: number): [number, number] {
  return [Math.max(0, nearest - reach), Math.min(count - 1, nearest + reach)];
}
