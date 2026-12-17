import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';

let cachedLandmarker: PoseLandmarker | null = null;
let loadingPromise: Promise<PoseLandmarker> | null = null;

/**
 * Local static assets bundled inside /public/mediapipe/ so pose inference
 * loads immediately and works 100% offline without external CDN requests.
 */
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const LOCAL_WASM_PATH = `${BASE_PATH}/mediapipe/wasm`;
const LOCAL_MODEL_PATH = `${BASE_PATH}/mediapipe/models/pose_landmarker_lite.task`;

async function createLandmarkerWithDelegate(
  vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
  delegate: 'GPU' | 'CPU'
): Promise<PoseLandmarker> {
  return PoseLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: LOCAL_MODEL_PATH,
      delegate,
    },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

/**
 * Lazily initializes and caches a MediaPipe PoseLandmarker instance from local assets.
 * Automatically falls back from GPU (WebGL) to CPU if WebGL delegate fails.
 */
export async function getPoseLandmarker(): Promise<PoseLandmarker> {
  if (cachedLandmarker) return cachedLandmarker;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_PATH);

    try {
      cachedLandmarker = await createLandmarkerWithDelegate(vision, 'GPU');
      return cachedLandmarker;
    } catch {
      cachedLandmarker = await createLandmarkerWithDelegate(vision, 'CPU');
      return cachedLandmarker;
    }
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

/**
 * Warms up the local MediaPipe model in the background so camera/video monitoring
 * starts immediately without waiting.
 */
export function preloadPoseLandmarker(): Promise<PoseLandmarker | null> {
  return getPoseLandmarker().catch(() => null);
}

export function disposePoseLandmarker(): void {
  if (cachedLandmarker) {
    cachedLandmarker.close();
    cachedLandmarker = null;
  }
  loadingPromise = null;
}
