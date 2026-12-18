import { ExerciseEvaluatorConfig } from './types';

export const overheadTricepExtensionConfig: ExerciseEvaluatorConfig = {
  id: 'overhead-tricep-extension',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 145,
    peakThreshold: 80,
    resetThreshold: 155,
  },
  getRequiredLandmarks: (idx) => [idx.shoulder, idx.elbow, idx.wrist, idx.hip],
  evaluateFrame: ({ idx, angles, penalize }) => {
    const { elbowAngle, shoulderAngle, torsoLean } = angles;

    if (shoulderAngle < 135) {
      penalize(
        {
          id: 'tricep-arm-drop',
          jointIndices: [idx.shoulder, idx.elbow],
          severity: 'error',
          message: 'Lengan atas turun ke depan. Jaga siku mengarah lurus ke atas di samping telinga.',
          cue: 'Angkat siku mengarah ke atas',
        },
        28
      );
    }

    if (torsoLean > 20) {
      penalize(
        {
          id: 'tricep-torso-lean',
          jointIndices: [idx.shoulder, idx.hip],
          severity: 'error',
          message: 'Punggung condong. Kencangkan perut dan jaga torso tetap tegak.',
          cue: 'Tegakkan badan dan kencangkan perut',
        },
        26
      );
    }

    return {
      angles: {
        Siku: Math.round(elbowAngle),
        'Posisi Lengan Atas': Math.round(shoulderAngle),
      },
      repMetric: elbowAngle,
    };
  },
};
