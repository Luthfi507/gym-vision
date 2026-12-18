import { Landmark } from '@/types/pose';

/**
 * Calculates the interior angle (in degrees, 0..180) at vertex `b`
 * formed by segments BA and BC in 2D image coordinates.
 */
export function calculateAngle(a: Landmark, b: Landmark, c: Landmark): number {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;

  const magBA = Math.hypot(bax, bay);
  const magBC = Math.hypot(bcx, bcy);
  if (magBA < 1e-6 || magBC < 1e-6) return 0;

  const dot = bax * bcx + bay * bcy;
  const cosAngle = Math.max(-1, Math.min(1, dot / (magBA * magBC)));
  return (Math.acos(cosAngle) * 180) / Math.PI;
}

/**
 * Calculates the interior angle (in degrees, 0..180) at vertex `b`
 * formed by segments BA and BC in 3D coordinates (x, y, z) to avoid
 * 2D foreshortening artifacts when limbs move toward/away from the camera.
 */
export function calculateAngle3D(a: Landmark, b: Landmark, c: Landmark): number {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const baz = (a.z ?? 0) - (b.z ?? 0);
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  const bcz = (c.z ?? 0) - (b.z ?? 0);

  const magBA = Math.hypot(bax, bay, baz);
  const magBC = Math.hypot(bcx, bcy, bcz);
  if (magBA < 1e-6 || magBC < 1e-6) return 0;

  const dot = bax * bcx + bay * bcy + baz * bcz;
  const cosAngle = Math.max(-1, Math.min(1, dot / (magBA * magBC)));
  return (Math.acos(cosAngle) * 180) / Math.PI;
}

/**
 * Calculates the angle (0..180 deg) between segment (from -> to) and the vertical axis (pointing upward).
 * 0 deg = perfectly vertical upward, 90 deg = horizontal, 180 deg = vertical downward.
 */
export function calculateVerticalAngle(from: Landmark, to: Landmark): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y; // y increases downward in normalized image coordinates
  const mag = Math.hypot(dx, dy);
  if (mag < 1e-6) return 0;

  // Vertical upward vector is (0, -1)
  const cosAngle = Math.max(-1, Math.min(1, -dy / mag));
  return (Math.acos(cosAngle) * 180) / Math.PI;
}

/**
 * Euclidean 2D distance between two landmarks.
 */
export function distance2D(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Picks the side (left or right) with higher combined MediaPipe landmark visibility.
 */
export function pickDominantSide(
  landmarks: Landmark[],
  leftIndices: number[],
  rightIndices: number[]
): 'left' | 'right' {
  const leftVis = leftIndices.reduce(
    (sum, idx) => sum + (landmarks[idx]?.visibility ?? 0.5),
    0
  );
  const rightVis = rightIndices.reduce(
    (sum, idx) => sum + (landmarks[idx]?.visibility ?? 0.5),
    0
  );
  return leftVis >= rightVis ? 'left' : 'right';
}

const DEFAULT_FRAME_DT_SECONDS = 1 / 30;

/**
 * Time-based Exponential Moving Average (EMA) smoother for 33 MediaPipe pose landmarks.
 * Uses a continuous-time constant (tau) so smoothing response is consistent across
 * 30 fps, 60 fps, or variable frame rates while remaining backward-compatible with
 * per-frame alpha construction (`new PoseSmoother(alpha)`).
 */
export class PoseSmoother {
  private baseAlpha: number;
  private timeConstantSeconds: number;
  private prev: Landmark[] | null = null;

  constructor(alpha = 0.45, referenceDtSeconds = DEFAULT_FRAME_DT_SECONDS) {
    this.baseAlpha = Math.max(0.05, Math.min(1, alpha));
    if (this.baseAlpha >= 1) {
      this.timeConstantSeconds = 0;
    } else {
      const refDt = Math.max(1e-4, referenceDtSeconds);
      this.timeConstantSeconds = -refDt / Math.log(1 - this.baseAlpha);
    }
  }

  reset(): void {
    this.prev = null;
  }

  private getEffectiveAlpha(dtSeconds?: number): number {
    if (this.timeConstantSeconds <= 0) return 1;
    if (dtSeconds === undefined) return this.baseAlpha;
    const safeDt = Math.max(1e-4, Math.min(0.25, dtSeconds));
    return 1 - Math.exp(-safeDt / this.timeConstantSeconds);
  }

  smooth(current: Landmark[], dtSeconds?: number): Landmark[] {
    if (!this.prev || this.prev.length !== current.length) {
      this.prev = current.map((lm) => ({ ...lm }));
      return this.prev;
    }

    const alpha = this.getEffectiveAlpha(dtSeconds);
    const smoothed = current.map((lm, i) => {
      const p = this.prev![i];
      return {
        x: alpha * lm.x + (1 - alpha) * p.x,
        y: alpha * lm.y + (1 - alpha) * p.y,
        z: alpha * lm.z + (1 - alpha) * p.z,
        visibility: lm.visibility,
      };
    });

    this.prev = smoothed;
    return smoothed;
  }
}
