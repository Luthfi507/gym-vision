export type MuscleGroupId =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'legs'
  | 'core';

export interface MuscleGroup {
  id: MuscleGroupId;
  name: string;
  indonesianName: string;
  scientificName: string;
  color: string;
  accentHex: string;
  summary: string;
  anatomyDetails: string;
  biomechanicalFunction: string;
  injuryPreventionTips: string[];
  subMuscles: Array<{
    name: string;
    role: string;
  }>;
  bodyView: 'front' | 'back' | 'both';
}

export type ProceduralJointName =
  | 'head'
  | 'neck'
  | 'shoulderL'
  | 'shoulderR'
  | 'elbowL'
  | 'elbowR'
  | 'wristL'
  | 'wristR'
  | 'hipL'
  | 'hipR'
  | 'kneeL'
  | 'kneeR'
  | 'ankleL'
  | 'ankleR';

export interface JointPoint {
  x: number; // 0..1 normalized canvas coordinate
  y: number; // 0..1 normalized canvas coordinate
}

export interface ProceduralAngleHighlight {
  a: ProceduralJointName;
  b: ProceduralJointName;
  c: ProceduralJointName;
  label: string;
}

export interface ProceduralKeyframe {
  t: number; // 0.0 to 1.0
  phaseLabel: string;
  contractionLevel: number; // 0.0 to 1.0 (intensity of active muscle glow)
  joints: Record<ProceduralJointName, JointPoint>;
  highlightAngles?: ProceduralAngleHighlight[];
}

export interface ProceduralAnimationSpec {
  durationMs: number;
  viewBox: 'side' | 'front';
  prop?: 'floor' | 'bench' | 'barbell' | 'pullup-bar' | 'dumbbell' | 'cable';
  activeSegments: Array<[ProceduralJointName, ProceduralJointName]>;
  keyframes: ProceduralKeyframe[];
}

export type CameraView = 'side' | 'front' | 'either';

export interface CameraGuidance {
  distance: string;
  height: string;
  visibleParts: string;
}

export type Demo3DCameraPreset = 'side' | 'front' | 'three-quarter';

export interface VrmTargetAngleArc {
  /** Proximal VRM humanoid bone name (e.g. 'leftUpperLeg') */
  a: string;
  /** Vertex VRM humanoid bone name (e.g. 'leftLowerLeg') */
  b: string;
  /** Distal VRM humanoid bone name (e.g. 'leftFoot') */
  c: string;
  label: string;
}

export interface ExerciseDemo3DConfig {
  /** Path relative to public/, e.g. "/models/character.vrm" */
  model: string;
  /** Path relative to public/, e.g. "/models/squat.vrma" */
  clip: string;
  loop: boolean;
  cameraPreset: Demo3DCameraPreset;
  /** Optional mesh-name substrings to tint with subtle emissive highlight if separated */
  highlightMeshHints?: string[];
  /** Target joint angles rendered as thin 3D arcs/lines on the VRM rig */
  targetAngleArcs?: VrmTargetAngleArc[];
}

export interface ExerciseDefinition {
  id: string;
  name: string;
  muscleGroupId: MuscleGroupId;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  cameraView: CameraView;
  cameraSetupTip: string;
  cameraGuidance: CameraGuidance;
  isIsometric?: boolean;
  targetAnglesSummary: string;
  demo3d?: ExerciseDemo3DConfig;
  education: {
    overview: string;
    anatomyFocus: string;
    breathingTip: string;
    steps: string[];
    commonMistakes: Array<{
      mistake: string;
      fix: string;
    }>;
  };
  proceduralAnimation: ProceduralAnimationSpec;
}

export type TargetGoalType = 'reps' | 'time';

export interface WorkoutSessionRecord {
  id: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroupId: MuscleGroupId;
  mode: 'camera' | 'video';
  timestamp: string;
  reps: number;
  holdSeconds?: number;
  avgFormScore: number;
  durationSeconds: number;
  topIssues: string[];
  targetSets?: number;
  completedSets?: number;
  targetGoalType?: TargetGoalType;
  targetGoalValue?: number;
  goalAchieved?: boolean;
}
