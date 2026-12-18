import { ExerciseEvaluatorConfig } from './types';

export const frontRaiseConfig: ExerciseEvaluatorConfig = {
  id: 'front-raise',
  cameraView: 'side',
  repConfig: {
    direction: 'up-then-down',
    startThreshold: 30,
    peakThreshold: 78,
    resetThreshold: 26,
  },
  getRequiredLandmarks: (idx) => [idx.shoulder, idx.elbow, idx.wrist, idx.hip],
  evaluateFrame: ({ idx, angles, penalize }) => {
    const { shoulderAngle, elbowAngle, torsoLean } = angles;

    if (torsoLean > 18) {
      penalize(
        {
          id: 'frontraise-swing',
          jointIndices: [idx.shoulder, idx.hip],
          severity: 'error',
          message: 'Badan mengayun untuk mengangkat beban. Stabilkan core.',
          cue: 'Jangan mengayunkan badan',
        },
        28
      );
    }

    if (shoulderAngle > 115) {
      penalize(
        {
          id: 'frontraise-too-high',
          jointIndices: [idx.shoulder, idx.elbow],
          severity: 'error',
          message: 'Lengan terangkat terlalu tinggi (> 115°). Cukup sejajar bahu (~90°).',
          cue: 'Cukup angkat sejajar bahu',
        },
        26
      );
    }

    if (elbowAngle < 125) {
      penalize(
        {
          id: 'frontraise-elbow-bend',
          jointIndices: [idx.elbow],
          severity: 'error',
          message: 'Siku terlalu menekuk. Jaga lengan hampir lurus saat mengangkat ke depan.',
          cue: 'Luruskan lengan ke depan',
        },
        26
      );
    }

    return {
      angles: {
        Bahu: Math.round(shoulderAngle),
        'Tegak Torso': Math.round(torsoLean),
      },
      repMetric: shoulderAngle,
    };
  },
};
