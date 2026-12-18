'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { ArrowRight, Box, Layers, RotateCw } from 'lucide-react';
import { MUSCLE_GROUPS, MUSCLE_GROUP_MAP } from '@/data/muscles';
import { getExercisesByMuscle } from '@/data/exercises';
import { MuscleGroupId } from '@/types/exercise';
import type { AnatomyCameraPreset } from './MuscleBodyMap3D';

const MuscleBodyMap3D = dynamic(
  () => import('./MuscleBodyMap3D').then((m) => m.MuscleBodyMap3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[370px] w-full items-center justify-center rounded-xl border border-slate-800 bg-slate-950/70 text-xs text-slate-400">
        Memuat Model Anatomi 3D...
      </div>
    ),
  }
);

export function MuscleBodyMap() {
  const [renderMode, setRenderMode] = useState<'3d' | '2d'>('3d');
  const [view2D, setView2D] = useState<'front' | 'back'>('front');
  const [cameraPreset, setCameraPreset] = useState<AnatomyCameraPreset>('iso');
  const [selected, setSelected] = useState<MuscleGroupId>('chest');

  const activeMuscle = MUSCLE_GROUP_MAP[selected];
  const exercises = getExercisesByMuscle(selected);

  const handleSelectMuscle = (id: MuscleGroupId) => {
    setSelected(id);
    const m = MUSCLE_GROUP_MAP[id];
    if (m.bodyView === 'back') {
      setView2D('back');
      setCameraPreset('back');
    } else if (m.bodyView === 'front') {
      setView2D('front');
      if (cameraPreset === 'back') setCameraPreset('iso');
    }
  };

  const fillFor = (id: MuscleGroupId) => {
    const m = MUSCLE_GROUP_MAP[id];
    if (selected === id) return m.accentHex;
    return '#1e293b';
  };

  const opacityFor = (id: MuscleGroupId) => (selected === id ? 0.92 : 0.72);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Interactive 3D / 2D Body Map */}
      <div className="lg:col-span-5 flex flex-col items-center rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Peta Anatomi Otot {renderMode === '3d' ? '3D' : '2D'}
            </h2>
            <p className="text-xs text-slate-400">Ketuk area otot untuk mempelajari gerakan</p>
          </div>

          {/* 3D / 2D Switcher */}
          <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5">
            <button
              type="button"
              onClick={() => setRenderMode('3d')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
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
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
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

        {/* Camera / View controls */}
        <div className="mb-3 flex w-full items-center justify-end gap-1.5">
          {renderMode === '3d' ? (
            <>
              {(
                [
                  { id: 'iso', label: '3D 360°' },
                  { id: 'front', label: 'Depan' },
                  { id: 'back', label: 'Belakang' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setCameraPreset(p.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    cameraPreset === p.id
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </>
          ) : (
            <button
              type="button"
              onClick={() => setView2D((v) => (v === 'front' ? 'back' : 'front'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              <RotateCw className="h-3.5 w-3.5 text-emerald-400" />
              {view2D === 'front' ? 'Tampak Depan' : 'Tampak Belakang'}
            </button>
          )}
        </div>

        {renderMode === '3d' ? (
          <MuscleBodyMap3D
            selected={selected}
            onSelect={handleSelectMuscle}
            cameraPreset={cameraPreset}
          />
        ) : (
          <svg
            viewBox="0 0 220 400"
            className="h-[370px] w-auto select-none"
            role="img"
            aria-label="Peta anatomi otot interaktif"
          >
            {/* Head & Neck silhouette */}
            <circle cx="110" cy="36" r="20" fill="#1e293b" stroke="#475569" strokeWidth="2" />
            <rect x="102" y="55" width="16" height="14" rx="4" fill="#1e293b" />

            {/* SHOULDERS */}
            <g
              onClick={() => handleSelectMuscle('shoulders')}
              className="cursor-pointer transition-opacity hover:opacity-100"
            >
              <ellipse
                cx="66"
                cy="86"
                rx="16"
                ry="14"
                fill={fillFor('shoulders')}
                fillOpacity={opacityFor('shoulders')}
                stroke={selected === 'shoulders' ? '#fde68a' : '#475569'}
                strokeWidth="2"
              />
              <ellipse
                cx="154"
                cy="86"
                rx="16"
                ry="14"
                fill={fillFor('shoulders')}
                fillOpacity={opacityFor('shoulders')}
                stroke={selected === 'shoulders' ? '#fde68a' : '#475569'}
                strokeWidth="2"
              />
            </g>

            {/* ARMS */}
            <g
              onClick={() => handleSelectMuscle('arms')}
              className="cursor-pointer transition-opacity hover:opacity-100"
            >
              <rect
                x="44"
                y="100"
                width="20"
                height="52"
                rx="10"
                fill={fillFor('arms')}
                fillOpacity={opacityFor('arms')}
                stroke={selected === 'arms' ? '#ddd6fe' : '#475569'}
                strokeWidth="2"
              />
              <rect
                x="156"
                y="100"
                width="20"
                height="52"
                rx="10"
                fill={fillFor('arms')}
                fillOpacity={opacityFor('arms')}
                stroke={selected === 'arms' ? '#ddd6fe' : '#475569'}
                strokeWidth="2"
              />
              <rect x="42" y="154" width="16" height="46" rx="8" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
              <rect x="162" y="154" width="16" height="46" rx="8" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
            </g>

            {view2D === 'front' ? (
              <>
                <g
                  onClick={() => handleSelectMuscle('chest')}
                  className="cursor-pointer transition-opacity hover:opacity-100"
                >
                  <path
                    d="M78 74 Q110 70 142 74 L145 114 Q110 124 75 114 Z"
                    fill={fillFor('chest')}
                    fillOpacity={opacityFor('chest')}
                    stroke={selected === 'chest' ? '#a7f3d0' : '#475569'}
                    strokeWidth="2"
                  />
                </g>

                <g
                  onClick={() => handleSelectMuscle('core')}
                  className="cursor-pointer transition-opacity hover:opacity-100"
                >
                  <rect
                    x="82"
                    y="122"
                    width="56"
                    height="74"
                    rx="12"
                    fill={fillFor('core')}
                    fillOpacity={opacityFor('core')}
                    stroke={selected === 'core' ? '#a5f3fc' : '#475569'}
                    strokeWidth="2"
                  />
                  <line x1="110" y1="126" x2="110" y2="190" stroke="#0f172a" strokeOpacity="0.45" strokeWidth="2" />
                  <line x1="88" y1="146" x2="132" y2="146" stroke="#0f172a" strokeOpacity="0.45" strokeWidth="2" />
                  <line x1="88" y1="168" x2="132" y2="168" stroke="#0f172a" strokeOpacity="0.45" strokeWidth="2" />
                </g>
              </>
            ) : (
              <g
                onClick={() => handleSelectMuscle('back')}
                className="cursor-pointer transition-opacity hover:opacity-100"
              >
                <path
                  d="M74 74 L110 66 L146 74 L144 134 L132 184 L88 184 L76 134 Z"
                  fill={fillFor('back')}
                  fillOpacity={opacityFor('back')}
                  stroke={selected === 'back' ? '#bae6fd' : '#475569'}
                  strokeWidth="2"
                />
                <line x1="110" y1="70" x2="110" y2="180" stroke="#0f172a" strokeOpacity="0.45" strokeWidth="2" />
              </g>
            )}

            <path d="M80 198 L140 198 L136 218 L84 218 Z" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />

            <g
              onClick={() => handleSelectMuscle('legs')}
              className="cursor-pointer transition-opacity hover:opacity-100"
            >
              <rect
                x="76"
                y="214"
                width="28"
                height="84"
                rx="12"
                fill={fillFor('legs')}
                fillOpacity={opacityFor('legs')}
                stroke={selected === 'legs' ? '#fecdd3' : '#475569'}
                strokeWidth="2"
              />
              <rect
                x="116"
                y="214"
                width="28"
                height="84"
                rx="12"
                fill={fillFor('legs')}
                fillOpacity={opacityFor('legs')}
                stroke={selected === 'legs' ? '#fecdd3' : '#475569'}
                strokeWidth="2"
              />
              <rect
                x="79"
                y="304"
                width="22"
                height="74"
                rx="10"
                fill={fillFor('legs')}
                fillOpacity={opacityFor('legs') * 0.75}
                stroke="#475569"
                strokeWidth="1.5"
              />
              <rect
                x="119"
                y="304"
                width="22"
                height="74"
                rx="10"
                fill={fillFor('legs')}
                fillOpacity={opacityFor('legs') * 0.75}
                stroke="#475569"
                strokeWidth="1.5"
              />
            </g>
          </svg>
        )}

        {/* Quick pill selector for easy mobile tapping */}
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          {MUSCLE_GROUPS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleSelectMuscle(m.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                selected === m.id
                  ? 'text-slate-950 shadow'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
              style={selected === m.id ? { backgroundColor: m.accentHex } : undefined}
            >
              {m.indonesianName.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Right: Selected Muscle Education Preview & Exercises */}
      <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span
                className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-950"
                style={{ backgroundColor: activeMuscle.accentHex }}
              >
                {activeMuscle.name}
              </span>
              <h3 className="mt-2 text-2xl font-bold text-white">
                Otot {activeMuscle.indonesianName}
              </h3>
              <p className="text-xs font-medium text-slate-400 italic">
                {activeMuscle.scientificName}
              </p>
            </div>
            <Link
              href={`/muscles/${activeMuscle.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-emerald-500/50 hover:bg-slate-700"
            >
              Edukasi Lengkap
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            {activeMuscle.summary}
          </p>

          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Fungsi Biomekanis
            </p>
            <p className="mt-1 text-sm text-slate-200">{activeMuscle.biomechanicalFunction}</p>
          </div>

          {/* Exercises for selected muscle */}
          <div className="mt-5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Gerakan yang Tersedia ({exercises.length})
            </h4>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
              {exercises.map((ex) => (
                <Link
                  key={ex.id}
                  href={`/exercises/${ex.id}`}
                  className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 transition hover:border-emerald-500/50 hover:bg-slate-800/70"
                >
                  <div>
                    <span className="text-[11px] font-medium text-emerald-400">
                      {ex.difficulty}
                    </span>
                    <p className="mt-0.5 text-sm font-semibold text-white group-hover:text-emerald-300">
                      {ex.name}
                    </p>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400 line-clamp-2">
                    {ex.primaryMuscles.join(', ')}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
          <span>Dilengkapi animasi prosedural 3D 360° + analisis MediaPipe</span>
          <Link
            href={`/monitor/${exercises[0]?.id ?? 'squat'}`}
            className="font-semibold text-emerald-400 hover:text-emerald-300"
          >
            Langsung Coba Monitor →
          </Link>
        </div>
      </div>
    </div>
  );
}
