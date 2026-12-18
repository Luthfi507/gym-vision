import { ExerciseEvaluatorConfig } from './types';

export const crunchConfig: ExerciseEvaluatorConfig = {
  id: 'crunch',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 122,
    peakThreshold: 92,
    resetThreshold: 126,
  },
  getRequiredLandmarks: (idx) => [idx.shoulder, idx.hip, idx.knee],
  evaluateFrame: ({ idx, angles, penalize }) => {
    const { hipAngle, kneeAngle, torsoLean } = angles;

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

    return {
      angles: {
        'Fleksi Torso': Math.round(hipAngle),
      },
      repMetric: hipAngle,
    };
  },
};
