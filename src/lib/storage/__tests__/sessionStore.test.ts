import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearWorkoutSessions,
  exportWorkoutSessionsJson,
  importWorkoutSessions,
  isValidWorkoutSessionRecord,
  loadWorkoutSessions,
  MAX_WORKOUT_SESSIONS,
  saveWorkoutSession,
  STORAGE_KEY,
} from '@/lib/storage/sessionStore';
import { WorkoutSessionRecord } from '@/types/exercise';

function createMemoryStorage(options?: { throwOnSet?: Error }): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      if (options?.throwOnSet) {
        throw options.throwOnSet;
      }
      map.set(key, value);
    },
  };
}

function makeRecord(overrides: Partial<WorkoutSessionRecord> = {}): WorkoutSessionRecord {
  return {
    id: `squat-${Math.random().toString(36).slice(2)}`,
    exerciseId: 'squat',
    exerciseName: 'Bodyweight / Barbell Squat',
    muscleGroupId: 'legs',
    mode: 'camera',
    timestamp: '2026-12-18T07:00:00.000Z',
    reps: 12,
    avgFormScore: 91,
    durationSeconds: 45,
    topIssues: [],
    ...overrides,
  };
}

describe('sessionStore', () => {
  const originalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('validates record shape strictly and filters invalid records on load', () => {
    const valid = makeRecord({ id: 'valid-1' });
    const invalidRecords = [
      null,
      'not-an-object',
      { id: 'missing-fields' },
      { ...valid, id: 'bad-muscle', muscleGroupId: 'unknown' },
      { ...valid, id: 'bad-score', avgFormScore: 150 },
      { ...valid, id: 'bad-issues', topIssues: [123] },
    ];

    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify([valid, ...invalidRecords]));

    expect(isValidWorkoutSessionRecord(valid)).toBe(true);
    const loaded = loadWorkoutSessions();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe('valid-1');
  });

  it('returns ok: true on successful save and ok: false with quota message on QuotaExceededError', () => {
    const rec = makeRecord({ id: 'save-1' });
    const okRes = saveWorkoutSession(rec);
    expect(okRes.ok).toBe(true);
    expect(okRes.sessions).toHaveLength(1);

    const quotaErr = new Error('Storage quota exceeded');
    quotaErr.name = 'QuotaExceededError';
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage({ throwOnSet: quotaErr }),
      configurable: true,
      writable: true,
    });

    const failRes = saveWorkoutSession(makeRecord({ id: 'save-2' }));
    expect(failRes.ok).toBe(false);
    expect(failRes.error).toContain('QuotaExceededError');
  });

  it('exports and imports JSON, deduplicating by id and enforcing the 100-session cap', () => {
    const existing = makeRecord({ id: 'shared-id', timestamp: '2026-12-18T08:00:00.000Z' });
    saveWorkoutSession(existing);

    const incoming: WorkoutSessionRecord[] = [
      makeRecord({ id: 'shared-id', timestamp: '2026-12-18T08:00:00.000Z' }), // duplicate
      ...Array.from({ length: 105 }, (_, i) =>
        makeRecord({
          id: `imp-${i}`,
          timestamp: new Date(Date.UTC(2026, 11, 18, 0, i)).toISOString(),
        })
      ),
    ];

    const exported = exportWorkoutSessionsJson(incoming);
    const importRes = importWorkoutSessions(exported);

    expect(importRes.ok).toBe(true);
    expect(importRes.duplicateCount).toBe(1);
    expect(importRes.importedCount).toBe(105);
    expect(importRes.sessions).toHaveLength(MAX_WORKOUT_SESSIONS);
    expect(loadWorkoutSessions()).toHaveLength(MAX_WORKOUT_SESSIONS);

    // Rejects broken JSON cleanly
    const badRes = importWorkoutSessions('{broken json');
    expect(badRes.ok).toBe(false);
    expect(badRes.error).toBeTruthy();

    clearWorkoutSessions();
    expect(loadWorkoutSessions()).toHaveLength(0);
  });
});
