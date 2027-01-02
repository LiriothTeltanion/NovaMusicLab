/**
 * Where each moment of a song sits on its record, and how the needle gets there.
 *
 * Lengths are in units of the record's radius, with the spindle at the origin
 * and y pointing down, as on screen. The song is one spiral from the rim to the
 * label. The platter turns clockwise and the needle swings on an arc, so the
 * platter angle carries a small correction: whatever lies under the needle is
 * the moment that sounds.
 */
export const GROOVE_OUTER = 0.955;
export const GROOVE_INNER = 0.44;
export const LABEL_RADIUS = 0.345;
export const ARM_PIVOT = { x: 1.06, y: -0.94 } as const;
export const ARM_LENGTH = 1.31;
/** Rotation of the arm on its rest, just outside the rim. An arm at 0 hangs straight down. */
export const ARM_REST_DEGREES = -2;

const FULL_TURN = 2 * Math.PI;
const DEGREES = 360 / FULL_TURN;
/** Speeds records were really cut at, fastest first. */
const SPEEDS = [78, 45, 100 / 3, 50 / 3, 25 / 3];
/** More turns than this and the grooves are thinner than a pixel. */
const MAX_TURNS = 170;

export interface RecordCut {
  seconds: number;
  rpm: number;
  secondsPerTurn: number;
  turns: number;
}

/** Picks the fastest speed at which the whole song still fits on one side. */
export function planCut(seconds: number): RecordCut {
  const rpm = SPEEDS.find((speed) => (seconds * speed) / 60 <= MAX_TURNS) ?? SPEEDS[SPEEDS.length - 1];
  return { seconds, rpm, secondsPerTurn: 60 / rpm, turns: Math.max(1, (seconds * rpm) / 60) };
}

/** Distance between two neighbouring turns. */
export function groovePitch(cut: RecordCut): number {
  return (GROOVE_OUTER - GROOVE_INNER) / cut.turns;
}

export function radiusAt(cut: RecordCut, seconds: number): number {
  return GROOVE_OUTER - (seconds / cut.secondsPerTurn) * groovePitch(cut);
}

/** Moment cut at a distance from the spindle, for dropping the needle there. */
export function secondsAtRadius(cut: RecordCut, radius: number): number {
  const turns = (GROOVE_OUTER - radius) / groovePitch(cut);
  return Math.min(cut.seconds, Math.max(0, turns * cut.secondsPerTurn));
}

/** Direction of the arm from its pivot, in radians, when the needle is `radius` away from the spindle. */
function armDirection(radius: number): number {
  const reach = Math.hypot(ARM_PIVOT.x, ARM_PIVOT.y);
  const swing = Math.acos((reach ** 2 + ARM_LENGTH ** 2 - radius ** 2) / (2 * reach * ARM_LENGTH));
  return Math.atan2(-ARM_PIVOT.y, -ARM_PIVOT.x) - swing;
}

export function needlePoint(radius: number): { x: number; y: number } {
  const direction = armDirection(radius);
  return { x: ARM_PIVOT.x + ARM_LENGTH * Math.cos(direction), y: ARM_PIVOT.y + ARM_LENGTH * Math.sin(direction) };
}

/** Rotation of the arm, in degrees clockwise from hanging straight down. */
export function armDegrees(radius: number): number {
  return armDirection(radius) * DEGREES - 90;
}

function needleAngle(radius: number): number {
  const { x, y } = needlePoint(radius);
  return Math.atan2(y, x);
}

/** Angle on the record at rest where the groove begins: right under the needle. */
export const GROOVE_START_ANGLE = needleAngle(GROOVE_OUTER);

/** Rotation of the platter, in degrees clockwise, that puts `seconds` under the needle. */
export function platterDegrees(cut: RecordCut, seconds: number): number {
  const drift = needleAngle(radiusAt(cut, seconds)) - GROOVE_START_ANGLE;
  return drift * DEGREES + (360 * seconds) / cut.secondsPerTurn;
}

/** Share of a turn, 0..1, between the start of the groove and a point of the record at rest. */
export function turnPhase(x: number, y: number): number {
  const turns = (GROOVE_START_ANGLE - Math.atan2(y, x)) / FULL_TURN;
  return turns - Math.floor(turns);
}

/** Moment cut at a point of the record at rest. Outside the song when negative or past its end. */
export function secondsAtPoint(cut: RecordCut, x: number, y: number): number {
  const phase = turnPhase(x, y);
  const turn = Math.round((GROOVE_OUTER - Math.hypot(x, y)) / groovePitch(cut) - phase);
  return (turn + phase) * cut.secondsPerTurn;
}
