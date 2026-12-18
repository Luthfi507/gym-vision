import { ExerciseEvaluatorConfig } from './types';

export const forearmPlankConfig: ExerciseEvaluatorConfig = {
  id: 'forearm-plank',
  cameraView: 'side',
  getRequiredLandmarks: (idx) => [
    idx.shoulder,
    idx.elbow,
    idx.wrist,
    idx.hip,
    idx.ankle,
  ],
  evaluateFrame: ({ idx, angles, penalize }) => {
    const { bodyLineAngle, elbowAngle, torsoLean } = angles;
    const isHorizontal = torsoLean >= 55;
    const isElbowBentProperly = elbowAngle >= 55 && elbowAngle <= 135;
    const isGoodLine = bodyLineAngle >= 162 && bodyLineAngle <= 185;

    if (!isHorizontal) {
      penalize(
        {
          id: 'plank-posture',
          jointIndices: [idx.shoulder, idx.hip],
          severity: 'error',
          message: 'Posisi tubuh harus horizontal di matras untuk Forearm Plank.',
          cue: 'Ambil posisi plank horizontal',
        },
        40
      );
    }
    if (!isElbowBentProperly) {
      penalize(
        {
          id: 'plank-elbow',
          jointIndices: [idx.shoulder, idx.elbow, idx.wrist],
          severity: 'error',
          message: 'Tekuk siku sekitar 90° tepat di bawah bahu untuk Forearm Plank.',
          cue: 'Tumpu berat badan pada lengan bawah',
        },
        25
      );
    }
    if (!isGoodLine) {
      penalize(
        {
          id: 'plank-alignment',
          jointIndices: [idx.shoulder, idx.hip, idx.ankle],
          severity: 'error',
          message: 'Pinggul turun atau terlalu tinggi! Luruskan garis bahu–pinggul–kaki.',
          cue: 'Luruskan pinggul sejajar bahu',
        },
        35
      );
    }

    return {
      angles: {
        'Garis Tubuh': Math.round(bodyLineAngle),
        Siku: Math.round(elbowAngle),
      },
      isHoldingGoodForm: isHorizontal && isElbowBentProperly && isGoodLine,
    };
  },
};
