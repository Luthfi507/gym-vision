'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { MUSCLE_GROUP_MAP } from '@/data/muscles';
import { MuscleGroupId } from '@/types/exercise';

export type AnatomyCameraPreset = 'front' | 'back' | 'iso';

interface MuscleBodyMap3DProps {
  selected: MuscleGroupId;
  onSelect: (id: MuscleGroupId) => void;
  cameraPreset: AnatomyCameraPreset;
}

const CAMERA_POSITIONS: Record<AnatomyCameraPreset, [number, number, number]> = {
  front: [0, 1.05, 2.75],
  back: [0, 1.05, -2.75],
  iso: [1.85, 1.35, 2.15],
};

function CameraRig({ preset }: { preset: AnatomyCameraPreset }) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(...CAMERA_POSITIONS[preset]));
  const isTransitioning = useRef(false);

  useEffect(() => {
    targetPos.current.set(...CAMERA_POSITIONS[preset]);
    isTransitioning.current = true;
  }, [preset]);

  useFrame((_, delta) => {
    if (!isTransitioning.current) return;
    camera.position.lerp(targetPos.current, Math.min(1, delta * 5.5));
    if (camera.position.distanceTo(targetPos.current) < 0.03) {
      isTransitioning.current = false;
    }
  });

  return null;
}

interface MuscleMaterialProps {
  id: MuscleGroupId;
  selected: MuscleGroupId;
  hovered: MuscleGroupId | null;
}

function useMuscleMatProps({ id, selected, hovered }: MuscleMaterialProps) {
  const muscle = MUSCLE_GROUP_MAP[id];
  const isSelected = selected === id;
  const isHovered = hovered === id;

  return {
    color: isSelected ? muscle.accentHex : isHovered ? '#e2e8f0' : '#94a3b8',
    emissive: isSelected || isHovered ? muscle.accentHex : '#000000',
    emissiveIntensity: isSelected ? 0.55 : isHovered ? 0.22 : 0,
    roughness: isSelected ? 0.3 : 0.42,
    metalness: 0.14,
  };
}

function SculptedAnatomyFigure({
  selected,
  onSelect,
}: {
  selected: MuscleGroupId;
  onSelect: (id: MuscleGroupId) => void;
}) {
  const [hovered, setHovered] = useState<MuscleGroupId | null>(null);
  const rootRef = useRef<THREE.Group>(null);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.cursor = hovered ? 'pointer' : 'auto';
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.cursor = 'auto';
      }
    };
  }, [hovered]);

  // Subtle idle breathing animation
  useFrame(({ clock }) => {
    if (!rootRef.current) return;
    const t = clock.getElapsedTime();
    rootRef.current.position.y = Math.sin(t * 1.6) * 0.008;
  });

  const bind = (id: MuscleGroupId) => ({
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onSelect(id);
    },
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setHovered(id);
    },
    onPointerOut: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setHovered((prev) => (prev === id ? null : prev));
    },
  });

  const chestMat = useMuscleMatProps({ id: 'chest', selected, hovered });
  const backMat = useMuscleMatProps({ id: 'back', selected, hovered });
  const shoulderMat = useMuscleMatProps({ id: 'shoulders', selected, hovered });
  const armsMat = useMuscleMatProps({ id: 'arms', selected, hovered });
  const coreMat = useMuscleMatProps({ id: 'core', selected, hovered });
  const legsMat = useMuscleMatProps({ id: 'legs', selected, hovered });

  const baseMat = { color: '#cbd5e1', roughness: 0.42, metalness: 0.18 };

  return (
    <group ref={rootRef} position={[0, 0, 0]}>
      {/* Head & Neck */}
      <mesh position={[0, 1.68, 0.01]} castShadow>
        <sphereGeometry args={[0.115, 24, 24]} />
        <meshStandardMaterial {...baseMat} />
      </mesh>
      <mesh position={[0, 1.54, 0]} castShadow>
        <cylinderGeometry args={[0.052, 0.06, 0.12, 16]} />
        <meshStandardMaterial {...baseMat} />
      </mesh>

      {/* Inner Torso Core Frame */}
      <mesh position={[0, 1.24, 0]} castShadow>
        <boxGeometry args={[0.3, 0.44, 0.16]} />
        <meshStandardMaterial color="#64748b" roughness={0.55} metalness={0.15} />
      </mesh>
      {/* Pelvis */}
      <mesh position={[0, 0.94, 0]} castShadow>
        <boxGeometry args={[0.3, 0.14, 0.17]} />
        <meshStandardMaterial {...baseMat} />
      </mesh>

      {/* 1. CHEST (Pectoralis Major L/R) */}
      <group {...bind('chest')}>
        <mesh position={[-0.085, 1.35, 0.095]} scale={[1.05, 0.8, 0.55]} castShadow>
          <sphereGeometry args={[0.095, 20, 20]} />
          <meshStandardMaterial {...chestMat} />
        </mesh>
        <mesh position={[0.085, 1.35, 0.095]} scale={[1.05, 0.8, 0.55]} castShadow>
          <sphereGeometry args={[0.095, 20, 20]} />
          <meshStandardMaterial {...chestMat} />
        </mesh>
      </group>

      {/* 2. BACK (Traps + Lats L/R + Erectors) */}
      <group {...bind('back')}>
        {/* Upper Traps */}
        <mesh position={[0, 1.47, -0.055]} scale={[1.5, 0.7, 0.65]} castShadow>
          <sphereGeometry args={[0.095, 20, 20]} />
          <meshStandardMaterial {...backMat} />
        </mesh>
        {/* Lats Left & Right (V-taper) */}
        <mesh position={[-0.11, 1.27, -0.085]} rotation={[0, 0, -0.18]} scale={[0.85, 1.55, 0.55]} castShadow>
          <sphereGeometry args={[0.095, 20, 20]} />
          <meshStandardMaterial {...backMat} />
        </mesh>
        <mesh position={[0.11, 1.27, -0.085]} rotation={[0, 0, 0.18]} scale={[0.85, 1.55, 0.55]} castShadow>
          <sphereGeometry args={[0.095, 20, 20]} />
          <meshStandardMaterial {...backMat} />
        </mesh>
        {/* Lower Back / Erectors */}
        <mesh position={[0, 1.09, -0.085]} scale={[1.1, 1.15, 0.5]} castShadow>
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshStandardMaterial {...backMat} />
        </mesh>
      </group>

      {/* 3. SHOULDERS (Deltoids L/R) */}
      <group {...bind('shoulders')}>
        <mesh position={[-0.23, 1.41, 0]} scale={[1.05, 1.12, 1.0]} castShadow>
          <sphereGeometry args={[0.085, 20, 20]} />
          <meshStandardMaterial {...shoulderMat} />
        </mesh>
        <mesh position={[0.23, 1.41, 0]} scale={[1.05, 1.12, 1.0]} castShadow>
          <sphereGeometry args={[0.085, 20, 20]} />
          <meshStandardMaterial {...shoulderMat} />
        </mesh>
      </group>

      {/* 4. ARMS (Biceps & Triceps L/R + Forearms) */}
      <group {...bind('arms')}>
        {/* Left Upper Arm */}
        <mesh position={[-0.27, 1.22, 0.015]} rotation={[0, 0, -0.1]} castShadow>
          <capsuleGeometry args={[0.056, 0.18, 10, 16]} />
          <meshStandardMaterial {...armsMat} />
        </mesh>
        {/* Right Upper Arm */}
        <mesh position={[0.27, 1.22, 0.015]} rotation={[0, 0, 0.1]} castShadow>
          <capsuleGeometry args={[0.056, 0.18, 10, 16]} />
          <meshStandardMaterial {...armsMat} />
        </mesh>
        {/* Left & Right Forearms */}
        <mesh position={[-0.31, 0.96, 0.03]} rotation={[0.08, 0, -0.06]} castShadow>
          <capsuleGeometry args={[0.042, 0.2, 8, 14]} />
          <meshStandardMaterial {...armsMat} roughness={0.62} />
        </mesh>
        <mesh position={[0.31, 0.96, 0.03]} rotation={[0.08, 0, 0.06]} castShadow>
          <capsuleGeometry args={[0.042, 0.2, 8, 14]} />
          <meshStandardMaterial {...armsMat} roughness={0.62} />
        </mesh>
      </group>

      {/* 5. CORE (Rectus Abdominis 6-pack + Obliques) */}
      <group {...bind('core')}>
        {[1.21, 1.12, 1.03].map((y, idx) => (
          <React.Fragment key={y}>
            <mesh position={[-0.048, y, 0.095]} scale={[0.9, 0.72, 0.45]} castShadow>
              <sphereGeometry args={[0.048, 14, 14]} />
              <meshStandardMaterial {...coreMat} />
            </mesh>
            <mesh position={[0.048, y, 0.095]} scale={[0.9, 0.72, 0.45]} castShadow>
              <sphereGeometry args={[0.048, 14, 14]} />
              <meshStandardMaterial {...coreMat} />
            </mesh>
            {idx < 2 && (
              <>
                <mesh position={[-0.125, y - 0.02, 0.05]} scale={[0.6, 1.1, 0.7]} castShadow>
                  <sphereGeometry args={[0.048, 12, 12]} />
                  <meshStandardMaterial {...coreMat} />
                </mesh>
                <mesh position={[0.125, y - 0.02, 0.05]} scale={[0.6, 1.1, 0.7]} castShadow>
                  <sphereGeometry args={[0.048, 12, 12]} />
                  <meshStandardMaterial {...coreMat} />
                </mesh>
              </>
            )}
          </React.Fragment>
        ))}
      </group>

      {/* 6. LEGS (Glutes, Quads, Hamstrings, Calves) */}
      <group {...bind('legs')}>
        {/* Glutes */}
        <mesh position={[-0.085, 0.92, -0.08]} scale={[1.0, 1.05, 0.85]} castShadow>
          <sphereGeometry args={[0.088, 18, 18]} />
          <meshStandardMaterial {...legsMat} />
        </mesh>
        <mesh position={[0.085, 0.92, -0.08]} scale={[1.0, 1.05, 0.85]} castShadow>
          <sphereGeometry args={[0.088, 18, 18]} />
          <meshStandardMaterial {...legsMat} />
        </mesh>
        {/* Thighs (Quads + Hamstrings) */}
        <mesh position={[-0.105, 0.68, 0]} castShadow>
          <capsuleGeometry args={[0.082, 0.28, 12, 18]} />
          <meshStandardMaterial {...legsMat} />
        </mesh>
        <mesh position={[0.105, 0.68, 0]} castShadow>
          <capsuleGeometry args={[0.082, 0.28, 12, 18]} />
          <meshStandardMaterial {...legsMat} />
        </mesh>
        {/* Calves */}
        <mesh position={[-0.11, 0.28, -0.01]} castShadow>
          <capsuleGeometry args={[0.055, 0.28, 10, 16]} />
          <meshStandardMaterial {...legsMat} />
        </mesh>
        <mesh position={[0.11, 0.28, -0.01]} castShadow>
          <capsuleGeometry args={[0.055, 0.28, 10, 16]} />
          <meshStandardMaterial {...legsMat} />
        </mesh>
        {/* Feet */}
        <mesh position={[-0.11, 0.05, 0.045]} castShadow>
          <boxGeometry args={[0.085, 0.05, 0.18]} />
          <meshStandardMaterial {...baseMat} />
        </mesh>
        <mesh position={[0.11, 0.05, 0.045]} castShadow>
          <boxGeometry args={[0.085, 0.05, 0.18]} />
          <meshStandardMaterial {...baseMat} />
        </mesh>
      </group>

      {/* Floating tooltip for hovered muscle */}
      {hovered && (
        <Html position={[0, 1.88, 0]} center>
          <div className="pointer-events-none whitespace-nowrap rounded-md border border-white/15 bg-slate-950/90 px-2 py-0.5 text-[10px] font-medium tracking-wide text-slate-100 shadow-md backdrop-blur">
            {MUSCLE_GROUP_MAP[hovered].name} ({MUSCLE_GROUP_MAP[hovered].indonesianName.split(' ')[0]})
          </div>
        </Html>
      )}
    </group>
  );
}

export function MuscleBodyMap3D({
  selected,
  onSelect,
  cameraPreset,
}: MuscleBodyMap3DProps) {
  const accent = MUSCLE_GROUP_MAP[selected].accentHex;

  return (
    <div className="relative h-[370px] w-full overflow-hidden rounded-xl border border-slate-700/80 bg-gradient-to-b from-[#1e293b] via-[#172133] to-[#0f172a]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: CAMERA_POSITIONS[cameraPreset], fov: 38 }}
      >
        <color attach="background" args={['#182235']} />
        <hemisphereLight args={['#f1f5f9', '#334155', 1.15]} />
        <directionalLight position={[4, 6, 5]} intensity={1.75} castShadow />
        <directionalLight position={[-4, 4, -4]} intensity={1.15} color="#bfdbfe" />
        <pointLight position={[0, 2.2, 2]} intensity={0.65} color={accent} />

        {/* Glowing gym turntable pedestal */}
        <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[0.42, 0.56, 48]} />
          <meshBasicMaterial color={accent} transparent opacity={0.45} />
        </mesh>
        <mesh position={[0, -0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.56, 48]} />
          <meshStandardMaterial color="#273449" roughness={0.7} metalness={0.25} />
        </mesh>

        <SculptedAnatomyFigure selected={selected} onSelect={onSelect} />

        <ContactShadows
          position={[0, 0, 0]}
          opacity={0.55}
          scale={3}
          blur={2.2}
          far={2}
        />

        <CameraRig preset={cameraPreset} />
        <OrbitControls
          target={[0, 0.95, 0]}
          enablePan={false}
          minDistance={1.6}
          maxDistance={4.2}
          minPolarAngle={Math.PI * 0.2}
          maxPolarAngle={Math.PI * 0.55}
        />
      </Canvas>

      <div className="pointer-events-none absolute bottom-2.5 left-3 rounded-md bg-slate-950/75 px-2.5 py-1 text-[10px] text-slate-300 backdrop-blur">
        Geser untuk putar 360° • Scroll/Pinch untuk zoom • Klik otot
      </div>
    </div>
  );
}
