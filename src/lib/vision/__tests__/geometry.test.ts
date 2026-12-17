import { describe, expect, it } from 'vitest';
import {
  calculateAngle,
  calculateVerticalAngle,
  PoseSmoother,
} from '@/lib/vision/geometry';
import { Landmark } from '@/types/pose';

const pt = (x: number, y: number): Landmark => ({ x, y, z: 0, visibility: 1 });

describe('geometry utilities', () => {
  it('calculates exact right, straight, and acute angles', () => {
    expect(calculateAngle(pt(0, 1), pt(0, 0), pt(1, 0))).toBeCloseTo(90, 2);
    expect(calculateAngle(pt(-1, 0), pt(0, 0), pt(1, 0))).toBeCloseTo(180, 2);
    expect(calculateAngle(pt(0, 1), pt(0, 0), pt(1, 1))).toBeCloseTo(45, 2);
  });

  it('calculates vertical tilt angle accurately', () => {
    // Hip at (0.5, 0.8), shoulder directly above at (0.5, 0.4) -> 0 degrees
    expect(calculateVerticalAngle(pt(0.5, 0.8), pt(0.5, 0.4))).toBeCloseTo(0, 2);
    // Horizontal torso -> 90 degrees
    expect(calculateVerticalAngle(pt(0.5, 0.5), pt(0.2, 0.5))).toBeCloseTo(90, 2);
    // 45 deg lean forward
    expect(calculateVerticalAngle(pt(0.5, 0.8), pt(0.2, 0.5))).toBeCloseTo(45, 2);
  });

  it('smooths jitter via EMA in PoseSmoother', () => {
    const smoother = new PoseSmoother(0.5);
    const first = smoother.smooth([pt(0.0, 0.0)]);
    expect(first[0].x).toBeCloseTo(0.0, 4);

    const second = smoother.smooth([pt(1.0, 0.0)]);
    expect(second[0].x).toBeCloseTo(0.5, 4);

    const third = smoother.smooth([pt(1.0, 0.0)]);
    expect(third[0].x).toBeCloseTo(0.75, 4);
  });
});
