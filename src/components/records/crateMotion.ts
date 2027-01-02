/**
 * The mechanics of a crate of records, without a browser: distances are counted
 * in records, lengths in sleeve widths, angles in degrees and time in seconds.
 * Everything a sleeve does is a function of how far it stands from the opening,
 * so dragging, wheel, keys and springs all move the same physical object.
 */

/** Angle of a sleeve resting against its neighbours. */
const REST_ANGLE = 58;
/** Centre of the first resting sleeve, and the pitch of the ones behind it. */
const FIRST_GAP = 0.77;
const PITCH = 0.25;

export interface SleevePose {
  x: number;
  z: number;
  angle: number;
  /** 0 in the light, 1 deep in the rack. */
  shade: number;
  /** Visible width of the cardboard edge, in sleeve thicknesses. Negative on the left edge. */
  edge: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** Ease with no velocity at either end: a sleeve leaves and reaches its rest without a jolt. */
const settle = (value: number) => value * value * (3 - 2 * value);

/** How much of the record is out of the sleeve standing `distance` records from the opening. */
export function discExtension(distance: number, out: number): number {
  return clamp(out, 0, 1) * settle(clamp(1 - Math.abs(distance) * 2.2, 0, 1));
}

/**
 * Where one sleeve stands. `drift` is the speed of the whole crate in records
 * per second: resting sleeves trail a few degrees behind the hand that moves them.
 */
export function sleevePose(distance: number, drift = 0): SleevePose {
  const away = Math.abs(distance);
  const side = Math.sign(distance);
  const turned = settle(Math.min(1, away));
  const behind = Math.max(0, away - 1);
  const angle = -side * REST_ANGLE * turned - clamp(drift * 1.3, -8, 8) * turned;
  return {
    x: side * (turned * FIRST_GAP + behind * PITCH),
    z: 0.12 * (1 - turned) - 0.34 * turned - behind * 0.035,
    angle,
    shade: clamp(turned * 0.22 + behind * 0.075, 0, 0.78),
    edge: -Math.tan((angle * Math.PI) / 180),
  };
}

export interface SpringState { value: number; velocity: number }
export interface SpringSpec { stiffness: number; damping: number }

/** A sleeve is light and stops against the next one: just short of critical damping. */
export const CRATE_SPRING: SpringSpec = { stiffness: 150, damping: 21.5 };
/** The record leaves slowly, drawn by a hand, and drops back before the sleeve turns. */
export const DISC_OUT_SPRING: SpringSpec = { stiffness: 46, damping: 13.2 };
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
