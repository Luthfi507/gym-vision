import { ExerciseEvaluatorConfig } from './types';

export const bentOverRowConfig: ExerciseEvaluatorConfig = {
  id: 'bent-over-row',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 145,
    peakThreshold: 95,
    resetThreshold: 150,
  },
  getRequiredLandmarks: (idx) => [idx.shoulder, idx.elbow, idx.wrist, idx.hip],
  evaluateFrame: ({ idx, angles, penalize }) => {
    const { elbowAngle, torsoLean } = angles;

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

    return {
      angles: {
        Siku: Math.round(elbowAngle),
        'Kemiringan Punggung': Math.round(torsoLean),
      },
      repMetric: elbowAngle,
    };
  },
};
