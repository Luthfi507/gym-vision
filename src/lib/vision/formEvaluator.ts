import {
  FormIssue,
  FrameEvaluation,
  Landmark,
  MovementPhase,
  POSE_LANDMARKS as L,
} from '@/types/pose';
import {
  calculateAngle,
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

/**
 * Stateful biomechanical evaluator for a single workout monitoring session.
 * Handles smoothing, angle extraction, rep counting with hysteresis,
 * isometric hold timing, and exercise-specific form scoring.
 */
export class FormEvaluator {
  private exerciseId: string;
  private smoother: PoseSmoother;
  private repCount = 0;
  private phase: MovementPhase = 'idle';
  private reachedPeak = false;
  private holdSeconds = 0;
  private lastTimestampMs: number | null = null;

  constructor(exerciseId: string, smoothingAlpha = 0.45) {
    this.exerciseId = exerciseId;
    this.smoother = new PoseSmoother(smoothingAlpha);
  }

  reset(): void {
    this.smoother.reset();
    this.repCount = 0;
    this.phase = 'idle';
    this.reachedPeak = false;
    this.holdSeconds = 0;
    this.lastTimestampMs = null;
  }

  evaluate(rawLandmarks: Landmark[], timestampMs?: number): FrameEvaluation {
    if (!rawLandmarks || rawLandmarks.length < 29) {
      return {
        repCount: this.repCount,
        phase: this.phase,
        formScore: 0,
        angles: {},
        issues: [
          {
            id: 'no-pose',
            jointIndices: [],
            severity: 'warning',
            message: 'Tubuh belum terdeteksi penuh di kamera.',
            cue: 'Mundur sedikit agar seluruh tubuh terlihat',
          },
        ],
      };
    }

    const lm = this.smoother.smooth(rawLandmarks);
    const dtSeconds =
      timestampMs !== undefined && this.lastTimestampMs !== null
        ? Math.max(0, Math.min(0.25, (timestampMs - this.lastTimestampMs) / 1000))
        : 1 / 30;
    if (timestampMs !== undefined) {
      this.lastTimestampMs = timestampMs;
    }

    const side = pickDominantSide(
      lm,
      [L.LEFT_SHOULDER, L.LEFT_ELBOW, L.LEFT_HIP, L.LEFT_KNEE],
      [L.RIGHT_SHOULDER, L.RIGHT_ELBOW, L.RIGHT_HIP, L.RIGHT_KNEE]
    );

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
    let repCompleted = false;
    let angles: Record<string, number> = {};

    const penalize = (issue: FormIssue, deduction: number) => {
      issues.push(issue);
      score = Math.max(0, score - deduction);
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
        repCompleted = this.updateRepState(elbowAngle, {
          direction: 'down-then-up',
          startThreshold: 145,
          peakThreshold: 95,
          resetThreshold: 155,
        });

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
        break;
      }

      case 'dumbbell-bench-press': {
        angles = {
          Siku: Math.round(elbowAngle),
          Bahu: Math.round(shoulderAngle),
        };
        repCompleted = this.updateRepState(elbowAngle, {
          direction: 'down-then-up',
          startThreshold: 145,
          peakThreshold: 95,
          resetThreshold: 155,
        });

        const wristElbowOffset = Math.abs(lm[idx.wrist].x - lm[idx.elbow].x);
        if (wristElbowOffset > 0.12) {
          penalize(
            {
              id: 'bench-wrist-stack',
              jointIndices: [idx.elbow, idx.wrist],
              severity: 'warning',
              message: 'Jaga pergelangan tangan tetap sejajar vertikal tepat di atas siku.',
              cue: 'Luruskan pergelangan di atas siku',
            },
            18
          );
        }
        break;
      }

      case 'chest-fly': {
        const wristDist = distance2D(lm[L.LEFT_WRIST], lm[L.RIGHT_WRIST]);
        const shoulderWidth = Math.max(
          0.08,
          distance2D(lm[L.LEFT_SHOULDER], lm[L.RIGHT_SHOULDER])
        );
        const normalizedOpen = (wristDist / shoulderWidth) * 60; // proxy angle-like metric
        const avgElbow = (leftElbowAngle + rightElbowAngle) / 2;

        angles = {
          'Siku Rata-rata': Math.round(avgElbow),
          'Bukaan Lengan': Math.round(normalizedOpen),
        };

        repCompleted = this.updateRepState(normalizedOpen, {
          direction: 'down-then-up',
          startThreshold: 130,
          peakThreshold: 55,
          resetThreshold: 140,
        });

        if (avgElbow < 130) {
          penalize(
            {
              id: 'fly-elbow-bend',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'error',
              message: 'Siku terlalu menekuk — gerakan berubah seperti press. Jaga siku ~150°–165°.',
              cue: 'Jangan terlalu menekuk siku',
            },
            25
          );
        }

        if (Math.abs(lm[L.LEFT_WRIST].y - lm[L.RIGHT_WRIST].y) > 0.1) {
          penalize(
            {
              id: 'fly-asymmetry',
              jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
              severity: 'warning',
              message: 'Tinggi kedua tangan kurang simetris.',
              cue: 'Sejajarkan kedua tangan',
            },
            15
          );
        }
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
        repCompleted = this.updateRepState(elbowAngle, {
          direction: 'down-then-up',
          startThreshold: 145,
          peakThreshold: 95,
          resetThreshold: 150,
        });

        if (torsoLean < 25) {
          penalize(
            {
              id: 'row-too-upright',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Torso terlalu tegak. Condongkan pinggul ke depan sekitar 35°–60°.',
              cue: 'Condongkan badan sedikit lebih ke depan',
            },
            25
          );
        } else if (torsoLean > 78) {
          penalize(
            {
              id: 'row-too-flat',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'warning',
              message: 'Torso terlalu membungkuk rendah, jaga dada tetap terbuka.',
              cue: 'Angkat dada sedikit agar punggung rata',
            },
            15
          );
        }
        break;
      }

      case 'pull-up': {
        const avgElbow = (leftElbowAngle + rightElbowAngle) / 2;
        angles = {
          'Siku Kiri': Math.round(leftElbowAngle),
          'Siku Kanan': Math.round(rightElbowAngle),
        };
        repCompleted = this.updateRepState(avgElbow, {
          direction: 'down-then-up',
          startThreshold: 145,
          peakThreshold: 80,
          resetThreshold: 150,
        });

        if (Math.abs(leftElbowAngle - rightElbowAngle) > 22) {
          penalize(
            {
              id: 'pullup-asymmetry',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'warning',
              message: 'Tarikan lengan kiri dan kanan tidak seimbang.',
              cue: 'Tarik seimbang kiri dan kanan',
            },
            18
          );
        }
        break;
      }

      case 'face-pull': {
        angles = {
          Siku: Math.round(elbowAngle),
          'Kemiringan Torso': Math.round(torsoLean),
        };
        repCompleted = this.updateRepState(elbowAngle, {
          direction: 'down-then-up',
          startThreshold: 145,
          peakThreshold: 95,
          resetThreshold: 150,
        });

        if (torsoLean > 22) {
          penalize(
            {
              id: 'facepull-lean',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'warning',
              message: 'Torso terlalu condong. Pertahankan tubuh tegak dan gunakan otot punggung atas.',
              cue: 'Tegakkan badan, jangan condong',
            },
            20
          );
        }
        break;
      }

      // ------------------------------------------------------------------
      // SHOULDERS
      // ------------------------------------------------------------------
      case 'overhead-press': {
        const avgElbow = (leftElbowAngle + rightElbowAngle) / 2;
        angles = {
          'Siku Rata-rata': Math.round(avgElbow),
          'Tegak Torso': Math.round(torsoLean),
        };
        repCompleted = this.updateRepState(avgElbow, {
          direction: 'up-then-down',
          startThreshold: 105,
          peakThreshold: 160,
          resetThreshold: 95,
        });

        if (torsoLean > 20) {
          penalize(
            {
              id: 'ohp-back-lean',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Punggung terlalu condong ke belakang. Kencangkan perut dan bokong.',
              cue: 'Kencangkan perut, jangan melengkung',
            },
            25
          );
        }
        if (Math.abs(leftElbowAngle - rightElbowAngle) > 20) {
          penalize(
            {
              id: 'ohp-asym',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'warning',
              message: 'Dorongan kedua lengan kurang sejajar.',
              cue: 'Dorong kedua tangan sejajar',
            },
            12
          );
        }
        break;
      }

      case 'lateral-raise': {
        const avgShoulder = (leftShoulderAngle + rightShoulderAngle) / 2;
        angles = {
          'Bahu Kiri': Math.round(leftShoulderAngle),
          'Bahu Kanan': Math.round(rightShoulderAngle),
        };
        repCompleted = this.updateRepState(avgShoulder, {
          direction: 'up-then-down',
          startThreshold: 32,
          peakThreshold: 78,
          resetThreshold: 28,
        });

        if (avgShoulder > 108) {
          penalize(
            {
              id: 'latraise-too-high',
              jointIndices: [L.LEFT_SHOULDER, L.RIGHT_SHOULDER],
              severity: 'warning',
              message: 'Lengan terlalu tinggi (> 105°). Berhenti sejajar bahu (~90°) agar fokus ke Lateral Delt.',
              cue: 'Cukup angkat sejajar bahu',
            },
            20
          );
        }
        if (Math.abs(leftShoulderAngle - rightShoulderAngle) > 18) {
          penalize(
            {
              id: 'latraise-asym',
              jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
              severity: 'warning',
              message: 'Ketinggian lengan kiri dan kanan berbeda.',
              cue: 'Sejajarkan kedua lengan',
            },
            14
          );
        }
        break;
      }

      case 'front-raise': {
        angles = {
          Bahu: Math.round(shoulderAngle),
          'Tegak Torso': Math.round(torsoLean),
        };
        repCompleted = this.updateRepState(shoulderAngle, {
          direction: 'up-then-down',
          startThreshold: 30,
          peakThreshold: 78,
          resetThreshold: 26,
        });

        if (torsoLean > 18) {
          penalize(
            {
              id: 'frontraise-swing',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Badan mengayun untuk mengangkat beban. Stabilkan core.',
              cue: 'Jangan mengayunkan badan',
            },
            25
          );
        }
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
        repCompleted = this.updateRepState(elbowAngle, {
          direction: 'down-then-up',
          startThreshold: 140,
          peakThreshold: 55,
          resetThreshold: 150,
        });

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
        if (torsoLean > 18) {
          penalize(
            {
              id: 'curl-torso-swing',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'warning',
              message: 'Torso ikut mengayun. Kurangi momentum dan tegakkan punggung.',
              cue: 'Tegakkan punggung, jangan mengayun',
            },
            15
          );
        }
        break;
      }

      case 'overhead-tricep-extension': {
        angles = {
          Siku: Math.round(elbowAngle),
          'Posisi Lengan Atas': Math.round(shoulderAngle),
        };
        repCompleted = this.updateRepState(elbowAngle, {
          direction: 'down-then-up',
          startThreshold: 145,
          peakThreshold: 80,
          resetThreshold: 155,
        });

        if (shoulderAngle < 135) {
          penalize(
            {
              id: 'tricep-arm-drop',
              jointIndices: [idx.shoulder, idx.elbow],
              severity: 'error',
              message: 'Lengan atas turun ke depan. Jaga siku mengarah lurus ke atas di samping telinga.',
              cue: 'Angkat siku mengarah ke atas',
            },
            26
          );
        }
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
        repCompleted = this.updateRepState(kneeAngle, {
          direction: 'down-then-up',
          startThreshold: 155,
          peakThreshold: 98,
          resetThreshold: 162,
        });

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
        break;
      }

      case 'romanian-deadlift': {
        angles = {
          'Hip Hinge': Math.round(hipAngle),
          Lutut: Math.round(kneeAngle),
        };
        repCompleted = this.updateRepState(hipAngle, {
          direction: 'down-then-up',
          startThreshold: 158,
          peakThreshold: 110,
          resetThreshold: 165,
        });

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
        repCompleted = this.updateRepState(minKnee, {
          direction: 'down-then-up',
          startThreshold: 150,
          peakThreshold: 100,
          resetThreshold: 158,
        });

        if (torsoLean > 24) {
          penalize(
            {
              id: 'lunge-lean',
              jointIndices: [idx.shoulder, idx.hip],
              severity: 'error',
              message: 'Torso terlalu condong ke depan. Jaga punggung tegak vertikal.',
              cue: 'Tegakkan punggung saat turun',
            },
            24
          );
        }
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
        const isGoodLine = bodyLineAngle >= 162 && bodyLineAngle <= 185;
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
        } else {
          this.holdSeconds += dtSeconds;
        }

        return {
          repCount: Math.floor(this.holdSeconds),
          phase: isGoodLine ? 'bottom' : 'idle',
          formScore: score,
          angles,
          issues,
          isHoldingGoodForm: isGoodLine,
          holdSeconds: Number(this.holdSeconds.toFixed(1)),
          repCompletedThisFrame: false,
        };
      }

      case 'lying-leg-raise': {
        angles = {
          Pinggul: Math.round(bodyLineAngle),
          Lutut: Math.round(kneeAngle),
        };
        repCompleted = this.updateRepState(bodyLineAngle, {
          direction: 'down-then-up',
          startThreshold: 150,
          peakThreshold: 105,
          resetThreshold: 158,
        });

        if (kneeAngle < 140) {
          penalize(
            {
              id: 'legraise-knee-bend',
              jointIndices: [idx.knee],
              severity: 'warning',
              message: 'Usahakan kaki tetap lurus saat mengangkat untuk tegangan perut bawah maksimal.',
              cue: 'Luruskan kedua kaki',
            },
            18
          );
        }
        break;
      }

      case 'crunch': {
        angles = {
          'Fleksi Torso': Math.round(hipAngle),
        };
        repCompleted = this.updateRepState(hipAngle, {
          direction: 'down-then-up',
          startThreshold: 122,
          peakThreshold: 92,
          resetThreshold: 126,
        });
        break;
      }

      default: {
        angles = {
          Siku: Math.round(elbowAngle),
          Lutut: Math.round(kneeAngle),
        };
      }
    }

    return {
      repCount: this.repCount,
      phase: this.phase,
      formScore: score,
      angles,
      issues,
      repCompletedThisFrame: repCompleted,
    };
  }

  private updateRepState(metric: number, cfg: RepConfig): boolean {
    if (cfg.direction === 'down-then-up') {
      if (this.phase === 'idle' && metric < cfg.startThreshold) {
        this.phase = 'eccentric';
        this.reachedPeak = false;
      }
      if ((this.phase === 'eccentric' || this.phase === 'bottom') && metric <= cfg.peakThreshold) {
        this.phase = 'bottom';
        this.reachedPeak = true;
      }
      if (this.phase === 'bottom' && metric > cfg.peakThreshold + 8) {
        this.phase = 'concentric';
      }
      if (
        (this.phase === 'concentric' || this.phase === 'bottom') &&
        this.reachedPeak &&
        metric >= cfg.resetThreshold
      ) {
        this.repCount += 1;
        this.phase = 'idle';
        this.reachedPeak = false;
        return true;
      }
    } else {
      // up-then-down (e.g. OHP, Lateral Raise, Front Raise)
      if (this.phase === 'idle' && metric > cfg.startThreshold) {
        this.phase = 'concentric';
        this.reachedPeak = false;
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
      if (
        (this.phase === 'eccentric' || this.phase === 'bottom') &&
        this.reachedPeak &&
        metric <= cfg.resetThreshold
      ) {
        this.repCount += 1;
        this.phase = 'idle';
        this.reachedPeak = false;
        return true;
      }
    }
    return false;
  }
}
