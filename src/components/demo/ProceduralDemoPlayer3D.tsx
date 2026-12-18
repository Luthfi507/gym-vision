'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Grid, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  ExerciseDefinition,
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

const BONE_SPECS: Array<{
  a: ProceduralJointName;
  b: ProceduralJointName;
  radius: number;
}> = [
  { a: 'neck', b: 'shoulderL', radius: 0.036 },
  { a: 'neck', b: 'shoulderR', radius: 0.036 },
  { a: 'shoulderL', b: 'elbowL', radius: 0.044 },
  { a: 'elbowL', b: 'wristL', radius: 0.034 },
  { a: 'shoulderR', b: 'elbowR', radius: 0.044 },
  { a: 'elbowR', b: 'wristR', radius: 0.034 },
  { a: 'shoulderL', b: 'hipL', radius: 0.056 },
  { a: 'shoulderR', b: 'hipR', radius: 0.056 },
  { a: 'shoulderL', b: 'shoulderR', radius: 0.046 },
  { a: 'hipL', b: 'hipR', radius: 0.05 },
  { a: 'hipL', b: 'kneeL', radius: 0.06 },
  { a: 'kneeL', b: 'ankleL', radius: 0.044 },
  { a: 'hipR', b: 'kneeR', radius: 0.06 },
  { a: 'kneeR', b: 'ankleR', radius: 0.044 },
  { a: 'neck', b: 'head', radius: 0.032 },
];

const JOINT_SPHERES: ProceduralJointName[] = [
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

const UP_VEC = new THREE.Vector3(0, 1, 0);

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
  // Isometric 3/4 view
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
  const boneRefs = useRef<Array<THREE.Mesh | null>>([]);
  const jointRefs = useRef<Array<THREE.Mesh | null>>([]);
  const headRef = useRef<THREE.Mesh | null>(null);
  const torsoRef = useRef<THREE.Mesh | null>(null);
  const barbellRef = useRef<THREE.Group | null>(null);
  const dumbbellLRef = useRef<THREE.Group | null>(null);
  const dumbbellRRef = useRef<THREE.Group | null>(null);
  const lastUiSyncRef = useRef<number>(0);

  const activeFlags = useMemo(
    () =>
      BONE_SPECS.map((s) =>
        isSegmentActive(exercise.proceduralAnimation.activeSegments, s.a, s.b)
      ),
    [exercise.proceduralAnimation.activeSegments]
  );

  const accentColor = useMemo(() => new THREE.Color(accentHex), [accentHex]);
  const dirVec = useMemo(() => new THREE.Vector3(), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);

  const applyPose = (pose: Pose3D) => {
    // Update limb capsules
    BONE_SPECS.forEach((spec, idx) => {
      const mesh = boneRefs.current[idx];
      if (!mesh) return;
      const a = pose.joints[spec.a];
      const b = pose.joints[spec.b];
      const { mid, length, dir } = segmentMetrics3D(a, b);
      mesh.position.set(mid[0], mid[1], mid[2]);
      dirVec.set(dir[0], dir[1], dir[2]);
      quat.setFromUnitVectors(UP_VEC, dirVec);
      mesh.quaternion.copy(quat);
      mesh.scale.set(1, Math.max(0.05, length), 1);

      // Update active muscle glow intensity
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (activeFlags[idx] && showMuscleGlow) {
        mat.color.copy(accentColor);
        mat.emissive.copy(accentColor);
        mat.emissiveIntensity = 0.25 + pose.contractionLevel * 0.75;
      } else {
        mat.color.set('#cbd5e1');
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      }
    });

    // Update joint spheres
    JOINT_SPHERES.forEach((name, idx) => {
      const mesh = jointRefs.current[idx];
      if (!mesh) return;
      const pt = pose.joints[name];
      mesh.position.set(pt.x, pt.y, pt.z);
    });

    // Update head
    if (headRef.current) {
      const h = pose.joints.head;
      headRef.current.position.set(h.x, h.y, h.z);
    }

    // Update torso core volume between shoulders and hips
    if (torsoRef.current) {
      const sMid: Vec3 = {
        x: (pose.joints.shoulderL.x + pose.joints.shoulderR.x) / 2,
        y: (pose.joints.shoulderL.y + pose.joints.shoulderR.y) / 2,
        z: (pose.joints.shoulderL.z + pose.joints.shoulderR.z) / 2,
      };
      const hMid: Vec3 = {
        x: (pose.joints.hipL.x + pose.joints.hipR.x) / 2,
        y: (pose.joints.hipL.y + pose.joints.hipR.y) / 2,
        z: (pose.joints.hipL.z + pose.joints.hipR.z) / 2,
      };
      const { mid, length, dir } = segmentMetrics3D(hMid, sMid);
      torsoRef.current.position.set(mid[0], mid[1], mid[2]);
      dirVec.set(dir[0], dir[1], dir[2]);
      quat.setFromUnitVectors(UP_VEC, dirVec);
      torsoRef.current.quaternion.copy(quat);
      torsoRef.current.scale.set(1, Math.max(0.1, length * 0.85), 1);
    }

    // Update 3D Barbell prop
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

    // Update 3D Dumbbell props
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

    // Throttle React HUD sync to ~20fps so Three.js runs at 60fps without React overhead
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
      {/* Articulated 3D Limbs */}
      {BONE_SPECS.map((spec, idx) => (
        <mesh
          key={`${spec.a}-${spec.b}`}
          ref={(el) => {
            boneRefs.current[idx] = el;
          }}
          castShadow
        >
          <cylinderGeometry args={[spec.radius * 0.9, spec.radius, 1, 14]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.38} metalness={0.22} />
        </mesh>
      ))}

      {/* Sculpted Torso Core */}
      <mesh ref={torsoRef} castShadow>
        <cylinderGeometry args={[0.125, 0.105, 1, 16]} />
        <meshStandardMaterial
          color="#334155"
          roughness={0.5}
          metalness={0.2}
          transparent
          opacity={0.78}
        />
      </mesh>

      {/* Joint Spheres */}
      {JOINT_SPHERES.map((name, idx) => (
        <mesh
          key={name}
          ref={(el) => {
            jointRefs.current[idx] = el;
          }}
          castShadow
        >
          <sphereGeometry args={[0.045, 14, 14]} />
          <meshStandardMaterial
            color="#0f172a"
            emissive={accentHex}
            emissiveIntensity={0.35}
            roughness={0.3}
            metalness={0.5}
          />
        </mesh>
      ))}

      {/* Head */}
      <mesh ref={headRef} castShadow>
        <sphereGeometry args={[0.115, 22, 22]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.18} />
      </mesh>

      {/* Dynamic 3D Props */}
      {prop === 'barbell' && (
        <group ref={barbellRef}>
          <mesh castShadow>
            <cylinderGeometry args={[0.016, 0.016, 1.35, 12]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.56, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.14, 0.045, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.56, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.14, 0.045, 20]} />
            <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.5} />
          </mesh>
        </group>
      )}

      {prop === 'dumbbell' && (
        <>
          <group ref={dumbbellLRef}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.016, 0.016, 0.24, 10]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[-0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.045, 16]} />
              <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.5} />
            </mesh>
            <mesh position={[0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.045, 16]} />
              <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.5} />
            </mesh>
          </group>
          <group ref={dumbbellRRef}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.016, 0.016, 0.24, 10]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh position={[-0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.045, 16]} />
              <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.5} />
            </mesh>
            <mesh position={[0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.045, 16]} />
              <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.5} />
            </mesh>
          </group>
        </>
      )}

      {/* Static 3D Gym Props */}
      {prop === 'bench' && (
        <group position={[-0.18, 0.44, 0]}>
          {/* Padded top */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.15, 0.09, 0.38]} />
            <meshStandardMaterial color="#1e293b" roughness={0.65} metalness={0.15} />
          </mesh>
          {/* Steel legs */}
          <mesh position={[-0.42, -0.22, 0]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.3]} />
            <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0.42, -0.22, 0]} castShadow>
            <boxGeometry args={[0.07, 0.44, 0.3]} />
            <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      )}

      {prop === 'pullup-bar' && (
        <group>
          {/* Overhead crossbar */}
          <mesh position={[0, 1.62, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 1.4, 16]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
          </mesh>
          {/* Side uprights */}
          <mesh position={[-0.7, 0.81, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.028, 1.64, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0.7, 0.81, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.028, 1.64, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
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
      className={`relative w-full bg-gradient-to-b from-[#0b1220] to-[#060911] ${
        compact ? 'h-[220px]' : 'h-[340px]'
      }`}
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: initialCam, fov: 40 }}>
        <ambientLight intensity={0.65} />
        <directionalLight position={[4, 6, 4]} intensity={1.35} castShadow />
        <directionalLight position={[-4, 4, -4]} intensity={0.65} color="#93c5fd" />

        <Grid
          position={[0, 0, 0]}
          args={[8, 8]}
          cellSize={0.35}
          cellThickness={0.6}
          cellColor="#1e293b"
          sectionSize={1.4}
          sectionThickness={1}
          sectionColor="#334155"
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
          opacity={0.5}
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
