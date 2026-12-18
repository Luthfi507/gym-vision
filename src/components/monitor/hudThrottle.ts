import { FrameEvaluation, Landmark, POSE_CONNECTIONS } from '@/types/pose';

export const HUD_THROTTLE_MS = 100; // ~10 Hz max for continuous HUD updates

function issueSignature(evalResult: FrameEvaluation): string {
  if (evalResult.issues.length === 0) return '';
  return evalResult.issues.map((i) => `${i.id}:${i.severity}`).join('|');
}

function anglesEqual(
  a: Record<string, number>,
  b: Record<string, number>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

/**
 * Determines whether a new FrameEvaluation should trigger a React state update for the HUD.
 * - Immediately commits on meaningful discrete transitions (repCount, invalidRepCount, phase, issue IDs).
 * - Otherwise throttles continuous numeric updates (angles, formScore, holdSeconds) to ~10 Hz
 *   and skips commits entirely if nothing visible changed.
 */
export function shouldCommitHudUpdate(
  prev: FrameEvaluation | null,
  next: FrameEvaluation,
  nowMs: number,
  lastCommitMs: number,
  minIntervalMs = HUD_THROTTLE_MS
): boolean {
  if (!prev) return true;

  // Meaningful discrete transitions always commit immediately
  if (
    prev.repCount !== next.repCount ||
    (prev.invalidRepCount ?? 0) !== (next.invalidRepCount ?? 0) ||
    prev.phase !== next.phase ||
    issueSignature(prev) !== issueSignature(next)
  ) {
    return true;
  }

  // Throttle continuous updates (angles, score, holdSeconds)
  if (nowMs - lastCommitMs < minIntervalMs) {
    return false;
  }

  // Even after the throttle window, skip render if nothing displayed changed
  if (
    prev.formScore === next.formScore &&
    prev.holdSeconds === next.holdSeconds &&
    prev.isHoldingGoodForm === next.isHoldingGoodForm &&
    anglesEqual(prev.angles, next.angles)
  ) {
    return false;
  }

  return true;
}

/**
 * Draws the pose skeleton overlay directly onto a 2D canvas at full camera/video FPS
 * without triggering React re-renders.
 */
export function drawSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  landmarks: Landmark[],
  evalResult: FrameEvaluation,
  mirror: boolean
): void {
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
}
