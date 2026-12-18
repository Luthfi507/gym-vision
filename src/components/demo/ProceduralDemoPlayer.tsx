'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Activity,
  Box,
  Compass,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { ExerciseDefinition } from '@/types/exercise';
import { MUSCLE_GROUP_MAP } from '@/data/muscles';
import {
  interpolateProceduralPose,
  renderProceduralFrame,
} from '@/lib/animation/proceduralRenderer';
import {
  clampPlaybackSpeed,
  clampTimelineProgress,
  mapDemo3DPresetToUiPreset,
  resolveDemoRendererMode,
} from '@/lib/animation/vrmConfig';
import type { DemoCameraPreset } from './ProceduralDemoPlayer3D';

const ProceduralDemoPlayer3D = dynamic(
  () => import('./ProceduralDemoPlayer3D').then((m) => m.ProceduralDemoPlayer3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[340px] w-full items-center justify-center bg-[#070b14] text-xs text-slate-400">
        Memuat Animasi Prosedural 3D...
      </div>
    ),
  }
);

const VrmExercisePlayer = dynamic(
  () => import('./VrmExercisePlayer').then((m) => m.VrmExercisePlayer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[340px] w-full items-center justify-center bg-[#1f2937] text-xs text-slate-300">
        Memuat Player VRM 3D...
      </div>
    ),
  }
);

interface ProceduralDemoPlayerProps {
  exercise: ExerciseDefinition;
  compact?: boolean;
}

const SPEEDS = [0.5, 1, 1.5] as const;

export function ProceduralDemoPlayer({
  exercise,
  compact = false,
}: ProceduralDemoPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderMode, setRenderMode] = useState<'3d' | '2d'>('3d');
  const [cameraPreset, setCameraPreset] = useState<DemoCameraPreset>(() =>
    exercise.demo3d
      ? mapDemo3DPresetToUiPreset(exercise.demo3d.cameraPreset)
      : 'iso'
  );
  const [vrmFallbackNotice, setVrmFallbackNotice] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [progress, setProgress] = useState<number>(0);
  const [showAngles, setShowAngles] = useState<boolean>(!compact);
  const [showMuscleGlow, setShowMuscleGlow] = useState<boolean>(true);
  const [phaseLabel, setPhaseLabel] = useState<string>(
    exercise.proceduralAnimation.keyframes[0]?.phaseLabel ?? 'Mulai'
  );
  const [contractionPct, setContractionPct] = useState<number>(0);

  const progressRef = useRef<number>(0);
  const lastTimeRef = useRef<number | null>(null);
  const muscle = MUSCLE_GROUP_MAP[exercise.muscleGroupId];

  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
    setVrmFallbackNotice(null);
    setCameraPreset(
      exercise.demo3d
        ? mapDemo3DPresetToUiPreset(exercise.demo3d.cameraPreset)
        : 'iso'
    );
  }, [exercise.id, exercise.demo3d]);

  const activeRenderer = resolveDemoRendererMode(exercise, {
    renderMode,
    vrmFailed: Boolean(vrmFallbackNotice),
  });

  const handleVrmFallback = useCallback((reason: string) => {
    setVrmFallbackNotice(reason);
  }, []);

  // 2D Canvas animation loop (only runs when 2D mode is selected)
  useEffect(() => {
    if (renderMode !== '2d') return;
    let rafId = 0;

    const draw = (now: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = now;
      }
      const dt = now - lastTimeRef.current;
      lastTimeRef.current = now;

      if (isPlaying) {
        const next =
          (progressRef.current + (dt * speed) / exercise.proceduralAnimation.durationMs) % 1;
        progressRef.current = next;
        setProgress(next);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const pose = interpolateProceduralPose(
            exercise.proceduralAnimation,
            progressRef.current
          );
          setPhaseLabel(pose.phaseLabel);
          setContractionPct(Math.round(pose.contractionLevel * 100));

          renderProceduralFrame(
            ctx,
            canvas.width,
            canvas.height,
            exercise.proceduralAnimation,
            pose,
            {
              accentHex: muscle.accentHex,
              showAngles,
              showMuscleGlow,
            }
          );
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    lastTimeRef.current = null;
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [renderMode, exercise, isPlaying, speed, showAngles, showMuscleGlow, muscle.accentHex]);

  const handleTick3D = useCallback(
    (nextProgress: number, nextPhase: string, nextContraction: number) => {
      setProgress(nextProgress);
      setPhaseLabel(nextPhase);
      setContractionPct(nextContraction);
    },
    []
  );

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = clampTimelineProgress(parseFloat(e.target.value), false);
    progressRef.current = val;
    setProgress(val);
    setIsPlaying(false);
  };

  const handleReset = () => {
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/90 shadow-xl">
      {/* Top status bar */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800/80 px-4 py-2.5 text-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full animate-pulse"
              style={{ backgroundColor: muscle.accentHex }}
            />
            <span className="font-semibold text-slate-100">
              {compact
                ? `Panduan ${renderMode.toUpperCase()}`
                : `Demo Animasi Prosedural ${renderMode.toUpperCase()}`}
            </span>
          </div>
          <p className="mt-1 pl-4.5 text-[11px] font-medium text-emerald-300">
            {phaseLabel}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!compact && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-slate-300">
              Aktivasi: <strong className="text-white">{contractionPct}%</strong>
            </span>
          )}

          {/* 3D / 2D Toggle */}
          <div className="flex items-center rounded-lg border border-slate-700 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setRenderMode('3d')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                renderMode === '3d'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Box className="h-3 w-3" />
              3D
            </button>
            <button
              type="button"
              onClick={() => setRenderMode('2d')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                renderMode === '2d'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="h-3 w-3" />
              2D
            </button>
          </div>
        </div>
      </div>

      {/* Viewport: VRM 3D, Procedural 3D, or 2D Canvas */}
      <div className="relative flex items-center justify-center bg-[#070b14]">
        {activeRenderer === 'vrm' && exercise.demo3d ? (
          <VrmExercisePlayer
            exercise={exercise}
            demo3d={exercise.demo3d}
            progressRef={progressRef}
            isPlaying={isPlaying}
            speed={clampPlaybackSpeed(speed)}
            showMuscleGlow={showMuscleGlow}
            showAngles={showAngles}
            cameraPreset={cameraPreset}
            compact={compact}
            onTick={handleTick3D}
            onFallback={handleVrmFallback}
          />
        ) : activeRenderer === 'procedural3d' ? (
          <ProceduralDemoPlayer3D
            exercise={exercise}
            progressRef={progressRef}
            isPlaying={isPlaying}
            speed={clampPlaybackSpeed(speed)}
            showMuscleGlow={showMuscleGlow}
            cameraPreset={cameraPreset}
            compact={compact}
            onTick={handleTick3D}
          />
        ) : (
          <canvas
            ref={canvasRef}
            width={compact ? 320 : 560}
            height={compact ? 220 : 340}
            className="h-auto w-full max-w-full block"
          />
        )}

        {vrmFallbackNotice && renderMode === '3d' && (
          <div className="pointer-events-none absolute top-3 left-3 max-w-[65%] rounded-md border border-slate-600/60 bg-slate-950/80 px-2.5 py-1 text-[10px] text-slate-300 backdrop-blur">
            Aset VRM belum ditemukan — menggunakan fallback 3D prosedural.
          </div>
        )}

        {/* 3D Camera preset pills */}
        {renderMode === '3d' && !compact && (
          <div className="absolute top-3 right-3 flex items-center gap-1 rounded-lg border border-white/10 bg-slate-950/75 p-1 backdrop-blur">
            {(
              [
                { id: 'iso', label: '3D' },
                { id: 'side', label: 'Samping' },
                { id: 'front', label: 'Depan' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setCameraPreset(p.id)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                  cameraPreset === p.id
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        {!compact && (
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-1.5">
            {exercise.primaryMuscles.map((m) => (
              <span
                key={m}
                className="rounded-full border border-white/10 bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 backdrop-blur"
              >
                Target: {m}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Video-like Controls */}
      <div className="space-y-2.5 border-t border-slate-800/80 bg-slate-900/70 px-4 py-3">
        {/* Scrubber */}
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={0.999}
            step={0.005}
            value={progress}
            onChange={handleScrub}
            aria-label="Timeline animasi gerakan"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-emerald-400"
          />
          <span className="w-10 text-right font-mono text-[11px] text-slate-400">
            {Math.round(progress * 100)}%
          </span>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="Ulangi dari awal"
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            {/* Speed selector */}
            <div className="ml-1 flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                    speed === s
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

            {/* Visual overlay toggles */}
            {!compact && (
              <div className="flex items-center gap-1.5">
                {(renderMode === '2d' || activeRenderer === 'vrm') && (
                  <button
                    type="button"
                    onClick={() => setShowAngles((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      showAngles
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Sudut
                  </button>
                )}
              <button
                type="button"
                onClick={() => setShowMuscleGlow((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  showMuscleGlow
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-800 text-slate-400'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                Otot Aktif
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
