import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import { MUSCLE_GROUP_MAP } from '@/data/muscles';
import { WorkoutMonitor } from '@/components/monitor/WorkoutMonitor';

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

  const muscle = MUSCLE_GROUP_MAP[exercise.muscleGroupId];

  return (
    <div className="space-y-6">
      {/* Header bar & quick exercise switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href={`/exercises/${exercise.id}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Detail Gerakan
            </Link>
            <span className="text-slate-700">/</span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-slate-950"
              style={{ backgroundColor: muscle.accentHex }}
            >
              {muscle.name}
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold text-white">
            AI Monitor: {exercise.name}
          </h1>
          <p className="text-xs text-slate-400">{exercise.targetAnglesSummary}</p>
        </div>

        <Link
          href={`/exercises/${exercise.id}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          <BookOpen className="h-4 w-4 text-emerald-400" />
          Edukasi & Demo Penuh
        </Link>
      </div>

      {/* Horizontal quick switch exercises */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {EXERCISES.map((ex) => (
          <Link
            key={ex.id}
            href={`/monitor/${ex.id}`}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              ex.id === exercise.id
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            {ex.name}
          </Link>
        ))}
      </div>

      {/* Main Live Camera & Upload Video Monitor */}
      <WorkoutMonitor exercise={exercise} />
    </div>
  );
}
