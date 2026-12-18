import { MuscleGroupId, WorkoutSessionRecord } from '@/types/exercise';

export const STORAGE_KEY = 'gymvision_workout_sessions_v1';
export const MAX_WORKOUT_SESSIONS = 100;

const VALID_MUSCLE_GROUPS = new Set<MuscleGroupId>([
  'chest',
  'back',
  'shoulders',
  'arms',
  'legs',
  'core',
]);

export interface SaveSessionResult {
  ok: boolean;
  sessions: WorkoutSessionRecord[];
  error?: string;
}

export interface ImportSessionsResult {
  ok: boolean;
  sessions: WorkoutSessionRecord[];
  importedCount: number;
  duplicateCount: number;
  invalidCount: number;
  error?: string;
}

/**
 * Runtime schema guard for a single WorkoutSessionRecord.
 */
export function isValidWorkoutSessionRecord(
  value: unknown
): value is WorkoutSessionRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as Record<string, unknown>;

  if (typeof r.id !== 'string' || r.id.trim().length === 0) return false;
  if (typeof r.exerciseId !== 'string' || r.exerciseId.trim().length === 0) return false;
  if (typeof r.exerciseName !== 'string' || r.exerciseName.trim().length === 0) return false;
  if (
    typeof r.muscleGroupId !== 'string' ||
    !VALID_MUSCLE_GROUPS.has(r.muscleGroupId as MuscleGroupId)
  ) {
    return false;
  }
  if (r.mode !== 'camera' && r.mode !== 'video') return false;
  if (typeof r.timestamp !== 'string' || Number.isNaN(Date.parse(r.timestamp))) return false;
  if (typeof r.reps !== 'number' || !Number.isFinite(r.reps) || r.reps < 0) return false;
  if (
    r.holdSeconds !== undefined &&
    (typeof r.holdSeconds !== 'number' || !Number.isFinite(r.holdSeconds) || r.holdSeconds < 0)
  ) {
    return false;
  }
  if (
    typeof r.avgFormScore !== 'number' ||
    !Number.isFinite(r.avgFormScore) ||
    r.avgFormScore < 0 ||
    r.avgFormScore > 100
  ) {
    return false;
  }
  if (
    typeof r.durationSeconds !== 'number' ||
    !Number.isFinite(r.durationSeconds) ||
    r.durationSeconds < 0
  ) {
    return false;
  }
  if (!Array.isArray(r.topIssues) || !r.topIssues.every((item) => typeof item === 'string')) {
    return false;
  }
  if (
    r.targetSets !== undefined &&
    (typeof r.targetSets !== 'number' || !Number.isFinite(r.targetSets) || r.targetSets < 0)
  ) {
    return false;
  }
  if (
    r.completedSets !== undefined &&
    (typeof r.completedSets !== 'number' ||
      !Number.isFinite(r.completedSets) ||
      r.completedSets < 0)
  ) {
    return false;
  }
  if (
    r.targetGoalType !== undefined &&
    r.targetGoalType !== 'reps' &&
    r.targetGoalType !== 'time'
  ) {
    return false;
  }
  if (
    r.targetGoalValue !== undefined &&
    (typeof r.targetGoalValue !== 'number' ||
      !Number.isFinite(r.targetGoalValue) ||
      r.targetGoalValue < 0)
  ) {
    return false;
  }
  if (r.goalAchieved !== undefined && typeof r.goalAchieved !== 'boolean') {
    return false;
  }

  return true;
}

function getStorage(): Storage | null {
  if (typeof globalThis === 'undefined') return null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function formatStorageError(err: unknown): string {
  if (err instanceof Error) {
    if (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.message.toLowerCase().includes('quota')
    ) {
      return 'Penyimpanan lokal penuh (QuotaExceededError). Silakan ekspor riwayat ke JSON lalu hapus sebagian sesi lama.';
    }
    return `Gagal menyimpan ke penyimpanan lokal: ${err.message}. Disarankan mengekspor data riwayat ke JSON.`;
  }
  return 'Gagal menyimpan ke penyimpanan lokal. Disarankan mengekspor data riwayat ke JSON.';
}

function writeSessionsToStorage(sessions: WorkoutSessionRecord[]): { ok: boolean; error?: string } {
  const storage = getStorage();
  if (!storage) {
    return {
      ok: false,
      error: 'Penyimpanan lokal (localStorage) tidak tersedia di browser ini. Disarankan mengekspor data ke JSON.',
    };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: formatStorageError(err) };
  }
}

export function loadWorkoutSessions(): WorkoutSessionRecord[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidWorkoutSessionRecord).slice(0, MAX_WORKOUT_SESSIONS);
  } catch {
    return [];
  }
}

export function saveWorkoutSession(record: WorkoutSessionRecord): SaveSessionResult {
  const existing = loadWorkoutSessions();
  if (!isValidWorkoutSessionRecord(record)) {
    return {
      ok: false,
      sessions: existing,
      error: 'Data sesi tidak valid sehingga tidak dapat disimpan.',
    };
  }

  const deduped = existing.filter((s) => s.id !== record.id);
  const updated = [record, ...deduped].slice(0, MAX_WORKOUT_SESSIONS);
  const writeResult = writeSessionsToStorage(updated);

  if (!writeResult.ok) {
    return {
      ok: false,
      sessions: existing,
      error: writeResult.error,
    };
  }

  return {
    ok: true,
    sessions: updated,
  };
}

export function exportWorkoutSessionsJson(sessions?: WorkoutSessionRecord[]): string {
  const data = sessions ?? loadWorkoutSessions();
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      sessions: data,
    },
    null,
    2
  );
}

/**
 * Validates and imports sessions from a JSON string (supports either a raw array
 * of WorkoutSessionRecord or `{ sessions: WorkoutSessionRecord[] }`), deduplicating
 * by `id`, sorting newest-first, and enforcing MAX_WORKOUT_SESSIONS (100).
 */
export function importWorkoutSessions(rawJson: string): ImportSessionsResult {
  const existing = loadWorkoutSessions();

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      sessions: existing,
      importedCount: 0,
      duplicateCount: 0,
      invalidCount: 0,
      error: 'File bukan JSON yang valid.',
    };
  }

  let candidateArray: unknown[];
  if (Array.isArray(parsed)) {
    candidateArray = parsed;
  } else if (
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray((parsed as Record<string, unknown>).sessions)
  ) {
    candidateArray = (parsed as Record<string, unknown>).sessions as unknown[];
  } else {
    return {
      ok: false,
      sessions: existing,
      importedCount: 0,
      duplicateCount: 0,
      invalidCount: 0,
      error: 'Format JSON tidak sesuai. Harus berupa array sesi atau objek dengan properti "sessions".',
    };
  }

  const validIncoming: WorkoutSessionRecord[] = [];
  let invalidCount = 0;
  for (const item of candidateArray) {
    if (isValidWorkoutSessionRecord(item)) {
      validIncoming.push(item);
    } else {
      invalidCount += 1;
    }
  }

  if (validIncoming.length === 0) {
    return {
      ok: false,
      sessions: existing,
      importedCount: 0,
      duplicateCount: 0,
      invalidCount,
      error: 'Tidak ada data sesi valid yang ditemukan di file JSON tersebut.',
    };
  }

  const seenIds = new Set<string>(existing.map((s) => s.id));
  const newlyAdded: WorkoutSessionRecord[] = [];
  let duplicateCount = 0;

  for (const item of validIncoming) {
    if (seenIds.has(item.id)) {
      duplicateCount += 1;
    } else {
      seenIds.add(item.id);
      newlyAdded.push(item);
    }
  }

  const merged = [...newlyAdded, ...existing]
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, MAX_WORKOUT_SESSIONS);

  const writeResult = writeSessionsToStorage(merged);
  if (!writeResult.ok) {
    return {
      ok: false,
      sessions: existing,
      importedCount: 0,
      duplicateCount,
      invalidCount,
      error: writeResult.error,
    };
  }

  return {
    ok: true,
    sessions: merged,
    importedCount: newlyAdded.length,
    duplicateCount,
    invalidCount,
  };
}

export function clearWorkoutSessions(): void {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage clear errors
    }
  }
}

const LAST_EXERCISE_KEY = 'gymvision_last_monitor_exercise_v1';
export const LAST_EXERCISE_EVENT = 'gymvision:last-exercise-change';

export function getLastMonitorExerciseId(fallback = 'squat'): string {
  if (typeof window === 'undefined') return fallback;
  try {
    return window.localStorage.getItem(LAST_EXERCISE_KEY) || fallback;
  } catch {
    return fallback;
  }
}

export function setLastMonitorExerciseId(exerciseId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_EXERCISE_KEY, exerciseId);
    window.dispatchEvent(
      new CustomEvent(LAST_EXERCISE_EVENT, { detail: exerciseId })
    );
  } catch {
    // Ignore storage errors
  }
}
