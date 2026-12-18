import { ExerciseEvaluatorConfig } from './types';

export function createCurlConfig(id: string): ExerciseEvaluatorConfig {
  return {
    id,
    cameraView: 'side',
    repConfig: {
      direction: 'down-then-up',
      startThreshold: 140,
      peakThreshold: 55,
      resetThreshold: 150,
    },
    getRequiredLandmarks: (idx) => [idx.shoulder, idx.elbow, idx.wrist, idx.hip],
    evaluateFrame: ({ idx, angles, penalize }) => {
      const { elbowAngle, shoulderAngle, torsoLean } = angles;

      if (shoulderAngle > 34) {
        penalize(
          {
            id: 'curl-elbow-swing',
            jointIndices: [idx.shoulder, idx.elbow],
            severity: 'error',
            message: 'Siku maju/mengayun! Kunci lengan atas diam di samping tubuh.',
            cue: 'Kunci siku di samping tubuh',
          },
          28
        );
      }

      if (torsoLean > 20) {
        penalize(
          {
            id: 'curl-torso-swing',
            jointIndices: [idx.shoulder, idx.hip],
            severity: 'error',
            message: 'Torso terlalu mengayun. Kurangi momentum dan tegakkan punggung.',
            cue: 'Tegakkan punggung, jangan mengayun',
          },
          26
        );
      } else if (torsoLean > 14) {
        penalize(
          {
            id: 'curl-torso-warn',
            jointIndices: [idx.shoulder, idx.hip],
            severity: 'warning',
            message: 'Torso mulai ikut mengayun. Tegakkan punggung.',
            cue: 'Jaga punggung tetap tegak',
          },
          12
        );
      }

      return {
        angles: {
          Siku: Math.round(elbowAngle),
          'Stabilitas Bahu': Math.round(shoulderAngle),
        },
        repMetric: elbowAngle,
      };
    },
  };
}

export const bicepCurlConfig = createCurlConfig('bicep-curl');
