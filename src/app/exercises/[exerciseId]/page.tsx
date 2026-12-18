import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Wind,
} from 'lucide-react';
import { EXERCISES, EXERCISE_MAP, formatCameraViewLabel } from '@/data/exercises';
import { MUSCLE_GROUP_MAP } from '@/data/muscles';
import { ProceduralDemoPlayer } from '@/components/demo/ProceduralDemoPlayer';

export function generateStaticParams() {
  return EXERCISES.map((ex) => ({ exerciseId: ex.id }));
}

export default async function ExerciseDetailPage({
  params,
}: {
  params: Promise<{ exerciseId: string }>;
}) {
  const { exerciseId } = await params;
  const exercise = EXERCISE_MAP[exerciseId];
  if (!exercise) notFound();

  const muscle = MUSCLE_GROUP_MAP[exercise.muscleGroupId];

  return (
    <div className="space-y-8">
      {/* Breadcrumb & CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/muscles/${muscle.id}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Otot {muscle.indonesianName}
        </Link>

        <Link
          href={`/monitor/${exercise.id}`}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
        >
          <Camera className="h-4 w-4" />
          Mulai Monitoring Form AI
        </Link>
      </div>

      {/* Title & Primary Info */}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="rounded-full px-3 py-0.5 text-xs font-bold text-slate-950"
            style={{ backgroundColor: muscle.accentHex }}
          >
            {muscle.name}
          </span>
          <span className="rounded-full bg-slate-800 px-3 py-0.5 text-xs font-medium text-slate-200">
            {exercise.difficulty}
          </span>
          <span className="rounded-full bg-slate-800 px-3 py-0.5 text-xs font-medium text-slate-300">
            Rekomendasi Kamera: {formatCameraViewLabel(exercise.cameraView)}
          </span>
        </div>
        <h1 className="mt-3 text-3xl font-extrabold text-white">{exercise.name}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
          {exercise.education.overview}
        </p>
      </div>

      {/* Main Layout: Procedural Animation Video Player + Target Muscles */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ProceduralDemoPlayer exercise={exercise} />
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="text-sm font-bold text-white">Fokus Anatomi Otot</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {exercise.education.anatomyFocus}
            </p>

            <div className="mt-4 space-y-2.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  Otot Primer
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {exercise.primaryMuscles.map((m) => (
                    <span
                      key={m}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Otot Sekunder / Stabilizer
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {exercise.secondaryMuscles.map((m) => (
                    <span
                      key={m}
                      className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4">
            <div className="flex items-center gap-2 text-sky-300">
              <Wind className="h-4 w-4" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Panduan Pernapasan</h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
              {exercise.education.breathingTip}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Kriteria Evaluasi MediaPipe
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
              {exercise.targetAnglesSummary}
            </p>
            <p className="mt-2 text-[11px] text-slate-400">{exercise.cameraSetupTip}</p>
          </div>
        </div>
      </div>

      {/* Step-by-step & Common Mistakes */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center gap-2 text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
            <h2 className="text-base font-bold text-white">Langkah Gerakan Ideal</h2>
          </div>
          <ol className="mt-4 space-y-3">
            {exercise.education.steps.map((step, i) => (
              <li key={step} className="flex gap-3 text-xs leading-relaxed text-slate-200">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 font-bold text-emerald-300">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center gap-2 text-rose-400">
            <AlertCircle className="h-5 w-5" />
            <h2 className="text-base font-bold text-white">Kesalahan Umum & Perbaikan</h2>
          </div>
          <div className="mt-4 space-y-3">
            {exercise.education.commonMistakes.map((item) => (
              <div
                key={item.mistake}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
              >
                <p className="text-xs font-semibold text-rose-300">✕ {item.mistake}</p>
                <p className="mt-1.5 text-xs text-emerald-300">✓ Solusi: {item.fix}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
