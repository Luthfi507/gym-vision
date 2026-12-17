import { WorkoutSessionRecord } from '@/types/exercise';

const STORAGE_KEY = 'gymvision_workout_sessions_v1';

export function loadWorkoutSessions(): WorkoutSessionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorkoutSessionRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveWorkoutSession(record: WorkoutSessionRecord): WorkoutSessionRecord[] {
  const existing = loadWorkoutSessions();
  const updated = [record, ...existing].slice(0, 100);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota errors
    }
  }
  return updated;
}

export function clearWorkoutSessions(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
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
