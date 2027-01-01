// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  armDegrees,
  ARM_REST_DEGREES,
  GROOVE_INNER,
  GROOVE_OUTER,
  needlePoint,
  planCut,
  platterDegrees,
  radiusAt,
  secondsAtPoint,
  secondsAtRadius,
} from './recordGeometry';

/** Point of the record at rest that is under the needle once the platter has turned. */
function underTheNeedle(seconds: number, length: number): number {
  const cut = planCut(length);
  const { x, y } = needlePoint(radiusAt(cut, seconds));
  const back = (-platterDegrees(cut, seconds) * Math.PI) / 180;
  return secondsAtPoint(cut, x * Math.cos(back) - y * Math.sin(back), x * Math.sin(back) + y * Math.cos(back));
}

describe('the record', () => {
  it.each([3, 42, 207, 310, 600, 1020])('keeps the moment that sounds under the needle in a %i s song', (length) => {
    for (let share = 0.01; share < 1; share += 0.07) expect(underTheNeedle(share * length, length)).toBeCloseTo(share * length, 6);
  });

  it('cuts short songs faster, and long ones without thinning the groove below a pixel', () => {
    expect(planCut(42).rpm).toBe(78);
    expect(planCut(200).rpm).toBe(45);
    expect(planCut(270).rpm).toBeCloseTo(33.33, 2);
    expect(planCut(600).rpm).toBeCloseTo(16.67, 2);
    for (const seconds of [1, 100, 250, 400, 800, 1200]) expect(planCut(seconds).turns).toBeLessThanOrEqual(170);
  });

  it('runs from the rim to the label and swings the arm with it', () => {
    const cut = planCut(180);
    expect(radiusAt(cut, 0)).toBe(GROOVE_OUTER);
    expect(radiusAt(cut, 180)).toBeCloseTo(GROOVE_INNER, 9);
    expect(ARM_REST_DEGREES).toBeLessThan(armDegrees(GROOVE_OUTER));
    expect(armDegrees(GROOVE_OUTER)).toBeLessThan(armDegrees(GROOVE_INNER));
  });

  it('drops the needle where the visitor points, and never outside the song', () => {
    const cut = planCut(180);
    expect(secondsAtRadius(cut, radiusAt(cut, 61))).toBeCloseTo(61, 9);
    expect(secondsAtRadius(cut, 1.2)).toBe(0);
    expect(secondsAtRadius(cut, 0.1)).toBe(180);
  });
});
