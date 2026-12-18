import { ExerciseEvaluatorConfig } from './types';

export const romanianDeadliftConfig: ExerciseEvaluatorConfig = {
  id: 'romanian-deadlift',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 158,
    peakThreshold: 110,
    resetThreshold: 165,
  },
  getRequiredLandmarks: (idx) => [idx.shoulder, idx.hip, idx.knee, idx.ankle],
  evaluateFrame: ({ idx, angles, penalize }) => {
    const { hipAngle, kneeAngle } = angles;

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

    return {
      angles: {
        'Hip Hinge': Math.round(hipAngle),
        Lutut: Math.round(kneeAngle),
      },
      repMetric: hipAngle,
    };
  },
};
