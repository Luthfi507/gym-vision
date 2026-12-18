import { describe, expect, it } from 'vitest';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import { MUSCLE_GROUPS } from '@/data/muscles';
import {
  clampPlaybackSpeed,
  clampTimelineProgress,
  mapDemo3DPresetToUiPreset,
  matchesMeshHints,
  MUSCLE_TO_VRM_MAPPING,
  resolveDemoRendererMode,
  resolveVrmAssetUrl,
} from '@/lib/animation/vrmConfig';

describe('vrmConfig pure logic', () => {
  it('configures demo3d asset metadata exclusively for squat in Phase 1', () => {
    const withDemo3d = EXERCISES.filter((ex) => Boolean(ex.demo3d));
    expect(withDemo3d.map((ex) => ex.id)).toEqual(['squat']);

    const squat = EXERCISE_MAP['squat'];
    expect(squat.demo3d?.model).toBe('/models/character.vrm');
    expect(squat.demo3d?.clip).toBe('/models/squat.vrma');
    expect(squat.demo3d?.loop).toBe(true);
    expect(squat.demo3d?.cameraPreset).toBe('side');
    expect(squat.demo3d?.targetAngleArcs?.length).toBeGreaterThan(0);
  });

  it('defines VRM muscle-to-bone/mesh mappings for all 6 muscle groups', () => {
    for (const group of MUSCLE_GROUPS) {
      const mapping = MUSCLE_TO_VRM_MAPPING[group.id];
      expect(mapping).toBeDefined();
      expect(mapping.meshHints.length).toBeGreaterThan(0);
      expect(mapping.bonePairs.length).toBeGreaterThan(0);
    }
  });

  it('selects VRM when available and falls back cleanly to procedural3d or canvas2d', () => {
    const squat = EXERCISE_MAP['squat'];
    const pushup = EXERCISE_MAP['push-up'];

    expect(
      resolveDemoRendererMode(squat, { renderMode: '3d', vrmFailed: false })
    ).toBe('vrm');
    expect(
      resolveDemoRendererMode(squat, { renderMode: '3d', vrmFailed: true })
    ).toBe('procedural3d');
    expect(
      resolveDemoRendererMode(pushup, { renderMode: '3d', vrmFailed: false })
    ).toBe('procedural3d');
    expect(
      resolveDemoRendererMode(squat, { renderMode: '2d', vrmFailed: false })
    ).toBe('canvas2d');
  });

  it('clamps playback speed and timeline progress safely', () => {
    expect(clampPlaybackSpeed(0.1)).toBe(0.5);
    expect(clampPlaybackSpeed(1.0)).toBe(1.0);
    expect(clampPlaybackSpeed(3.5)).toBe(1.5);
    expect(clampPlaybackSpeed(Number.NaN)).toBe(1.0);

    expect(clampTimelineProgress(-0.2, false)).toBe(0);
    expect(clampTimelineProgress(1.4, false)).toBe(1);
    expect(clampTimelineProgress(1.25, true)).toBeCloseTo(0.25, 5);
    expect(clampTimelineProgress(-0.25, true)).toBeCloseTo(0.75, 5);
    expect(clampTimelineProgress(Number.NaN, true)).toBe(0);
  });

  it('resolves VRM asset URLs with and without basePath and matches mesh hints', () => {
    expect(resolveVrmAssetUrl('/models/character.vrm', '')).toBe('/models/character.vrm');
    expect(resolveVrmAssetUrl('/models/character.vrm', '/gym-vision')).toBe(
      '/gym-vision/models/character.vrm'
    );
    expect(resolveVrmAssetUrl('models/squat.vrma', '/gym-vision/')).toBe(
      '/gym-vision/models/squat.vrma'
    );
    expect(resolveVrmAssetUrl('/gym-vision/models/squat.vrma', '/gym-vision')).toBe(
      '/gym-vision/models/squat.vrma'
    );

    expect(mapDemo3DPresetToUiPreset('three-quarter')).toBe('iso');
    expect(mapDemo3DPresetToUiPreset('side')).toBe('side');
    expect(mapDemo3DPresetToUiPreset('front')).toBe('front');

    expect(matchesMeshHints('Body_Quadriceps_L', ['quad', 'glute'])).toBe(true);
    expect(matchesMeshHints('Body_Unified', ['quad', 'glute'])).toBe(false);
  });
});
