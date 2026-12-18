import { describe, expect, it } from 'vitest';
import { EXERCISES } from '@/data/exercises';
import {
  sampleProceduralPose3D,
  segmentMetrics3D,
} from '@/lib/animation/procedural3D';

describe('procedural3D projection', () => {
  it('projects all 18 exercises into valid 3D world coordinates with separated L/R depth', () => {
    for (const exercise of EXERCISES) {
      for (const t of [0, 0.25, 0.5, 0.75, 0.999]) {
        const pose = sampleProceduralPose3D(exercise.proceduralAnimation, t);

        for (const pt of Object.values(pose.joints)) {
          expect(Number.isFinite(pt.x)).toBe(true);
          expect(Number.isFinite(pt.y)).toBe(true);
          expect(Number.isFinite(pt.z)).toBe(true);
          expect(pt.y).toBeGreaterThanOrEqual(0);
        }

        if (exercise.proceduralAnimation.viewBox === 'side') {
          expect(pose.joints.shoulderL.z).toBeGreaterThan(0);
          expect(pose.joints.shoulderR.z).toBeLessThan(0);
        }
      }
    }
  });

  it('computes accurate 3D segment midpoint, length, and unit direction', () => {
    const m = segmentMetrics3D({ x: 0, y: 0, z: 0 }, { x: 0, y: 2, z: 0 });
    expect(m.mid).toEqual([0, 1, 0]);
    expect(m.length).toBeCloseTo(2, 5);
    expect(m.dir).toEqual([0, 1, 0]);
  });
});
