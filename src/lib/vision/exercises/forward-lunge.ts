import { POSE_LANDMARKS as L } from '@/types/pose';
import { calculateAngle } from '../geometry';
import { ExerciseEvaluatorConfig } from './types';

export const forwardLungeConfig: ExerciseEvaluatorConfig = {
  id: 'forward-lunge',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 150,
    peakThreshold: 100,
    resetThreshold: 158,
  },
  getRequiredLandmarks: (idx) => [
    idx.shoulder,
    idx.hip,
    L.LEFT_KNEE,
    L.LEFT_ANKLE,
    L.RIGHT_KNEE,
    L.RIGHT_ANKLE,
  ],
  evaluateFrame: ({ lm, idx, angles, penalize }) => {
    const { torsoLean } = angles;
    const leftKnee = calculateAngle(lm[L.LEFT_HIP], lm[L.LEFT_KNEE], lm[L.LEFT_ANKLE]);
    const rightKnee = calculateAngle(lm[L.RIGHT_HIP], lm[L.RIGHT_KNEE], lm[L.RIGHT_ANKLE]);
    const minKnee = Math.min(leftKnee, rightKnee);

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

    return {
      angles: {
        'Lutut Depan': Math.round(minKnee),
        'Tegak Torso': Math.round(torsoLean),
      },
      repMetric: minKnee,
    };
  },
};
