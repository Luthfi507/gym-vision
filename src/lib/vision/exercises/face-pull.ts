import { ExerciseEvaluatorConfig } from './types';

export const facePullConfig: ExerciseEvaluatorConfig = {
  id: 'face-pull',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 145,
    peakThreshold: 95,
    resetThreshold: 150,
  },
  getRequiredLandmarks: (idx) => [idx.shoulder, idx.elbow, idx.wrist, idx.hip],
  evaluateFrame: ({ lm, idx, angles, penalize }) => {
    const { elbowAngle, torsoLean } = angles;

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

    return {
      angles: {
        Siku: Math.round(elbowAngle),
        'Kemiringan Torso': Math.round(torsoLean),
      },
      repMetric: elbowAngle,
    };
  },
};
