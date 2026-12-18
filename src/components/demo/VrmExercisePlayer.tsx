'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  VRM,
  VRMHumanBoneName,
  VRMLoaderPlugin,
  VRMUtils,
} from '@pixiv/three-vrm';
import {
  createVRMAnimationClip,
  VRMAnimation,
  VRMAnimationLoaderPlugin,
} from '@pixiv/three-vrm-animation';
import { ExerciseDefinition, ExerciseDemo3DConfig } from '@/types/exercise';
import { MUSCLE_GROUP_MAP } from '@/data/muscles';
import {
  clampPlaybackSpeed,
  clampTimelineProgress,
  getVrmCameraPosition,
  matchesMeshHints,
  MUSCLE_TO_VRM_MAPPING,
  resolveVrmAssetUrl,
  UiCameraPreset,
} from '@/lib/animation/vrmConfig';

interface VrmExercisePlayerProps {
  exercise: ExerciseDefinition;
  demo3d: ExerciseDemo3DConfig;
  progressRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  speed: number;
  showMuscleGlow: boolean;
  showAngles: boolean;
  cameraPreset: UiCameraPreset;
  compact?: boolean;
  onTick?: (progress: number, phaseLabel: string, contractionPct: number) => void;
  onFallback: (reason: string) => void;
}

const ARC_SEGMENTS = 16;

function disposeObject3DResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of materials) {
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.normalMap?.dispose();
        std.roughnessMap?.dispose();
        std.metalnessMap?.dispose();
        std.emissiveMap?.dispose();
        std.aoMap?.dispose();
        mat.dispose();
      }
    }
  });
}

function VrmCameraRig({ preset }: { preset: UiCameraPreset }) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(...getVrmCameraPosition(preset)));
  const isTransitioning = useRef(false);

  useEffect(() => {
    targetPos.current.set(...getVrmCameraPosition(preset));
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

function VrmSceneContent({
  exercise,
  demo3d,
  progressRef,
  isPlaying,
  speed,
  showMuscleGlow,
  showAngles,
  accentHex,
  onTick,
  onLoaded,
  onError,
}: {
  exercise: ExerciseDefinition;
  demo3d: ExerciseDemo3DConfig;
  progressRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  speed: number;
  showMuscleGlow: boolean;
  showAngles: boolean;
  accentHex: string;
  onTick?: (progress: number, phaseLabel: string, contractionPct: number) => void;
  onLoaded: () => void;
  onError: (reason: string) => void;
}) {
  const [vrm, setVrm] = useState<VRM | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const durationRef = useRef<number>(2);
  const hasSeparatedMuscleMeshesRef = useRef<boolean>(false);
  const highlightedMaterialsRef = useRef<
    Array<{
      mat: THREE.MeshStandardMaterial;
      originalEmissive: THREE.Color;
      originalIntensity: number;
    }>
  >([]);
  const boneMarkerLinesRef = useRef<THREE.Group | null>(null);
  const angleArcGroupRef = useRef<THREE.Group | null>(null);
  const lastUiSyncRef = useRef<number>(0);

  const accentColor = useMemo(() => new THREE.Color(accentHex), [accentHex]);
  const mapping = MUSCLE_TO_VRM_MAPPING[exercise.muscleGroupId];
  const meshHints = useMemo(
    () => [...(demo3d.highlightMeshHints ?? []), ...mapping.meshHints],
    [demo3d.highlightMeshHints, mapping.meshHints]
  );

  // Temporary vectors reused per frame (zero GC churn)
  const vA = useMemo(() => new THREE.Vector3(), []);
  const vB = useMemo(() => new THREE.Vector3(), []);
  const vC = useMemo(() => new THREE.Vector3(), []);
  const dir1 = useMemo(() => new THREE.Vector3(), []);
  const dir2 = useMemo(() => new THREE.Vector3(), []);

  // Load VRM model + VRMA clip
  useEffect(() => {
    let cancelled = false;
    let loadedVrm: VRM | null = null;
    let localMixer: THREE.AnimationMixer | null = null;

    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.register((parser) => new VRMAnimationLoaderPlugin(parser));

    const modelUrl = resolveVrmAssetUrl(demo3d.model);
    const clipUrl = resolveVrmAssetUrl(demo3d.clip);

    async function loadAssets() {
      try {
        const [vrmGltf, vrmaGltf] = await Promise.all([
          loader.loadAsync(modelUrl),
          loader.loadAsync(clipUrl),
        ]);

        if (cancelled) {
          const tempVrm = vrmGltf.userData.vrm as VRM | undefined;
          if (tempVrm) {
            VRMUtils.deepDispose(tempVrm.scene);
          }
          return;
        }

        const parsedVrm = vrmGltf.userData.vrm as VRM | undefined;
        const vrmAnimations = vrmaGltf.userData.vrmAnimations as
          | VRMAnimation[]
          | undefined;
        const primaryVrma = vrmAnimations?.[0];

        if (!parsedVrm) {
          throw new Error('File VRM tidak berisi data humanoid yang valid.');
        }
        if (!primaryVrma) {
          throw new Error('File VRMA tidak berisi klip animasi.');
        }

        VRMUtils.rotateVRM0(parsedVrm);
        parsedVrm.scene.traverse((obj) => {
          obj.frustumCulled = false;
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        // Detect whether the VRM model has separated meshes matching muscle hints
        const matchedMaterials: Array<{
          mat: THREE.MeshStandardMaterial;
          originalEmissive: THREE.Color;
          originalIntensity: number;
        }> = [];
        const seenMats = new Set<THREE.Material>();

        parsedVrm.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (!matchesMeshHints(mesh.name, meshHints)) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            const std = m as THREE.MeshStandardMaterial;
            if (std && 'emissive' in std && !seenMats.has(std)) {
              seenMats.add(std);
              matchedMaterials.push({
                mat: std,
                originalEmissive: std.emissive.clone(),
                originalIntensity: std.emissiveIntensity ?? 0,
              });
            }
          }
        });

        highlightedMaterialsRef.current = matchedMaterials;
        hasSeparatedMuscleMeshesRef.current = matchedMaterials.length > 0;

        const clip = createVRMAnimationClip(primaryVrma, parsedVrm);
        localMixer = new THREE.AnimationMixer(parsedVrm.scene);
        const action = localMixer.clipAction(clip);
        action.setLoop(
          demo3d.loop ? THREE.LoopRepeat : THREE.LoopOnce,
          demo3d.loop ? Infinity : 1
        );
        action.clampWhenFinished = !demo3d.loop;
        action.play();

        loadedVrm = parsedVrm;
        mixerRef.current = localMixer;
        actionRef.current = action;
        durationRef.current = Math.max(0.1, clip.duration);

        setVrm(parsedVrm);
        onLoaded();
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Aset VRM/VRMA belum tersedia di public/models/.';
        onError(msg);
      }
    }

    loadAssets();

    return () => {
      cancelled = true;
      if (localMixer) {
        localMixer.stopAllAction();
      }
      if (loadedVrm) {
        VRMUtils.deepDispose(loadedVrm.scene);
        disposeObject3DResources(loadedVrm.scene);
      }
      highlightedMaterialsRef.current = [];
      mixerRef.current = null;
      actionRef.current = null;
    };
  }, [demo3d.clip, demo3d.loop, demo3d.model, meshHints, onError, onLoaded]);

  // Apply subtle emissive highlight to matched VRM muscle meshes when toggled
  useEffect(() => {
    for (const entry of highlightedMaterialsRef.current) {
      if (showMuscleGlow) {
        entry.mat.emissive.copy(accentColor);
        entry.mat.emissiveIntensity = 0.28;
      } else {
        entry.mat.emissive.copy(entry.originalEmissive);
        entry.mat.emissiveIntensity = entry.originalIntensity;
      }
    }
  }, [accentColor, showMuscleGlow, vrm]);

  // Build reusable bone-segment highlight lines (used when VRM has unified body mesh)
  const boneMarkerObjects = useMemo(() => {
    const mat = new THREE.LineBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.85,
    });
    return mapping.bonePairs.map(() => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]);
      return new THREE.Line(geo, mat);
    });
  }, [accentHex, mapping.bonePairs]);

  // Build reusable thin target-angle lines + arcs
  const angleArcObjects = useMemo(() => {
    const arcs = demo3d.targetAngleArcs ?? [];
    const legMat = new THREE.LineBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.75,
    });
    const arcMat = new THREE.LineBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.9,
    });
    return arcs.map(() => {
      const legsGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]);
      const arcPts = Array.from({ length: ARC_SEGMENTS + 1 }, () => new THREE.Vector3());
      const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
      return {
        legs: new THREE.Line(legsGeo, legMat),
        arc: new THREE.Line(arcGeo, arcMat),
      };
    });
  }, [demo3d.targetAngleArcs]);

  // Dispose helper line geometries & materials on unmount
  useEffect(() => {
    return () => {
      const mats = new Set<THREE.Material>();
      for (const line of boneMarkerObjects) {
        line.geometry.dispose();
        mats.add(line.material as THREE.Material);
      }
      for (const item of angleArcObjects) {
        item.legs.geometry.dispose();
        item.arc.geometry.dispose();
        mats.add(item.legs.material as THREE.Material);
        mats.add(item.arc.material as THREE.Material);
      }
      mats.forEach((m) => m.dispose());
    };
  }, [angleArcObjects, boneMarkerObjects]);

  useFrame((state, delta) => {
    if (!vrm || !mixerRef.current) return;

    const safeSpeed = clampPlaybackSpeed(speed);
    const duration = durationRef.current;

    if (isPlaying) {
      const step = (delta * safeSpeed) / duration;
      progressRef.current = clampTimelineProgress(
        progressRef.current + step,
        demo3d.loop
      );
    } else {
      progressRef.current = clampTimelineProgress(progressRef.current, false);
    }

    const targetTime = progressRef.current * duration;
    mixerRef.current.setTime(targetTime);
    vrm.update(delta);

    // Update fallback bone-segment markers if the VRM model has a unified body mesh
    if (showMuscleGlow && !hasSeparatedMuscleMeshesRef.current && boneMarkerLinesRef.current) {
      mapping.bonePairs.forEach(([bA, bB], idx) => {
        const line = boneMarkerObjects[idx];
        const nodeA = vrm.humanoid.getNormalizedBoneNode(bA as VRMHumanBoneName);
        const nodeB = vrm.humanoid.getNormalizedBoneNode(bB as VRMHumanBoneName);
        if (!nodeA || !nodeB) {
          line.visible = false;
          return;
        }
        nodeA.getWorldPosition(vA);
        nodeB.getWorldPosition(vB);
        const pos = line.geometry.attributes.position as THREE.BufferAttribute;
        pos.setXYZ(0, vA.x, vA.y, vA.z);
        pos.setXYZ(1, vB.x, vB.y, vB.z);
        pos.needsUpdate = true;
        line.visible = true;
      });
    }

    // Update thin target-angle lines & arcs from live VRM bones
    if (showAngles && demo3d.targetAngleArcs && angleArcGroupRef.current) {
      demo3d.targetAngleArcs.forEach((spec, idx) => {
        const pair = angleArcObjects[idx];
        const nodeA = vrm.humanoid.getNormalizedBoneNode(spec.a as VRMHumanBoneName);
        const nodeB = vrm.humanoid.getNormalizedBoneNode(spec.b as VRMHumanBoneName);
        const nodeC = vrm.humanoid.getNormalizedBoneNode(spec.c as VRMHumanBoneName);
        if (!nodeA || !nodeB || !nodeC) {
          pair.legs.visible = false;
          pair.arc.visible = false;
          return;
        }
        nodeA.getWorldPosition(vA);
        nodeB.getWorldPosition(vB);
        nodeC.getWorldPosition(vC);

        // Short rays along BA and BC
        dir1.subVectors(vA, vB).normalize();
        dir2.subVectors(vC, vB).normalize();
        const rayLen = 0.24;
        const arcRadius = 0.14;

        const legsPos = pair.legs.geometry.attributes.position as THREE.BufferAttribute;
        legsPos.setXYZ(0, vB.x + dir1.x * rayLen, vB.y + dir1.y * rayLen, vB.z + dir1.z * rayLen);
        legsPos.setXYZ(1, vB.x, vB.y, vB.z);
        legsPos.setXYZ(2, vB.x + dir2.x * rayLen, vB.y + dir2.y * rayLen, vB.z + dir2.z * rayLen);
        legsPos.needsUpdate = true;
        pair.legs.visible = true;

        const arcPos = pair.arc.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i <= ARC_SEGMENTS; i++) {
          const frac = i / ARC_SEGMENTS;
          const interp = new THREE.Vector3()
            .copy(dir1)
            .lerp(dir2, frac)
            .normalize()
            .multiplyScalar(arcRadius)
            .add(vB);
          arcPos.setXYZ(i, interp.x, interp.y, interp.z);
        }
        arcPos.needsUpdate = true;
        pair.arc.visible = true;
      });
    }

    // Throttle HUD sync (~20fps)
    const now = state.clock.elapsedTime;
    if (onTick && now - lastUiSyncRef.current > 0.05) {
      lastUiSyncRef.current = now;
      const p = progressRef.current;
      const keyframes = exercise.proceduralAnimation.keyframes;
      const phase =
        keyframes.find((k, i) => {
          const next = keyframes[i + 1];
          return !next || p < next.t;
        })?.phaseLabel ?? 'Animasi VRM';
      const contraction = Math.round(Math.sin(p * Math.PI) * 100);
      onTick(p, phase, contraction);
    }
  });

  return (
    <group>
      {vrm && <primitive object={vrm.scene} />}

      {/* Subtle bone-segment markers when VRM meshes are not separated per muscle */}
      <group
        ref={boneMarkerLinesRef}
        visible={Boolean(vrm && showMuscleGlow && !hasSeparatedMuscleMeshesRef.current)}
      >
        {boneMarkerObjects.map((line, idx) => (
          <primitive key={idx} object={line} />
        ))}
      </group>

      {/* Thin target joint angle lines & arcs */}
      <group
        ref={angleArcGroupRef}
        visible={Boolean(vrm && showAngles && (demo3d.targetAngleArcs?.length ?? 0) > 0)}
      >
        {angleArcObjects.map((item, idx) => (
          <React.Fragment key={idx}>
            <primitive object={item.legs} />
            <primitive object={item.arc} />
          </React.Fragment>
        ))}
      </group>
    </group>
  );
}

export function VrmExercisePlayer({
  exercise,
  demo3d,
  progressRef,
  isPlaying,
  speed,
  showMuscleGlow,
  showAngles,
  cameraPreset,
  compact = false,
  onTick,
  onFallback,
}: VrmExercisePlayerProps) {
  const [isLoading, setIsLoading] = useState(true);
  const muscle = MUSCLE_GROUP_MAP[exercise.muscleGroupId];
  const initialCam = getVrmCameraPosition(cameraPreset);

  return (
    <div
      className={`relative w-full bg-[#1f2937] ${
        compact ? 'h-[220px]' : 'h-[340px]'
      }`}
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: initialCam, fov: 38 }}>
        {/* Clean neutral studio lighting: one key light, one fill light, neutral matte floor */}
        <color attach="background" args={['#1f2937']} />
        <directionalLight position={[3.5, 5.5, 4]} intensity={1.6} castShadow />
        <hemisphereLight args={['#e5e7eb', '#374151', 0.9]} />

        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[12, 12]} />
          <meshStandardMaterial color="#273244" roughness={0.92} metalness={0.05} />
        </mesh>

        <VrmSceneContent
          exercise={exercise}
          demo3d={demo3d}
          progressRef={progressRef}
          isPlaying={isPlaying}
          speed={speed}
          showMuscleGlow={showMuscleGlow}
          showAngles={showAngles}
          accentHex={muscle.accentHex}
          onTick={onTick}
          onLoaded={() => setIsLoading(false)}
          onError={onFallback}
        />

        <VrmCameraRig preset={cameraPreset} />
        <OrbitControls
          target={[0, 0.9, 0]}
          enablePan={false}
          minDistance={1.5}
          maxDistance={4.5}
          maxPolarAngle={Math.PI * 0.49}
        />
      </Canvas>

      {isLoading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/60 text-xs font-medium text-slate-200 backdrop-blur-xs">
          Memuat karakter VRM & klip gerakan...
        </div>
      )}
    </div>
  );
}
