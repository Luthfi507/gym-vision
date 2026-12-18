import { FormEvaluator } from '@/lib/vision/formEvaluator';
import { FrameEvaluation, Landmark, POSE_LANDMARKS as L } from '@/types/pose';

export type Point2D = [number, number];
export type Point3D = [number, number, number];
export type PoseOverrides = Partial<Record<number, Point2D | Point3D>>;

const DEG_TO_RAD = Math.PI / 180;

export function blankPose(visibility = 1): Landmark[] {
  return Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility }));
}

export function makePose(overrides: PoseOverrides, visibility = 1): Landmark[] {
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

/**
 * Computes a point at `distance` from `origin` along `angleDegFromUp`:
 *   0 deg   = straight up    (0, -1)
 *  +90 deg  = right          (+1, 0)
 *  -90 deg  = left           (-1, 0)
 *  180 deg  = straight down  (0, +1)
 */
export function pointFromUp(
  origin: Point2D,
  distance: number,
  angleDegFromUp: number
): Point2D {
  const rad = angleDegFromUp * DEG_TO_RAD;
  return [origin[0] + Math.sin(rad) * distance, origin[1] - Math.cos(rad) * distance];
}

/**
 * Places point C at `distance` from vertex B so that the interior angle A-B-C
 * equals `interiorAngleDeg`. `bendSign` (+1 or -1) picks which side of ray B->A to rotate toward.
 */
export function pointAtInteriorAngle(
  a: Point2D,
  b: Point2D,
  distance: number,
  interiorAngleDeg: number,
  bendSign: 1 | -1 = 1
): Point2D {
  const baseAngle = Math.atan2(a[1] - b[1], a[0] - b[0]);
  const targetAngle = baseAngle + bendSign * interiorAngleDeg * DEG_TO_RAD;
  return [b[0] + Math.cos(targetAngle) * distance, b[1] + Math.sin(targetAngle) * distance];
}

export interface SidePoseOptions {
  /** Hip anchor in normalized coordinates. Default: [0.5, 0.55] */
  hip?: Point2D;
  /** Torso angle from vertical up (0 = upright, -45 = leaning left 45°, -90 = horizontal head-left). */
  torsoLeanDeg?: number;
  /** Upper-arm direction from vertical up (e.g. 180 = hanging down, -90 = forward-left, 0 = overhead). */
  upperArmDegFromUp?: number;
  /** Forearm direction from vertical up (overrides elbowAngleDeg if provided). */
  forearmDegFromUp?: number;
  /** Interior elbow angle in degrees (used when forearmDegFromUp is omitted). */
  elbowAngleDeg?: number;
  /** Bend direction for elbowAngleDeg (+1 or -1). Default: 1 */
  elbowBendSign?: 1 | -1;
  /** Thigh direction from vertical up (default 180 = straight down). */
  thighDegFromUp?: number;
  /** Shin direction from vertical up (overrides kneeAngleDeg if provided). */
  shinDegFromUp?: number;
  /** Interior knee angle in degrees (used when shinDegFromUp is omitted). */
  kneeAngleDeg?: number;
  /** Bend direction for kneeAngleDeg (+1 or -1). Default: 1 */
  kneeBendSign?: 1 | -1;
  /** Optional raw landmark overrides applied last. */
  overrides?: PoseOverrides;
  visibility?: number;
}

/**
 * Builds a side-view synthetic pose (populating LEFT_* landmarks, which are selected
 * as dominant when all visibilities are equal).
 */
export function buildSidePose(opts: SidePoseOptions = {}): Landmark[] {
  const hip: Point2D = opts.hip ?? [0.5, 0.55];
  const torsoLen = 0.28;
  const upperArmLen = 0.16;
  const forearmLen = 0.15;
  const thighLen = 0.2;
  const shinLen = 0.2;

  const shoulder = pointFromUp(hip, torsoLen, opts.torsoLeanDeg ?? 0);
  const elbow = pointFromUp(shoulder, upperArmLen, opts.upperArmDegFromUp ?? 180);
  const wrist =
    opts.forearmDegFromUp !== undefined
      ? pointFromUp(elbow, forearmLen, opts.forearmDegFromUp)
      : pointAtInteriorAngle(
          shoulder,
          elbow,
          forearmLen,
          opts.elbowAngleDeg ?? 175,
          opts.elbowBendSign ?? 1
        );

  const knee = pointFromUp(hip, thighLen, opts.thighDegFromUp ?? 180);
  const ankle =
    opts.shinDegFromUp !== undefined
      ? pointFromUp(knee, shinLen, opts.shinDegFromUp)
      : pointAtInteriorAngle(
          hip,
          knee,
          shinLen,
          opts.kneeAngleDeg ?? 175,
          opts.kneeBendSign ?? 1
        );

  return makePose(
    {
      [L.LEFT_SHOULDER]: shoulder,
      [L.LEFT_ELBOW]: elbow,
      [L.LEFT_WRIST]: wrist,
      [L.LEFT_HIP]: hip,
      [L.LEFT_KNEE]: knee,
      [L.LEFT_ANKLE]: ankle,
      ...opts.overrides,
    },
    opts.visibility ?? 1
  );
}

export interface BilateralPoseOptions {
  /** Mid-hip anchor. Default: [0.5, 0.58] */
  midHip?: Point2D;
  /** Torso lean from vertical up in degrees (0 = upright). */
  torsoLeanDeg?: number;
  /** Left upper-arm abduction from straight down (0 = at side, 90 = horizontal left, 180 = overhead). */
  leftArmAbductionDeg?: number;
  /** Right upper-arm abduction from straight down (0 = at side, 90 = horizontal right, 180 = overhead). */
  rightArmAbductionDeg?: number;
  /** Left interior elbow angle in degrees (default 175). */
  leftElbowAngleDeg?: number;
  /** Right interior elbow angle in degrees (default 175). */
  rightElbowAngleDeg?: number;
  /** Left forearm direction from vertical up (overrides leftElbowAngleDeg). */
  leftForearmDegFromUp?: number;
  /** Right forearm direction from vertical up (overrides rightElbowAngleDeg). */
  rightForearmDegFromUp?: number;
  /** Bend sign for left elbow (+1 bends upward/inward, -1 bends downward). Default: 1 */
  leftElbowBendSign?: 1 | -1;
  /** Bend sign for right elbow (-1 bends upward/inward, +1 bends downward). Default: -1 */
  rightElbowBendSign?: 1 | -1;
  overrides?: PoseOverrides;
  visibility?: number;
}

/**
 * Builds a bilateral front-view synthetic pose for exercises evaluated on both arms
 * (e.g. pull-up, overhead-press, lateral-raise, chest-fly).
 */
export function buildBilateralPose(opts: BilateralPoseOptions = {}): Landmark[] {
  const midHip: Point2D = opts.midHip ?? [0.5, 0.58];
  const halfShoulder = 0.09;
  const halfHip = 0.07;
  const torsoLen = 0.26;
  const upperArmLen = 0.15;
  const forearmLen = 0.14;

  const leftHip: Point2D = [midHip[0] - halfHip, midHip[1]];
  const rightHip: Point2D = [midHip[0] + halfHip, midHip[1]];

  const midShoulder = pointFromUp(midHip, torsoLen, opts.torsoLeanDeg ?? 0);
  const leftShoulder: Point2D = [midShoulder[0] - halfShoulder, midShoulder[1]];
  const rightShoulder: Point2D = [midShoulder[0] + halfShoulder, midShoulder[1]];

  const leftAbduct = opts.leftArmAbductionDeg ?? 15;
  const rightAbduct = opts.rightArmAbductionDeg ?? 15;

  // Left arm abducts toward -x (angle from up = -(180 - abduction))
  const leftUpperDegFromUp = -(180 - leftAbduct);
  // Right arm abducts toward +x (angle from up = +(180 - abduction))
  const rightUpperDegFromUp = 180 - rightAbduct;

  const leftElbow = pointFromUp(leftShoulder, upperArmLen, leftUpperDegFromUp);
  const rightElbow = pointFromUp(rightShoulder, upperArmLen, rightUpperDegFromUp);

  const leftWrist =
    opts.leftForearmDegFromUp !== undefined
      ? pointFromUp(leftElbow, forearmLen, opts.leftForearmDegFromUp)
      : pointAtInteriorAngle(
          leftShoulder,
          leftElbow,
          forearmLen,
          opts.leftElbowAngleDeg ?? 175,
          opts.leftElbowBendSign ?? 1
        );

  const rightWrist =
    opts.rightForearmDegFromUp !== undefined
      ? pointFromUp(rightElbow, forearmLen, opts.rightForearmDegFromUp)
      : pointAtInteriorAngle(
          rightShoulder,
          rightElbow,
          forearmLen,
          opts.rightElbowAngleDeg ?? 175,
          opts.rightElbowBendSign ?? -1
        );

  return makePose(
    {
      [L.LEFT_SHOULDER]: leftShoulder,
      [L.RIGHT_SHOULDER]: rightShoulder,
      [L.LEFT_ELBOW]: leftElbow,
      [L.RIGHT_ELBOW]: rightElbow,
      [L.LEFT_WRIST]: leftWrist,
      [L.RIGHT_WRIST]: rightWrist,
      [L.LEFT_HIP]: leftHip,
      [L.RIGHT_HIP]: rightHip,
      ...opts.overrides,
    },
    opts.visibility ?? 1
  );
}

/**
 * Runs a sequence of frames through a FormEvaluator with deterministic timestamps
 * and returns every frame evaluation.
 */
export function evaluateSequence(
  evaluator: FormEvaluator,
  frames: Landmark[][],
  startTimeMs = 1000,
  stepMs = 50
): FrameEvaluation[] {
  return frames.map((pose, i) => evaluator.evaluate(pose, startTimeMs + i * stepMs));
}
