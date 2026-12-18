import { POSE_LANDMARKS as L } from '@/types/pose';
import { ExerciseEvaluatorConfig } from './types';

export const overheadPressConfig: ExerciseEvaluatorConfig = {
  id: 'overhead-press',
  cameraView: 'either',
  repConfig: {
    direction: 'up-then-down',
    startThreshold: 105,
    peakThreshold: 160,
    resetThreshold: 95,
  },
  getRequiredLandmarks: (idx) => [
    L.LEFT_SHOULDER,
    L.RIGHT_SHOULDER,
    L.LEFT_ELBOW,
    L.RIGHT_ELBOW,
    L.LEFT_WRIST,
    L.RIGHT_WRIST,
    idx.hip,
  ],
  evaluateFrame: ({ lm, idx, angles, penalize }) => {
    const { leftElbowAngle, rightElbowAngle, torsoLean } = angles;
    const avgElbow = (leftElbowAngle + rightElbowAngle) / 2;
    const avgWristY = (lm[L.LEFT_WRIST].y + lm[L.RIGHT_WRIST].y) / 2;
    const avgShoulderY = (lm[L.LEFT_SHOULDER].y + lm[L.RIGHT_SHOULDER].y) / 2;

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

    return {
      angles: {
        'Siku Rata-rata': Math.round(avgElbow),
        'Tegak Torso': Math.round(torsoLean),
      },
      repMetric: avgElbow,
    };
  },
};
