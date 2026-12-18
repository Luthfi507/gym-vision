'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FrameEvaluation, Landmark } from '@/types/pose';
import {
  formatPoseLandmarkerError,
  getPoseLandmarker,
} from '@/lib/vision/poseLandmarker';
import { FormEvaluator } from '@/lib/vision/formEvaluator';
import { AudioCoach } from '@/lib/vision/audioFeedback';
import {
  drawSkeletonOverlay,
  shouldCommitHudUpdate,
} from '@/components/monitor/hudThrottle';

export const INITIAL_EVALUATION: FrameEvaluation = {
  repCount: 0,
  invalidRepCount: 0,
  phase: 'idle',
  formScore: 100,
  angles: {},
  issues: [],
};

interface UsePoseLoopParams {
  exerciseId: string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  mirrorRef: React.RefObject<boolean>;
  audioEnabled: boolean;
  onError: (msg: string | null) => void;
  onStopRunning: () => void;
}

export function usePoseLoop({
  exerciseId,
  videoRef,
  overlayCanvasRef,
  mirrorRef,
  audioEnabled,
  onError,
  onStopRunning,
}: UsePoseLoopParams) {
  const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [modelError, setModelError] = useState<string | null>(null);
  const [rejectedNotice, setRejectedNotice] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<FrameEvaluation>(INITIAL_EVALUATION);

  const rafRef = useRef<number>(0);
  const rejectedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const evaluatorRef = useRef<FormEvaluator>(new FormEvaluator(exerciseId));
  const audioCoachRef = useRef<AudioCoach>(new AudioCoach());
  const sessionStartRef = useRef<number | null>(null);
  const scoreSamplesRef = useRef<number[]>([]);
  const issueCountsRef = useRef<Record<string, number>>({});
  const lastVideoTimeRef = useRef<number>(-1);
  const lastDetectTimestampRef = useRef<number>(0);
  const latestEvaluationRef = useRef<FrameEvaluation>(INITIAL_EVALUATION);
  const lastCommittedEvalRef = useRef<FrameEvaluation | null>(null);
  const lastHudCommitMsRef = useRef<number>(-Infinity);

  // Preload local MediaPipe model on mount
  useEffect(() => {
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

  // Reset evaluator & refs when switching exercises
  useEffect(() => {
    evaluatorRef.current = new FormEvaluator(exerciseId);
    scoreSamplesRef.current = [];
    issueCountsRef.current = {};
    sessionStartRef.current = Date.now();
    latestEvaluationRef.current = INITIAL_EVALUATION;
    lastCommittedEvalRef.current = null;
    lastHudCommitMsRef.current = -Infinity;
    setRejectedNotice(null);
    if (rejectedTimerRef.current) {
      clearTimeout(rejectedTimerRef.current);
      rejectedTimerRef.current = null;
    }
    setEvaluation(INITIAL_EVALUATION);
  }, [exerciseId]);

  useEffect(() => {
    audioCoachRef.current.setEnabled(audioEnabled);
  }, [audioEnabled]);

  const stopLoop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (rejectedTimerRef.current) {
      clearTimeout(rejectedTimerRef.current);
      rejectedTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopLoop();
    };
  }, [stopLoop]);

  const resetEvaluationState = useCallback((clearAggregates = true) => {
    evaluatorRef.current.reset();
    if (clearAggregates) {
      scoreSamplesRef.current = [];
      issueCountsRef.current = {};
    }
    latestEvaluationRef.current = INITIAL_EVALUATION;
    lastCommittedEvalRef.current = null;
    lastHudCommitMsRef.current = -Infinity;
    setRejectedNotice(null);
    setEvaluation(INITIAL_EVALUATION);
  }, []);

  const startLoop = useCallback(
    async (preserveSessionStart = false) => {
      setModelStatus('loading');
      onError(null);
      try {
        const landmarker = await getPoseLandmarker();
        setModelStatus('ready');
        setModelError(null);
        if (!preserveSessionStart || !sessionStartRef.current) {
          sessionStartRef.current = Date.now();
        }
        lastVideoTimeRef.current = -1;

        const processFrame = () => {
          const video = videoRef.current;
          const canvas = overlayCanvasRef.current;

          if (!video || !canvas) return;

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
              latestEvaluationRef.current = evalResult;

              // Throttled / meaningful-transition React HUD update (~10 Hz)
              if (
                shouldCommitHudUpdate(
                  lastCommittedEvalRef.current,
                  evalResult,
                  nowMs,
                  lastHudCommitMsRef.current
                )
              ) {
                lastCommittedEvalRef.current = evalResult;
                lastHudCommitMsRef.current = nowMs;
                setEvaluation(evalResult);
              }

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

              // Per-frame direct canvas skeleton draw (zero React overhead)
              const ctx = canvas.getContext('2d');
              if (ctx) {
                drawSkeletonOverlay(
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
        onError(message);
        onStopRunning();
      }
    },
    [mirrorRef, onError, onStopRunning, overlayCanvasRef, videoRef]
  );

  const getSessionSummary = useCallback(() => {
    const avgScore =
      scoreSamplesRef.current.length > 0
        ? Math.round(
            scoreSamplesRef.current.reduce((a, b) => a + b, 0) /
              scoreSamplesRef.current.length
          )
        : latestEvaluationRef.current.formScore;

    const topIssues = Object.entries(issueCountsRef.current)
      .sort((a, b) => b[1] - a[1])
      .map(([msg]) => msg);

    const fallbackDuration = sessionStartRef.current
      ? Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000))
      : 10;

    return {
      avgScore,
      topIssues,
      fallbackDuration,
      latestEvaluation: latestEvaluationRef.current,
    };
  }, []);

  const playChime = useCallback(() => {
    audioCoachRef.current.playRepChime();
  }, []);

  return {
    modelStatus,
    modelError,
    rejectedNotice,
    evaluation,
    startLoop,
    stopLoop,
    resetEvaluationState,
    getSessionSummary,
    playChime,
  };
}
