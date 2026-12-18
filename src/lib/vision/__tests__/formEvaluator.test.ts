import { describe, expect, it, vi } from 'vitest';
import { FormEvaluator } from '@/lib/vision/formEvaluator';
import { Landmark, POSE_LANDMARKS as L } from '@/types/pose';

function blankPose(visibility = 1): Landmark[] {
  return Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility }));
}

function makePose(
  overrides: Partial<Record<number, [number, number] | [number, number, number]>>,
  visibility = 1
): Landmark[] {
  const pose = blankPose(visibility);
  for (const [k, coords] of Object.entries(overrides)) {
    if (coords) {
      pose[Number(k)] = {
        x: coords[0],
        y: coords[1],
        z: coords[2] ?? 0,
        visibility,
      };
    }
  }
  return pose;
}

describe('FormEvaluator', () => {
  it('counts a full good Squat rep and rejects a bad-form Squat rep', () => {
    const evaluator = new FormEvaluator('squat', 1.0);

    // Standing upright (knee ~180 deg, torso ~0 deg)
    const standing = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.25],
      [L.LEFT_HIP]: [0.5, 0.55],
      [L.LEFT_KNEE]: [0.5, 0.75],
      [L.LEFT_ANKLE]: [0.5, 0.95],
    });
    // Bottom squat good form (knee ~85 deg, torso ~27 deg lean)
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
    expect(r3.repRejectedThisFrame).toBe(false);

    // Bad Squat: excessive forward lean (> 46 deg) at bottom
    const badLeanBottom = makePose({
      [L.LEFT_SHOULDER]: [0.22, 0.55],
      [L.LEFT_HIP]: [0.55, 0.65],
      [L.LEFT_KNEE]: [0.36, 0.67],
      [L.LEFT_ANKLE]: [0.45, 0.92],
    });
    const rBad = evaluator.evaluate(badLeanBottom);
    expect(rBad.issues.some((i) => i.id === 'squat-forward-lean')).toBe(true);
    expect(rBad.formScore).toBeLessThan(80);

    // Returning to standing after bad-form bottom must NOT count as a valid rep
    const rAfterBad = evaluator.evaluate(standing);
    expect(rAfterBad.repCount).toBe(1);
    expect(rAfterBad.invalidRepCount).toBe(1);
    expect(rAfterBad.repCompletedThisFrame).toBe(false);
    expect(rAfterBad.repRejectedThisFrame).toBe(true);
    expect(rAfterBad.repRejectedReason).toBeTruthy();
  });

  it('aborts partial Squat reps without counting and resets phase to idle', () => {
    const evaluator = new FormEvaluator('squat', 1.0);

    const standing = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.25],
      [L.LEFT_HIP]: [0.5, 0.55],
      [L.LEFT_KNEE]: [0.5, 0.75],
      [L.LEFT_ANKLE]: [0.5, 0.95],
    });
    // Half squat (knee ~135 deg, not deep enough for <= 98 deg peak)
    const halfSquat = makePose({
      [L.LEFT_SHOULDER]: [0.46, 0.3],
      [L.LEFT_HIP]: [0.53, 0.58],
      [L.LEFT_KNEE]: [0.44, 0.74],
      [L.LEFT_ANKLE]: [0.5, 0.94],
    });

    evaluator.evaluate(standing);
    const mid = evaluator.evaluate(halfSquat);
    expect(mid.phase).toBe('eccentric');

    const backUp = evaluator.evaluate(standing);
    expect(backUp.repCount).toBe(0);
    expect(backUp.phase).toBe('idle');
  });

  it('counts good Bicep Curl and rejects reps with elbow swing', () => {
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

    // Swinging elbow far forward (large shoulder angle) while curling
    const elbowSwing = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.3],
      [L.LEFT_ELBOW]: [0.32, 0.4],
      [L.LEFT_WRIST]: [0.38, 0.25],
      [L.LEFT_HIP]: [0.5, 0.6],
    });
    const bad = evaluator.evaluate(elbowSwing);
    expect(bad.issues.some((i) => i.id === 'curl-elbow-swing')).toBe(true);

    const finishBad = evaluator.evaluate(armDown);
    expect(finishBad.repCount).toBe(1);
    expect(finishBad.invalidRepCount).toBe(1);
    expect(finishBad.repRejectedThisFrame).toBe(true);
  });

  it('counts good Push-Up, rejects hip sagging, and rejects standing arm bends', () => {
    const evaluator = new FormEvaluator('push-up', 1.0);

    const plankTop = makePose({
      [L.LEFT_SHOULDER]: [0.3, 0.55],
      [L.LEFT_ELBOW]: [0.3, 0.7],
      [L.LEFT_WRIST]: [0.3, 0.85],
      [L.LEFT_HIP]: [0.58, 0.68],
      [L.LEFT_ANKLE]: [0.86, 0.81],
    });
    const plankBottomGood = makePose({
      [L.LEFT_SHOULDER]: [0.3, 0.72],
      [L.LEFT_ELBOW]: [0.44, 0.72],
      [L.LEFT_WRIST]: [0.44, 0.86],
      [L.LEFT_HIP]: [0.58, 0.77],
      [L.LEFT_ANKLE]: [0.86, 0.82],
    });

    evaluator.evaluate(plankTop);
    evaluator.evaluate(plankBottomGood);
    const goodRep = evaluator.evaluate(plankTop);
    expect(goodRep.repCount).toBe(1);

    // Saggy hip push-up must be flagged and NOT counted
    const saggyBottom = makePose({
      [L.LEFT_SHOULDER]: [0.3, 0.68],
      [L.LEFT_ELBOW]: [0.44, 0.68],
      [L.LEFT_WRIST]: [0.44, 0.84],
      [L.LEFT_HIP]: [0.55, 0.85],
      [L.LEFT_ANKLE]: [0.85, 0.8],
    });
    const resSag = evaluator.evaluate(saggyBottom);
    expect(resSag.issues.some((i) => i.id === 'pushup-hip-sag')).toBe(true);
    const afterSag = evaluator.evaluate(plankTop);
    expect(afterSag.repCount).toBe(1);
    expect(afterSag.repRejectedThisFrame).toBe(true);

    // Standing upright and bending elbow must NOT count as Push-Up
    const standingStraight = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.25],
      [L.LEFT_ELBOW]: [0.5, 0.43],
      [L.LEFT_WRIST]: [0.5, 0.61],
      [L.LEFT_HIP]: [0.5, 0.55],
      [L.LEFT_ANKLE]: [0.5, 0.92],
    });
    const standingBent = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.25],
      [L.LEFT_ELBOW]: [0.5, 0.43],
      [L.LEFT_WRIST]: [0.35, 0.43],
      [L.LEFT_HIP]: [0.5, 0.55],
      [L.LEFT_ANKLE]: [0.5, 0.92],
    });
    evaluator.evaluate(standingStraight);
    const standBentRes = evaluator.evaluate(standingBent);
    expect(standBentRes.issues.some((i) => i.id === 'pushup-posture')).toBe(true);
    const standBackRes = evaluator.evaluate(standingStraight);
    expect(standBackRes.repCount).toBe(1);
    expect(standBackRes.repRejectedThisFrame).toBe(true);
  });

  it('accumulates Forearm Plank holdSeconds only when horizontal and straight', () => {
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
    expect(t2.holdSeconds ?? 0).toBeGreaterThan(t1.holdSeconds ?? 0);

    // Standing upright should NOT accumulate plank holdSeconds
    const standing = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.25],
      [L.LEFT_ELBOW]: [0.5, 0.42],
      [L.LEFT_WRIST]: [0.4, 0.42],
      [L.LEFT_HIP]: [0.5, 0.55],
      [L.LEFT_ANKLE]: [0.5, 0.92],
    });
    const t3 = evaluator.evaluate(standing, 1400);
    expect(t3.isHoldingGoodForm).toBe(false);
    expect(t3.holdSeconds).toBe(t2.holdSeconds);
  });

  it('counts good Chest Fly despite front-camera 2D foreshortening and rejects bent-elbow press', () => {
    const evaluator = new FormEvaluator('chest-fly', 1.0);

    // Arms open wide (~160 deg elbow)
    const armsOpen = makePose({
      [L.LEFT_SHOULDER]: [0.4, 0.35, 0],
      [L.RIGHT_SHOULDER]: [0.6, 0.35, 0],
      [L.LEFT_ELBOW]: [0.24, 0.37, 0],
      [L.RIGHT_ELBOW]: [0.76, 0.37, 0],
      [L.LEFT_WRIST]: [0.1, 0.36, -0.05],
      [L.RIGHT_WRIST]: [0.9, 0.36, -0.05],
    });
    // Hands brought together in front of chest (moving forward along -z)
    const armsClosed = makePose({
      [L.LEFT_SHOULDER]: [0.4, 0.35, 0],
      [L.RIGHT_SHOULDER]: [0.6, 0.35, 0],
      [L.LEFT_ELBOW]: [0.38, 0.37, -0.18],
      [L.RIGHT_ELBOW]: [0.62, 0.37, -0.18],
      [L.LEFT_WRIST]: [0.47, 0.36, -0.34],
      [L.RIGHT_WRIST]: [0.53, 0.36, -0.34],
    });

    evaluator.evaluate(armsOpen);
    const closedRes = evaluator.evaluate(armsClosed);
    expect(closedRes.issues.some((i) => i.id === 'fly-elbow-bend')).toBe(false);
    const doneRes = evaluator.evaluate(armsOpen);
    expect(doneRes.repCount).toBe(1);

    // Turning fly into a press: elbows sharply bent (< 120 deg) during mid-arc (normalizedOpen ~108)
    const bentOpen = makePose({
      [L.LEFT_SHOULDER]: [0.4, 0.35, 0],
      [L.RIGHT_SHOULDER]: [0.6, 0.35, 0],
      [L.LEFT_ELBOW]: [0.24, 0.42, 0],
      [L.RIGHT_ELBOW]: [0.76, 0.42, 0],
      [L.LEFT_WRIST]: [0.32, 0.25, 0],
      [L.RIGHT_WRIST]: [0.68, 0.25, 0],
    });
    const badRes = evaluator.evaluate(bentOpen);
    expect(badRes.issues.some((i) => i.id === 'fly-elbow-bend')).toBe(true);
    evaluator.evaluate(armsClosed);
    const afterBad = evaluator.evaluate(armsOpen);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);

    // Hands dropped too low (near waist/hips, not in front of chest) must be rejected
    const handsLowClosed = makePose({
      [L.LEFT_SHOULDER]: [0.4, 0.35, 0],
      [L.RIGHT_SHOULDER]: [0.6, 0.35, 0],
      [L.LEFT_HIP]: [0.42, 0.65, 0],
      [L.RIGHT_HIP]: [0.58, 0.65, 0],
      [L.LEFT_ELBOW]: [0.35, 0.5, -0.05],
      [L.RIGHT_ELBOW]: [0.65, 0.5, -0.05],
      [L.LEFT_WRIST]: [0.47, 0.63, -0.1],
      [L.RIGHT_WRIST]: [0.53, 0.63, -0.1],
    });
    const lowRes = evaluator.evaluate(handsLowClosed);
    expect(lowRes.issues.some((i) => i.id === 'fly-hands-too-low')).toBe(true);
    const afterLow = evaluator.evaluate(armsOpen);
    expect(afterLow.repCount).toBe(1);
    expect(afterLow.repRejectedThisFrame).toBe(true);
  });

  it('reports exact missing joints and cameraView guidance on low-visibility and no-pose', () => {
    const squatEval = new FormEvaluator('squat', 1.0);

    // no-pose for side-view exercise should mention 'samping'
    const noPoseSquat = squatEval.evaluate([]);
    expect(noPoseSquat.issues[0]?.id).toBe('no-pose');
    expect(noPoseSquat.issues[0]?.message.toLowerCase()).toContain('samping');

    // no-pose for front-view exercise should mention 'depan'
    const latRaiseEval = new FormEvaluator('lateral-raise', 1.0);
    const noPoseFront = latRaiseEval.evaluate([]);
    expect(noPoseFront.issues[0]?.id).toBe('no-pose');
    expect(noPoseFront.issues[0]?.message.toLowerCase()).toContain('depan');

    // low-visibility with legs cut off at bottom of frame should name the missing knee & ankle specifically
    const partialPose = makePose({
      [L.LEFT_SHOULDER]: [0.43, 0.42],
      [L.LEFT_HIP]: [0.55, 0.65],
      [L.LEFT_KNEE]: [0.36, 0.67],
      [L.LEFT_ANKLE]: [0.45, 0.92],
    });
    partialPose[L.LEFT_KNEE].visibility = 0.1;
    partialPose[L.LEFT_ANKLE].visibility = 0.1;
    partialPose[L.RIGHT_KNEE].visibility = 0.1;
    partialPose[L.RIGHT_ANKLE].visibility = 0.1;

    const res = squatEval.evaluate(partialPose);
    const lowVis = res.issues.find((i) => i.id === 'low-visibility');
    expect(lowVis).toBeDefined();
    expect(lowVis?.jointIndices).toEqual([L.LEFT_KNEE, L.LEFT_ANKLE]);
    expect(lowVis?.message).toContain('Lutut Kiri');
    expect(lowVis?.message).toContain('Pergelangan Kaki Kiri');
    expect(lowVis?.message.toLowerCase()).toContain('samping');
    expect(res.repCount).toBe(0);
  });

  it('locks dominant side during an active rep and applies hysteresis margin when idle', () => {
    const evaluator = new FormEvaluator('squat', 1.0);

    const setSideVis = (pose: Landmark[], leftVis: number, rightVis: number) => {
      for (const idx of [L.LEFT_SHOULDER, L.LEFT_ELBOW, L.LEFT_HIP, L.LEFT_KNEE, L.LEFT_ANKLE]) {
        pose[idx].visibility = leftVis;
      }
      for (const idx of [L.RIGHT_SHOULDER, L.RIGHT_ELBOW, L.RIGHT_HIP, L.RIGHT_KNEE, L.RIGHT_ANKLE]) {
        pose[idx].visibility = rightVis;
      }
      return pose;
    };

    const standingLeft = setSideVis(
      makePose({
        [L.LEFT_SHOULDER]: [0.5, 0.25],
        [L.LEFT_HIP]: [0.5, 0.55],
        [L.LEFT_KNEE]: [0.5, 0.75],
        [L.LEFT_ANKLE]: [0.5, 0.95],
      }),
      0.95,
      0.7
    );
    evaluator.evaluate(standingLeft, 1000);
    expect(evaluator.getDominantSide()).toBe('left');

    // Enter active rep ('eccentric') on left side
    const eccentricLeft = setSideVis(
      makePose({
        [L.LEFT_SHOULDER]: [0.46, 0.34],
        [L.LEFT_HIP]: [0.53, 0.6],
        [L.LEFT_KNEE]: [0.42, 0.69],
        [L.LEFT_ANKLE]: [0.48, 0.93],
      }),
      0.95,
      0.7
    );
    const eccRes = evaluator.evaluate(eccentricLeft, 1050);
    expect(eccRes.phase).toBe('eccentric');
    expect(evaluator.getDominantSide()).toBe('left');

    // Mid-rep (bottom squat): even if right side suddenly has much higher visibility,
    // dominant side must remain locked to 'left' until rep returns to idle.
    const bottomRightHigher = setSideVis(
      makePose({
        [L.LEFT_SHOULDER]: [0.43, 0.42],
        [L.LEFT_HIP]: [0.55, 0.65],
        [L.LEFT_KNEE]: [0.36, 0.67],
        [L.LEFT_ANKLE]: [0.45, 0.92],
      }),
      0.65,
      0.99
    );
    const midRes = evaluator.evaluate(bottomRightHigher, 1100);
    expect(midRes.phase).toBe('bottom');
    expect(evaluator.getDominantSide()).toBe('left');

    // Complete rep back to idle with minor fluctuation (rightVis - leftVis = 0.2 < 0.5 margin)
    const idleMinorFluctuation = setSideVis(
      makePose({
        [L.LEFT_SHOULDER]: [0.5, 0.25],
        [L.LEFT_HIP]: [0.5, 0.55],
        [L.LEFT_KNEE]: [0.5, 0.75],
        [L.LEFT_ANKLE]: [0.5, 0.95],
      }),
      0.85,
      0.9
    );
    const doneRes = evaluator.evaluate(idleMinorFluctuation, 1200);
    expect(doneRes.repCount).toBe(1);
    expect(doneRes.phase).toBe('idle');
    expect(evaluator.getDominantSide()).toBe('left');

    // Still idle with small margin (0.2 total) -> must stay 'left'
    evaluator.evaluate(idleMinorFluctuation, 1300);
    expect(evaluator.getDominantSide()).toBe('left');

    // Now in idle with clear margin (rightVis - leftVis = 4*(0.95 - 0.6) = 1.4 >= 0.5) -> switches to 'right'
    const idleStrongRight = setSideVis(
      makePose({
        [L.RIGHT_SHOULDER]: [0.5, 0.25],
        [L.RIGHT_HIP]: [0.5, 0.55],
        [L.RIGHT_KNEE]: [0.5, 0.75],
        [L.RIGHT_ANKLE]: [0.5, 0.95],
      }),
      0.6,
      0.95
    );
    evaluator.evaluate(idleStrongRight, 1400);
    expect(evaluator.getDominantSide()).toBe('right');
  });

  it('returns unsupported-exercise issue (score 0) and warns in dev for unknown exercise IDs', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const evaluator = new FormEvaluator('unknown-exercise-xyz', 1.0);
    const pose = makePose({
      [L.LEFT_SHOULDER]: [0.5, 0.25],
      [L.LEFT_ELBOW]: [0.5, 0.45],
      [L.LEFT_WRIST]: [0.5, 0.65],
      [L.LEFT_HIP]: [0.5, 0.55],
      [L.LEFT_KNEE]: [0.5, 0.75],
      [L.LEFT_ANKLE]: [0.5, 0.95],
    });

    const res = evaluator.evaluate(pose, 1000);
    expect(res.formScore).toBe(0);
    expect(res.issues.some((i) => i.id === 'unsupported-exercise')).toBe(true);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    warnSpy.mockRestore();
  });
});
