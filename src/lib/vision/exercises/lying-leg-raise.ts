import { ExerciseEvaluatorConfig } from './types';

export const lyingLegRaiseConfig: ExerciseEvaluatorConfig = {
  id: 'lying-leg-raise',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 150,
    peakThreshold: 105,
    resetThreshold: 158,
  },
  getRequiredLandmarks: (idx) => [idx.shoulder, idx.hip, idx.knee, idx.ankle],
  evaluateFrame: ({ idx, angles, penalize }) => {
    const { bodyLineAngle, kneeAngle, torsoLean } = angles;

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

    return {
      angles: {
        Pinggul: Math.round(bodyLineAngle),
        Lutut: Math.round(kneeAngle),
      },
      repMetric: bodyLineAngle,
    };
  },
};
