'use client';

import React from 'react';
import { Clock, Repeat, Target } from 'lucide-react';
import { TargetGoalType } from '@/types/exercise';

interface SessionTargetsPanelProps {
  targetSetsInput: string;
  targetGoalType: TargetGoalType;
  targetRepsInput: string;
  targetTimeInput: string;
  parsedTargetSets: number;
  activeGoalValue: number;
  isTargetValid: boolean;
  displayedCompletedSets: number;
  isAllSetsGoalMet: boolean;
  currentSetGoalProgress: number;
  isCurrentSetGoalMet: boolean;
  totalSessionReps: number;
  totalSessionSeconds: number;
  onTargetSetsChange: (value: string) => void;
  onTargetGoalTypeChange: (type: TargetGoalType) => void;
  onTargetRepsChange: (value: string) => void;
  onTargetTimeChange: (value: string) => void;
}

export const SessionTargetsPanel = React.memo(function SessionTargetsPanel({
  targetSetsInput,
  targetGoalType,
  targetRepsInput,
  targetTimeInput,
  parsedTargetSets,
  activeGoalValue,
  isTargetValid,
  displayedCompletedSets,
  isAllSetsGoalMet,
  currentSetGoalProgress,
  isCurrentSetGoalMet,
  totalSessionReps,
  totalSessionSeconds,
  onTargetSetsChange,
  onTargetGoalTypeChange,
  onTargetRepsChange,
  onTargetTimeChange,
}: SessionTargetsPanelProps) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
          <Target className="h-4 w-4 text-emerald-400" />
          Target Latihan
        </h3>
        <span
          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
            isAllSetsGoalMet
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-slate-800 text-slate-300'
          }`}
        >
          Sesi: {displayedCompletedSets}/{parsedTargetSets || 0}
        </span>
      </div>

      {/* Target Sesi (Wajib) */}
      <div>
        <label
          htmlFor="target-sets-input"
          className="flex items-center justify-between text-xs font-medium text-slate-300"
        >
          <span>
            Target Sesi / Set <span className="text-rose-400">*Wajib</span>
          </span>
          <span className="text-[11px] text-slate-400">min. 1</span>
        </label>
        <input
          id="target-sets-input"
          type="number"
          min={1}
          value={targetSetsInput}
          onChange={(e) => onTargetSetsChange(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {/* Pilih salah satu: Target Reps atau Target Waktu */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-slate-300">
          Target Per Sesi <span className="text-slate-400">(pilih salah satu)</span>
        </p>
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => onTargetGoalTypeChange('reps')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              targetGoalType === 'reps'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            Target Reps
          </button>
          <button
            type="button"
            onClick={() => onTargetGoalTypeChange('time')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              targetGoalType === 'time'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Target Waktu
          </button>
        </div>

        {targetGoalType === 'reps' ? (
          <div>
            <label htmlFor="target-reps-input" className="text-[11px] text-slate-400">
              Jumlah Repetisi Sah per Sesi
            </label>
            <input
              id="target-reps-input"
              type="number"
              min={1}
              value={targetRepsInput}
              onChange={(e) => onTargetRepsChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        ) : (
          <div>
            <label htmlFor="target-time-input" className="text-[11px] text-slate-400">
              Durasi Target per Sesi (detik)
            </label>
            <input
              id="target-time-input"
              type="number"
              min={1}
              value={targetTimeInput}
              onChange={(e) => onTargetTimeChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      {!isTargetValid && (
        <p className="text-[11px] font-medium text-rose-400">
          Target sesi dan nilai target {targetGoalType === 'reps' ? 'reps' : 'waktu'} wajib diisi minimal 1.
        </p>
      )}

      {/* Live Progress & Pencatatan Total Reps + Waktu */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-400">
            Progress {targetGoalType === 'reps' ? 'Reps' : 'Waktu'} Sesi Ini
          </span>
          <span
            className={`font-bold ${
              isCurrentSetGoalMet ? 'text-emerald-400' : 'text-white'
            }`}
          >
            {currentSetGoalProgress} / {activeGoalValue || 0}{' '}
            {targetGoalType === 'reps' ? 'reps' : 'detik'}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full transition-all ${
              isCurrentSetGoalMet ? 'bg-emerald-400' : 'bg-sky-400'
            }`}
            style={{
              width: `${
                activeGoalValue > 0
                  ? Math.min(100, Math.round((currentSetGoalProgress / activeGoalValue) * 100))
                  : 0
              }%`,
            }}
          />
        </div>
        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
          <span>
            Total Reps: <strong className="text-white">{totalSessionReps}</strong>
          </span>
          <span>
            Total Waktu: <strong className="text-white">{totalSessionSeconds}d</strong>
          </span>
        </div>
      </div>
    </div>
  );
});
