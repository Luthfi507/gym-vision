'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, Calendar, Trash2 } from 'lucide-react';
import { WorkoutSessionRecord } from '@/types/exercise';
import { MUSCLE_GROUP_MAP } from '@/data/muscles';
import {
  clearWorkoutSessions,
  getLastMonitorExerciseId,
  loadWorkoutSessions,
} from '@/lib/storage/sessionStore';

export default function HistoryPage() {
  const [sessions, setSessions] = useState<WorkoutSessionRecord[]>([]);
  const [lastExerciseId, setLastExerciseId] = useState<string>('squat');

  useEffect(() => {
    setSessions(loadWorkoutSessions());
    setLastExerciseId(getLastMonitorExerciseId('squat'));
  }, []);

  const handleClear = () => {
    clearWorkoutSessions();
    setSessions([]);
  };

  const avgAllScore =
    sessions.length > 0
      ? Math.round(sessions.reduce((acc, s) => acc + s.avgFormScore, 0) / sessions.length)
      : 0;

  const totalReps = sessions.reduce((acc, s) => acc + s.reps, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Riwayat Latihan Lokal</h1>
          <p className="text-xs text-slate-400">
            Data tersimpan di perangkat Anda (localStorage) — siap dikembangkan ke cloud di fase berikutnya.
          </p>
        </div>

        {sessions.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus Semua
          </button>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-400">Total Sesi</p>
          <p className="mt-1 text-2xl font-black text-white">{sessions.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-400">Rata-rata Form Score</p>
          <p className="mt-1 text-2xl font-black text-emerald-400">{avgAllScore}/100</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-400">Total Repetisi / Detik Hold</p>
          <p className="mt-1 text-2xl font-black text-sky-400">{totalReps}</p>
        </div>
      </div>

      {/* Session List */}
      {sessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
          <Activity className="h-10 w-10 text-slate-600" />
          <p className="mt-3 text-sm font-semibold text-white">Belum ada riwayat sesi</p>
          <p className="mt-1 max-w-sm text-xs text-slate-400">
            Mulai latihan menggunakan Live Camera atau Upload Video lalu klik &ldquo;Simpan Sesi&rdquo; untuk melihat statistik perkembangan form Anda.
          </p>
          <Link
            href={`/monitor/${lastExerciseId}`}
            className="mt-4 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Mulai Sesi Pertama
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const muscle = MUSCLE_GROUP_MAP[s.muscleGroupId];
            return (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold text-slate-950"
                      style={{ backgroundColor: muscle?.accentHex ?? '#10b981' }}
                    >
                      {muscle?.name ?? s.muscleGroupId}
                    </span>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                      {s.mode === 'camera' ? 'Live Camera' : 'Upload Video'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar className="h-3 w-3" />
                      {new Date(s.timestamp).toLocaleString('id-ID')}
                    </span>
                  </div>
                  <Link
                    href={`/exercises/${s.exerciseId}`}
                    className="mt-1.5 block text-base font-bold text-white hover:text-emerald-300"
                  >
                    {s.exerciseName}
                  </Link>
                  {s.targetSets !== undefined && s.targetGoalType && s.targetGoalValue !== undefined && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-slate-200">
                        Target: {s.completedSets ?? 1}/{s.targetSets} Sesi •{' '}
                        {s.targetGoalType === 'reps'
                          ? `${s.targetGoalValue} Reps`
                          : `${s.targetGoalValue} Detik`}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          s.goalAchieved
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {s.goalAchieved ? 'Target Tercapai' : 'Belum Tercapai'}
                      </span>
                    </div>
                  )}
                  {s.topIssues.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <p className="text-[11px] font-semibold text-amber-300">
                        Catatan kesalahan ({s.topIssues.length}):
                      </p>
                      <ul className="list-disc space-y-0.5 pl-4 text-xs text-amber-200/90">
                        {s.topIssues.map((issueMsg, idx) => (
                          <li key={idx}>{issueMsg}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[10px] uppercase text-slate-400">Reps</p>
                    <p className="text-lg font-black text-white">{s.reps}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase text-slate-400">
                      {s.holdSeconds !== undefined ? 'Hold / Waktu' : 'Waktu'}
                    </p>
                    <p className="text-lg font-black text-sky-300">
                      {s.holdSeconds !== undefined
                        ? `${s.holdSeconds}s / ${s.durationSeconds}s`
                        : `${s.durationSeconds}s`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase text-slate-400">Score</p>
                    <p
                      className={`text-lg font-black ${
                        s.avgFormScore >= 85
                          ? 'text-emerald-400'
                          : s.avgFormScore >= 65
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {s.avgFormScore}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
