import { ExerciseEvaluatorConfig } from './types';

export const pushUpConfig: ExerciseEvaluatorConfig = {
  id: 'push-up',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 145,
    peakThreshold: 95,
    resetThreshold: 155,
  },
  getRequiredLandmarks: (idx) => [
    idx.shoulder,
    idx.elbow,
    idx.wrist,
    idx.hip,
    idx.ankle,
  ],
  evaluateFrame: ({ idx, phase, angles, penalize }) => {
    const { elbowAngle, bodyLineAngle, torsoLean } = angles;

    if (torsoLean < 35) {
      penalize(
        {
          id: 'pushup-posture',
          jointIndices: [idx.shoulder, idx.hip],
          severity: 'error',
          message: 'Posisi tubuh harus horizontal (plank) untuk melakukan Push-Up.',
          cue: 'Ambil posisi plank horizontal',
        },
        35
      );
    }

    if (bodyLineAngle < 158) {
      penalize(
        {
          id: 'pushup-hip-sag',
          jointIndices: [idx.shoulder, idx.hip, idx.ankle],
          severity: 'error',
          message: 'Pinggul tidak segaris (turun atau terlalu menungging). Kencangkan core & glutes.',
          cue: 'Luruskan pinggul dan kencangkan perut',
        },
        30
      );
    } else if (bodyLineAngle < 166) {
      penalize(
        {
          id: 'pushup-hip-warn',
          jointIndices: [idx.hip],
          severity: 'warning',
          message: 'Sedikit lengkungan di pinggul, jaga garis tubuh tetap lurus.',
          cue: 'Kencangkan perut sedikit lagi',
        },
        12
      );
    }

    if (phase === 'eccentric' && elbowAngle > 100 && elbowAngle < 125) {
      penalize(
        {
          id: 'pushup-depth',
          jointIndices: [idx.elbow],
          severity: 'warning',
          message: 'Turunkan dada sedikit lebih dalam hingga siku ≤ 95°.',
          cue: 'Turun sedikit lebih dalam',
        },
        10
      );
    }

    return {
      angles: {
        Siku: Math.round(elbowAngle),
        'Garis Tubuh': Math.round(bodyLineAngle),
      },
      repMetric: elbowAngle,
    };
  },
};
