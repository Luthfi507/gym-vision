'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { FrameEvaluation } from '@/types/pose';

interface HudPanelProps {
  evaluation: FrameEvaluation;
}

export const HudPanel = React.memo(function HudPanel({ evaluation }: HudPanelProps) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">Evaluasi Form Real-Time</h3>
        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-300">
          Fase: {evaluation.phase}
        </span>
      </div>

      {/* Live Angles */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {Object.entries(evaluation.angles).length > 0 ? (
          Object.entries(evaluation.angles).map(([label, deg]) => (
            <div
              key={label}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5"
            >
              <p className="text-[11px] text-slate-400">{label}</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-white">{deg}°</p>
            </div>
          ))
        ) : (
          <div className="col-span-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
            Sudut sendi akan muncul otomatis saat pose terdeteksi.
          </div>
        )}
      </div>

      {/* Feedback List */}
      <div className="mt-4 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Koreksi & Status
        </p>
        {evaluation.issues.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            Form bagus! Pertahankan tempo dan kontrol napas.
          </div>
        ) : (
          evaluation.issues.map((issue) => (
            <div
              key={issue.id}
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                issue.severity === 'error'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              <AlertTriangle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  issue.severity === 'error' ? 'text-rose-400' : 'text-amber-400'
                }`}
              />
              <span>{issue.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
});
