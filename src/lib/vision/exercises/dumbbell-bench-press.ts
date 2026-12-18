import { ExerciseEvaluatorConfig } from './types';

export const dumbbellBenchPressConfig: ExerciseEvaluatorConfig = {
  id: 'dumbbell-bench-press',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 145,
    peakThreshold: 95,
    resetThreshold: 155,
  },
  getRequiredLandmarks: (idx) => [idx.shoulder, idx.elbow, idx.wrist, idx.hip],
  evaluateFrame: ({ lm, idx, angles, penalize }) => {
    const { elbowAngle, shoulderAngle, torsoLean } = angles;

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

    return {
      angles: {
        Siku: Math.round(elbowAngle),
        Bahu: Math.round(shoulderAngle),
      },
      repMetric: elbowAngle,
    };
  },
};
