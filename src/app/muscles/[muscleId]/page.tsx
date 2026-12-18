import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Camera, PlayCircle, ShieldCheck } from 'lucide-react';
import { MUSCLE_GROUPS, MUSCLE_GROUP_MAP } from '@/data/muscles';
import { formatCameraViewLabel, getExercisesByMuscle } from '@/data/exercises';
import { MuscleGroupId } from '@/types/exercise';

export function generateStaticParams() {
  return MUSCLE_GROUPS.map((m) => ({ muscleId: m.id }));
}

export default async function MuscleDetailPage({
  params,
}: {
  params: Promise<{ muscleId: string }>;
}) {
  const { muscleId } = await params;
  const muscle = MUSCLE_GROUP_MAP[muscleId as MuscleGroupId];
  if (!muscle) notFound();

  const exercises = getExercisesByMuscle(muscle.id);

  return (
    <div className="space-y-8">
      {/* Muscle switcher tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Beranda
        </Link>
        {MUSCLE_GROUPS.map((m) => (
          <Link
            key={m.id}
            href={`/muscles/${m.id}`}
            className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              m.id === muscle.id
                ? 'text-slate-950'
                : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            style={m.id === muscle.id ? { backgroundColor: m.accentHex } : undefined}
          >
            {m.name} ({m.indonesianName.split(' ')[0]})
          </Link>
        ))}
      </div>

      {/* Header & Anatomy Education */}
      <section className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8">
        <span
          className="inline-block rounded-full px-3 py-1 text-xs font-bold uppercase text-slate-950"
          style={{ backgroundColor: muscle.accentHex }}
        >
          Edukasi Otot Spesifik
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-white">
          {muscle.name} — {muscle.indonesianName}
        </h1>
        <p className="text-sm italic text-slate-400">{muscle.scientificName}</p>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Anatomi Otot
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              {muscle.anatomyDetails}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Fungsi Biomekanis
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              {muscle.biomechanicalFunction}
            </p>
          </div>
        </div>

        {/* Sub-muscles breakdown */}
        <div className="mt-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Bagian Otot & Perannya
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {muscle.subMuscles.map((sub) => (
              <div
                key={sub.name}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
              >
                <p className="text-sm font-bold text-white">{sub.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{sub.role}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Injury prevention tips */}
        <div className="mt-6 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <div className="flex items-center gap-2 text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            <h2 className="text-xs font-bold uppercase tracking-wider">
              Tips Pencegahan Cedera
            </h2>
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-200">
            {muscle.injuryPreventionTips.map((tip) => (
              <li key={tip} className="flex gap-2">
                <span className="text-emerald-400">•</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Exercises for this muscle */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">
          Daftar Gerakan untuk Otot {muscle.indonesianName} ({exercises.length})
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {exercises.map((ex) => (
            <div
              key={ex.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                    {ex.difficulty}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Kamera: {formatCameraViewLabel(ex.cameraView)}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-white">{ex.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {ex.education.overview}
                </p>
                <div className="mt-3 rounded-xl bg-slate-950/70 p-2.5 text-[11px] text-slate-300">
                  <strong className="text-slate-100">Target Sudut:</strong>{' '}
                  {ex.targetAnglesSummary}
                </div>
              </div>

              <div className="mt-5 flex gap-2">
                <Link
                  href={`/exercises/${ex.id}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-semibold text-white hover:bg-slate-700"
                >
                  <PlayCircle className="h-4 w-4 text-amber-400" />
                  Demo & Edukasi
                </Link>
                <Link
                  href={`/monitor/${ex.id}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Camera className="h-4 w-4" />
                  Monitor AI
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
