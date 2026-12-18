import { CameraView } from '@/types/exercise';
import { FormIssue, Landmark, MovementPhase } from '@/types/pose';

export interface RepConfig {
  /** Whether the movement goes from high angle -> low angle -> high angle (e.g. squat, push-up, bicep curl) */
  direction: 'down-then-up' | 'up-then-down';
  /** Threshold to enter eccentric / working phase */
  startThreshold: number;
  /** Threshold to reach peak / bottom position */
  peakThreshold: number;
  /** Threshold to return and complete 1 rep */
  resetThreshold: number;
}

export interface SideLandmarkIndices {
  shoulder: number;
  elbow: number;
  wrist: number;
  hip: number;
  knee: number;
  ankle: number;
}

export interface ExerciseFrameAngles {
  elbowAngle: number;
  leftElbowAngle: number;
  rightElbowAngle: number;
  shoulderAngle: number;
  leftShoulderAngle: number;
  rightShoulderAngle: number;
  hipAngle: number;
  bodyLineAngle: number;
  kneeAngle: number;
  torsoLean: number;
}

export interface ExerciseEvalContext {
  lm: Landmark[];
  idx: SideLandmarkIndices;
  phase: MovementPhase;
  angles: ExerciseFrameAngles;
  minLandmarkVisibility: number;
  penalize: (issue: FormIssue, deduction: number) => void;
}

export interface ExerciseFrameResult {
  angles: Record<string, number>;
  /** Scalar metric tracked by `updateRepState` using `repConfig`. */
  repMetric?: number;
  /** For isometric exercises (e.g. forearm-plank), true when form qualifies for hold timing. */
  isHoldingGoodForm?: boolean;
}

export interface ExerciseEvaluatorConfig {
  id: string;
  cameraView: CameraView;
  repConfig?: RepConfig;
  getRequiredLandmarks: (idx: SideLandmarkIndices) => number[];
  evaluateFrame: (ctx: ExerciseEvalContext) => ExerciseFrameResult;
}
