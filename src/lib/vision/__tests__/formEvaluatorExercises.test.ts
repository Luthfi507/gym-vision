import { describe, expect, it } from 'vitest';
import { FormEvaluator } from '@/lib/vision/formEvaluator';
import { POSE_LANDMARKS as L } from '@/types/pose';
import {
  buildBilateralPose,
  buildSidePose,
  evaluateSequence,
  pointFromUp,
} from './poseBuilder';

describe('FormEvaluator — behavioral tests for remaining 13 exercises', () => {
  it('dumbbell-bench-press: counts good rep and rejects poor wrist stacking / upright posture', () => {
    const evaluator = new FormEvaluator('dumbbell-bench-press', 1.0);

    // Lying flat on bench (torsoLean = 90 deg), arm straight up
    const topGood = buildSidePose({
      hip: [0.65, 0.65],
      torsoLeanDeg: -90,
      upperArmDegFromUp: 0,
      forearmDegFromUp: 0,
    });
    // Lowered to ~90 deg elbow with wrist stacked vertically above elbow
    const bottomGood = buildSidePose({
      hip: [0.65, 0.65],
      torsoLeanDeg: -90,
      upperArmDegFromUp: 90,
      forearmDegFromUp: 0,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      topGood,
      bottomGood,
      topGood,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);
    expect(finishGood.repRejectedThisFrame).toBe(false);

    // Bad rep 1: wrist drifts far horizontally from elbow (|wrist.x - elbow.x| > 0.16)
    const shoulder = pointFromUp([0.65, 0.65], 0.28, -90);
    const elbow = pointFromUp(shoulder, 0.16, 95);
    const badWristDrift = buildSidePose({
      hip: [0.65, 0.65],
      torsoLeanDeg: -90,
      upperArmDegFromUp: 95,
      overrides: {
        // Horizontal drift of 0.19 (> 0.16 error threshold) while elbow angle <= 95 deg
        [L.LEFT_WRIST]: [elbow[0] - 0.19, elbow[1] - 0.1],
      },
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [badWristDrift, topGood],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'bench-wrist-stack')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();

    // Bad rep 2: standing upright instead of lying on bench
    const uprightStart = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: 180,
      elbowAngleDeg: 175,
    });
    const uprightBent = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: 180,
      elbowAngleDeg: 85,
    });
    const [, uprightPeak, uprightDone] = evaluateSequence(
      evaluator,
      [uprightStart, uprightBent, uprightStart],
      3000
    );
    expect(uprightPeak.issues.some((i) => i.id === 'bench-posture')).toBe(true);
    expect(uprightDone.repCount).toBe(1);
    expect(uprightDone.invalidRepCount).toBe(2);
    expect(uprightDone.repRejectedThisFrame).toBe(true);
    expect(uprightDone.repRejectedReason).toBeTruthy();
  });

  it('bent-over-row: counts good hinged row and rejects overly upright torso', () => {
    const evaluator = new FormEvaluator('bent-over-row', 1.0);

    // Hinged forward 45 deg (within 25..72 deg ideal range)
    const armExtended = buildSidePose({
      torsoLeanDeg: -45,
      upperArmDegFromUp: 180,
      elbowAngleDeg: 175,
    });
    const armPulled = buildSidePose({
      torsoLeanDeg: -45,
      upperArmDegFromUp: 135,
      elbowAngleDeg: 82,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      armExtended,
      armPulled,
      armExtended,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: torso too upright (< 25 deg)
    const uprightPull = buildSidePose({
      torsoLeanDeg: -10,
      upperArmDegFromUp: 140,
      elbowAngleDeg: 80,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [uprightPull, armExtended],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'row-too-upright')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('pull-up: counts symmetric full pull-up and rejects asymmetric pull', () => {
    const evaluator = new FormEvaluator('pull-up', 1.0);

    // Dead hang: hands high above shoulders, elbows ~170 deg
    const deadHang = buildBilateralPose({
      leftArmAbductionDeg: 165,
      rightArmAbductionDeg: 165,
      leftElbowAngleDeg: 170,
      rightElbowAngleDeg: 170,
    });
    // Top of pull-up: elbows pulled down (abduction 70 deg), forearms vertical to bar -> elbow ~70 deg
    const chinOverBar = buildBilateralPose({
      leftArmAbductionDeg: 70,
      rightArmAbductionDeg: 70,
      leftForearmDegFromUp: 0,
      rightForearmDegFromUp: 0,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      deadHang,
      chinOverBar,
      deadHang,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: severe left-right asymmetry (left elbow ~60 deg, right elbow ~98 deg -> diff 38 > 28)
    const asymmetricPull = buildBilateralPose({
      leftArmAbductionDeg: 60,
      rightArmAbductionDeg: 98,
      leftForearmDegFromUp: 0,
      rightForearmDegFromUp: 0,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [asymmetricPull, deadHang],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'pullup-asymmetry')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('face-pull: counts upright high-elbow pull and rejects dropped elbows', () => {
    const evaluator = new FormEvaluator('face-pull', 1.0);

    // Upright torso, elbow at shoulder height
    const extended = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -90,
      forearmDegFromUp: -90,
    });
    const pulled = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -88,
      elbowAngleDeg: 80,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      extended,
      pulled,
      extended,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: elbow dropped far below shoulder (elbow.y - shoulder.y > 0.14)
    const droppedElbowPull = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -168,
      elbowAngleDeg: 80,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [droppedElbowPull, extended],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'facepull-elbow-low')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('overhead-press: counts strict press and rejects excessive back lean', () => {
    const evaluator = new FormEvaluator('overhead-press', 1.0);

    // Rack position: elbows ~85 deg, wrists above shoulders
    const rack = buildBilateralPose({
      torsoLeanDeg: 0,
      leftArmAbductionDeg: 85,
      rightArmAbductionDeg: 85,
      leftForearmDegFromUp: 0,
      rightForearmDegFromUp: 0,
    });
    // Overhead lockout: elbows ~172 deg
    const lockout = buildBilateralPose({
      torsoLeanDeg: 0,
      leftArmAbductionDeg: 165,
      rightArmAbductionDeg: 165,
      leftElbowAngleDeg: 172,
      rightElbowAngleDeg: 172,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      rack,
      lockout,
      rack,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: excessive torso lean (> 20 deg) during overhead press
    const leaningLockout = buildBilateralPose({
      torsoLeanDeg: 28,
      leftArmAbductionDeg: 165,
      rightArmAbductionDeg: 165,
      leftElbowAngleDeg: 172,
      rightElbowAngleDeg: 172,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [leaningLockout, rack],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'ohp-back-lean')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('lateral-raise: counts shoulder-height raise and rejects raising arms too high', () => {
    const evaluator = new FormEvaluator('lateral-raise', 1.0);

    const armsDown = buildBilateralPose({
      torsoLeanDeg: 0,
      leftArmAbductionDeg: 15,
      rightArmAbductionDeg: 15,
    });
    const armsShoulderLevel = buildBilateralPose({
      torsoLeanDeg: 0,
      leftArmAbductionDeg: 90,
      rightArmAbductionDeg: 90,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      armsDown,
      armsShoulderLevel,
      armsDown,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: arms raised above 112 deg
    const armsTooHigh = buildBilateralPose({
      torsoLeanDeg: 0,
      leftArmAbductionDeg: 125,
      rightArmAbductionDeg: 125,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [armsTooHigh, armsDown],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'latraise-too-high')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('front-raise: counts straight-arm front raise and rejects sharply bent elbow', () => {
    const evaluator = new FormEvaluator('front-raise', 1.0);

    const armDown = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -165,
      elbowAngleDeg: 170,
    });
    const armRaised = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -90,
      elbowAngleDeg: 165,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      armDown,
      armRaised,
      armDown,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: elbow bent sharply (< 125 deg) while raising
    const bentElbowRaise = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -90,
      elbowAngleDeg: 95,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [bentElbowRaise, armDown],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'frontraise-elbow-bend')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('hammer-curl: counts strict curl and rejects elbow swing', () => {
    const evaluator = new FormEvaluator('hammer-curl', 1.0);

    const armDown = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: 180,
      elbowAngleDeg: 175,
    });
    const armCurled = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: 180,
      elbowAngleDeg: 45,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      armDown,
      armCurled,
      armDown,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: elbow swings forward (shoulderAngle = 50 > 34 deg)
    const swingCurl = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -130,
      elbowAngleDeg: 45,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [swingCurl, armDown],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'curl-elbow-swing')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('overhead-tricep-extension: counts locked-overhead extension and rejects dropped upper arm', () => {
    const evaluator = new FormEvaluator('overhead-tricep-extension', 1.0);

    // Upper arm pointing overhead beside ear (shoulderAngle = 170 >= 135 deg)
    const extendedUp = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -10,
      elbowAngleDeg: 170,
    });
    const flexedBehindHead = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -10,
      elbowAngleDeg: 70,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      extendedUp,
      flexedBehindHead,
      extendedUp,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: upper arm drops forward (shoulderAngle = 110 < 135 deg)
    const armDropped = buildSidePose({
      torsoLeanDeg: 0,
      upperArmDegFromUp: -70,
      elbowAngleDeg: 70,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [armDropped, extendedUp],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'tricep-arm-drop')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('romanian-deadlift: counts hip-hinge RDL and rejects squat-like knee bend', () => {
    const evaluator = new FormEvaluator('romanian-deadlift', 1.0);

    const standing = buildSidePose({
      torsoLeanDeg: 0,
      thighDegFromUp: 180,
      kneeAngleDeg: 172,
    });
    // Hip hinge: torso ~75 deg forward, soft knee ~160 deg (>= 138 deg), hipAngle ~100 deg (<= 110)
    const hingeGood = buildSidePose({
      torsoLeanDeg: -75,
      thighDegFromUp: 175,
      kneeAngleDeg: 160,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      standing,
      hingeGood,
      standing,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: bending knees too deeply (< 138 deg) like a squat
    const squatKneeRdl = buildSidePose({
      torsoLeanDeg: -75,
      thighDegFromUp: 175,
      kneeAngleDeg: 110,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [squatKneeRdl, standing],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'rdl-knee-bend')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('forward-lunge: counts upright lunge and rejects excessive forward torso lean', () => {
    const evaluator = new FormEvaluator('forward-lunge', 1.0);

    const makeLungePose = (torsoLeanDeg: number, frontKneeDeg: number) => {
      const hip: [number, number] = [0.5, 0.55];
      const rightKnee = pointFromUp(hip, 0.2, 180);
      const rightAnkle = pointFromUp(rightKnee, 0.2, 180);
      return buildSidePose({
        hip,
        torsoLeanDeg,
        thighDegFromUp: frontKneeDeg < 130 ? -120 : 180,
        kneeAngleDeg: frontKneeDeg,
        overrides: {
          [L.RIGHT_HIP]: hip,
          [L.RIGHT_KNEE]: rightKnee,
          [L.RIGHT_ANKLE]: rightAnkle,
        },
      });
    };

    const standing = makeLungePose(0, 175);
    const lungeBottomGood = makeLungePose(-8, 90);

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      standing,
      lungeBottomGood,
      standing,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: torso leaning > 24 deg forward at bottom of lunge
    const lungeBadLean = makeLungePose(-35, 90);
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [lungeBadLean, standing],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'lunge-lean')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('lying-leg-raise: counts straight-leg raise and rejects bent knees', () => {
    const evaluator = new FormEvaluator('lying-leg-raise', 1.0);

    // Lying flat supine on mat (torsoLean = 90 deg)
    const legsDown = buildSidePose({
      hip: [0.5, 0.78],
      torsoLeanDeg: -90,
      thighDegFromUp: 90,
      kneeAngleDeg: 175,
    });
    const legsUpGood = buildSidePose({
      hip: [0.5, 0.78],
      torsoLeanDeg: -90,
      thighDegFromUp: 0,
      kneeAngleDeg: 175,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      legsDown,
      legsUpGood,
      legsDown,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: knees bent (< 140 deg) while tucking legs high enough to reach peak bodyLineAngle (<= 105 deg)
    const bentKneeRaise = buildSidePose({
      hip: [0.5, 0.78],
      torsoLeanDeg: -90,
      thighDegFromUp: -35,
      kneeAngleDeg: 115,
      kneeBendSign: -1,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [bentKneeRaise, legsDown],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'legraise-knee-bend')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });

  it('crunch: counts full crunch reaching peak hipAngle and rejects upright posture', () => {
    const evaluator = new FormEvaluator('crunch', 1.0);

    // Supine with knees bent (feet on mat): hipAngle = 132 deg (>= 126 resetThreshold)
    const lyingStart = buildSidePose({
      hip: [0.55, 0.78],
      torsoLeanDeg: -90,
      thighDegFromUp: 42,
      kneeAngleDeg: 85,
      kneeBendSign: -1,
    });
    // Crunched up ~42 deg off mat: torsoLean = 48 deg (>= 25), hipAngle = 90 deg (<= 92 peak)
    const crunchPeak = buildSidePose({
      hip: [0.55, 0.78],
      torsoLeanDeg: -48,
      thighDegFromUp: 42,
      kneeAngleDeg: 85,
      kneeBendSign: -1,
    });

    const [, peakGood, finishGood] = evaluateSequence(evaluator, [
      lyingStart,
      crunchPeak,
      lyingStart,
    ]);
    expect(peakGood.phase).toBe('bottom');
    expect(peakGood.issues).toHaveLength(0);
    expect(finishGood.repCount).toBe(1);
    expect(finishGood.repCompletedThisFrame).toBe(true);

    // Bad rep: sitting/curling upright (torsoLean = 15 < 25 deg -> crunch-posture)
    const uprightSitup = buildSidePose({
      hip: [0.55, 0.78],
      torsoLeanDeg: -15,
      thighDegFromUp: 42,
      kneeAngleDeg: 85,
      kneeBendSign: -1,
    });
    const [badPeak, afterBad] = evaluateSequence(
      evaluator,
      [uprightSitup, lyingStart],
      2000
    );
    expect(badPeak.issues.some((i) => i.id === 'crunch-posture')).toBe(true);
    expect(afterBad.repCount).toBe(1);
    expect(afterBad.invalidRepCount).toBe(1);
    expect(afterBad.repRejectedThisFrame).toBe(true);
    expect(afterBad.repRejectedReason).toBeTruthy();
  });
});
