import { describe, expect, it } from 'vitest';
import {
  calculateAngle,
  calculateAngle3D,
  calculateVerticalAngle,
  PoseSmoother,
} from '@/lib/vision/geometry';
import { Landmark } from '@/types/pose';

const pt = (x: number, y: number, z = 0): Landmark => ({ x, y, z, visibility: 1 });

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

  it('calculates 3D angles accurately even under 2D foreshortening', () => {
    // Arm pointing straight forward toward camera (-z): in 2D it looks folded (~0 deg),
    // but in 3D it is straight (~180 deg).
    const shoulder = pt(0.4, 0.3, 0);
    const elbow = pt(0.42, 0.3, -0.2);
    const wrist = pt(0.44, 0.3, -0.4);
    expect(calculateAngle3D(shoulder, elbow, wrist)).toBeCloseTo(180, 1);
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

  it('produces frame-rate-independent smoothing at 30 fps vs 60 fps', () => {
    const smoother30 = new PoseSmoother(0.45);
    const smoother60 = new PoseSmoother(0.45);

    smoother30.smooth([pt(0.0, 0.0)], 1 / 30);
    smoother60.smooth([pt(0.0, 0.0)], 1 / 60);

    // Advance 1/30s in a single 30fps step vs two 60fps steps
    const after30 = smoother30.smooth([pt(1.0, 0.0)], 1 / 30);
    smoother60.smooth([pt(1.0, 0.0)], 1 / 60);
    const after60 = smoother60.smooth([pt(1.0, 0.0)], 1 / 60);

    expect(after60[0].x).toBeCloseTo(after30[0].x, 5);
  });
});
