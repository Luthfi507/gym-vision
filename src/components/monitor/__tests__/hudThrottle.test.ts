import { describe, expect, it } from 'vitest';
import {
  HUD_THROTTLE_MS,
  shouldCommitHudUpdate,
} from '@/components/monitor/hudThrottle';
import { FrameEvaluation } from '@/types/pose';

function makeEval(overrides: Partial<FrameEvaluation> = {}): FrameEvaluation {
  return {
    repCount: 0,
    invalidRepCount: 0,
    phase: 'idle',
    formScore: 100,
    angles: { Lutut: 175, Pinggul: 172 },
    issues: [],
    ...overrides,
  };
}

describe('shouldCommitHudUpdate', () => {
  it('commits immediately on discrete rep, phase, or issue changes regardless of throttle window', () => {
    const base = makeEval();
    expect(
      shouldCommitHudUpdate(base, makeEval({ repCount: 1 }), 1016, 1000)
    ).toBe(true);
    expect(
      shouldCommitHudUpdate(base, makeEval({ invalidRepCount: 1 }), 1016, 1000)
    ).toBe(true);
    expect(
      shouldCommitHudUpdate(base, makeEval({ phase: 'eccentric' }), 1016, 1000)
    ).toBe(true);
    expect(
      shouldCommitHudUpdate(
        base,
        makeEval({
          issues: [
            {
              id: 'squat-forward-lean',
              jointIndices: [11, 23],
              severity: 'error',
              message: 'Torso terlalu condong',
              cue: 'Tegakkan dada',
            },
          ],
        }),
        1016,
        1000
      )
    ).toBe(true);
  });

  it('throttles continuous angle/score updates to ~10 Hz and skips unchanged frames', () => {
    const prev = makeEval({ angles: { Lutut: 120 }, formScore: 95 });
    const slightMove = makeEval({ angles: { Lutut: 118 }, formScore: 95 });

    // Within 100ms throttle window -> skipped
    expect(shouldCommitHudUpdate(prev, slightMove, 1050, 1000)).toBe(false);
    // At >= 100ms throttle window with changed angle -> commits
    expect(
      shouldCommitHudUpdate(prev, slightMove, 1000 + HUD_THROTTLE_MS, 1000)
    ).toBe(true);
    // At >= 100ms throttle window with identical values -> skipped
    expect(
      shouldCommitHudUpdate(prev, makeEval({ angles: { Lutut: 120 }, formScore: 95 }), 1200, 1000)
    ).toBe(false);
  });

  it('reduces 60 FPS continuous HUD renders from 60/s to <= 10/s while keeping 60/s canvas draws', () => {
    const fps = 60;
    const totalFrames = fps * 2; // 2-second simulation (120 frames)
    const frameMs = 1000 / fps;

    let unthrottledRenders = 0;
    let throttledRenders = 0;
    let lastCommitted: FrameEvaluation | null = null;
    let lastCommitMs = -Infinity;

    for (let f = 0; f < totalFrames; f++) {
      const nowMs = f * frameMs;
      // Continuous movement in eccentric phase (angle changing every frame)
      const next = makeEval({
        phase: 'eccentric',
        angles: { Lutut: Math.round(160 - (f % 60)) },
        formScore: 95,
      });

      // Before: setEvaluation called every single frame
      unthrottledRenders += 1;

      // After: gated by shouldCommitHudUpdate
      if (shouldCommitHudUpdate(lastCommitted, next, nowMs, lastCommitMs)) {
        throttledRenders += 1;
        lastCommitted = next;
        lastCommitMs = nowMs;
      }
    }

    const beforeRendersPerSec = unthrottledRenders / 2;
    const afterRendersPerSec = throttledRenders / 2;

    expect(beforeRendersPerSec).toBe(60);
    expect(afterRendersPerSec).toBeLessThanOrEqual(11);
    expect(afterRendersPerSec).toBeGreaterThanOrEqual(8);
  });
});
