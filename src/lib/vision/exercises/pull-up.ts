import { POSE_LANDMARKS as L } from '@/types/pose';
import { ExerciseEvaluatorConfig } from './types';

export const pullUpConfig: ExerciseEvaluatorConfig = {
  id: 'pull-up',
  cameraView: 'front',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 145,
    peakThreshold: 80,
    resetThreshold: 150,
  },
  getRequiredLandmarks: () => [
    L.LEFT_SHOULDER,
    L.RIGHT_SHOULDER,
    L.LEFT_ELBOW,
    L.RIGHT_ELBOW,
    L.LEFT_WRIST,
    L.RIGHT_WRIST,
  ],
  evaluateFrame: ({ lm, angles, penalize }) => {
    const { leftElbowAngle, rightElbowAngle } = angles;
    const avgElbow = (leftElbowAngle + rightElbowAngle) / 2;
    const avgWristY = (lm[L.LEFT_WRIST].y + lm[L.RIGHT_WRIST].y) / 2;
    const avgShoulderY = (lm[L.LEFT_SHOULDER].y + lm[L.RIGHT_SHOULDER].y) / 2;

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

    return {
      angles: {
        'Siku Kiri': Math.round(leftElbowAngle),
        'Siku Kanan': Math.round(rightElbowAngle),
      },
      repMetric: avgElbow,
    };
  },
};
