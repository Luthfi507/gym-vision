import {
  Demo3DCameraPreset,
  ExerciseDefinition,
  MuscleGroupId,
} from '@/types/exercise';

export type UiCameraPreset = 'iso' | 'side' | 'front';
export type DemoRendererKind = 'vrm' | 'procedural3d' | 'canvas2d';

export interface MuscleVrmHighlightMapping {
  /** Case-insensitive mesh name substrings for anatomical/multi-mesh VRM models */
  meshHints: string[];
  /** Humanoid bone segment pairs used as subtle bone-segment markers when meshes are unified */
  bonePairs: Array<[string, string]>;
}

/**
 * Data-driven mapping from each MuscleGroupId to VRM mesh name hints and humanoid bone pairs.
 * Kept out of UI components so highlighting is purely declarative.
 */
export const MUSCLE_TO_VRM_MAPPING: Record<MuscleGroupId, MuscleVrmHighlightMapping> = {
  chest: {
    meshHints: ['chest', 'pectoral', 'pec', 'torso_upper'],
    bonePairs: [
      ['chest', 'leftUpperArm'],
      ['chest', 'rightUpperArm'],
    ],
  },
  back: {
    meshHints: ['back', 'lat', 'trap', 'rhomboid', 'spine'],
    bonePairs: [
      ['spine', 'upperChest'],
      ['chest', 'leftShoulder'],
      ['chest', 'rightShoulder'],
    ],
  },
  shoulders: {
    meshHints: ['shoulder', 'deltoid', 'delt'],
    bonePairs: [
      ['leftShoulder', 'leftUpperArm'],
      ['rightShoulder', 'rightUpperArm'],
    ],
  },
  arms: {
    meshHints: ['bicep', 'tricep', 'arm', 'forearm'],
    bonePairs: [
      ['leftUpperArm', 'leftLowerArm'],
      ['rightUpperArm', 'rightLowerArm'],
      ['leftLowerArm', 'leftHand'],
      ['rightLowerArm', 'rightHand'],
    ],
  },
  legs: {
    meshHints: ['quad', 'hamstring', 'glute', 'thigh', 'leg', 'calf'],
    bonePairs: [
      ['hips', 'leftUpperLeg'],
      ['hips', 'rightUpperLeg'],
      ['leftUpperLeg', 'leftLowerLeg'],
      ['rightUpperLeg', 'rightLowerLeg'],
      ['leftLowerLeg', 'leftFoot'],
      ['rightLowerLeg', 'rightFoot'],
    ],
  },
  core: {
    meshHints: ['ab', 'core', 'oblique', 'stomach', 'waist'],
    bonePairs: [
      ['hips', 'spine'],
      ['spine', 'chest'],
    ],
  },
};

export const MIN_PLAYBACK_SPEED = 0.5;
export const MAX_PLAYBACK_SPEED = 1.5;

/**
 * Clamps animation playback speed to the supported [0.5, 1.5] range.
 */
export function clampPlaybackSpeed(speed: number): number {
  if (!Number.isFinite(speed)) return 1;
  return Math.max(MIN_PLAYBACK_SPEED, Math.min(MAX_PLAYBACK_SPEED, speed));
}

/**
 * Clamps or wraps normalized timeline progress to [0, 1].
 */
export function clampTimelineProgress(progress: number, loop = false): number {
  if (!Number.isFinite(progress)) return 0;
  if (loop) {
    const wrapped = progress % 1;
    return wrapped < 0 ? wrapped + 1 : wrapped;
  }
  return Math.max(0, Math.min(1, progress));
}

/**
 * Resolves a public asset path (e.g. "/models/character.vrm") with an optional Next.js basePath.
 */
export function resolveVrmAssetUrl(
  assetPath: string,
  basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  const cleanPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  if (!cleanBase) return cleanPath;
  if (cleanPath.startsWith(`${cleanBase}/`)) return cleanPath;
  return `${cleanBase}${cleanPath}`;
}

/**
 * Maps exercise metadata cameraPreset ('side' | 'front' | 'three-quarter') to UI camera preset.
 */
export function mapDemo3DPresetToUiPreset(
  preset?: Demo3DCameraPreset
): UiCameraPreset {
  if (preset === 'side') return 'side';
  if (preset === 'front') return 'front';
  return 'iso';
}

/**
 * Pure renderer selection logic with guaranteed fallback to ProceduralDemoPlayer3D.
 */
export function resolveDemoRendererMode(
  exercise: Pick<ExerciseDefinition, 'demo3d'>,
  options: { renderMode: '3d' | '2d'; vrmFailed: boolean }
): DemoRendererKind {
  if (options.renderMode === '2d') return 'canvas2d';
  if (exercise.demo3d && !options.vrmFailed) return 'vrm';
  return 'procedural3d';
}

/**
 * Standard neutral studio camera positions for a ~1.65 m VRM humanoid standing at origin.
 */
export function getVrmCameraPosition(
  preset: UiCameraPreset
): [number, number, number] {
  if (preset === 'side') return [2.5, 1.05, 0.15];
  if (preset === 'front') return [0, 1.05, 2.55];
  return [1.65, 1.25, 2.1];
}

/**
 * Checks whether a Three.js mesh name matches any muscle highlight hint.
 */
export function matchesMeshHints(meshName: string, hints: string[]): boolean {
  if (!meshName || hints.length === 0) return false;
  const lower = meshName.toLowerCase();
  return hints.some((hint) => lower.includes(hint.toLowerCase()));
}
