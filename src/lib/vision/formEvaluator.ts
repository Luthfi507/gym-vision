import {
  FormIssue,
  FrameEvaluation,
  Landmark,
  MovementPhase,
  POSE_LANDMARKS as L,
} from '@/types/pose';
import { EXERCISE_MAP } from '@/data/exercises';
import { CameraView } from '@/types/exercise';
import {
  calculateAngle,
  calculateVerticalAngle,
  pickDominantSide,
  PoseSmoother,
} from './geometry';
import {
  EXERCISE_EVALUATOR_MAP,
  ExerciseFrameAngles,
  RepConfig,
  SideLandmarkIndices,
} from './exercises';

interface RepFormContext {
  hasFormError: boolean;
  formScore: number;
  primaryErrorReason?: string;
}

interface RepUpdateResult {
  completed: boolean;
  rejected: boolean;
  rejectedReason?: string;
}

const MIN_VALID_REP_SCORE = 75;
const MIN_LANDMARK_VISIBILITY = 0.45;
const SIDE_SWITCH_VISIBILITY_MARGIN = 0.5;
const LEFT_SIDE_VISIBILITY_INDICES = [
  L.LEFT_SHOULDER,
  L.LEFT_ELBOW,
  L.LEFT_HIP,
  L.LEFT_KNEE,
];
const RIGHT_SIDE_VISIBILITY_INDICES = [
  L.RIGHT_SHOULDER,
  L.RIGHT_ELBOW,
  L.RIGHT_HIP,
  L.RIGHT_KNEE,
];

const LANDMARK_LABELS: Record<number, string> = {
  [L.NOSE]: 'Kepala',
  [L.LEFT_SHOULDER]: 'Bahu Kiri',
  [L.RIGHT_SHOULDER]: 'Bahu Kanan',
  [L.LEFT_ELBOW]: 'Siku Kiri',
  [L.RIGHT_ELBOW]: 'Siku Kanan',
  [L.LEFT_WRIST]: 'Pergelangan Kiri',
  [L.RIGHT_WRIST]: 'Pergelangan Kanan',
  [L.LEFT_HIP]: 'Pinggul Kiri',
  [L.RIGHT_HIP]: 'Pinggul Kanan',
  [L.LEFT_KNEE]: 'Lutut Kiri',
  [L.RIGHT_KNEE]: 'Lutut Kanan',
  [L.LEFT_ANKLE]: 'Pergelangan Kaki Kiri',
  [L.RIGHT_ANKLE]: 'Pergelangan Kaki Kanan',
};

function getCameraDirectionCue(view: CameraView): {
  directionPhrase: string;
  shortCue: string;
} {
  if (view === 'side') {
    return {
      directionPhrase: 'Posisikan tubuh dari samping kamera',
      shortCue: 'Posisikan tubuh dari samping kamera',
    };
  }
  if (view === 'front') {
    return {
      directionPhrase: 'Hadap lurus ke kamera dari depan',
      shortCue: 'Hadap lurus ke kamera dari depan',
    };
  }
  return {
    directionPhrase: 'Posisikan tubuh menghadap depan atau samping kamera',
    shortCue: 'Hadap depan atau samping kamera',
  };
}

function formatMissingJointNames(indices: number[]): string {
  const names = Array.from(
    new Set(indices.map((i) => LANDMARK_LABELS[i] ?? `Sendi #${i}`))
  );
  return names.join(', ');
}

/**
 * Stateful biomechanical evaluator for a single workout monitoring session.
 * Handles smoothing, visibility validation, angle extraction, strict form-gated
 * rep counting with hysteresis, isometric hold timing, and exercise-specific scoring
 * via per-exercise configurations in `src/lib/vision/exercises/`.
 */
export class FormEvaluator {
  private exerciseId: string;
  private smoother: PoseSmoother;
  private repCount = 0;
  private invalidRepCount = 0;
  private phase: MovementPhase = 'idle';
  private reachedPeak = false;
  private repHadError = false;
  private repMinScore = 100;
  private repErrorReason: string | null = null;
  private holdSeconds = 0;
  private lastTimestampMs: number | null = null;
  private dominantSide: 'left' | 'right' | null = null;
  private hasWarnedUnsupported = false;

  constructor(exerciseId: string, smoothingAlpha = 0.45) {
    this.exerciseId = exerciseId;
    this.smoother = new PoseSmoother(smoothingAlpha);
  }

  getDominantSide(): 'left' | 'right' | null {
    return this.dominantSide;
  }

  reset(): void {
    this.smoother.reset();
    this.repCount = 0;
    this.invalidRepCount = 0;
    this.phase = 'idle';
    this.reachedPeak = false;
    this.repHadError = false;
    this.repMinScore = 100;
    this.repErrorReason = null;
    this.holdSeconds = 0;
    this.lastTimestampMs = null;
    this.dominantSide = null;
    this.hasWarnedUnsupported = false;
  }

  private resolveDominantSide(lm: Landmark[]): 'left' | 'right' {
    if (this.dominantSide === null) {
      this.dominantSide = pickDominantSide(
        lm,
        LEFT_SIDE_VISIBILITY_INDICES,
        RIGHT_SIDE_VISIBILITY_INDICES
      );
      return this.dominantSide;
    }

    // Lock the active body side while a repetition is in progress
    if (this.phase !== 'idle') {
      return this.dominantSide;
    }

    const leftVis = LEFT_SIDE_VISIBILITY_INDICES.reduce(
      (sum, idx) => sum + (lm[idx]?.visibility ?? 0.5),
      0
    );
    const rightVis = RIGHT_SIDE_VISIBILITY_INDICES.reduce(
      (sum, idx) => sum + (lm[idx]?.visibility ?? 0.5),
      0
    );

    if (
      this.dominantSide === 'left' &&
      rightVis - leftVis >= SIDE_SWITCH_VISIBILITY_MARGIN
    ) {
      this.dominantSide = 'right';
    } else if (
      this.dominantSide === 'right' &&
      leftVis - rightVis >= SIDE_SWITCH_VISIBILITY_MARGIN
    ) {
      this.dominantSide = 'left';
    }

    return this.dominantSide;
  }

  private resetCurrentRepTracking(): void {
    this.phase = 'idle';
    this.reachedPeak = false;
    this.repHadError = false;
    this.repMinScore = 100;
    this.repErrorReason = null;
  }

  private getMissingLandmarks(
    lm: Landmark[],
    indices: number[],
    minVisibility = MIN_LANDMARK_VISIBILITY
  ): number[] {
    return indices.filter((i) => {
      const point = lm[i];
      return !point || (point.visibility ?? 1) < minVisibility;
    });
  }

  evaluate(rawLandmarks: Landmark[], timestampMs?: number): FrameEvaluation {
    const exerciseConfig = EXERCISE_EVALUATOR_MAP[this.exerciseId];
    const exerciseMeta = EXERCISE_MAP[this.exerciseId];
    const cameraView: CameraView =
      exerciseConfig?.cameraView ?? exerciseMeta?.cameraView ?? 'side';
    const { directionPhrase, shortCue } = getCameraDirectionCue(cameraView);

    if (!rawLandmarks || rawLandmarks.length < 29) {
      const partsHint = exerciseMeta?.cameraGuidance.visibleParts
        ? ` agar ${exerciseMeta.cameraGuidance.visibleParts.toLowerCase()} terlihat penuh`
        : ' agar seluruh tubuh terlihat penuh';
      const distHint = exerciseMeta?.cameraGuidance.distance
        ? ` (${exerciseMeta.cameraGuidance.distance})`
        : '';

      return {
        repCount: this.repCount,
        invalidRepCount: this.invalidRepCount,
        phase: this.phase,
        formScore: 0,
        angles: {},
        issues: [
          {
            id: 'no-pose',
            jointIndices: [],
            severity: 'warning',
            message: `Tubuh belum terdeteksi. ${directionPhrase}${distHint}${partsHint}.`,
            cue: shortCue,
          },
        ],
      };
    }

    const dtSeconds =
      timestampMs !== undefined && this.lastTimestampMs !== null
        ? Math.max(0, Math.min(0.25, (timestampMs - this.lastTimestampMs) / 1000))
        : 1 / 30;
    if (timestampMs !== undefined) {
      this.lastTimestampMs = timestampMs;
    }

    const lm = this.smoother.smooth(rawLandmarks, dtSeconds);
    const side = this.resolveDominantSide(lm);

    const idx: SideLandmarkIndices =
      side === 'left'
        ? {
            shoulder: L.LEFT_SHOULDER,
            elbow: L.LEFT_ELBOW,
            wrist: L.LEFT_WRIST,
            hip: L.LEFT_HIP,
            knee: L.LEFT_KNEE,
            ankle: L.LEFT_ANKLE,
          }
        : {
            shoulder: L.RIGHT_SHOULDER,
            elbow: L.RIGHT_ELBOW,
            wrist: L.RIGHT_WRIST,
            hip: L.RIGHT_HIP,
            knee: L.RIGHT_KNEE,
            ankle: L.RIGHT_ANKLE,
          };

    const requiredIndices = exerciseConfig
      ? exerciseConfig.getRequiredLandmarks(idx)
      : [idx.shoulder, idx.elbow, idx.hip, idx.knee];

    const missingIndices = this.getMissingLandmarks(lm, requiredIndices);
    if (missingIndices.length > 0) {
      const missingText = formatMissingJointNames(missingIndices);
      return {
        repCount: this.repCount,
        invalidRepCount: this.invalidRepCount,
        phase: this.phase,
        formScore: 0,
        angles: {},
        issues: [
          {
            id: 'low-visibility',
            jointIndices: missingIndices,
            severity: 'warning',
            message: `Sendi belum terlihat jelas: ${missingText}. ${directionPhrase} agar semua sendi utama masuk frame.`,
            cue: `${shortCue}, ${missingText} belum terlihat`,
          },
        ],
      };
    }

    const frameAngles: ExerciseFrameAngles = {
      elbowAngle: calculateAngle(lm[idx.shoulder], lm[idx.elbow], lm[idx.wrist]),
      leftElbowAngle: calculateAngle(
        lm[L.LEFT_SHOULDER],
        lm[L.LEFT_ELBOW],
        lm[L.LEFT_WRIST]
      ),
      rightElbowAngle: calculateAngle(
        lm[L.RIGHT_SHOULDER],
        lm[L.RIGHT_ELBOW],
        lm[L.RIGHT_WRIST]
      ),
      shoulderAngle: calculateAngle(lm[idx.hip], lm[idx.shoulder], lm[idx.elbow]),
      leftShoulderAngle: calculateAngle(
        lm[L.LEFT_HIP],
        lm[L.LEFT_SHOULDER],
        lm[L.LEFT_ELBOW]
      ),
      rightShoulderAngle: calculateAngle(
        lm[L.RIGHT_HIP],
        lm[L.RIGHT_SHOULDER],
        lm[L.RIGHT_ELBOW]
      ),
      hipAngle: calculateAngle(lm[idx.shoulder], lm[idx.hip], lm[idx.knee]),
      bodyLineAngle: calculateAngle(lm[idx.shoulder], lm[idx.hip], lm[idx.ankle]),
      kneeAngle: calculateAngle(lm[idx.hip], lm[idx.knee], lm[idx.ankle]),
      torsoLean: calculateVerticalAngle(lm[idx.hip], lm[idx.shoulder]),
    };

    const issues: FormIssue[] = [];
    let score = 100;

    const penalize = (issue: FormIssue, deduction: number) => {
      issues.push(issue);
      score = Math.max(0, score - deduction);
    };

    if (!exerciseConfig) {
      if (process.env.NODE_ENV !== 'production' && !this.hasWarnedUnsupported) {
        this.hasWarnedUnsupported = true;
        console.warn(
          `[GymVision] Unsupported exerciseId "${this.exerciseId}" in FormEvaluator.evaluate().`
        );
      }
      penalize(
        {
          id: 'unsupported-exercise',
          jointIndices: [],
          severity: 'error',
          message: `Latihan "${this.exerciseId}" belum didukung oleh evaluator form.`,
          cue: 'Latihan ini belum didukung untuk evaluasi otomatis',
        },
        100
      );

      return {
        repCount: this.repCount,
        invalidRepCount: this.invalidRepCount,
        phase: this.phase,
        formScore: score,
        angles: {
          Siku: Math.round(frameAngles.elbowAngle),
          Lutut: Math.round(frameAngles.kneeAngle),
        },
        issues,
        repCompletedThisFrame: false,
        repRejectedThisFrame: false,
        repRejectedReason: undefined,
      };
    }

    const result = exerciseConfig.evaluateFrame({
      lm,
      idx,
      phase: this.phase,
      angles: frameAngles,
      minLandmarkVisibility: MIN_LANDMARK_VISIBILITY,
      penalize,
    });

    if (result.isHoldingGoodForm !== undefined) {
      if (result.isHoldingGoodForm) {
        this.holdSeconds += dtSeconds;
      }
      return {
        repCount: Math.floor(this.holdSeconds),
        invalidRepCount: this.invalidRepCount,
        phase: result.isHoldingGoodForm ? 'bottom' : 'idle',
        formScore: score,
        angles: result.angles,
        issues,
        isHoldingGoodForm: result.isHoldingGoodForm,
        holdSeconds: Number(this.holdSeconds.toFixed(1)),
        repCompletedThisFrame: false,
        repRejectedThisFrame: false,
      };
    }

    const primaryError = issues.find((i) => i.severity === 'error');
    const repResult: RepUpdateResult =
      exerciseConfig.repConfig && result.repMetric !== undefined
        ? this.updateRepState(result.repMetric, exerciseConfig.repConfig, {
            hasFormError: Boolean(primaryError),
            formScore: score,
            primaryErrorReason: primaryError?.message ?? issues[0]?.message,
          })
        : { completed: false, rejected: false };

    return {
      repCount: this.repCount,
      invalidRepCount: this.invalidRepCount,
      phase: this.phase,
      formScore: score,
      angles: result.angles,
      issues,
      repCompletedThisFrame: repResult.completed,
      repRejectedThisFrame: repResult.rejected,
      repRejectedReason: repResult.rejectedReason,
    };
  }

  private recordActiveRepForm(form: RepFormContext): void {
    this.repMinScore = Math.min(this.repMinScore, form.formScore);
    if (form.hasFormError) {
      this.repHadError = true;
      if (!this.repErrorReason && form.primaryErrorReason) {
        this.repErrorReason = form.primaryErrorReason;
      }
    }
  }

  private finalizeRepAttempt(): RepUpdateResult {
    const isGoodFormRep = !this.repHadError && this.repMinScore >= MIN_VALID_REP_SCORE;
    const rejectedReason =
      this.repErrorReason ?? 'Form belum sesuai standar selama gerakan berlangsung.';

    this.resetCurrentRepTracking();

    if (isGoodFormRep) {
      this.repCount += 1;
      return { completed: true, rejected: false };
    }

    this.invalidRepCount += 1;
    return {
      completed: false,
      rejected: true,
      rejectedReason,
    };
  }

  private updateRepState(
    metric: number,
    cfg: RepConfig,
    form: RepFormContext
  ): RepUpdateResult {
    if (cfg.direction === 'down-then-up') {
      if (this.phase === 'idle' && metric < cfg.startThreshold) {
        this.phase = 'eccentric';
        this.reachedPeak = false;
        this.repHadError = false;
        this.repMinScore = 100;
        this.repErrorReason = null;
      }

      if (this.phase !== 'idle') {
        this.recordActiveRepForm(form);
      }

      if ((this.phase === 'eccentric' || this.phase === 'bottom') && metric <= cfg.peakThreshold) {
        this.phase = 'bottom';
        this.reachedPeak = true;
      }

      if (this.phase === 'bottom' && metric > cfg.peakThreshold + 8) {
        this.phase = 'concentric';
      }

      if (this.phase === 'eccentric' && !this.reachedPeak && metric >= cfg.resetThreshold) {
        // Partial movement aborted before reaching required depth/peak
        this.resetCurrentRepTracking();
        return { completed: false, rejected: false };
      }

      if (
        (this.phase === 'concentric' || this.phase === 'bottom') &&
        this.reachedPeak &&
        metric >= cfg.resetThreshold
      ) {
        return this.finalizeRepAttempt();
      }
    } else {
      // up-then-down (e.g. OHP, Lateral Raise, Front Raise)
      if (this.phase === 'idle' && metric > cfg.startThreshold) {
        this.phase = 'concentric';
        this.reachedPeak = false;
        this.repHadError = false;
        this.repMinScore = 100;
        this.repErrorReason = null;
      }

      if (this.phase !== 'idle') {
        this.recordActiveRepForm(form);
      }

      if (
        (this.phase === 'concentric' || this.phase === 'bottom') &&
        metric >= cfg.peakThreshold
      ) {
        this.phase = 'bottom';
        this.reachedPeak = true;
      }

      if (this.phase === 'bottom' && metric < cfg.peakThreshold - 8) {
        this.phase = 'eccentric';
      }

      if (this.phase === 'concentric' && !this.reachedPeak && metric <= cfg.resetThreshold) {
        // Partial movement aborted before reaching required peak
        this.resetCurrentRepTracking();
        return { completed: false, rejected: false };
      }

      if (
        (this.phase === 'eccentric' || this.phase === 'bottom') &&
        this.reachedPeak &&
        metric <= cfg.resetThreshold
      ) {
        return this.finalizeRepAttempt();
      }
    }

    return { completed: false, rejected: false };
  }
}
