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
  calculateAngle3D,
  calculateVerticalAngle,
  distance2D,
  pickDominantSide,
  PoseSmoother,
} from './geometry';

interface RepConfig {
  /** Whether the movement goes from high angle -> low angle -> high angle (e.g. squat, push-up, bicep curl) */
  direction: 'down-then-up' | 'up-then-down';
  /** Threshold to enter eccentric / working phase */
  startThreshold: number;
  /** Threshold to reach peak / bottom position */
  peakThreshold: number;
  /** Threshold to return and complete 1 rep */
  resetThreshold: number;
}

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
 * rep counting with hysteresis, isometric hold timing, and exercise-specific scoring.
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
    const exerciseMeta = EXERCISE_MAP[this.exerciseId];
    const cameraView: CameraView = exerciseMeta?.cameraView ?? 'side';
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

    const idx =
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

    const requiredIndices = this.getRequiredLandmarks(idx);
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

    const elbowAngle = calculateAngle(lm[idx.shoulder], lm[idx.elbow], lm[idx.wrist]);
    const leftElbowAngle = calculateAngle(lm[L.LEFT_SHOULDER], lm[L.LEFT_ELBOW], lm[L.LEFT_WRIST]);
    const rightElbowAngle = calculateAngle(
      lm[L.RIGHT_SHOULDER],
      lm[L.RIGHT_ELBOW],
      lm[L.RIGHT_WRIST]
    );
    const shoulderAngle = calculateAngle(lm[idx.hip], lm[idx.shoulder], lm[idx.elbow]);
    const leftShoulderAngle = calculateAngle(
      lm[L.LEFT_HIP],
      lm[L.LEFT_SHOULDER],
      lm[L.LEFT_ELBOW]
    );
    const rightShoulderAngle = calculateAngle(
      lm[L.RIGHT_HIP],
      lm[L.RIGHT_SHOULDER],
      lm[L.RIGHT_ELBOW]
    );
    const hipAngle = calculateAngle(lm[idx.shoulder], lm[idx.hip], lm[idx.knee]);
    const bodyLineAngle = calculateAngle(lm[idx.shoulder], lm[idx.hip], lm[idx.ankle]);
    const kneeAngle = calculateAngle(lm[idx.hip], lm[idx.knee], lm[idx.ankle]);
    const torsoLean = calculateVerticalAngle(lm[idx.hip], lm[idx.shoulder]);

    const issues: FormIssue[] = [];
    let score = 100;
    let repResult: RepUpdateResult = { completed: false, rejected: false };
    let angles: Record<string, number> = {};

    const penalize = (issue: FormIssue, deduction: number) => {
      issues.push(issue);
      score = Math.max(0, score - deduction);
    };

    const getFormContext = (): RepFormContext => {
      const primaryError = issues.find((i) => i.severity === 'error');
      return {
        hasFormError: Boolean(primaryError),
        formScore: score,
        primaryErrorReason: primaryError?.message ?? issues[0]?.message,
      };
    };

    switch (this.exerciseId) {
      // ------------------------------------------------------------------
      // CHEST
      // ------------------------------------------------------------------
      case 'push-up': {
        angles = {
          Siku: Math.round(elbowAngle),
          'Garis Tubuh': Math.round(bodyLineAngle),
        };

        if (torsoLean < 35) {
          penalize(
            {
              id: 'pushup-posture',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Posisi tubuh harus horizontal (plank) untuk melakukan Push-Up.',
              cue: 'Ambil posisi plank horizontal',
            },
            35
          );
        }

        if (bodyLineAngle < 158) {
          penalize(
            {
              id: 'pushup-hip-sag',
              jointIndices: [idx.shoulder, idx.hip, idx.ankle],
              severity: 'error',
              message: 'Pinggul tidak segaris (turun atau terlalu menungging). Kencangkan core & glutes.',
              cue: 'Luruskan pinggul dan kencangkan perut',
            },
            30
          );
        } else if (bodyLineAngle < 166) {
          penalize(
            {
              id: 'pushup-hip-warn',
              jointIndices: [idx.hip],
              severity: 'warning',
              message: 'Sedikit lengkungan di pinggul, jaga garis tubuh tetap lurus.',
              cue: 'Kencangkan perut sedikit lagi',
            },
            12
          );
        }

        if (this.phase === 'eccentric' && elbowAngle > 100 && elbowAngle < 125) {
          penalize(
            {
              id: 'pushup-depth',
              jointIndices: [idx.elbow],
              severity: 'warning',
              message: 'Turunkan dada sedikit lebih dalam hingga siku ≤ 95°.',
              cue: 'Turun sedikit lebih dalam',
            },
            10
          );
        }

        repResult = this.updateRepState(
          elbowAngle,
          {
            direction: 'down-then-up',
            startThreshold: 145,
            peakThreshold: 95,
            resetThreshold: 155,
          },
          getFormContext()
        );
        break;
      }

      case 'dumbbell-bench-press': {
        angles = {
          Siku: Math.round(elbowAngle),
          Bahu: Math.round(shoulderAngle),
        };

        if (torsoLean < 35) {
          penalize(
            {
              id: 'bench-posture',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Posisi punggung harus berbaring di bench (horizontal/incline).',
              cue: 'Berbaring stabil di atas bench',
            },
            30
          );
        }

        const wristElbowOffset = Math.abs(lm[idx.wrist].x - lm[idx.elbow].x);
        if (wristElbowOffset > 0.16) {
          penalize(
            {
              id: 'bench-wrist-stack',
              jointIndices: [idx.elbow, idx.wrist],
              severity: 'error',
              message: 'Pergelangan tangan terlalu miring dari siku. Jaga sejajar vertikal di atas siku.',
              cue: 'Luruskan pergelangan tepat di atas siku',
            },
            26
          );
        } else if (wristElbowOffset > 0.11) {
          penalize(
            {
              id: 'bench-wrist-warn',
              jointIndices: [idx.elbow, idx.wrist],
              severity: 'warning',
              message: 'Jaga pergelangan tangan tetap sejajar vertikal tepat di atas siku.',
              cue: 'Sejajarkan pergelangan di atas siku',
            },
            14
          );
        }

        repResult = this.updateRepState(
          elbowAngle,
          {
            direction: 'down-then-up',
            startThreshold: 145,
            peakThreshold: 95,
            resetThreshold: 155,
          },
          getFormContext()
        );
        break;
      }

      case 'chest-fly': {
        const wristDist = distance2D(lm[L.LEFT_WRIST], lm[L.RIGHT_WRIST]);
        const shoulderWidth = Math.max(
          0.08,
          distance2D(lm[L.LEFT_SHOULDER], lm[L.RIGHT_SHOULDER])
        );
        const normalizedOpen = (wristDist / shoulderWidth) * 60;
        // Use 3D angle (x, y, z) to prevent front-camera 2D foreshortening when hands come forward
        const leftElbow3D = calculateAngle3D(
          lm[L.LEFT_SHOULDER],
          lm[L.LEFT_ELBOW],
          lm[L.LEFT_WRIST]
        );
        const rightElbow3D = calculateAngle3D(
          lm[L.RIGHT_SHOULDER],
          lm[L.RIGHT_ELBOW],
          lm[L.RIGHT_WRIST]
        );
        const avgElbow = (leftElbow3D + rightElbow3D) / 2;

        const avgShoulderY = (lm[L.LEFT_SHOULDER].y + lm[L.RIGHT_SHOULDER].y) / 2;
        const avgShoulderX = (lm[L.LEFT_SHOULDER].x + lm[L.RIGHT_SHOULDER].x) / 2;
        const avgShoulderZ =
          ((lm[L.LEFT_SHOULDER].z ?? 0) + (lm[L.RIGHT_SHOULDER].z ?? 0)) / 2;
        const avgWristY = (lm[L.LEFT_WRIST].y + lm[L.RIGHT_WRIST].y) / 2;
        const midWristX = (lm[L.LEFT_WRIST].x + lm[L.RIGHT_WRIST].x) / 2;
        const avgWristZ = ((lm[L.LEFT_WRIST].z ?? 0) + (lm[L.RIGHT_WRIST].z ?? 0)) / 2;

        const avgHipY = (lm[L.LEFT_HIP].y + lm[L.RIGHT_HIP].y) / 2;
        const hasVisibleHips =
          (lm[L.LEFT_HIP]?.visibility ?? 1) >= MIN_LANDMARK_VISIBILITY ||
          (lm[L.RIGHT_HIP]?.visibility ?? 1) >= MIN_LANDMARK_VISIBILITY;
        const torsoScale =
          hasVisibleHips && avgHipY > avgShoulderY + 0.05
            ? Math.max(shoulderWidth, avgHipY - avgShoulderY)
            : shoulderWidth * 1.45;

        angles = {
          'Siku Rata-rata': Math.round(avgElbow),
          'Bukaan Lengan': Math.round(normalizedOpen),
        };

        // Ensure hands stay at chest height (neither dropped near hips nor raised above head)
        if (avgWristY > avgShoulderY + torsoScale * 0.62) {
          penalize(
            {
              id: 'fly-hands-too-low',
              jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
              severity: 'error',
              message: 'Posisi tangan terlalu rendah! Angkat kedua tangan sejajar dada.',
              cue: 'Angkat tangan sejajar dada',
            },
            30
          );
        } else if (avgWristY < avgShoulderY - torsoScale * 0.28) {
          penalize(
            {
              id: 'fly-hands-too-high',
              jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
              severity: 'error',
              message: 'Posisi tangan terlalu tinggi di atas bahu. Arahkan gerakan tepat di depan dada.',
              cue: 'Turunkan tangan sejajar dada',
            },
            28
          );
        }

        // Ensure hands meet centered in front of the chest (not shifted to one side or behind torso)
        const horizontalOffset = Math.abs(midWristX - avgShoulderX) / shoulderWidth;
        if (horizontalOffset > 0.55) {
          penalize(
            {
              id: 'fly-off-center',
              jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
              severity: 'error',
              message: 'Kedua tangan tidak sejajar di tengah depan dada.',
              cue: 'Pertemukan tangan di tengah dada',
            },
            26
          );
        }

        if (normalizedOpen < 85 && avgWristZ > avgShoulderZ + 0.02) {
          penalize(
            {
              id: 'fly-hands-not-forward',
              jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
              severity: 'error',
              message: 'Pertemukan kedua tangan di depan dada, bukan di belakang garis bahu.',
              cue: 'Pertemukan tangan di depan dada',
            },
            30
          );
        }

        // Evaluate elbow bend primarily when arms are open/mid-arc where depth noise is minimal;
        // when hands meet close in front of the chest, only flag severe elbow collapse (< 90°).
        const isArmsOpen = normalizedOpen >= 85;
        if ((isArmsOpen && avgElbow < 120) || (!isArmsOpen && avgElbow < 90)) {
          penalize(
            {
              id: 'fly-elbow-bend',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'error',
              message: 'Siku terlalu menekuk — gerakan berubah seperti press. Jaga siku ~145°–165°.',
              cue: 'Jangan terlalu menekuk siku',
            },
            28
          );
        } else if (isArmsOpen && avgElbow < 132) {
          penalize(
            {
              id: 'fly-elbow-bend-warn',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'warning',
              message: 'Siku agak menekuk, jaga bukaan lengan tetap lebar (~145°–165°).',
              cue: 'Buka sedikit sudut siku',
            },
            12
          );
        }

        const wristYDiff = Math.abs(lm[L.LEFT_WRIST].y - lm[L.RIGHT_WRIST].y);
        if (wristYDiff > 0.14) {
          penalize(
            {
              id: 'fly-asymmetry',
              jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
              severity: 'error',
              message: 'Tinggi kedua tangan sangat tidak simetris.',
              cue: 'Sejajarkan tinggi kedua tangan',
            },
            26
          );
        } else if (wristYDiff > 0.09) {
          penalize(
            {
              id: 'fly-asymmetry-warn',
              jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
              severity: 'warning',
              message: 'Tinggi kedua tangan kurang simetris.',
              cue: 'Sejajarkan kedua tangan',
            },
            14
          );
        }

        repResult = this.updateRepState(
          normalizedOpen,
          {
            direction: 'down-then-up',
            startThreshold: 130,
            peakThreshold: 38,
            resetThreshold: 140,
          },
          getFormContext()
        );
        break;
      }

      // ------------------------------------------------------------------
      // BACK
      // ------------------------------------------------------------------
      case 'bent-over-row': {
        angles = {
          Siku: Math.round(elbowAngle),
          'Kemiringan Punggung': Math.round(torsoLean),
        };

        if (torsoLean < 25) {
          penalize(
            {
              id: 'row-too-upright',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Torso terlalu tegak. Condongkan pinggul ke depan sekitar 35°–60°.',
              cue: 'Condongkan badan sedikit lebih ke depan',
            },
            28
          );
        } else if (torsoLean > 80) {
          penalize(
            {
              id: 'row-too-flat',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Torso terlalu membungkuk rendah, jaga dada tetap terbuka dan punggung rata.',
              cue: 'Angkat dada sedikit agar punggung rata',
            },
            26
          );
        } else if (torsoLean > 72) {
          penalize(
            {
              id: 'row-flat-warn',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'warning',
              message: 'Torso agak terlalu rendah, jaga dada tetap terbuka.',
              cue: 'Sedikit angkat dada',
            },
            12
          );
        }

        repResult = this.updateRepState(
          elbowAngle,
          {
            direction: 'down-then-up',
            startThreshold: 145,
            peakThreshold: 95,
            resetThreshold: 150,
          },
          getFormContext()
        );
        break;
      }

      case 'pull-up': {
        const avgElbow = (leftElbowAngle + rightElbowAngle) / 2;
        const avgWristY = (lm[L.LEFT_WRIST].y + lm[L.RIGHT_WRIST].y) / 2;
        const avgShoulderY = (lm[L.LEFT_SHOULDER].y + lm[L.RIGHT_SHOULDER].y) / 2;

        angles = {
          'Siku Kiri': Math.round(leftElbowAngle),
          'Siku Kanan': Math.round(rightElbowAngle),
        };

        if (avgWristY > avgShoulderY + 0.08) {
          penalize(
            {
              id: 'pullup-hands-low',
              jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
              severity: 'error',
              message: 'Posisi tangan harus berada di atas bahu (memegang bar).',
              cue: 'Angkat tangan ke atas memegang bar',
            },
            30
          );
        }

        const elbowDiff = Math.abs(leftElbowAngle - rightElbowAngle);
        if (elbowDiff > 28) {
          penalize(
            {
              id: 'pullup-asymmetry',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'error',
              message: 'Tarikan lengan kiri dan kanan sangat tidak seimbang.',
              cue: 'Tarik seimbang kiri dan kanan',
            },
            26
          );
        } else if (elbowDiff > 20) {
          penalize(
            {
              id: 'pullup-asymmetry-warn',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'warning',
              message: 'Tarikan lengan kiri dan kanan kurang seimbang.',
              cue: 'Seimbangkan tarikan kedua lengan',
            },
            14
          );
        }

        repResult = this.updateRepState(
          avgElbow,
          {
            direction: 'down-then-up',
            startThreshold: 145,
            peakThreshold: 80,
            resetThreshold: 150,
          },
          getFormContext()
        );
        break;
      }

      case 'face-pull': {
        angles = {
          Siku: Math.round(elbowAngle),
          'Kemiringan Torso': Math.round(torsoLean),
        };

        if (torsoLean > 25) {
          penalize(
            {
              id: 'facepull-lean',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Torso terlalu condong. Pertahankan tubuh tegak dan gunakan otot punggung atas.',
              cue: 'Tegakkan badan, jangan condong',
            },
            26
          );
        } else if (torsoLean > 18) {
          penalize(
            {
              id: 'facepull-lean-warn',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'warning',
              message: 'Torso mulai condong. Stabilkan posisi tubuh tetap tegak.',
              cue: 'Jaga badan tetap tegak',
            },
            14
          );
        }

        if (lm[idx.elbow].y - lm[idx.shoulder].y > 0.14) {
          penalize(
            {
              id: 'facepull-elbow-low',
              jointIndices: [idx.shoulder, idx.elbow],
              severity: 'error',
              message: 'Siku terlalu rendah. Angkat siku sejajar bahu saat menarik ke arah wajah.',
              cue: 'Angkat siku sejajar bahu',
            },
            26
          );
        }

        repResult = this.updateRepState(
          elbowAngle,
          {
            direction: 'down-then-up',
            startThreshold: 145,
            peakThreshold: 95,
            resetThreshold: 150,
          },
          getFormContext()
        );
        break;
      }

      // ------------------------------------------------------------------
      // SHOULDERS
      // ------------------------------------------------------------------
      case 'overhead-press': {
        const avgElbow = (leftElbowAngle + rightElbowAngle) / 2;
        const avgWristY = (lm[L.LEFT_WRIST].y + lm[L.RIGHT_WRIST].y) / 2;
        const avgShoulderY = (lm[L.LEFT_SHOULDER].y + lm[L.RIGHT_SHOULDER].y) / 2;

        angles = {
          'Siku Rata-rata': Math.round(avgElbow),
          'Tegak Torso': Math.round(torsoLean),
        };

        if (avgWristY > avgShoulderY + 0.12) {
          penalize(
            {
              id: 'ohp-hands-low',
              jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
              severity: 'error',
              message: 'Posisikan tangan setinggi atau di atas bahu untuk mendorong ke atas.',
              cue: 'Angkat tangan ke posisi bahu',
            },
            28
          );
        }

        if (torsoLean > 20) {
          penalize(
            {
              id: 'ohp-back-lean',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Punggung terlalu condong ke belakang. Kencangkan perut dan bokong.',
              cue: 'Kencangkan perut, jangan melengkung',
            },
            28
          );
        }

        const elbowDiff = Math.abs(leftElbowAngle - rightElbowAngle);
        if (elbowDiff > 25) {
          penalize(
            {
              id: 'ohp-asym',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'error',
              message: 'Dorongan kedua lengan sangat tidak sejajar.',
              cue: 'Dorong kedua tangan sejajar',
            },
            26
          );
        } else if (elbowDiff > 18) {
          penalize(
            {
              id: 'ohp-asym-warn',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'warning',
              message: 'Dorongan kedua lengan kurang sejajar.',
              cue: 'Sejajarkan dorongan kedua tangan',
            },
            12
          );
        }

        repResult = this.updateRepState(
          avgElbow,
          {
            direction: 'up-then-down',
            startThreshold: 105,
            peakThreshold: 160,
            resetThreshold: 95,
          },
          getFormContext()
        );
        break;
      }

      case 'lateral-raise': {
        const avgShoulder = (leftShoulderAngle + rightShoulderAngle) / 2;
        angles = {
          'Bahu Kiri': Math.round(leftShoulderAngle),
          'Bahu Kanan': Math.round(rightShoulderAngle),
        };

        if (torsoLean > 18) {
          penalize(
            {
              id: 'latraise-swing',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Badan ikut mengayun. Jaga torso tetap tegak dan stabil.',
              cue: 'Tegakkan badan, jangan mengayun',
            },
            26
          );
        }

        if (avgShoulder > 112) {
          penalize(
            {
              id: 'latraise-too-high',
              jointIndices: [L.LEFT_SHOULDER, L.RIGHT_SHOULDER],
              severity: 'error',
              message: 'Lengan terlalu tinggi (> 112°). Berhenti sejajar bahu (~90°) agar fokus ke Lateral Delt.',
              cue: 'Cukup angkat sejajar bahu',
            },
            26
          );
        } else if (avgShoulder > 105) {
          penalize(
            {
              id: 'latraise-high-warn',
              jointIndices: [L.LEFT_SHOULDER, L.RIGHT_SHOULDER],
              severity: 'warning',
              message: 'Lengan sedikit terlalu tinggi. Berhenti sejajar bahu (~90°).',
              cue: 'Berhenti sejajar bahu',
            },
            14
          );
        }

        const shoulderDiff = Math.abs(leftShoulderAngle - rightShoulderAngle);
        if (shoulderDiff > 24) {
          penalize(
            {
              id: 'latraise-asym',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'error',
              message: 'Ketinggian lengan kiri dan kanan sangat berbeda.',
              cue: 'Sejajarkan kedua lengan',
            },
            26
          );
        } else if (shoulderDiff > 16) {
          penalize(
            {
              id: 'latraise-asym-warn',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'warning',
              message: 'Ketinggian lengan kiri dan kanan sedikit berbeda.',
              cue: 'Sejajarkan kedua lengan',
            },
            12
          );
        }

        repResult = this.updateRepState(
          avgShoulder,
          {
            direction: 'up-then-down',
            startThreshold: 32,
            peakThreshold: 78,
            resetThreshold: 28,
          },
          getFormContext()
        );
        break;
      }

      case 'front-raise': {
        angles = {
          Bahu: Math.round(shoulderAngle),
          'Tegak Torso': Math.round(torsoLean),
        };

        if (torsoLean > 18) {
          penalize(
            {
              id: 'frontraise-swing',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Badan mengayun untuk mengangkat beban. Stabilkan core.',
              cue: 'Jangan mengayunkan badan',
            },
            28
          );
        }

        if (shoulderAngle > 115) {
          penalize(
            {
              id: 'frontraise-too-high',
              jointIndices: [idx.shoulder, idx.elbow],
              severity: 'error',
              message: 'Lengan terangkat terlalu tinggi (> 115°). Cukup sejajar bahu (~90°).',
              cue: 'Cukup angkat sejajar bahu',
            },
            26
          );
        }

        if (elbowAngle < 125) {
          penalize(
            {
              id: 'frontraise-elbow-bend',
              jointIndices: [idx.elbow],
              severity: 'error',
              message: 'Siku terlalu menekuk. Jaga lengan hampir lurus saat mengangkat ke depan.',
              cue: 'Luruskan lengan ke depan',
            },
            26
          );
        }

        repResult = this.updateRepState(
          shoulderAngle,
          {
            direction: 'up-then-down',
            startThreshold: 30,
            peakThreshold: 78,
            resetThreshold: 26,
          },
          getFormContext()
        );
        break;
      }

      // ------------------------------------------------------------------
      // ARMS
      // ------------------------------------------------------------------
      case 'bicep-curl':
      case 'hammer-curl': {
        angles = {
          Siku: Math.round(elbowAngle),
          'Stabilitas Bahu': Math.round(shoulderAngle),
        };

        if (shoulderAngle > 34) {
          penalize(
            {
              id: 'curl-elbow-swing',
              jointIndices: [idx.shoulder, idx.elbow],
              severity: 'error',
              message: 'Siku maju/mengayun! Kunci lengan atas diam di samping tubuh.',
              cue: 'Kunci siku di samping tubuh',
            },
            28
          );
        }
        if (torsoLean > 20) {
          penalize(
            {
              id: 'curl-torso-swing',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Torso terlalu mengayun. Kurangi momentum dan tegakkan punggung.',
              cue: 'Tegakkan punggung, jangan mengayun',
            },
            26
          );
        } else if (torsoLean > 14) {
          penalize(
            {
              id: 'curl-torso-warn',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'warning',
              message: 'Torso mulai ikut mengayun. Tegakkan punggung.',
              cue: 'Jaga punggung tetap tegak',
            },
            12
          );
        }

        repResult = this.updateRepState(
          elbowAngle,
          {
            direction: 'down-then-up',
            startThreshold: 140,
            peakThreshold: 55,
            resetThreshold: 150,
          },
          getFormContext()
        );
        break;
      }

      case 'overhead-tricep-extension': {
        angles = {
          Siku: Math.round(elbowAngle),
          'Posisi Lengan Atas': Math.round(shoulderAngle),
        };

        if (shoulderAngle < 135) {
          penalize(
            {
              id: 'tricep-arm-drop',
              jointIndices: [idx.shoulder, idx.elbow],
              severity: 'error',
              message: 'Lengan atas turun ke depan. Jaga siku mengarah lurus ke atas di samping telinga.',
              cue: 'Angkat siku mengarah ke atas',
            },
            28
          );
        }

        if (torsoLean > 20) {
          penalize(
            {
              id: 'tricep-torso-lean',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Punggung condong. Kencangkan perut dan jaga torso tetap tegak.',
              cue: 'Tegakkan badan dan kencangkan perut',
            },
            26
          );
        }

        repResult = this.updateRepState(
          elbowAngle,
          {
            direction: 'down-then-up',
            startThreshold: 145,
            peakThreshold: 80,
            resetThreshold: 155,
          },
          getFormContext()
        );
        break;
      }

      // ------------------------------------------------------------------
      // LEGS
      // ------------------------------------------------------------------
      case 'squat': {
        angles = {
          Lutut: Math.round(kneeAngle),
          Pinggul: Math.round(hipAngle),
          'Kemiringan Torso': Math.round(torsoLean),
        };

        if (torsoLean > 46) {
          penalize(
            {
              id: 'squat-forward-lean',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Torso terlalu membungkuk ke depan (> 45°). Busungkan dada dan aktifkan core.',
              cue: 'Tegakkan dada, jangan terlalu membungkuk',
            },
            28
          );
        } else if (torsoLean > 38) {
          penalize(
            {
              id: 'squat-lean-warn',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'warning',
              message: 'Dada mulai turun ke depan, jaga pandangan lurus.',
              cue: 'Jaga dada tetap terbuka',
            },
            10
          );
        }

        if (this.phase === 'eccentric' && kneeAngle > 100 && kneeAngle < 125) {
          penalize(
            {
              id: 'squat-depth',
              jointIndices: [idx.hip, idx.knee],
              severity: 'warning',
              message: 'Turunkan pinggul sedikit lagi hingga paha sejajar lantai (lutut ≤ 95°).',
              cue: 'Turun lebih dalam lagi',
            },
            12
          );
        }

        repResult = this.updateRepState(
          kneeAngle,
          {
            direction: 'down-then-up',
            startThreshold: 155,
            peakThreshold: 98,
            resetThreshold: 162,
          },
          getFormContext()
        );
        break;
      }

      case 'romanian-deadlift': {
        angles = {
          'Hip Hinge': Math.round(hipAngle),
          Lutut: Math.round(kneeAngle),
        };

        if (kneeAngle < 138) {
          penalize(
            {
              id: 'rdl-knee-bend',
              jointIndices: [idx.knee],
              severity: 'error',
              message: 'Lutut terlalu menekuk seperti squat. Jaga lutut hanya sedikit menekuk (150°–170°).',
              cue: 'Jangan terlalu menekuk lutut, dorong pinggul ke belakang',
            },
            28
          );
        }

        repResult = this.updateRepState(
          hipAngle,
          {
            direction: 'down-then-up',
            startThreshold: 158,
            peakThreshold: 110,
            resetThreshold: 165,
          },
          getFormContext()
        );
        break;
      }

      case 'forward-lunge': {
        const leftKnee = calculateAngle(lm[L.LEFT_HIP], lm[L.LEFT_KNEE], lm[L.LEFT_ANKLE]);
        const rightKnee = calculateAngle(lm[L.RIGHT_HIP], lm[L.RIGHT_KNEE], lm[L.RIGHT_ANKLE]);
        const minKnee = Math.min(leftKnee, rightKnee);

        angles = {
          'Lutut Depan': Math.round(minKnee),
          'Tegak Torso': Math.round(torsoLean),
        };

        if (torsoLean > 24) {
          penalize(
            {
              id: 'lunge-lean',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Torso terlalu condong ke depan. Jaga punggung tegak vertikal.',
              cue: 'Tegakkan punggung saat turun',
            },
            26
          );
        }

        repResult = this.updateRepState(
          minKnee,
          {
            direction: 'down-then-up',
            startThreshold: 150,
            peakThreshold: 100,
            resetThreshold: 158,
          },
          getFormContext()
        );
        break;
      }

      // ------------------------------------------------------------------
      // CORE
      // ------------------------------------------------------------------
      case 'forearm-plank': {
        angles = {
          'Garis Tubuh': Math.round(bodyLineAngle),
          Siku: Math.round(elbowAngle),
        };
        const isHorizontal = torsoLean >= 55;
        const isElbowBentProperly = elbowAngle >= 55 && elbowAngle <= 135;
        const isGoodLine = bodyLineAngle >= 162 && bodyLineAngle <= 185;

        if (!isHorizontal) {
          penalize(
            {
              id: 'plank-posture',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Posisi tubuh harus horizontal di matras untuk Forearm Plank.',
              cue: 'Ambil posisi plank horizontal',
            },
            40
          );
        }
        if (!isElbowBentProperly) {
          penalize(
            {
              id: 'plank-elbow',
              jointIndices: [idx.shoulder, idx.elbow, idx.wrist],
              severity: 'error',
              message: 'Tekuk siku sekitar 90° tepat di bawah bahu untuk Forearm Plank.',
              cue: 'Tumpu berat badan pada lengan bawah',
            },
            25
          );
        }
        if (!isGoodLine) {
          penalize(
            {
              id: 'plank-alignment',
              jointIndices: [idx.shoulder, idx.hip, idx.ankle],
              severity: 'error',
              message: 'Pinggul turun atau terlalu tinggi! Luruskan garis bahu–pinggul–kaki.',
              cue: 'Luruskan pinggul sejajar bahu',
            },
            35
          );
        }

        const isGoodPlank = isHorizontal && isElbowBentProperly && isGoodLine;
        if (isGoodPlank) {
          this.holdSeconds += dtSeconds;
        }

        return {
          repCount: Math.floor(this.holdSeconds),
          invalidRepCount: this.invalidRepCount,
          phase: isGoodPlank ? 'bottom' : 'idle',
          formScore: score,
          angles,
          issues,
          isHoldingGoodForm: isGoodPlank,
          holdSeconds: Number(this.holdSeconds.toFixed(1)),
          repCompletedThisFrame: false,
          repRejectedThisFrame: false,
        };
      }

      case 'lying-leg-raise': {
        angles = {
          Pinggul: Math.round(bodyLineAngle),
          Lutut: Math.round(kneeAngle),
        };

        if (torsoLean < 55) {
          penalize(
            {
              id: 'legraise-posture',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Posisi punggung harus berbaring telentang di matras.',
              cue: 'Berbaring telentang di matras',
            },
            35
          );
        }

        if (kneeAngle < 140) {
          penalize(
            {
              id: 'legraise-knee-bend',
              jointIndices: [idx.knee],
              severity: 'error',
              message: 'Lutut terlalu menekuk. Luruskan kedua kaki saat mengangkat untuk tegangan perut bawah maksimal.',
              cue: 'Luruskan kedua kaki',
            },
            26
          );
        }

        repResult = this.updateRepState(
          bodyLineAngle,
          {
            direction: 'down-then-up',
            startThreshold: 150,
            peakThreshold: 105,
            resetThreshold: 158,
          },
          getFormContext()
        );
        break;
      }

      case 'crunch': {
        angles = {
          'Fleksi Torso': Math.round(hipAngle),
        };

        if (torsoLean < 25) {
          penalize(
            {
              id: 'crunch-posture',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Berbaring telentang di matras untuk melakukan Crunch.',
              cue: 'Berbaring telentang di matras',
            },
            35
          );
        }

        if (kneeAngle > 150) {
          penalize(
            {
              id: 'crunch-knee-straight',
              jointIndices: [idx.knee],
              severity: 'warning',
              message: 'Tekuk lutut dengan telapak kaki menapak lantai saat melakukan Crunch.',
              cue: 'Tekuk lutut dan napakkan kaki',
            },
            14
          );
        }

        repResult = this.updateRepState(
          hipAngle,
          {
            direction: 'down-then-up',
            startThreshold: 122,
            peakThreshold: 92,
            resetThreshold: 126,
          },
          getFormContext()
        );
        break;
      }

      default: {
        angles = {
          Siku: Math.round(elbowAngle),
          Lutut: Math.round(kneeAngle),
        };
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
      }
    }

    return {
      repCount: this.repCount,
      invalidRepCount: this.invalidRepCount,
      phase: this.phase,
      formScore: score,
      angles,
      issues,
      repCompletedThisFrame: repResult.completed,
      repRejectedThisFrame: repResult.rejected,
      repRejectedReason: repResult.rejectedReason,
    };
  }

  private getRequiredLandmarks(idx: {
    shoulder: number;
    elbow: number;
    wrist: number;
    hip: number;
    knee: number;
    ankle: number;
  }): number[] {
    switch (this.exerciseId) {
      case 'push-up':
      case 'forearm-plank':
        return [idx.shoulder, idx.elbow, idx.wrist, idx.hip, idx.ankle];
      case 'dumbbell-bench-press':
      case 'bent-over-row':
      case 'face-pull':
      case 'front-raise':
      case 'bicep-curl':
      case 'hammer-curl':
      case 'overhead-tricep-extension':
        return [idx.shoulder, idx.elbow, idx.wrist, idx.hip];
      case 'chest-fly':
      case 'pull-up':
        return [
          L.LEFT_SHOULDER,
          L.RIGHT_SHOULDER,
          L.LEFT_ELBOW,
          L.RIGHT_ELBOW,
          L.LEFT_WRIST,
          L.RIGHT_WRIST,
        ];
      case 'overhead-press':
        return [
          L.LEFT_SHOULDER,
          L.RIGHT_SHOULDER,
          L.LEFT_ELBOW,
          L.RIGHT_ELBOW,
          L.LEFT_WRIST,
          L.RIGHT_WRIST,
          idx.hip,
        ];
      case 'lateral-raise':
        return [
          L.LEFT_SHOULDER,
          L.RIGHT_SHOULDER,
          L.LEFT_ELBOW,
          L.RIGHT_ELBOW,
          L.LEFT_HIP,
          L.RIGHT_HIP,
        ];
      case 'squat':
      case 'romanian-deadlift':
      case 'lying-leg-raise':
        return [idx.shoulder, idx.hip, idx.knee, idx.ankle];
      case 'forward-lunge':
        return [
          idx.shoulder,
          idx.hip,
          L.LEFT_KNEE,
          L.LEFT_ANKLE,
          L.RIGHT_KNEE,
          L.RIGHT_ANKLE,
        ];
      case 'crunch':
        return [idx.shoulder, idx.hip, idx.knee];
      default:
        return [idx.shoulder, idx.elbow, idx.hip, idx.knee];
    }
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
