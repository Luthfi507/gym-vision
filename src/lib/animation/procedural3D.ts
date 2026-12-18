import {
  ProceduralAnimationSpec,
  ProceduralJointName,
} from '@/types/exercise';
import {
  InterpolatedPose,
  interpolateProceduralPose,
} from './proceduralRenderer';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Pose3D {
  joints: Record<ProceduralJointName, Vec3>;
  phaseLabel: string;
  contractionLevel: number;
}

const WORLD_SCALE = 2.15;
const FLOOR_Y_2D = 0.9;

const SIDE_Z_OFFSETS: Record<ProceduralJointName, number> = {
  head: 0,
  neck: 0,
  shoulderL: 0.19,
  shoulderR: -0.19,
  elbowL: 0.22,
  elbowR: -0.22,
  wristL: 0.21,
  wristR: -0.21,
  hipL: 0.11,
  hipR: -0.11,
  kneeL: 0.12,
  kneeR: -0.12,
  ankleL: 0.12,
  ankleR: -0.12,
};

const ALL_JOINTS: ProceduralJointName[] = [
  'head',
  'neck',
  'shoulderL',
  'shoulderR',
  'elbowL',
  'elbowR',
  'wristL',
  'wristR',
  'hipL',
  'hipR',
  'kneeL',
  'kneeR',
  'ankleL',
  'ankleR',
];

/**
 * Projects a 2D interpolated procedural pose into true 3D Three.js world space
 * (Y-up, floor at y = 0, anatomically separated left/right depth).
 */
export function projectPoseTo3D(
  spec: ProceduralAnimationSpec,
  pose2D: InterpolatedPose
): Pose3D {
  const joints = {} as Record<ProceduralJointName, Vec3>;

  if (spec.viewBox === 'side') {
    for (const name of ALL_JOINTS) {
      let pt = pose2D.joints[name];

      // Remove subtle 2D pseudo-depth offset (+0.015, -0.008) on right-side joints
      // unless they represent a genuinely staggered stance (e.g. Forward Lunge).
      if (name.endsWith('R')) {
        const leftName = `${name.slice(0, -1)}L` as ProceduralJointName;
        const leftPt = pose2D.joints[leftName];
        if (leftPt) {
          const dx = Math.abs(pt.x - leftPt.x);
          const dy = Math.abs(pt.y - leftPt.y);
          if (dx < 0.025 && dy < 0.025) {
            pt = leftPt;
          }
        }
      }

      joints[name] = {
        x: (pt.x - 0.5) * WORLD_SCALE,
        y: Math.max(0.03, (FLOOR_Y_2D - pt.y) * WORLD_SCALE),
        z: SIDE_Z_OFFSETS[name],
      };
    }
  } else {
    // Front-view exercise: X is left-right, Y is up, Z adds natural forward arc depth
    const wristSpan = Math.abs(pose2D.joints.wristR.x - pose2D.joints.wristL.x);
    const forwardReach = Math.max(0, 0.34 * (1 - Math.min(1, wristSpan / 0.72)));

    for (const name of ALL_JOINTS) {
      const pt = pose2D.joints[name];
      let z = 0;
      if (name === 'wristL' || name === 'wristR') {
        z = spec.prop === 'cable' ? 0.12 + forwardReach : 0.06;
      } else if (name === 'elbowL' || name === 'elbowR') {
        z = spec.prop === 'cable' ? 0.05 + forwardReach * 0.55 : 0.02;
      } else if (name === 'head') {
        z = 0.02;
      }

      joints[name] = {
        x: (pt.x - 0.5) * WORLD_SCALE,
        y: Math.max(0.03, (FLOOR_Y_2D - pt.y) * WORLD_SCALE),
        z,
      };
    }
  }

  return {
    joints,
    phaseLabel: pose2D.phaseLabel,
    contractionLevel: pose2D.contractionLevel,
  };
}

/**
 * Convenience helper to sample a 3D pose directly at progress t in [0, 1].
 */
export function sampleProceduralPose3D(
  spec: ProceduralAnimationSpec,
  progress: number
): Pose3D {
  const pose2D = interpolateProceduralPose(spec, progress);
  return projectPoseTo3D(spec, pose2D);
}

/**
 * Computes midpoint and Euclidean length between two 3D points.
 */
export function segmentMetrics3D(a: Vec3, b: Vec3): {
  mid: [number, number, number];
  length: number;
  dir: [number, number, number];
} {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dy, dz);
  const safeLen = Math.max(1e-5, length);
  return {
    mid: [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2],
    length,
    dir: [dx / safeLen, dy / safeLen, dz / safeLen],
  };
}
