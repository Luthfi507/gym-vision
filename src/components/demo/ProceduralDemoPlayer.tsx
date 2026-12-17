'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Compass,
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
  }, [exercise.id]);

  useEffect(() => {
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
  }, [exercise, isPlaying, speed, showAngles, showMuscleGlow, muscle.accentHex]);

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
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
      {/* Top status bar — fixed 2-row layout so changing phase text never resizes the card */}
      <div className="space-y-1.5 border-b border-slate-800/80 px-4 py-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full animate-pulse"
              style={{ backgroundColor: muscle.accentHex }}
            />
            <span className="font-semibold text-slate-100">
              {compact ? 'Panduan Ideal' : 'Demo Animasi Prosedural 2D'}
            </span>
            <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
              View: {exercise.cameraView === 'side' ? 'Samping' : 'Depan'}
            </span>
          </div>

          {!compact && (
            <span className="shrink-0 items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-slate-300">
              Aktivasi Otot: <strong className="text-white">{contractionPct}%</strong>
            </span>
          )}
        </div>

        <div className="truncate rounded-md bg-slate-900 px-2 py-0.5 font-medium text-emerald-300">
          {phaseLabel}
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="relative flex items-center justify-center bg-[#070b14]">
        <canvas
          ref={canvasRef}
          width={compact ? 320 : 560}
          height={compact ? 220 : 340}
          className="h-auto w-full max-w-full block"
        />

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
