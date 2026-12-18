import { ExerciseEvaluatorConfig } from './types';

export const squatConfig: ExerciseEvaluatorConfig = {
  id: 'squat',
  cameraView: 'side',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 155,
    peakThreshold: 98,
    resetThreshold: 162,
  },
  getRequiredLandmarks: (idx) => [idx.shoulder, idx.hip, idx.knee, idx.ankle],
  evaluateFrame: ({ idx, phase, angles, penalize }) => {
    const { kneeAngle, hipAngle, torsoLean } = angles;

    if (torsoLean > 46) {
      penalize(
        {
          id: 'squat-forward-lean',
          jointIndices: [idx.shoulder, idx.hip],
          severity: 'error',
          message: 'Torso terlalu membungkuk ke depan (> 45°). Busungkan dada dan aktifkan core.',
          cue: 'Tegakkan dada, jangan terlalu membungkuk',
        },
        28
      );
    } else if (torsoLean > 38) {
      penalize(
        {
          id: 'squat-lean-warn',
          jointIndices: [idx.shoulder, idx.hip],
          severity: 'warning',
          message: 'Dada mulai turun ke depan, jaga pandangan lurus.',
          cue: 'Jaga dada tetap terbuka',
        },
        10
      );
    }

    if (phase === 'eccentric' && kneeAngle > 100 && kneeAngle < 125) {
      penalize(
        {
          id: 'squat-depth',
          jointIndices: [idx.hip, idx.knee],
          severity: 'warning',
          message: 'Turunkan pinggul sedikit lagi hingga paha sejajar lantai (lutut ≤ 95°).',
          cue: 'Turun lebih dalam lagi',
        },
        12
      );
    }

    return {
      angles: {
        Lutut: Math.round(kneeAngle),
        Pinggul: Math.round(hipAngle),
        'Kemiringan Torso': Math.round(torsoLean),
      },
      repMetric: kneeAngle,
    };
  },
};
