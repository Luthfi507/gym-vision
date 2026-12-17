'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import { MUSCLE_GROUP_MAP, MUSCLE_GROUPS } from '@/data/muscles';
import { MuscleGroupId } from '@/types/exercise';
import { setLastMonitorExerciseId } from '@/lib/storage/sessionStore';
import { WorkoutMonitor } from '@/components/monitor/WorkoutMonitor';

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

interface MonitorWorkspaceProps {
  initialExerciseId: string;
}

export function MonitorWorkspace({ initialExerciseId }: MonitorWorkspaceProps) {
  const initialExercise = EXERCISE_MAP[initialExerciseId] ?? EXERCISES[0];
  const [selectedId, setSelectedId] = useState(initialExercise.id);
  const [activeMuscleTab, setActiveMuscleTab] = useState<MuscleGroupId>(
    initialExercise.muscleGroupId
  );
  const activeTabRef = useRef<HTMLButtonElement | null>(null);
  const activeButtonRef = useRef<HTMLButtonElement | null>(null);
  const hasMountedRef = useRef(false);

  const exercise = EXERCISE_MAP[selectedId] ?? initialExercise;
  const muscle = MUSCLE_GROUP_MAP[exercise.muscleGroupId];
  const filteredExercises = EXERCISES.filter(
    (ex) => ex.muscleGroupId === activeMuscleTab
  );

  useEffect(() => {
    const nextEx = EXERCISE_MAP[initialExerciseId];
    if (!nextEx) return;
    setSelectedId(nextEx.id);
    setActiveMuscleTab(nextEx.muscleGroupId);
  }, [initialExerciseId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const match = window.location.pathname.match(/\/monitor\/([^/]+)\/?$/);
    const urlId = match?.[1];
    const urlEx = urlId ? EXERCISE_MAP[urlId] : undefined;
    if (urlEx && urlEx.id !== initialExerciseId) {
      setSelectedId(urlEx.id);
      setActiveMuscleTab(urlEx.muscleGroupId);
    }
  }, [initialExerciseId]);

  useEffect(() => {
    setLastMonitorExerciseId(exercise.id);
    const activeBtn = activeButtonRef.current;
    if (activeBtn) {
      activeBtn.scrollIntoView({
        behavior: hasMountedRef.current ? 'smooth' : 'auto',
        inline: 'center',
        block: 'nearest',
      });
    }
    hasMountedRef.current = true;
  }, [exercise.id]);

  useEffect(() => {
    const tabBtn = activeTabRef.current;
    if (tabBtn) {
      tabBtn.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeMuscleTab]);

  const handleSelectExercise = (nextId: string) => {
    if (nextId === selectedId) return;
    const nextEx = EXERCISE_MAP[nextId];
    if (!nextEx) return;
    setSelectedId(nextId);
    setActiveMuscleTab(nextEx.muscleGroupId);

    if (typeof window !== 'undefined') {
      const nextUrl = `${BASE_PATH}/monitor/${nextId}/`;
      window.history.replaceState(null, '', nextUrl);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header bar & quick exercise switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href={`/exercises/${exercise.id}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Detail Gerakan
            </Link>
            <span className="text-slate-700">/</span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-slate-950"
              style={{ backgroundColor: muscle.accentHex }}
            >
              {muscle.name}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold text-white">
            AI Monitor: {exercise.name}
          </h1>
          <p className="text-xs text-slate-400">{exercise.targetAnglesSummary}</p>
        </div>

        <Link
          href={`/exercises/${exercise.id}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <BookOpen className="h-4 w-4 text-emerald-400" />
          Edukasi & Demo Penuh
        </Link>
      </div>

      {/* 2-level navigation: Muscle group tabs + filtered exercises */}
      <div className="space-y-2">
        {/* Row 1: 6 Muscle Group Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {MUSCLE_GROUPS.map((group) => {
            const isTabActive = group.id === activeMuscleTab;
            const hasRunningExercise = group.id === exercise.muscleGroupId;
            return (
              <button
                key={group.id}
                ref={isTabActive ? activeTabRef : null}
                type="button"
                onClick={() => setActiveMuscleTab(group.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  isTabActive
                    ? 'border border-slate-600 bg-slate-800 text-white shadow-sm'
                    : 'border border-slate-800/80 bg-slate-900/60 text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: group.accentHex }}
                />
                {group.name}
                {hasRunningExercise && (
                  <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
                )}
              </button>
            );
          })}
        </div>

        {/* Row 2: Exercises filtered by active muscle group — keeps camera active */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {filteredExercises.map((ex) => {
            const isActive = ex.id === exercise.id;
            return (
              <button
                key={ex.id}
                ref={isActive ? activeButtonRef : null}
                type="button"
                onClick={() => handleSelectExercise(ex.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {ex.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Live Camera & Upload Video Monitor */}
      <WorkoutMonitor exercise={exercise} />
    </div>
  );
}
