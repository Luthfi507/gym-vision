import { describe, expect, it } from 'vitest';
import { FormEvaluator } from '@/lib/vision/formEvaluator';
import { Landmark, POSE_LANDMARKS as L } from '@/types/pose';

function blankPose(): Landmark[] {
  return Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
}

function makePose(overrides: Partial<Record<number, [number, number]>>): Landmark[] {
  const pose = blankPose();
  for (const [k, coords] of Object.entries(overrides)) {
    if (coords) {
      pose[Number(k)] = { x: coords[0], y: coords[1], z: 0, visibility: 1 };
    }
  }
  return pose;
}

describe('FormEvaluator', () => {
  it('counts a full Squat rep and flags excessive forward torso lean', () => {
    const evaluator = new FormEvaluator('squat', 1.0);

    // Standing upright (knee ~178 deg, torso ~0 deg)
    const standing = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.25],
      [L.LEFT_HIP]: [0.5, 0.55],
      [L.LEFT_KNEE]: [0.5, 0.75],
      [L.LEFT_ANKLE]: [0.5, 0.95],
    });
    // Bottom squat good form (knee ~85 deg, torso ~25 deg lean)
    const bottomGood = makePose({
      [L.LEFT_SHOULDER]: [0.43, 0.42],
      [L.LEFT_HIP]: [0.55, 0.65],
      [L.LEFT_KNEE]: [0.36, 0.67],
      [L.LEFT_ANKLE]: [0.45, 0.92],
    });

    const r1 = evaluator.evaluate(standing);
    expect(r1.repCount).toBe(0);

    const r2 = evaluator.evaluate(bottomGood);
    expect(r2.phase).toBe('bottom');
    expect(r2.formScore).toBeGreaterThanOrEqual(85);

    const r3 = evaluator.evaluate(standing);
    expect(r3.repCount).toBe(1);
    expect(r3.repCompletedThisFrame).toBe(true);

    // Excessive forward lean (> 46 deg)
    const badLean = makePose({
      [L.LEFT_SHOULDER]: [0.22, 0.55],
      [L.LEFT_HIP]: [0.55, 0.65],
      [L.LEFT_KNEE]: [0.4, 0.72],
      [L.LEFT_ANKLE]: [0.48, 0.92],
    });
    const rBad = evaluator.evaluate(badLean);
    expect(rBad.issues.some((i) => i.id === 'squat-forward-lean')).toBe(true);
    expect(rBad.formScore).toBeLessThan(80);
  });

  it('detects elbow swing during Bicep Curl and counts reps', () => {
    const evaluator = new FormEvaluator('bicep-curl', 1.0);

    const armDown = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.3],
      [L.LEFT_ELBOW]: [0.5, 0.48],
      [L.LEFT_WRIST]: [0.5, 0.66],
      [L.LEFT_HIP]: [0.5, 0.6],
    });
    const armCurled = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.3],
      [L.LEFT_ELBOW]: [0.5, 0.48],
      [L.LEFT_WRIST]: [0.44, 0.34],
      [L.LEFT_HIP]: [0.5, 0.6],
    });

    evaluator.evaluate(armDown);
    const peak = evaluator.evaluate(armCurled);
    expect(peak.phase).toBe('bottom');
    const done = evaluator.evaluate(armDown);
    expect(done.repCount).toBe(1);

    // Swinging elbow far forward (large shoulder angle)
    const elbowSwing = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.3],
      [L.LEFT_ELBOW]: [0.32, 0.4],
      [L.LEFT_WRIST]: [0.35, 0.25],
      [L.LEFT_HIP]: [0.5, 0.6],
    });
    const bad = evaluator.evaluate(elbowSwing);
    expect(bad.issues.some((i) => i.id === 'curl-elbow-swing')).toBe(true);
  });

  it('detects hip sagging during Push-Up', () => {
    const evaluator = new FormEvaluator('push-up', 1.0);
    const saggyPushup = makePose({
      [L.LEFT_SHOULDER]: [0.3, 0.55],
      [L.LEFT_ELBOW]: [0.3, 0.7],
      [L.LEFT_WRIST]: [0.3, 0.85],
      [L.LEFT_HIP]: [0.55, 0.82],
      [L.LEFT_ANKLE]: [0.85, 0.8],
    });
    const res = evaluator.evaluate(saggyPushup);
    expect(res.issues.some((i) => i.id === 'pushup-hip-sag')).toBe(true);
  });

  it('accumulates holdSeconds only when Forearm Plank body line is straight', () => {
    const evaluator = new FormEvaluator('forearm-plank', 1.0);
    const straightPlank = makePose({
      [L.LEFT_SHOULDER]: [0.3, 0.65],
      [L.LEFT_ELBOW]: [0.3, 0.82],
      [L.LEFT_WRIST]: [0.2, 0.82],
      [L.LEFT_HIP]: [0.58, 0.72],
      [L.LEFT_ANKLE]: [0.86, 0.8],
    });

    const t1 = evaluator.evaluate(straightPlank, 1000);
    const t2 = evaluator.evaluate(straightPlank, 1200);
    expect(t1.isHoldingGoodForm).toBe(true);
    expect((t2.holdSeconds ?? 0)).toBeGreaterThan(t1.holdSeconds ?? 0);
  });
});
