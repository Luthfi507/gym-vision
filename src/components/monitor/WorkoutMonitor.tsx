'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  Repeat,
  RotateCcw,
  Save,
  Smartphone,
  Square,
  SwitchCamera,
  Target,
  Upload,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { ExerciseDefinition, TargetGoalType } from '@/types/exercise';
import { formatCameraViewLabel } from '@/data/exercises';
import { MEDIAPIPE_APPROX_DOWNLOAD_MB } from '@/lib/vision/poseLandmarker';
import { saveWorkoutSession } from '@/lib/storage/sessionStore';
import { ProceduralDemoPlayer } from '@/components/demo/ProceduralDemoPlayer';
import { usePoseLoop } from '@/components/monitor/usePoseLoop';
import { useCameraStream } from '@/components/monitor/useCameraStream';
import { SessionTargetsPanel } from '@/components/monitor/SessionTargetsPanel';
import { HudPanel } from '@/components/monitor/HudPanel';

interface WorkoutMonitorProps {
  exercise: ExerciseDefinition;
}

export function WorkoutMonitor({ exercise }: WorkoutMonitorProps) {
  const [mode, setMode] = useState<'camera' | 'video'>('camera');
  const [isExpanded, setIsExpanded] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [showMiniDemo, setShowMiniDemo] = useState(true);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Target Sesi (wajib) + pilih salah satu: Target Reps atau Target Waktu
  const [targetSetsInput, setTargetSetsInput] = useState<string>('3');
  const [targetGoalType, setTargetGoalType] = useState<TargetGoalType>(
    exercise.isIsometric ? 'time' : 'reps'
  );
  const [targetRepsInput, setTargetRepsInput] = useState<string>('10');
  const [targetTimeInput, setTargetTimeInput] = useState<string>('30');
  const [completedSets, setCompletedSets] = useState<number>(0);
  const [accumulatedReps, setAccumulatedReps] = useState<number>(0);
  const [accumulatedSeconds, setAccumulatedSeconds] = useState<number>(0);
  const [setElapsedSeconds, setSetElapsedSeconds] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mirrorRefProxy = useRef<boolean>(true);

  const handleStopRunning = useCallback(() => {
    setIsRunning(false);
  }, []);

  const poseLoop = usePoseLoop({
    exerciseId: exercise.id,
    videoRef,
    overlayCanvasRef,
    mirrorRef: mirrorRefProxy,
    audioEnabled,
    onError: setErrorMsg,
    onStopRunning: handleStopRunning,
  });

  const stopAllRef = useRef<() => void>(() => {});

  const handleBeforeStart = useCallback(() => {
    setSaveFeedback(null);
    poseLoop.resetEvaluationState(true);
    setCompletedSets(0);
    setAccumulatedReps(0);
    setAccumulatedSeconds(0);
    setSetElapsedSeconds(0);
  }, [poseLoop]);

  const handleStartRunning = useCallback(() => {
    setIsRunning(true);
  }, []);

  const camera = useCameraStream({
    exerciseId: exercise.id,
    mode,
    isRunning,
    videoRef,
    onError: setErrorMsg,
    onStartRunning: handleStartRunning,
    onStopAll: () => stopAllRef.current(),
    onRunLoop: poseLoop.startLoop,
    onBeforeStart: handleBeforeStart,
  });

  // Keep mirror ref synchronized for usePoseLoop canvas draw
  useEffect(() => {
    mirrorRefProxy.current = camera.isMirrored;
  }, [camera.isMirrored]);

  const stopStream = useCallback(() => {
    poseLoop.stopLoop();
    camera.stopTracks();
    setIsRunning(false);
  }, [camera, poseLoop]);

  useEffect(() => {
    stopAllRef.current = stopStream;
  }, [stopStream]);

  // Reset per-exercise target & counters when switching exercises
  useEffect(() => {
    setTargetGoalType(exercise.isIsometric ? 'time' : 'reps');
    setCompletedSets(0);
    setAccumulatedReps(0);
    setAccumulatedSeconds(0);
    setSetElapsedSeconds(0);
    setSaveFeedback(null);
  }, [exercise.id, exercise.isIsometric]);

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setSetElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  useEffect(() => {
    if (!isExpanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isExpanded]);

  const { evaluation, modelStatus, modelError, rejectedNotice } = poseLoop;

  const parsedTargetSets = Math.max(0, Number.parseInt(targetSetsInput, 10) || 0);
  const parsedTargetReps = Math.max(0, Number.parseInt(targetRepsInput, 10) || 0);
  const parsedTargetTime = Math.max(0, Number.parseInt(targetTimeInput, 10) || 0);
  const activeGoalValue = targetGoalType === 'reps' ? parsedTargetReps : parsedTargetTime;
  const isTargetValid = parsedTargetSets >= 1 && activeGoalValue >= 1;

  const totalSessionReps = accumulatedReps + evaluation.repCount;
  const totalSessionSeconds = accumulatedSeconds + setElapsedSeconds;
  const currentSetActiveTime = exercise.isIsometric
    ? Math.floor(evaluation.holdSeconds ?? 0)
    : setElapsedSeconds;
  const currentSetGoalProgress =
    targetGoalType === 'reps' ? evaluation.repCount : currentSetActiveTime;
  const isCurrentSetGoalMet =
    activeGoalValue >= 1 && currentSetGoalProgress >= activeGoalValue;
  const displayedCompletedSets = Math.min(
    parsedTargetSets || 1,
    completedSets + (isCurrentSetGoalMet ? 1 : 0)
  );
  const isAllSetsGoalMet =
    isTargetValid &&
    (completedSets >= parsedTargetSets ||
      completedSets + (isCurrentSetGoalMet ? 1 : 0) >= parsedTargetSets);

  const handleCompleteSet = () => {
    setCompletedSets((prev) => prev + 1);
    setAccumulatedReps((prev) => prev + evaluation.repCount);
    setAccumulatedSeconds((prev) => prev + setElapsedSeconds);
    setSetElapsedSeconds(0);
    setSaveFeedback(null);
    poseLoop.resetEvaluationState(false);
    poseLoop.playChime();
  };

  const handleResetSession = () => {
    poseLoop.resetEvaluationState(true);
    setCompletedSets(0);
    setAccumulatedReps(0);
    setAccumulatedSeconds(0);
    setSetElapsedSeconds(0);
    setSaveFeedback(null);
  };

  const handleSaveSession = () => {
    if (!isTargetValid) {
      setErrorMsg(
        'Target Sesi (min. 1) dan target pilihan (Reps atau Waktu min. 1) wajib diisi sebelum menyimpan.'
      );
      return;
    }
    setErrorMsg(null);

    const { avgScore, topIssues, fallbackDuration, latestEvaluation } =
      poseLoop.getSessionSummary();

    const durationSeconds =
      totalSessionSeconds > 0 ? totalSessionSeconds : fallbackDuration;
    const finalReps = accumulatedReps + latestEvaluation.repCount;
    const finalCompletedSets =
      completedSets > 0
        ? completedSets
        : finalReps > 0 || durationSeconds > 0
          ? 1
          : 0;

    const result = saveWorkoutSession({
      id: `${exercise.id}-${Date.now()}`,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      muscleGroupId: exercise.muscleGroupId,
      mode,
      timestamp: new Date().toISOString(),
      reps: finalReps,
      holdSeconds: exercise.isIsometric ? latestEvaluation.holdSeconds : undefined,
      avgFormScore: avgScore,
      durationSeconds,
      topIssues,
      targetSets: parsedTargetSets,
      completedSets: finalCompletedSets,
      targetGoalType,
      targetGoalValue: activeGoalValue,
      goalAchieved: isAllSetsGoalMet,
    });

    if (result.ok) {
      setSaveFeedback({
        type: 'success',
        message: 'Tersimpan di Riwayat!',
      });
    } else {
      setSaveFeedback({
        type: 'error',
        message:
          result.error ??
          'Gagal menyimpan sesi ke penyimpanan lokal. Silakan ekspor riwayat ke JSON.',
      });
    }
  };

  const scoreColor =
    evaluation.formScore >= 85
      ? 'text-emerald-400'
      : evaluation.formScore >= 65
        ? 'text-amber-400'
        : 'text-rose-400';

  return (
    <div className="space-y-5">
      {/* Mode switcher & quick controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
        <div className="flex items-center gap-1.5 rounded-xl bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              stopStream();
              setMode('camera');
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              mode === 'camera'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Camera className="h-4 w-4" />
            Live Camera
          </button>
          <button
            type="button"
            onClick={() => {
              stopStream();
              setMode('video');
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              mode === 'video'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Upload className="h-4 w-4" />
            Upload Video
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-0.5">
            <button
              type="button"
              onClick={() => camera.handleOrientationChange('portrait')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                camera.orientationMode === 'portrait'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Portrait
            </button>
            <button
              type="button"
              onClick={() => camera.handleOrientationChange('landscape')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                camera.orientationMode === 'landscape'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Landscape
            </button>
          </div>

          {mode === 'camera' && (
            <button
              type="button"
              disabled={camera.isSwitchingCamera}
              onClick={camera.handleToggleCamera}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              <SwitchCamera className="h-3.5 w-3.5" />
              {camera.isSwitchingCamera
                ? 'Mengganti Kamera...'
                : camera.facingMode === 'user'
                  ? 'Kamera Depan'
                  : 'Kamera Belakang'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setAudioEnabled((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              audioEnabled
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                : 'border-slate-700 bg-slate-800 text-slate-400'
            }`}
          >
            {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            Suara
          </button>
        </div>
      </div>

      {/* Main Grid: Video Canvas + Live HUD */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Video Viewport */}
        <div className="lg:col-span-8 space-y-3">
          <div
            className={
              isExpanded
                ? 'fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-black'
                : camera.orientationMode === 'portrait'
                  ? 'relative mx-auto aspect-[9/16] max-h-[78dvh] w-full max-w-[460px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-950'
                  : 'relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950'
            }
          >
            <video
              ref={videoRef}
              src={mode === 'video' ? camera.videoUrl ?? undefined : undefined}
              playsInline
              muted
              controls={mode === 'video' && Boolean(camera.videoUrl)}
              className={`h-full w-full ${
                mode === 'camera' && camera.orientationMode === 'portrait'
                  ? 'object-cover'
                  : 'object-contain'
              } ${mode === 'camera' && camera.isMirrored ? '-scale-x-100' : ''}`}
            />
            <canvas
              ref={overlayCanvasRef}
              className={`pointer-events-none absolute inset-0 h-full w-full ${
                mode === 'camera' && camera.orientationMode === 'portrait'
                  ? 'object-cover'
                  : 'object-contain'
              }`}
            />

            {/* Empty / Setup Guide Overlay */}
            {!isRunning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-6 text-center backdrop-blur-xs">
                {mode === 'camera' ? (
                  <>
                    <Camera className="h-9 w-9 text-emerald-400" />
                    <p className="mt-2 text-sm font-semibold text-white">
                      Siap Memantau {exercise.name}
                    </p>
                    <div className="mt-3 w-full max-w-md rounded-xl border border-slate-700/80 bg-slate-900/90 p-3 text-left text-[11px] shadow-lg">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                        <span className="font-semibold text-slate-200">
                          Panduan Penempatan Kamera
                        </span>
                        <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          Arah: {formatCameraViewLabel(exercise.cameraView)}
                        </span>
                      </div>
                      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-slate-300">
                        <div>
                          <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                            Jarak
                          </dt>
                          <dd className="font-medium text-slate-100">
                            {exercise.cameraGuidance.distance}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                            Ketinggian
                          </dt>
                          <dd className="font-medium text-slate-100">
                            {exercise.cameraGuidance.height}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                            Wajib Terlihat di Frame
                          </dt>
                          <dd className="font-medium text-slate-100">
                            {exercise.cameraGuidance.visibleParts}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
                        {exercise.cameraSetupTip}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => camera.startCamera()}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
                    >
                      <Play className="h-4 w-4" />
                      Aktifkan Kamera & Mulai
                    </button>
                  </>
                ) : (
                  <>
                    <Upload className="h-10 w-10 text-emerald-400" />
                    <p className="mt-3 text-sm font-semibold text-white">
                      Upload Rekaman Latihan ({exercise.name})
                    </p>
                    <p className="mt-1 max-w-md text-xs text-slate-300">
                      Pilih video MP4/WebM/MOV dari perangkat Anda untuk dianalisis oleh MediaPipe langsung di browser.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-700">
                        <Upload className="h-4 w-4 text-emerald-400" />
                        Pilih File Video
                        <input
                          type="file"
                          accept="video/*"
                          onChange={camera.handleVideoFileChange}
                          className="hidden"
                        />
                      </label>
                      {camera.videoUrl && (
                        <button
                          type="button"
                          onClick={camera.startVideoAnalysis}
                          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                        >
                          <Play className="h-4 w-4" />
                          Analisis Video
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {modelStatus === 'loading' && (
              <div className="absolute top-3 left-3 rounded-lg border border-amber-500/30 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-amber-300 backdrop-blur">
                Mengunduh / menyiapkan model AI (~{MEDIAPIPE_APPROX_DOWNLOAD_MB} MB)...
              </div>
            )}
            {modelStatus === 'ready' && !isRunning && (
              <div className="absolute top-3 left-3 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-medium text-emerald-300 backdrop-blur">
                Model AI Siap
              </div>
            )}
            {modelStatus === 'error' && !isRunning && (
              <div className="absolute top-3 left-3 max-w-[85%] rounded-lg border border-rose-500/40 bg-rose-950/90 px-3 py-1.5 text-[11px] font-medium text-rose-200 backdrop-blur">
                Gagal memuat model AI{modelError ? `: ${modelError}` : ''}
              </div>
            )}

            {/* Live Expand / Fullscreen Toggle */}
            {isRunning && (
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsExpanded((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/80 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-slate-900"
                >
                  {isExpanded ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      Kecilkan
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      Layar Penuh
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Live Rep & Score Pill Overlay */}
            {isRunning && (
              <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-2">
                <div className="rounded-xl border border-white/10 bg-slate-950/80 px-3 py-1.5 text-right backdrop-blur">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">
                    {exercise.isIsometric ? 'Hold (Detik)' : 'Repetisi Sah'}
                  </p>
                  <p className="text-xl font-black text-white leading-none">
                    {exercise.isIsometric
                      ? `${evaluation.holdSeconds ?? 0}s`
                      : evaluation.repCount}
                  </p>
                </div>
                {!exercise.isIsometric && (evaluation.invalidRepCount ?? 0) > 0 && (
                  <div className="rounded-xl border border-rose-500/30 bg-slate-950/80 px-3 py-1.5 text-right backdrop-blur">
                    <p className="text-[10px] uppercase tracking-wider text-rose-300">
                      Tidak Sah
                    </p>
                    <p className="text-xl font-black text-rose-400 leading-none">
                      {evaluation.invalidRepCount}
                    </p>
                  </div>
                )}
                <div className="rounded-xl border border-white/10 bg-slate-950/80 px-3 py-1.5 text-right backdrop-blur">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Form Score</p>
                  <p className={`text-xl font-black leading-none ${scoreColor}`}>
                    {evaluation.formScore}
                  </p>
                </div>
              </div>
            )}

            {/* Fullscreen Quick Controls */}
            {isRunning && isExpanded && (
              <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
                {mode === 'camera' && (
                  <button
                    type="button"
                    disabled={camera.isSwitchingCamera}
                    onClick={camera.handleToggleCamera}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-slate-900 disabled:opacity-50"
                  >
                    <SwitchCamera className="h-4 w-4" />
                    {camera.facingMode === 'user' ? 'Depan' : 'Belakang'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsExpanded(false);
                    stopStream();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-400"
                >
                  <Square className="h-3.5 w-3.5" />
                  Berhenti
                </button>
              </div>
            )}

            {/* Rejected Rep Banner */}
            {isRunning && rejectedNotice && (
              <div
                className={`pointer-events-none absolute left-3 right-3 flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/90 px-3.5 py-2 text-xs font-medium text-rose-100 backdrop-blur ${
                  isExpanded ? 'bottom-16' : 'bottom-3'
                }`}
              >
                <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>Repetisi tidak dihitung: {rejectedNotice}</span>
              </div>
            )}
          </div>

          {mode === 'camera' && camera.isInsecureOrigin && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Akses kamera diblokir browser pada koneksi HTTP IP jaringan. Untuk membuka di HP
                lewat Wi-Fi, jalankan{' '}
                <code className="rounded bg-slate-900 px-1.5 py-0.5 text-amber-300">
                  npm run dev:https
                </code>{' '}
                lalu buka dengan <strong>https://</strong>.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              {errorMsg}
            </div>
          )}

          {/* Session Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center gap-2">
              {isRunning ? (
                <button
                  type="button"
                  onClick={stopStream}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400"
                >
                  <Square className="h-3.5 w-3.5" />
                  Berhenti
                </button>
              ) : mode === 'camera' ? (
                <button
                  type="button"
                  onClick={() => camera.startCamera()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Play className="h-3.5 w-3.5" />
                  Mulai Kamera
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!camera.videoUrl}
                  onClick={camera.startVideoAnalysis}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                >
                  <Play className="h-3.5 w-3.5" />
                  Putar & Analisis
                </button>
              )}

              <button
                type="button"
                onClick={handleResetSession}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>

            <div className="flex items-center gap-2">
              {saveFeedback?.type === 'success' && (
                <span className="text-xs font-medium text-emerald-400">
                  {saveFeedback.message}
                </span>
              )}
              {isRunning && (
                <button
                  type="button"
                  onClick={handleCompleteSet}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Selesai Sesi (+1)
                </button>
              )}

              <button
                type="button"
                disabled={!isTargetValid}
                onClick={handleSaveSession}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                Simpan Sesi
              </button>
            </div>
          </div>

          {saveFeedback?.type === 'error' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{saveFeedback.message}</span>
              </div>
              <Link
                href="/history"
                className="shrink-0 rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 font-semibold text-rose-100 hover:bg-rose-500/30"
              >
                Buka Riwayat & Ekspor →
              </Link>
            </div>
          )}
        </div>

        {/* Right: Target Setup, Real-time Biomechanics Panel & Mini Demo */}
        <div className="lg:col-span-4 space-y-4">
          <SessionTargetsPanel
            targetSetsInput={targetSetsInput}
            targetGoalType={targetGoalType}
            targetRepsInput={targetRepsInput}
            targetTimeInput={targetTimeInput}
            parsedTargetSets={parsedTargetSets}
            activeGoalValue={activeGoalValue}
            isTargetValid={isTargetValid}
            displayedCompletedSets={displayedCompletedSets}
            isAllSetsGoalMet={isAllSetsGoalMet}
            currentSetGoalProgress={currentSetGoalProgress}
            isCurrentSetGoalMet={isCurrentSetGoalMet}
            totalSessionReps={totalSessionReps}
            totalSessionSeconds={totalSessionSeconds}
            onTargetSetsChange={setTargetSetsInput}
            onTargetGoalTypeChange={setTargetGoalType}
            onTargetRepsChange={setTargetRepsInput}
            onTargetTimeChange={setTargetTimeInput}
          />

          <HudPanel evaluation={evaluation} />

          {/* Mini Procedural Reference Player */}
          <div>
            <button
              type="button"
              onClick={() => setShowMiniDemo((v) => !v)}
              className="mb-2 text-xs font-medium text-slate-400 hover:text-emerald-400"
            >
              {showMiniDemo ? 'Sembunyikan' : 'Tampilkan'} Mini Animasi Referensi
            </button>
            {showMiniDemo && <ProceduralDemoPlayer exercise={exercise} compact />}
          </div>
        </div>
      </div>
    </div>
  );
}
