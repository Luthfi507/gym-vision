import { describe, expect, it } from 'vitest';
import { EXERCISES } from '@/data/exercises';
import { interpolateProceduralPose } from '@/lib/animation/proceduralRenderer';

describe('proceduralRenderer interpolation', () => {
  it('interpolates all 18 exercises cleanly without NaN across the full cycle', () => {
    expect(EXERCISES).toHaveLength(18);

    const sampleTimes = [0, 0.25, 0.5, 0.75, 0.999];
    for (const exercise of EXERCISES) {
      for (const t of sampleTimes) {
        const pose = interpolateProceduralPose(exercise.proceduralAnimation, t);
        expect(pose.phaseLabel.length).toBeGreaterThan(0);
        expect(pose.contractionLevel).toBeGreaterThanOrEqual(0);
        expect(pose.contractionLevel).toBeLessThanOrEqual(1);

        for (const pt of Object.values(pose.joints)) {
          expect(Number.isFinite(pt.x)).toBe(true);
          expect(Number.isFinite(pt.y)).toBe(true);
          expect(pt.x).toBeGreaterThanOrEqual(0);
          expect(pt.x).toBeLessThanOrEqual(1);
          expect(pt.y).toBeGreaterThanOrEqual(0);
          expect(pt.y).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});
