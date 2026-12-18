'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const LANDSCAPE_DEFAULT_EXERCISES = new Set([
  'push-up',
  'dumbbell-bench-press',
  'chest-fly',
  'forearm-plank',
  'lying-leg-raise',
  'crunch',
]);

export function getDefaultOrientation(exerciseId: string): 'portrait' | 'landscape' {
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

interface UseCameraStreamParams {
  exerciseId: string;
  mode: 'camera' | 'video';
  isRunning: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onError: (msg: string | null) => void;
  onStartRunning: () => void;
  onStopAll: () => void;
  onRunLoop: (preserveSession: boolean) => Promise<void>;
  onBeforeStart: () => void;
}

export function useCameraStream({
  exerciseId,
  mode,
  isRunning,
  videoRef,
  onError,
  onStartRunning,
  onStopAll,
  onRunLoop,
  onBeforeStart,
}: UseCameraStreamParams) {
  const [orientationMode, setOrientationMode] = useState<'portrait' | 'landscape'>(() =>
    getDefaultOrientation(exerciseId)
  );
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isMirrored, setIsMirrored] = useState(true);
  const [isSwitchingCamera, setIsSwitchingCamera] = useState(false);
  const [isInsecureOrigin, setIsInsecureOrigin] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const activeDeviceIdRef = useRef<string | undefined>(undefined);
  const mirrorRef = useRef<boolean>(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const insecure =
        !window.isSecureContext || !navigator.mediaDevices?.getUserMedia;
      setIsInsecureOrigin(insecure);
    }
  }, []);

  useEffect(() => {
    const defaultOrientation = getDefaultOrientation(exerciseId);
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
  }, [exerciseId]);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopTracks();
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [stopTracks, videoUrl]);

  const handleOrientationChange = async (nextOrientation: 'portrait' | 'landscape') => {
    setOrientationMode(nextOrientation);
    if (mode !== 'camera' || !isRunning || !streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track || typeof track.applyConstraints !== 'function') return;
    try {
      await track.applyConstraints(getVideoConstraintsForOrientation(nextOrientation));
    } catch {
      // Some browsers/devices ignore dynamic aspectRatio constraint updates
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

      if (!allowSingleCameraFallback) {
        throw new Error('Kamera lain tidak tersedia di perangkat ini.');
      }
    } catch (err) {
      if (!allowSingleCameraFallback) {
        throw err;
      }
    }

    // 3. Final fallback for initial startup on single-camera devices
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
    onStartRunning();
    await onRunLoop(preserveSession);
  };

  const startCamera = async (requestedFacing?: 'user' | 'environment') => {
    const targetFacing = requestedFacing ?? facingMode;
    onStopAll();
    onBeforeStart();
    onError(null);

    try {
      const { stream, actualFacing } = await openCameraStream(targetFacing, undefined, true);
      await attachStreamAndRun(stream, actualFacing, false);
    } catch (err) {
      onError(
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
    onError(null);

    try {
      if (!navigator.mediaDevices?.enumerateDevices) {
        onError(
          'Browser tidak mengizinkan akses daftar kamera pada koneksi HTTP non-localhost. Gunakan HTTPS (npm run dev:https) atau localhost.'
        );
        return;
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      if (videoInputs.length <= 1) {
        onError(
          'Perangkat ini hanya memiliki 1 kamera, tidak dapat beralih antara kamera depan dan belakang.'
        );
        return;
      }

      const previousDeviceId = activeDeviceIdRef.current;
      const previousFacing = facingMode;

      onStopAll();

      try {
        const { stream, actualFacing } = await openCameraStream(
          nextFacing,
          previousDeviceId,
          false
        );
        await attachStreamAndRun(stream, actualFacing, true);
      } catch (switchErr) {
        const fallback = await openCameraStream(previousFacing, undefined, true);
        await attachStreamAndRun(fallback.stream, fallback.actualFacing, true);
        onError(
          switchErr instanceof Error
            ? `Gagal beralih kamera: ${switchErr.message}`
            : 'Gagal beralih ke kamera lain.'
        );
      }
    } catch (err) {
      onError(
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
    onStopAll();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    onError(null);
    onBeforeStart();
  };

  const startVideoAnalysis = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;
    onStopAll();
    onBeforeStart();
    mirrorRef.current = false;
    setIsMirrored(false);
    video.currentTime = 0;
    await video.play();
    onStartRunning();
    await onRunLoop(false);
  };

  return {
    orientationMode,
    facingMode,
    isMirrored,
    isSwitchingCamera,
    isInsecureOrigin,
    videoUrl,
    mirrorRef,
    stopTracks,
    handleOrientationChange,
    startCamera,
    handleToggleCamera,
    handleVideoFileChange,
    startVideoAnalysis,
  };
}
