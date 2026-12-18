import { POSE_LANDMARKS as L } from '@/types/pose';
import { ExerciseEvaluatorConfig } from './types';

export const lateralRaiseConfig: ExerciseEvaluatorConfig = {
  id: 'lateral-raise',
  cameraView: 'front',
  repConfig: {
    direction: 'up-then-down',
    startThreshold: 32,
    peakThreshold: 78,
    resetThreshold: 28,
  },
  getRequiredLandmarks: () => [
    L.LEFT_SHOULDER,
    L.RIGHT_SHOULDER,
    L.LEFT_ELBOW,
    L.RIGHT_ELBOW,
    L.LEFT_HIP,
    L.RIGHT_HIP,
  ],
  evaluateFrame: ({ idx, angles, penalize }) => {
    const { leftShoulderAngle, rightShoulderAngle, torsoLean } = angles;
    const avgShoulder = (leftShoulderAngle + rightShoulderAngle) / 2;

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

    return {
      angles: {
        'Bahu Kiri': Math.round(leftShoulderAngle),
        'Bahu Kanan': Math.round(rightShoulderAngle),
      },
      repMetric: avgShoulder,
    };
  },
};
