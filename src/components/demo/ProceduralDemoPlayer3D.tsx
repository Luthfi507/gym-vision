'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Grid, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  ExerciseDefinition,
  MuscleGroupId,
  ProceduralJointName,
} from '@/types/exercise';
import { MUSCLE_GROUP_MAP } from '@/data/muscles';
import {
  Pose3D,
  sampleProceduralPose3D,
  segmentMetrics3D,
  Vec3,
} from '@/lib/animation/procedural3D';

export type DemoCameraPreset = 'iso' | 'side' | 'front';

interface ProceduralDemoPlayer3DProps {
  exercise: ExerciseDefinition;
  progressRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  speed: number;
  showMuscleGlow: boolean;
  cameraPreset: DemoCameraPreset;
  compact?: boolean;
  onTick?: (progress: number, phaseLabel: string, contractionPct: number) => void;
}

interface LimbSpec {
  a: ProceduralJointName;
  b: ProceduralJointName;
  radius: number;
  muscleGroup: MuscleGroupId | 'base';
}

const LIMB_SPECS: LimbSpec[] = [
  { a: 'shoulderL', b: 'elbowL', radius: 0.052, muscleGroup: 'arms' },
  { a: 'elbowL', b: 'wristL', radius: 0.039, muscleGroup: 'arms' },
  { a: 'shoulderR', b: 'elbowR', radius: 0.052, muscleGroup: 'arms' },
  { a: 'elbowR', b: 'wristR', radius: 0.039, muscleGroup: 'arms' },
  { a: 'hipL', b: 'kneeL', radius: 0.074, muscleGroup: 'legs' },
  { a: 'kneeL', b: 'ankleL', radius: 0.051, muscleGroup: 'legs' },
  { a: 'hipR', b: 'kneeR', radius: 0.074, muscleGroup: 'legs' },
  { a: 'kneeR', b: 'ankleR', radius: 0.051, muscleGroup: 'legs' },
  { a: 'neck', b: 'head', radius: 0.048, muscleGroup: 'base' },
];

const UP_VEC = new THREE.Vector3(0, 1, 0);
const BASE_MUSCLE_COLOR = new THREE.Color('#94a3b8');
const BASE_STRUCT_COLOR = new THREE.Color('#cbd5e1');
const ZERO_COLOR = new THREE.Color('#000000');

const SUPINE_EXERCISES = new Set([
  'dumbbell-bench-press',
  'lying-leg-raise',
  'crunch',
]);

function getPresetCameraPos(
  viewBox: 'side' | 'front',
  preset: DemoCameraPreset
): [number, number, number] {
  if (preset === 'side') {
    return viewBox === 'side' ? [0, 1.05, 2.85] : [2.85, 1.05, 0];
  }
  if (preset === 'front') {
    return viewBox === 'front' ? [0, 1.05, 2.85] : [-2.85, 1.05, 0];
  }
  return viewBox === 'side' ? [-1.55, 1.45, 2.45] : [1.55, 1.45, 2.45];
}

function DemoCameraRig({
  viewBox,
  preset,
}: {
  viewBox: 'side' | 'front';
  preset: DemoCameraPreset;
}) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(...getPresetCameraPos(viewBox, preset)));
  const isMoving = useRef(false);

  useEffect(() => {
    targetPos.current.set(...getPresetCameraPos(viewBox, preset));
    isMoving.current = true;
  }, [viewBox, preset]);

  useFrame((_, delta) => {
    if (!isMoving.current) return;
    camera.position.lerp(targetPos.current, Math.min(1, delta * 5.5));
    if (camera.position.distanceTo(targetPos.current) < 0.03) {
      isMoving.current = false;
    }
  });

  return null;
}

function isSegmentActive(
  activeSegments: Array<[ProceduralJointName, ProceduralJointName]>,
  a: ProceduralJointName,
  b: ProceduralJointName
): boolean {
  const normalize = (j: ProceduralJointName) => j.replace(/[LR]$/, '');
  const na = normalize(a);
  const nb = normalize(b);
  return activeSegments.some(([sa, sb]) => {
    const nsa = normalize(sa);
    const nsb = normalize(sb);
    return (na === nsa && nb === nsb) || (na === nsb && nb === nsa);
  });
}

function KinematicAvatar3D({
  exercise,
  progressRef,
  isPlaying,
  speed,
  showMuscleGlow,
  accentHex,
  onTick,
}: {
  exercise: ExerciseDefinition;
  progressRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  speed: number;
  showMuscleGlow: boolean;
  accentHex: string;
  onTick?: (progress: number, phaseLabel: string, contractionPct: number) => void;
}) {
  const limbRefs = useRef<Array<THREE.Mesh | null>>([]);
  const shoulderCapLRef = useRef<THREE.Mesh | null>(null);
  const shoulderCapRRef = useRef<THREE.Mesh | null>(null);
  const headRef = useRef<THREE.Mesh | null>(null);
  const footLRef = useRef<THREE.Mesh | null>(null);
  const footRRef = useRef<THREE.Mesh | null>(null);
  const torsoGroupRef = useRef<THREE.Group | null>(null);
  const barbellRef = useRef<THREE.Group | null>(null);
  const dumbbellLRef = useRef<THREE.Group | null>(null);
  const dumbbellRRef = useRef<THREE.Group | null>(null);
  const lastUiSyncRef = useRef<number>(0);

  const sharedMats = useMemo(
    () => ({
      chest: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.42, metalness: 0.14 }),
      back: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.42, metalness: 0.14 }),
      core: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.42, metalness: 0.14 }),
      glutes: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.42, metalness: 0.14 }),
      shoulders: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.42, metalness: 0.14 }),
    }),
    []
  );

  useEffect(() => {
    return () => {
      Object.values(sharedMats).forEach((m) => m.dispose());
    };
  }, [sharedMats]);

  const activeLimbFlags = useMemo(
    () =>
      LIMB_SPECS.map(
        (s) =>
          s.muscleGroup === exercise.muscleGroupId ||
          isSegmentActive(exercise.proceduralAnimation.activeSegments, s.a, s.b)
      ),
    [exercise.muscleGroupId, exercise.proceduralAnimation.activeSegments]
  );

  const accentColor = useMemo(() => new THREE.Color(accentHex), [accentHex]);
  const dirVec = useMemo(() => new THREE.Vector3(), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);
  const basisX = useMemo(() => new THREE.Vector3(), []);
  const basisY = useMemo(() => new THREE.Vector3(), []);
  const basisZ = useMemo(() => new THREE.Vector3(), []);
  const basisMat = useMemo(() => new THREE.Matrix4(), []);

  const updateGroupMaterial = (
    mat: THREE.MeshStandardMaterial | null,
    isActive: boolean,
    contraction: number
  ) => {
    if (!mat) return;
    if (isActive && showMuscleGlow) {
      mat.color.copy(accentColor);
      mat.emissive.copy(accentColor);
      mat.emissiveIntensity = 0.32 + contraction * 0.58;
      mat.roughness = 0.3;
    } else {
      mat.color.copy(BASE_MUSCLE_COLOR);
      mat.emissive.copy(ZERO_COLOR);
      mat.emissiveIntensity = 0;
      mat.roughness = 0.42;
    }
  };

  const applyPose = (pose: Pose3D) => {
    const mg = exercise.muscleGroupId;

    // 1. Update sculpted volumetric capsule limbs
    LIMB_SPECS.forEach((spec, idx) => {
      const mesh = limbRefs.current[idx];
      if (!mesh) return;
      const a = pose.joints[spec.a];
      const b = pose.joints[spec.b];
      const { mid, length, dir } = segmentMetrics3D(a, b);
      mesh.position.set(mid[0], mid[1], mid[2]);
      dirVec.set(dir[0], dir[1], dir[2]);
      quat.setFromUnitVectors(UP_VEC, dirVec);
      mesh.quaternion.copy(quat);
      // Capsule has total base height = 1.0 (0.6 body + 2*0.2 caps); scale Y to match joint span
      mesh.scale.set(1, Math.max(0.12, length), 1);

      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (spec.muscleGroup === 'base') {
        mat.color.copy(BASE_STRUCT_COLOR);
        mat.emissive.copy(ZERO_COLOR);
        mat.emissiveIntensity = 0;
      } else {
        updateGroupMaterial(mat, activeLimbFlags[idx], pose.contractionLevel);
      }
    });

    // 2. Update sculpted Deltoid shoulder caps
    if (shoulderCapLRef.current) {
      const sL = pose.joints.shoulderL;
      shoulderCapLRef.current.position.set(sL.x, sL.y, sL.z);
    }
    if (shoulderCapRRef.current) {
      const sR = pose.joints.shoulderR;
      shoulderCapRRef.current.position.set(sR.x, sR.y, sR.z);
    }
    updateGroupMaterial(
      sharedMats.shoulders,
      mg === 'shoulders',
      pose.contractionLevel
    );

    // 3. Update sculpted anatomical torso group (Chest, Back/Lats, Core/Abs, Pelvis/Glutes)
    if (torsoGroupRef.current) {
      const sL = pose.joints.shoulderL;
      const sR = pose.joints.shoulderR;
      const hL = pose.joints.hipL;
      const hR = pose.joints.hipR;

      const sMid: Vec3 = {
        x: (sL.x + sR.x) / 2,
        y: (sL.y + sR.y) / 2,
        z: (sL.z + sR.z) / 2,
      };
      const hMid: Vec3 = {
        x: (hL.x + hR.x) / 2,
        y: (hL.y + hR.y) / 2,
        z: (hL.z + hR.z) / 2,
      };

      const { mid, length, dir } = segmentMetrics3D(hMid, sMid);
      torsoGroupRef.current.position.set(mid[0], mid[1], mid[2]);

      // Build orthonormal anatomical torso frame:
      // Y = spine up (hipMid -> shoulderMid), Z = chest forward
      basisY.set(dir[0], dir[1], dir[2]).normalize();
      const flipSideForward =
        exercise.proceduralAnimation.viewBox === 'side' &&
        !SUPINE_EXERCISES.has(exercise.id);

      if (flipSideForward) {
        basisX.set(sL.x - sR.x, sL.y - sR.y, sL.z - sR.z);
      } else {
        basisX.set(sR.x - sL.x, sR.y - sL.y, sR.z - sL.z);
      }
      if (basisX.lengthSq() < 1e-5) {
        basisX.set(1, 0, 0);
      } else {
        basisX.normalize();
      }
      // Forward (+Z) = X × Y
      basisZ.crossVectors(basisX, basisY).normalize();
      // Re-orthogonalize X = Y × Z
      basisX.crossVectors(basisY, basisZ).normalize();

      basisMat.makeBasis(basisX, basisY, basisZ);
      torsoGroupRef.current.quaternion.setFromRotationMatrix(basisMat);

      const torsoScaleY = Math.max(0.55, length / 0.5);
      torsoGroupRef.current.scale.set(1, torsoScaleY, 1);
    }

    updateGroupMaterial(sharedMats.chest, mg === 'chest', pose.contractionLevel);
    updateGroupMaterial(sharedMats.back, mg === 'back', pose.contractionLevel);
    updateGroupMaterial(sharedMats.core, mg === 'core', pose.contractionLevel);
    updateGroupMaterial(sharedMats.glutes, mg === 'legs', pose.contractionLevel);

    // 4. Update head & feet
    if (headRef.current) {
      const h = pose.joints.head;
      headRef.current.position.set(h.x, h.y, h.z);
    }
    if (footLRef.current) {
      const aL = pose.joints.ankleL;
      footLRef.current.position.set(aL.x, Math.max(0.03, aL.y - 0.02), aL.z);
    }
    if (footRRef.current) {
      const aR = pose.joints.ankleR;
      footRRef.current.position.set(aR.x, Math.max(0.03, aR.y - 0.02), aR.z);
    }

    // 5. Update 3D Barbell & Dumbbell props
    if (barbellRef.current) {
      const wL = pose.joints.wristL;
      const wR = pose.joints.wristR;
      barbellRef.current.position.set(
        (wL.x + wR.x) / 2,
        (wL.y + wR.y) / 2,
        (wL.z + wR.z) / 2
      );
      barbellRef.current.rotation.set(
        exercise.proceduralAnimation.viewBox === 'side' ? Math.PI / 2 : 0,
        0,
        exercise.proceduralAnimation.viewBox === 'front' ? Math.PI / 2 : 0
      );
    }

    if (dumbbellLRef.current) {
      const wL = pose.joints.wristL;
      dumbbellLRef.current.position.set(wL.x, wL.y, wL.z);
    }
    if (dumbbellRRef.current) {
      const wR = pose.joints.wristR;
      dumbbellRRef.current.position.set(wR.x, wR.y, wR.z);
    }
  };

  useFrame((state, delta) => {
    if (isPlaying) {
      const step = (delta * 1000 * speed) / exercise.proceduralAnimation.durationMs;
      progressRef.current = (progressRef.current + step) % 1;
    }

    const pose = sampleProceduralPose3D(
      exercise.proceduralAnimation,
      progressRef.current
    );
    applyPose(pose);

    const now = state.clock.elapsedTime;
    if (onTick && now - lastUiSyncRef.current > 0.05) {
      lastUiSyncRef.current = now;
      onTick(
        progressRef.current,
        pose.phaseLabel,
        Math.round(pose.contractionLevel * 100)
      );
    }
  });

  const prop = exercise.proceduralAnimation.prop;

  return (
    <group>
      {/* Sculpted Volumetric Capsule Limbs (Arms, Forearms, Thighs, Calves, Neck) */}
      {LIMB_SPECS.map((spec, idx) => (
        <mesh
          key={`${spec.a}-${spec.b}`}
          ref={(el) => {
            limbRefs.current[idx] = el;
          }}
          castShadow
        >
          <capsuleGeometry args={[spec.radius, 0.72, 10, 16]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.42} metalness={0.14} />
        </mesh>
      ))}

      {/* Sculpted Deltoid Shoulder Caps (matching MuscleBodyMap3D) */}
      <mesh
        ref={shoulderCapLRef}
        scale={[1.05, 1.12, 1.0]}
        material={sharedMats.shoulders}
        castShadow
      >
        <sphereGeometry args={[0.076, 18, 18]} />
      </mesh>
      <mesh
        ref={shoulderCapRRef}
        scale={[1.05, 1.12, 1.0]}
        material={sharedMats.shoulders}
        castShadow
      >
        <sphereGeometry args={[0.076, 18, 18]} />
      </mesh>

      {/* Sculpted Anatomical Torso Rig (matches MuscleBodyMap3D visual style) */}
      <group ref={torsoGroupRef}>
        {/* Inner Torso Core Frame */}
        <mesh position={[0, 0.02, 0]} castShadow>
          <boxGeometry args={[0.28, 0.42, 0.15]} />
          <meshStandardMaterial color="#64748b" roughness={0.55} metalness={0.15} />
        </mesh>
        {/* Pelvis */}
        <mesh position={[0, -0.23, 0]} castShadow>
          <boxGeometry args={[0.28, 0.13, 0.16]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.42} metalness={0.18} />
        </mesh>

        {/* CHEST (Pectoralis Major L/R) */}
        <mesh
          position={[-0.08, 0.14, 0.088]}
          scale={[1.05, 0.78, 0.52]}
          material={sharedMats.chest}
          castShadow
        >
          <sphereGeometry args={[0.088, 16, 16]} />
        </mesh>
        <mesh
          position={[0.08, 0.14, 0.088]}
          scale={[1.05, 0.78, 0.52]}
          material={sharedMats.chest}
          castShadow
        >
          <sphereGeometry args={[0.088, 16, 16]} />
        </mesh>

        {/* BACK (Traps + V-taper Lats L/R) */}
        <mesh
          position={[0, 0.24, -0.05]}
          scale={[1.45, 0.65, 0.6]}
          material={sharedMats.back}
          castShadow
        >
          <sphereGeometry args={[0.085, 16, 16]} />
        </mesh>
        <mesh
          position={[-0.1, 0.06, -0.078]}
          rotation={[0, 0, -0.18]}
          scale={[0.82, 1.45, 0.52]}
          material={sharedMats.back}
          castShadow
        >
          <sphereGeometry args={[0.088, 16, 16]} />
        </mesh>
        <mesh
          position={[0.1, 0.06, -0.078]}
          rotation={[0, 0, 0.18]}
          scale={[0.82, 1.45, 0.52]}
          material={sharedMats.back}
          castShadow
        >
          <sphereGeometry args={[0.088, 16, 16]} />
        </mesh>

        {/* CORE (Sculpted Abs) */}
        {[0.0, -0.085, -0.165].map((y) => (
          <React.Fragment key={y}>
            <mesh
              position={[-0.044, y, 0.085]}
              scale={[0.88, 0.7, 0.45]}
              material={sharedMats.core}
              castShadow
            >
              <sphereGeometry args={[0.044, 12, 12]} />
            </mesh>
            <mesh
              position={[0.044, y, 0.085]}
              scale={[0.88, 0.7, 0.45]}
              material={sharedMats.core}
              castShadow
            >
              <sphereGeometry args={[0.044, 12, 12]} />
            </mesh>
          </React.Fragment>
        ))}

        {/* GLUTES */}
        <mesh
          position={[-0.08, -0.24, -0.075]}
          scale={[0.95, 1.0, 0.8]}
          material={sharedMats.glutes}
          castShadow
        >
          <sphereGeometry args={[0.08, 14, 14]} />
        </mesh>
        <mesh
          position={[0.08, -0.24, -0.075]}
          scale={[0.95, 1.0, 0.8]}
          material={sharedMats.glutes}
          castShadow
        >
          <sphereGeometry args={[0.08, 14, 14]} />
        </mesh>
      </group>

      {/* Head (matching MuscleBodyMap3D high-contrast slate) */}
      <mesh ref={headRef} castShadow>
        <sphereGeometry args={[0.112, 22, 22]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.42} metalness={0.18} />
      </mesh>

      {/* Feet */}
      <mesh ref={footLRef} castShadow>
        <boxGeometry args={[0.08, 0.048, 0.16]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.45} metalness={0.18} />
      </mesh>
      <mesh ref={footRRef} castShadow>
        <boxGeometry args={[0.08, 0.048, 0.16]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.45} metalness={0.18} />
      </mesh>

      {/* Dynamic 3D Props */}
      {prop === 'barbell' && (
        <group ref={barbellRef}>
          <mesh castShadow>
            <cylinderGeometry args={[0.016, 0.016, 1.35, 12]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.56, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.14, 0.045, 20]} />
            <meshStandardMaterial color="#475569" metalness={0.35} roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.56, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.14, 0.045, 20]} />
            <meshStandardMaterial color="#475569" metalness={0.35} roughness={0.45} />
          </mesh>
        </group>
      )}

      {prop === 'dumbbell' && (
        <>
          <group ref={dumbbellLRef}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.016, 0.016, 0.24, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.2} />
            </mesh>
            <mesh position={[-0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.045, 16]} />
              <meshStandardMaterial color="#475569" metalness={0.35} roughness={0.45} />
            </mesh>
            <mesh position={[0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.045, 16]} />
              <meshStandardMaterial color="#475569" metalness={0.35} roughness={0.45} />
            </mesh>
          </group>
          <group ref={dumbbellRRef}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.016, 0.016, 0.24, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.2} />
            </mesh>
            <mesh position={[-0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.045, 16]} />
              <meshStandardMaterial color="#475569" metalness={0.35} roughness={0.45} />
            </mesh>
            <mesh position={[0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.045, 16]} />
              <meshStandardMaterial color="#475569" metalness={0.35} roughness={0.45} />
            </mesh>
          </group>
        </>
      )}

      {/* Static 3D Gym Props */}
      {prop === 'bench' && (
        <group position={[-0.18, 0.44, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.15, 0.09, 0.38]} />
            <meshStandardMaterial color="#334155" roughness={0.6} metalness={0.15} />
          </mesh>
          <mesh position={[-0.42, -0.22, 0]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.3]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0.42, -0.22, 0]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.3]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      )}

      {prop === 'pullup-bar' && (
        <group>
          <mesh position={[0, 1.62, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 1.4, 16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.2} />
          </mesh>
          <mesh position={[-0.7, 0.81, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.028, 1.64, 12]} />
            <meshStandardMaterial color="#64748b" metalness={0.55} roughness={0.35} />
          </mesh>
          <mesh position={[0.7, 0.81, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.028, 1.64, 12]} />
            <meshStandardMaterial color="#64748b" metalness={0.55} roughness={0.35} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function ProceduralDemoPlayer3D({
  exercise,
  progressRef,
  isPlaying,
  speed,
  showMuscleGlow,
  cameraPreset,
  compact = false,
  onTick,
}: ProceduralDemoPlayer3DProps) {
  const muscle = MUSCLE_GROUP_MAP[exercise.muscleGroupId];
  const initialCam = getPresetCameraPos(
    exercise.proceduralAnimation.viewBox,
    cameraPreset
  );

  return (
    <div
      className={`relative w-full bg-gradient-to-b from-[#1e293b] via-[#172133] to-[#0f172a] ${
        compact ? 'h-[220px]' : 'h-[340px]'
      }`}
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: initialCam, fov: 40 }}>
        <color attach="background" args={['#182235']} />
        <hemisphereLight args={['#f1f5f9', '#334155', 1.15]} />
        <directionalLight position={[4, 6, 4]} intensity={1.75} castShadow />
        <directionalLight position={[-4, 4, -4]} intensity={1.15} color="#bfdbfe" />
        <pointLight position={[0, 2.2, 2]} intensity={0.6} color={muscle.accentHex} />

        <Grid
          position={[0, 0, 0]}
          args={[8, 8]}
          cellSize={0.35}
          cellThickness={0.6}
          cellColor="#334155"
          sectionSize={1.4}
          sectionThickness={1}
          sectionColor="#475569"
          fadeDistance={6}
          infiniteGrid
        />

        <KinematicAvatar3D
          exercise={exercise}
          progressRef={progressRef}
          isPlaying={isPlaying}
          speed={speed}
          showMuscleGlow={showMuscleGlow}
          accentHex={muscle.accentHex}
          onTick={onTick}
        />

        <ContactShadows
          position={[0, 0.005, 0]}
          opacity={0.55}
          scale={4}
          blur={2.2}
          far={2.5}
        />

        <DemoCameraRig
          viewBox={exercise.proceduralAnimation.viewBox}
          preset={cameraPreset}
        />
        <OrbitControls
          target={[0, 0.85, 0]}
          enablePan={false}
          minDistance={1.5}
          maxDistance={4.8}
          maxPolarAngle={Math.PI * 0.49}
        />
      </Canvas>
    </div>
  );
}
