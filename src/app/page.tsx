import Link from 'next/link';
import { Activity, ArrowRight, Camera, Cpu, GraduationCap, PlayCircle } from 'lucide-react';
import { MUSCLE_GROUPS } from '@/data/muscles';
import { EXERCISES, getExercisesByMuscle } from '@/data/exercises';
import { MuscleBodyMap } from '@/components/anatomy/MuscleBodyMap';

export default function HomePage() {
  const featuredExercises = [
    EXERCISES.find((e) => e.id === 'squat'),
    EXERCISES.find((e) => e.id === 'push-up'),
    EXERCISES.find((e) => e.id === 'bicep-curl'),
    EXERCISES.find((e) => e.id === 'romanian-deadlift'),
  ].filter((e): e is NonNullable<typeof e> => Boolean(e));

  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/30 p-6 sm:p-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Cpu className="h-3.5 w-3.5" />
            On-Device MediaPipe Pose Vision • Web & Mobile Ready
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Pantau Form Latihan Gym Anda Secara Real-Time & Pelajari Anatomi Setiap Otot
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
            GymVision menganalisis sudut sendi dari kamera langsung maupun rekaman video,
            dilengkapi edukasi spesifik per otot serta animasi prosedural 2D gerakan ideal.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/monitor/squat"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              <Camera className="h-4 w-4" />
              Mulai Monitoring Sekarang
            </Link>
            <Link
              href="/exercises/squat"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <PlayCircle className="h-4 w-4 text-emerald-400" />
              Lihat Animasi Gerakan
            </Link>
          </div>
        </div>

        {/* Highlights strip */}
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/60 p-4">
            <GraduationCap className="h-5 w-5 text-emerald-400" />
            <p className="mt-2 text-sm font-bold text-white">6 Kelompok Otot Utama</p>
            <p className="mt-0.5 text-xs text-slate-400">
              Edukasi anatomi, fungsi biomekanis, dan pencegahan cedera untuk 18 gerakan.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/60 p-4">
            <PlayCircle className="h-5 w-5 text-amber-400" />
            <p className="mt-2 text-sm font-bold text-white">Animasi Prosedural 2D</p>
            <p className="mt-0.5 text-xs text-slate-400">
              Visualisasi gerakan ideal dengan busur sudut sendi, slow-motion, & highlight otot aktif.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/60 p-4">
            <Activity className="h-5 w-5 text-sky-400" />
            <p className="mt-2 text-sm font-bold text-white">Live Camera & Upload Video</p>
            <p className="mt-0.5 text-xs text-slate-400">
              Rep counter otomatis, skor form 0–100, serta koreksi visual dan suara berbahasa Indonesia.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Muscle Anatomy Map */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-white">Eksplorasi Berdasarkan Otot</h2>
          <p className="text-xs text-slate-400">
            Pilih otot pada peta anatomi untuk melihat detail fungsi dan gerakan spesifiknya.
          </p>
        </div>
        <MuscleBodyMap />
      </section>

      {/* All 6 Muscle Group Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Katalog 6 Kelompok Otot</h2>
          <span className="text-xs text-slate-400">{EXERCISES.length} gerakan siap dipantau</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MUSCLE_GROUPS.map((m) => {
            const count = getExercisesByMuscle(m.id).length;
            return (
              <Link
                key={m.id}
                href={`/muscles/${m.id}`}
                className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-5 transition hover:border-slate-600 hover:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: m.accentHex }}
                  />
                  <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                    {count} Gerakan
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-white group-hover:text-emerald-300">
                  {m.name} — {m.indonesianName}
                </h3>
                <p className="text-[11px] italic text-slate-400">{m.scientificName}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-300 line-clamp-2">
                  {m.summary}
                </p>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                  Pelajari Otot <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Popular Quick-Start Exercises */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">Latihan Populer</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featuredExercises.map((ex) => (
            <div
              key={ex.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
            >
              <div>
                <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                  {ex.difficulty}
                </span>
                <h3 className="mt-2 text-base font-bold text-white">{ex.name}</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Target: {ex.primaryMuscles.join(', ')}
                </p>
              </div>
              <div className="mt-4 flex gap-2">
                <Link
                  href={`/exercises/${ex.id}`}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2 text-center text-xs font-semibold text-white hover:bg-slate-700"
                >
                  Demo
                </Link>
                <Link
                  href={`/monitor/${ex.id}`}
                  className="flex-1 rounded-xl bg-emerald-500 py-2 text-center text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  Monitor
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
