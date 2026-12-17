import { notFound } from 'next/navigation';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import { MonitorWorkspace } from '@/components/monitor/MonitorWorkspace';

export function generateStaticParams() {
  return EXERCISES.map((ex) => ({ exerciseId: ex.id }));
}

export default async function MonitorExercisePage({
  params,
}: {
  params: Promise<{ exerciseId: string }>;
}) {
  const { exerciseId } = await params;
  const exercise = EXERCISE_MAP[exerciseId];
  if (!exercise) notFound();

  return <MonitorWorkspace initialExerciseId={exercise.id} />;
}
