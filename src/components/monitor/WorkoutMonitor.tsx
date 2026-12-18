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
import { FrameEvaluation, Landmark, POSE_CONNECTIONS } from '@/types/pose';
import {
  formatPoseLandmarkerError,
  getPoseLandmarker,
  MEDIAPIPE_APPROX_DOWNLOAD_MB,
} from '@/lib/vision/poseLandmarker';
import { FormEvaluator } from '@/lib/vision/formEvaluator';
import { AudioCoach } from '@/lib/vision/audioFeedback';
import { saveWorkoutSession } from '@/lib/storage/sessionStore';
import { ProceduralDemoPlayer } from '@/components/demo/ProceduralDemoPlayer';

interface WorkoutMonitorProps {
  exercise: ExerciseDefinition;
}

const LANDSCAPE_DEFAULT_EXERCISES = new Set([
  'push-up',
  'dumbbell-bench-press',
  'chest-fly',
  'forearm-plank',
  'lying-leg-raise',
  'crunch',
]);

function getDefaultOrientation(exerciseId: string): 'portrait' | 'landscape' {
  return LANDSCAPE_DEFAULT_EXERCISES.has(exerciseId) ? 'landscape' : 'portrait';
}

function getVideoConstraintsForOrientation(
  orientation: 'portrait' | 'landscape'
): MediaTrackConstraints {
  return orientation === 'portrait'
    ? {
        aspectRatio: { ideal: 9 / 16 },
        width: { ideal: 720 },
        height: { ideal: 1280 },
      }
    : {
        aspectRatio: { ideal: 16 / 9 },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      };
}

export function WorkoutMonitor({ exercise }: WorkoutMonitorProps) {
  const [mode, setMode] = useState<'camera' | 'video'>('camera');
  const [orientationMode, setOrientationMode] = useState<'portrait' | 'landscape'>(() =>
    getDefaultOrientation(exercise.id)
  );
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isMirrored, setIsMirrored] = useState(true);
  const [isSwitchingCamera, setIsSwitchingCamera] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [modelError, setModelError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isInsecureOrigin, setIsInsecureOrigin] = useState(false);
  const [rejectedNotice, setRejectedNotice] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [showMiniDemo, setShowMiniDemo] = useState(true);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Target Sesi (wajib) + pilih salah satu: Target Reps atau Target Waktu
  const [targetSetsInput, setTargetSetsInput] = useState<string>('3');
  const [targetGoalType, setTargetGoalType] = useState<TargetGoalType>(() =>
    exercise.isIsometric ? 'time' : 'reps'
  );
  const [targetRepsInput, setTargetRepsInput] = useState<string>('12');
  const [targetTimeInput, setTargetTimeInput] = useState<string>('30');
  const [completedSets, setCompletedSets] = useState<number>(0);
  const [accumulatedReps, setAccumulatedReps] = useState<number>(0);
  const [accumulatedSeconds, setAccumulatedSeconds] = useState<number>(0);
  const [setElapsedSeconds, setSetElapsedSeconds] = useState<number>(0);

  const [evaluation, setEvaluation] = useState<FrameEvaluation>({
    repCount: 0,
    invalidRepCount: 0,
    phase: 'idle',
    formScore: 100,
    angles: {},
    issues: [],
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeDeviceIdRef = useRef<string | undefined>(undefined);
  const mirrorRef = useRef<boolean>(true);
  const rafRef = useRef<number>(0);
  const rejectedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const evaluatorRef = useRef<FormEvaluator>(new FormEvaluator(exercise.id));
  const audioCoachRef = useRef<AudioCoach>(new AudioCoach());
  const sessionStartRef = useRef<number | null>(null);
  const scoreSamplesRef = useRef<number[]>([]);
  const issueCountsRef = useRef<Record<string, number>>({});
  const lastVideoTimeRef = useRef<number>(-1);
  const lastDetectTimestampRef = useRef<number>(0);

  // Preload bundled local MediaPipe model as soon as the monitor mounts
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const insecure =
        !window.isSecureContext || !navigator.mediaDevices?.getUserMedia;
      setIsInsecureOrigin(insecure);
    }
    let active = true;
    setModelStatus('loading');
    setModelError(null);
    getPoseLandmarker()
      .then(() => {
        if (!active) return;
        setModelStatus('ready');
        setModelError(null);
      })
      .catch((err) => {
        if (!active) return;
        setModelStatus('error');
        setModelError(
          err instanceof Error ? err.message : formatPoseLandmarkerError(err)
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const defaultOrientation = getDefaultOrientation(exercise.id);
    setOrientationMode(defaultOrientation);
    if (streamRef.current) {
      const track = streamRef.current.getVideoTracks()[0];
      if (track && typeof track.applyConstraints === 'function') {
        track
          .applyConstraints(getVideoConstraintsForOrientation(defaultOrientation))
          .catch(() => {
            // Ignore if browser/device ignores dynamic aspectRatio constraints
          });
      }
    }

    setTargetGoalType(exercise.isIsometric ? 'time' : 'reps');
    setCompletedSets(0);
    setAccumulatedReps(0);
    setAccumulatedSeconds(0);
    setSetElapsedSeconds(0);
    evaluatorRef.current = new FormEvaluator(exercise.id);
    scoreSamplesRef.current = [];
    issueCountsRef.current = {};
    sessionStartRef.current = Date.now();
    setSaveFeedback(null);
    setRejectedNotice(null);
    if (rejectedTimerRef.current) {
      clearTimeout(rejectedTimerRef.current);
      rejectedTimerRef.current = null;
    }
    setEvaluation({
      repCount: 0,
      invalidRepCount: 0,
      phase: 'idle',
      formScore: 100,
      angles: {},
      issues: [],
    });
  }, [exercise.id]);

  useEffect(() => {
    audioCoachRef.current.setEnabled(audioEnabled);
  }, [audioEnabled]);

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

  const stopStream = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    activeDeviceIdRef.current = undefined;
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject = null;
    }
    setIsRunning(false);
  }, []);

  useEffect(() => {
    return () => {
      stopStream();
      if (rejectedTimerRef.current) clearTimeout(rejectedTimerRef.current);
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [stopStream, videoUrl]);

  const drawSkeleton = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      landmarks: Landmark[],
      evalResult: FrameEvaluation,
      mirror: boolean
    ) => {
      ctx.clearRect(0, 0, width, height);

      const errorJoints = new Set<number>();
      const warningJoints = new Set<number>();
      for (const issue of evalResult.issues) {
        for (const j of issue.jointIndices) {
          if (issue.severity === 'error') errorJoints.add(j);
          else if (issue.severity === 'warning') warningJoints.add(j);
        }
      }

      const toX = (x: number) => (mirror ? (1 - x) * width : x * width);
      const toY = (y: number) => y * height;

      // Connections
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (const [aIdx, bIdx] of POSE_CONNECTIONS) {
        const a = landmarks[aIdx];
        const b = landmarks[bIdx];
        if (!a || !b) continue;
        if ((a.visibility ?? 1) < 0.35 || (b.visibility ?? 1) < 0.35) continue;

        const isErr = errorJoints.has(aIdx) || errorJoints.has(bIdx);
        const isWarn = warningJoints.has(aIdx) || warningJoints.has(bIdx);
        ctx.strokeStyle = isErr ? '#f43f5e' : isWarn ? '#f59e0b' : '#10b981';

        ctx.beginPath();
        ctx.moveTo(toX(a.x), toY(a.y));
        ctx.lineTo(toX(b.x), toY(b.y));
        ctx.stroke();
      }

      // Landmark circles
      landmarks.forEach((lm, idx) => {
        if ((lm.visibility ?? 1) < 0.4) return;
        const isErr = errorJoints.has(idx);
        const isWarn = warningJoints.has(idx);
        ctx.fillStyle = isErr ? '#f43f5e' : isWarn ? '#f59e0b' : '#34d399';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(toX(lm.x), toY(lm.y), isErr ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    },
    []
  );

  const drawSkeletonRef = useRef(drawSkeleton);
  useEffect(() => {
    drawSkeletonRef.current = drawSkeleton;
  }, [drawSkeleton]);

  const runDetectionLoop = useCallback(
    async (preserveSessionStart = false) => {
      setModelStatus('loading');
      setErrorMsg(null);
      try {
        const landmarker = await getPoseLandmarker();
        setModelStatus('ready');
        if (!preserveSessionStart || !sessionStartRef.current) {
          sessionStartRef.current = Date.now();
        }
        lastVideoTimeRef.current = -1;

        const processFrame = () => {
          const video = videoRef.current;
          const canvas = overlayCanvasRef.current;

          if (!video || !canvas) {
            return;
          }

          if (video.readyState >= 2 && !video.paused && !video.ended) {
            if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
              canvas.width = video.videoWidth || 640;
              canvas.height = video.videoHeight || 480;
            }

            if (video.currentTime !== lastVideoTimeRef.current) {
              lastVideoTimeRef.current = video.currentTime;
              const nowMs = Math.max(
                performance.now(),
                lastDetectTimestampRef.current + 1
              );
              lastDetectTimestampRef.current = nowMs;
              const result = landmarker.detectForVideo(video, nowMs);
              const landmarks = (result.landmarks?.[0] ?? []) as Landmark[];
              const evalResult = evaluatorRef.current.evaluate(landmarks, nowMs);

              setEvaluation(evalResult);

              if (landmarks.length > 0) {
                const isPoseReady = !evalResult.issues.some(
                  (i) => i.id === 'no-pose' || i.id === 'low-visibility'
                );
                if (isPoseReady) {
                  scoreSamplesRef.current.push(evalResult.formScore);
                  for (const issue of evalResult.issues) {
                    if (issue.id === 'no-pose' || issue.id === 'low-visibility') continue;
                    issueCountsRef.current[issue.message] =
                      (issueCountsRef.current[issue.message] ?? 0) + 1;
                  }
                }
                if (evalResult.repCompletedThisFrame) {
                  audioCoachRef.current.playRepChime();
                } else if (evalResult.repRejectedThisFrame) {
                  audioCoachRef.current.playRejectTone();
                  const reason =
                    evalResult.repRejectedReason ?? 'Form belum sesuai standar.';
                  setRejectedNotice(reason);
                  if (rejectedTimerRef.current) {
                    clearTimeout(rejectedTimerRef.current);
                  }
                  rejectedTimerRef.current = setTimeout(() => {
                    setRejectedNotice(null);
                  }, 3500);
                  audioCoachRef.current.speakCue('Repetisi tidak dihitung, perbaiki form');
                } else if (evalResult.issues[0]?.severity === 'error') {
                  audioCoachRef.current.speakCue(evalResult.issues[0].cue);
                }
              }

              const ctx = canvas.getContext('2d');
              if (ctx) {
                drawSkeletonRef.current(
                  ctx,
                  canvas.width,
                  canvas.height,
                  landmarks,
                  evalResult,
                  mirrorRef.current
                );
              }
            }
          }

          rafRef.current = requestAnimationFrame(processFrame);
        };

        rafRef.current = requestAnimationFrame(processFrame);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : formatPoseLandmarkerError(err);
        setModelStatus('error');
        setModelError(message);
        setErrorMsg(message);
        setIsRunning(false);
      }
    },
    []
  );

  const handleOrientationChange = async (nextOrientation: 'portrait' | 'landscape') => {
    setOrientationMode(nextOrientation);
    if (mode !== 'camera' || !isRunning || !streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track || typeof track.applyConstraints !== 'function') return;
    try {
      await track.applyConstraints(getVideoConstraintsForOrientation(nextOrientation));
    } catch {
      // Some browsers/devices ignore dynamic aspectRatio constraint updates; CSS frame still adapts
    }
  };

  const openCameraStream = async (
    targetFacing: 'user' | 'environment',
    excludeDeviceId?: string,
    allowSingleCameraFallback = true
  ): Promise<{ stream: MediaStream; actualFacing: 'user' | 'environment' }> => {
    if (
      typeof window !== 'undefined' &&
      (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
    ) {
      throw new Error(
        `Browser memblokir kamera di alamat HTTP (${window.location.origin}). Jalankan "npm run dev:https" lalu buka dengan https://, atau gunakan http://localhost:3000.`
      );
    }

    const resolveActualFacing = (
      track: MediaStreamTrack | undefined,
      fallback: 'user' | 'environment'
    ): 'user' | 'environment' => {
      const reported = track?.getSettings?.().facingMode;
      if (reported === 'user' || reported === 'environment') {
        return reported;
      }
      const label = track?.label?.toLowerCase() ?? '';
      if (/back|rear|environment|belakang/.test(label)) return 'environment';
      if (/front|user|facetime|depan/.test(label)) return 'user';
      return fallback;
    };

    const videoConstraintsBase = getVideoConstraintsForOrientation(orientationMode);

    // 1. Try exact facingMode first so mobile/Capacitor devices switch physical lenses
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          ...videoConstraintsBase,
          facingMode: { exact: targetFacing },
        },
        audio: false,
      });
      const track = stream.getVideoTracks()[0];
      return { stream, actualFacing: resolveActualFacing(track, targetFacing) };
    } catch {
      // Exact facingMode not supported or camera not found — try deviceId selection
    }

    // 2. Enumerate video devices and select matching / alternate physical camera
    try {
      const devices = navigator.mediaDevices?.enumerateDevices
        ? await navigator.mediaDevices.enumerateDevices()
        : [];
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      const matcher =
        targetFacing === 'environment'
          ? /back|rear|environment|belakang/i
          : /front|user|facetime|depan/i;

      const labeledMatch = videoInputs.find(
        (d) => d.deviceId !== excludeDeviceId && matcher.test(d.label)
      );
      const alternateCamera =
        labeledMatch ?? videoInputs.find((d) => d.deviceId !== excludeDeviceId);

      if (alternateCamera) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            ...videoConstraintsBase,
            deviceId: { exact: alternateCamera.deviceId },
          },
          audio: false,
        });
        const track = stream.getVideoTracks()[0];
        return { stream, actualFacing: resolveActualFacing(track, targetFacing) };
      }
    } catch {
      // Fall through to ideal fallback if allowed
    }

    if (!allowSingleCameraFallback) {
      throw new Error('Perangkat ini hanya memiliki 1 kamera.');
    }

    // 3. Initial startup fallback for single-camera devices (e.g. laptops)
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        ...videoConstraintsBase,
        facingMode: { ideal: targetFacing },
      },
      audio: false,
    });
    const track = stream.getVideoTracks()[0];
    return { stream, actualFacing: resolveActualFacing(track, 'user') };
  };

  const attachStreamAndRun = async (
    stream: MediaStream,
    actualFacing: 'user' | 'environment',
    preserveSession = false
  ) => {
    streamRef.current = stream;
    const track = stream.getVideoTracks()[0];
    activeDeviceIdRef.current = track?.getSettings?.().deviceId;
    const shouldMirror = actualFacing === 'user';
    mirrorRef.current = shouldMirror;
    setFacingMode(actualFacing);
    setIsMirrored(shouldMirror);

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    }
    setIsRunning(true);
    await runDetectionLoop(preserveSession);
  };

  const startCamera = async (requestedFacing?: 'user' | 'environment') => {
    const targetFacing = requestedFacing ?? facingMode;
    stopStream();
    setSaveFeedback(null);
    setErrorMsg(null);
    setRejectedNotice(null);
    evaluatorRef.current.reset();
    scoreSamplesRef.current = [];
    issueCountsRef.current = {};

    try {
      const { stream, actualFacing } = await openCameraStream(targetFacing, undefined, true);
      await attachStreamAndRun(stream, actualFacing, false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Tidak dapat mengakses kamera: ${err.message}`
          : 'Izin kamera ditolak atau kamera tidak ditemukan.'
      );
    }
  };

  const handleToggleCamera = async () => {
    if (isSwitchingCamera) return;
    const nextFacing: 'user' | 'environment' =
      facingMode === 'user' ? 'environment' : 'user';

    if (!isRunning) {
      setFacingMode(nextFacing);
      setIsMirrored(nextFacing === 'user');
      mirrorRef.current = nextFacing === 'user';
      return;
    }

    setIsSwitchingCamera(true);
    setErrorMsg(null);

    try {
      if (!navigator.mediaDevices?.enumerateDevices) {
        setErrorMsg(
          'Browser tidak mengizinkan akses daftar kamera pada koneksi HTTP non-localhost. Gunakan HTTPS (npm run dev:https) atau localhost.'
        );
        return;
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      if (videoInputs.length <= 1) {
        setErrorMsg(
          'Perangkat ini hanya memiliki 1 kamera, tidak dapat beralih antara kamera depan dan belakang.'
        );
        return;
      }

      const previousDeviceId = activeDeviceIdRef.current;
      const previousFacing = facingMode;

      // Stop active camera tracks first so mobile hardware releases the lens
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      try {
        const { stream, actualFacing } = await openCameraStream(
          nextFacing,
          previousDeviceId,
          false
        );
        await attachStreamAndRun(stream, actualFacing, true);
      } catch (switchErr) {
        // Restore previous camera if switching failed
        const fallback = await openCameraStream(previousFacing, undefined, true);
        await attachStreamAndRun(fallback.stream, fallback.actualFacing, true);
        setErrorMsg(
          switchErr instanceof Error
            ? `Gagal beralih kamera: ${switchErr.message}`
            : 'Gagal beralih ke kamera lain.'
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Gagal beralih kamera: ${err.message}`
          : 'Gagal beralih kamera.'
      );
    } finally {
      setIsSwitchingCamera(false);
    }
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopStream();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setErrorMsg(null);
    setSaveFeedback(null);
    evaluatorRef.current.reset();
    scoreSamplesRef.current = [];
    issueCountsRef.current = {};
  };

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
    setRejectedNotice(null);
    evaluatorRef.current.reset();
    setEvaluation({
      repCount: 0,
      invalidRepCount: 0,
      phase: 'idle',
      formScore: 100,
      angles: {},
      issues: [],
    });
    audioCoachRef.current.playRepChime();
  };

  const startVideoAnalysis = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;
    stopStream();
    evaluatorRef.current.reset();
    scoreSamplesRef.current = [];
    issueCountsRef.current = {};
    setCompletedSets(0);
    setAccumulatedReps(0);
    setAccumulatedSeconds(0);
    setSetElapsedSeconds(0);
    setRejectedNotice(null);
    mirrorRef.current = false;
    setIsMirrored(false);
    video.currentTime = 0;
    await video.play();
    setIsRunning(true);
    await runDetectionLoop(false);
  };

  const handleResetSession = () => {
    evaluatorRef.current.reset();
    scoreSamplesRef.current = [];
    issueCountsRef.current = {};
    setCompletedSets(0);
    setAccumulatedReps(0);
    setAccumulatedSeconds(0);
    setSetElapsedSeconds(0);
    setSaveFeedback(null);
    setRejectedNotice(null);
    setEvaluation({
      repCount: 0,
      invalidRepCount: 0,
      phase: 'idle',
      formScore: 100,
      angles: {},
      issues: [],
    });
  };

  const handleSaveSession = () => {
    if (!isTargetValid) {
      setErrorMsg(
        'Target Sesi (min. 1) dan target pilihan (Reps atau Waktu min. 1) wajib diisi sebelum menyimpan.'
      );
      return;
    }
    setErrorMsg(null);

    const avgScore =
      scoreSamplesRef.current.length > 0
        ? Math.round(
            scoreSamplesRef.current.reduce((a, b) => a + b, 0) /
              scoreSamplesRef.current.length
          )
        : evaluation.formScore;

    const topIssues = Object.entries(issueCountsRef.current)
      .sort((a, b) => b[1] - a[1])
      .map(([msg]) => msg);

    const fallbackDuration = sessionStartRef.current
      ? Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000))
      : 10;
    const durationSeconds =
      totalSessionSeconds > 0 ? totalSessionSeconds : fallbackDuration;
    const finalCompletedSets =
      completedSets > 0
        ? completedSets
        : totalSessionReps > 0 || durationSeconds > 0
          ? 1
          : 0;

    const result = saveWorkoutSession({
      id: `${exercise.id}-${Date.now()}`,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      muscleGroupId: exercise.muscleGroupId,
      mode,
      timestamp: new Date().toISOString(),
      reps: totalSessionReps,
      holdSeconds: exercise.isIsometric ? evaluation.holdSeconds : undefined,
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
              onClick={() => handleOrientationChange('portrait')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                orientationMode === 'portrait'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Portrait
            </button>
            <button
              type="button"
              onClick={() => handleOrientationChange('landscape')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                orientationMode === 'landscape'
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
              disabled={isSwitchingCamera}
              onClick={handleToggleCamera}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              <SwitchCamera className="h-3.5 w-3.5" />
              {isSwitchingCamera
                ? 'Mengganti Kamera...'
                : facingMode === 'user'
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
                : orientationMode === 'portrait'
                  ? 'relative mx-auto aspect-[9/16] max-h-[78dvh] w-full max-w-[460px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-950'
                  : 'relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950'
            }
          >
            <video
              ref={videoRef}
              src={mode === 'video' ? videoUrl ?? undefined : undefined}
              playsInline
              muted
              controls={mode === 'video' && Boolean(videoUrl)}
              className={`h-full w-full ${
                mode === 'camera' && orientationMode === 'portrait'
                  ? 'object-cover'
                  : 'object-contain'
              } ${mode === 'camera' && isMirrored ? '-scale-x-100' : ''}`}
            />
            <canvas
              ref={overlayCanvasRef}
              className={`pointer-events-none absolute inset-0 h-full w-full ${
                mode === 'camera' && orientationMode === 'portrait'
                  ? 'object-cover'
                  : 'object-contain'
              }`}
            />

            {/* Empty / Loading Overlay */}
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
                      onClick={() => startCamera()}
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
                          onChange={handleVideoFileChange}
                          className="hidden"
                        />
                      </label>
                      {videoUrl && (
                        <button
                          type="button"
                          onClick={startVideoAnalysis}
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
                    disabled={isSwitchingCamera}
                    onClick={handleToggleCamera}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-slate-900 disabled:opacity-50"
                  >
                    <SwitchCamera className="h-4 w-4" />
                    {facingMode === 'user' ? 'Depan' : 'Belakang'}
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
                <span>
                  <strong>Repetisi tidak dihitung:</strong> {rejectedNotice}
                </span>
              </div>
            )}
          </div>

          {mode === 'camera' && isInsecureOrigin && !errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Akses kamera diblokir browser karena halaman dibuka lewat HTTP menggunakan IP address.
                Jalankan <code className="rounded bg-slate-900 px-1.5 py-0.5 text-amber-100">npm run dev:https</code> lalu
                buka dengan <strong>https://</strong>, akses via <strong>localhost</strong>, atau gunakan tab <strong>Upload Video</strong>.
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
                  onClick={() => startCamera()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Play className="h-3.5 w-3.5" />
                  Mulai Kamera
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!videoUrl}
                  onClick={startVideoAnalysis}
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
          {/* Target Sesi (Wajib) + Pilih Salah Satu: Target Reps atau Target Waktu */}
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
                onChange={(e) => setTargetSetsInput(e.target.value)}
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
                  onClick={() => setTargetGoalType('reps')}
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
                  onClick={() => setTargetGoalType('time')}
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
                  <label
                    htmlFor="target-reps-input"
                    className="text-[11px] text-slate-400"
                  >
                    Jumlah Repetisi Sah per Sesi
                  </label>
                  <input
                    id="target-reps-input"
                    type="number"
                    min={1}
                    value={targetRepsInput}
                    onChange={(e) => setTargetRepsInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="target-time-input"
                    className="text-[11px] text-slate-400"
                  >
                    Durasi Target per Sesi (detik)
                  </label>
                  <input
                    id="target-time-input"
                    type="number"
                    min={1}
                    value={targetTimeInput}
                    onChange={(e) => setTargetTimeInput(e.target.value)}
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

          {/* Live Feedback Card */}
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
