import { POSE_LANDMARKS as L } from '@/types/pose';
import { calculateAngle3D, distance2D } from '../geometry';
import { ExerciseEvaluatorConfig } from './types';

export const chestFlyConfig: ExerciseEvaluatorConfig = {
  id: 'chest-fly',
  cameraView: 'front',
  repConfig: {
    direction: 'down-then-up',
    startThreshold: 130,
    peakThreshold: 38,
    resetThreshold: 140,
  },
  getRequiredLandmarks: () => [
    L.LEFT_SHOULDER,
    L.RIGHT_SHOULDER,
    L.LEFT_ELBOW,
    L.RIGHT_ELBOW,
    L.LEFT_WRIST,
    L.RIGHT_WRIST,
  ],
  evaluateFrame: ({ lm, minLandmarkVisibility, penalize }) => {
    const wristDist = distance2D(lm[L.LEFT_WRIST], lm[L.RIGHT_WRIST]);
    const shoulderWidth = Math.max(
      0.08,
      distance2D(lm[L.LEFT_SHOULDER], lm[L.RIGHT_SHOULDER])
    );
    const normalizedOpen = (wristDist / shoulderWidth) * 60;
    // Use 3D angle (x, y, z) to prevent front-camera 2D foreshortening when hands come forward
    const leftElbow3D = calculateAngle3D(
      lm[L.LEFT_SHOULDER],
      lm[L.LEFT_ELBOW],
      lm[L.LEFT_WRIST]
    );
    const rightElbow3D = calculateAngle3D(
      lm[L.RIGHT_SHOULDER],
      lm[L.RIGHT_ELBOW],
      lm[L.RIGHT_WRIST]
    );
    const avgElbow = (leftElbow3D + rightElbow3D) / 2;

    const avgShoulderY = (lm[L.LEFT_SHOULDER].y + lm[L.RIGHT_SHOULDER].y) / 2;
    const avgShoulderX = (lm[L.LEFT_SHOULDER].x + lm[L.RIGHT_SHOULDER].x) / 2;
    const avgShoulderZ =
      ((lm[L.LEFT_SHOULDER].z ?? 0) + (lm[L.RIGHT_SHOULDER].z ?? 0)) / 2;
    const avgWristY = (lm[L.LEFT_WRIST].y + lm[L.RIGHT_WRIST].y) / 2;
    const midWristX = (lm[L.LEFT_WRIST].x + lm[L.RIGHT_WRIST].x) / 2;
    const avgWristZ = ((lm[L.LEFT_WRIST].z ?? 0) + (lm[L.RIGHT_WRIST].z ?? 0)) / 2;

    const avgHipY = (lm[L.LEFT_HIP].y + lm[L.RIGHT_HIP].y) / 2;
    const hasVisibleHips =
      (lm[L.LEFT_HIP]?.visibility ?? 1) >= minLandmarkVisibility ||
      (lm[L.RIGHT_HIP]?.visibility ?? 1) >= minLandmarkVisibility;
    const torsoScale =
      hasVisibleHips && avgHipY > avgShoulderY + 0.05
        ? Math.max(shoulderWidth, avgHipY - avgShoulderY)
        : shoulderWidth * 1.45;

    if (avgWristY > avgShoulderY + torsoScale * 0.62) {
      penalize(
        {
          id: 'fly-hands-too-low',
          jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
          severity: 'error',
          message: 'Posisi tangan terlalu rendah! Angkat kedua tangan sejajar dada.',
          cue: 'Angkat tangan sejajar dada',
        },
        30
      );
    } else if (avgWristY < avgShoulderY - torsoScale * 0.28) {
      penalize(
        {
          id: 'fly-hands-too-high',
          jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
          severity: 'error',
          message: 'Posisi tangan terlalu tinggi di atas bahu. Arahkan gerakan tepat di depan dada.',
          cue: 'Turunkan tangan sejajar dada',
        },
        28
      );
    }

    const horizontalOffset = Math.abs(midWristX - avgShoulderX) / shoulderWidth;
    if (horizontalOffset > 0.55) {
      penalize(
        {
          id: 'fly-off-center',
          jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
          severity: 'error',
          message: 'Kedua tangan tidak sejajar di tengah depan dada.',
          cue: 'Pertemukan tangan di tengah dada',
        },
        26
      );
    }

    if (normalizedOpen < 85 && avgWristZ > avgShoulderZ + 0.02) {
      penalize(
        {
          id: 'fly-hands-not-forward',
          jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
          severity: 'error',
          message: 'Pertemukan kedua tangan di depan dada, bukan di belakang garis bahu.',
          cue: 'Pertemukan tangan di depan dada',
        },
        30
      );
    }

    const isArmsOpen = normalizedOpen >= 85;
    if ((isArmsOpen && avgElbow < 120) || (!isArmsOpen && avgElbow < 90)) {
      penalize(
        {
          id: 'fly-elbow-bend',
          jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
          severity: 'error',
          message: 'Siku terlalu menekuk — gerakan berubah seperti press. Jaga siku ~145°–165°.',
          cue: 'Jangan terlalu menekuk siku',
        },
        28
      );
    } else if (isArmsOpen && avgElbow < 132) {
      penalize(
        {
          id: 'fly-elbow-bend-warn',
          jointIndices: [L.LEFT_ELBOW, L.RIGHT_ELBOW],
          severity: 'warning',
          message: 'Siku agak menekuk, jaga bukaan lengan tetap lebar (~145°–165°).',
          cue: 'Buka sedikit sudut siku',
        },
        12
      );
    }

    const wristYDiff = Math.abs(lm[L.LEFT_WRIST].y - lm[L.RIGHT_WRIST].y);
    if (wristYDiff > 0.14) {
      penalize(
        {
          id: 'fly-asymmetry',
          jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
          severity: 'error',
          message: 'Tinggi kedua tangan sangat tidak simetris.',
          cue: 'Sejajarkan tinggi kedua tangan',
        },
        26
      );
    } else if (wristYDiff > 0.09) {
      penalize(
        {
          id: 'fly-asymmetry-warn',
          jointIndices: [L.LEFT_WRIST, L.RIGHT_WRIST],
          severity: 'warning',
          message: 'Tinggi kedua tangan kurang simetris.',
          cue: 'Sejajarkan kedua tangan',
        },
        14
      );
    }

    return {
      angles: {
        'Siku Rata-rata': Math.round(avgElbow),
        'Bukaan Lengan': Math.round(normalizedOpen),
      },
      repMetric: normalizedOpen,
    };
  },
};
