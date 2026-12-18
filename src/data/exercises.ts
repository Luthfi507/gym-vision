import {
  CameraView,
  ExerciseDefinition,
  JointPoint,
  MuscleGroupId,
  ProceduralJointName,
} from '@/types/exercise';

type SidePoseInput = {
  head: [number, number];
  neck: [number, number];
  shoulder: [number, number];
  elbow: [number, number];
  wrist: [number, number];
  hip: [number, number];
  knee: [number, number];
  ankle: [number, number];
  /** Optional far-side offset for subtle 2.5D depth */
  backElbow?: [number, number];
  backWrist?: [number, number];
  backKnee?: [number, number];
  backAnkle?: [number, number];
};

function sidePose(p: SidePoseInput): Record<ProceduralJointName, JointPoint> {
  const dx = 0.015;
  const dy = -0.008;
  return {
    head: { x: p.head[0], y: p.head[1] },
    neck: { x: p.neck[0], y: p.neck[1] },
    shoulderL: { x: p.shoulder[0], y: p.shoulder[1] },
    shoulderR: { x: p.shoulder[0] + dx, y: p.shoulder[1] + dy },
    elbowL: { x: p.elbow[0], y: p.elbow[1] },
    elbowR: p.backElbow
      ? { x: p.backElbow[0], y: p.backElbow[1] }
      : { x: p.elbow[0] + dx, y: p.elbow[1] + dy },
    wristL: { x: p.wrist[0], y: p.wrist[1] },
    wristR: p.backWrist
      ? { x: p.backWrist[0], y: p.backWrist[1] }
      : { x: p.wrist[0] + dx, y: p.wrist[1] + dy },
    hipL: { x: p.hip[0], y: p.hip[1] },
    hipR: { x: p.hip[0] + dx, y: p.hip[1] + dy },
    kneeL: { x: p.knee[0], y: p.knee[1] },
    kneeR: p.backKnee
      ? { x: p.backKnee[0], y: p.backKnee[1] }
      : { x: p.knee[0] + dx, y: p.knee[1] + dy },
    ankleL: { x: p.ankle[0], y: p.ankle[1] },
    ankleR: p.backAnkle
      ? { x: p.backAnkle[0], y: p.backAnkle[1] }
      : { x: p.ankle[0] + dx, y: p.ankle[1] + dy },
  };
}

type FrontPoseInput = {
  head: [number, number];
  neck: [number, number];
  shoulderW: number;
  shoulderY: number;
  elbowL: [number, number];
  elbowR: [number, number];
  wristL: [number, number];
  wristR: [number, number];
  hipW: number;
  hipY: number;
  kneeW: number;
  kneeY: number;
  ankleW: number;
  ankleY: number;
};

function frontPose(p: FrontPoseInput): Record<ProceduralJointName, JointPoint> {
  const cx = 0.5;
  return {
    head: { x: p.head[0], y: p.head[1] },
    neck: { x: p.neck[0], y: p.neck[1] },
    shoulderL: { x: cx - p.shoulderW / 2, y: p.shoulderY },
    shoulderR: { x: cx + p.shoulderW / 2, y: p.shoulderY },
    elbowL: { x: p.elbowL[0], y: p.elbowL[1] },
    elbowR: { x: p.elbowR[0], y: p.elbowR[1] },
    wristL: { x: p.wristL[0], y: p.wristL[1] },
    wristR: { x: p.wristR[0], y: p.wristR[1] },
    hipL: { x: cx - p.hipW / 2, y: p.hipY },
    hipR: { x: cx + p.hipW / 2, y: p.hipY },
    kneeL: { x: cx - p.kneeW / 2, y: p.kneeY },
    kneeR: { x: cx + p.kneeW / 2, y: p.kneeY },
    ankleL: { x: cx - p.ankleW / 2, y: p.ankleY },
    ankleR: { x: cx + p.ankleW / 2, y: p.ankleY },
  };
}

export const EXERCISES: ExerciseDefinition[] = [
  // =========================================================================
  // 1. CHEST (DADA)
  // =========================================================================
  {
    id: 'push-up',
    name: 'Push-Up',
    muscleGroupId: 'chest',
    primaryMuscles: ['Pectoralis Major (Mid Chest)'],
    secondaryMuscles: ['Anterior Deltoid', 'Triceps Brachii', 'Core'],
    difficulty: 'Beginner',
    cameraView: 'side',
    cameraSetupTip: 'Letakkan kamera dari samping setinggi lantai agar seluruh garis tubuh dari kepala hingga kaki terlihat jelas.',
    cameraGuidance: {
      distance: '2–2.5 meter di samping matras',
      height: 'Rendah (20–40 cm dari lantai)',
      visibleParts: 'Bahu, siku, pergelangan tangan, pinggul, hingga pergelangan kaki',
    },
    targetAnglesSummary: 'Siku ≤ 90° di posisi bawah, garis bahu–pinggul–kaki lurus (165°–185°).',
    education: {
      overview:
        'Latihan dorongan bodyweight fundamental untuk membangun kekuatan dada, bahu depan, trisep, dan stabilitas core secara bersamaan.',
      anatomyFocus:
        'Saat tubuh turun terkontrol, serat Pectoralis Major meregang (eccentric). Saat mendorong naik, Pectoralis menarik lengan mendekat ke garis tengah tubuh sementara Triceps meluruskan siku.',
      breathingTip: 'Tarik napas saat menurunkan dada ke lantai, embuskan kuat saat mendorong naik.',
      steps: [
        'Posisikan telapak tangan sedikit lebih lebar dari bahu, jari mengarah ke depan.',
        'Kencangkan core dan bokong sehingga tubuh membentuk garis lurus dari kepala sampai tumit.',
        'Tekuk siku ke arah belakang-samping (~45° dari torso) hingga dada mendekati lantai.',
        'Dorong lantai menjauh hingga lengan hampir lurus penuh tanpa mengunci siku secara kasar.',
      ],
      commonMistakes: [
        {
          mistake: 'Pinggul turun (sagging) atau terlalu menungging',
          fix: 'Aktifkan perut (bracing) dan kencangkan glutes sepanjang repetisi.',
        },
        {
          mistake: 'Siku melebar 90° membentuk huruf T',
          fix: 'Arahkan siku ~45° ke belakang membentuk panah untuk melindungi sendi bahu.',
        },
        {
          mistake: 'Gerakan terlalu dangkal (half-rep)',
          fix: 'Turunkan badan hingga sudut siku mencapai ≤ 90°.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2800,
      viewBox: 'side',
      prop: 'floor',
      activeSegments: [
        ['shoulderL', 'elbowL'],
        ['shoulderL', 'hipL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Posisi Awal (Plank Tinggi)',
          contractionLevel: 0.3,
          joints: sidePose({
            head: [0.24, 0.45],
            neck: [0.3, 0.5],
            shoulder: [0.34, 0.53],
            elbow: [0.34, 0.69],
            wrist: [0.34, 0.84],
            hip: [0.58, 0.65],
            knee: [0.73, 0.74],
            ankle: [0.87, 0.83],
          }),
          highlightAngles: [
            { a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku' },
            { a: 'shoulderL', b: 'hipL', c: 'ankleL', label: 'Torso' },
          ],
        },
        {
          t: 0.48,
          phaseLabel: 'Posisi Bawah (Eccentric Penuh)',
          contractionLevel: 0.95,
          joints: sidePose({
            head: [0.23, 0.67],
            neck: [0.3, 0.71],
            shoulder: [0.34, 0.72],
            elbow: [0.44, 0.7],
            wrist: [0.34, 0.84],
            hip: [0.58, 0.76],
            knee: [0.73, 0.8],
            ankle: [0.87, 0.84],
          }),
          highlightAngles: [
            { a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~85°' },
            { a: 'shoulderL', b: 'hipL', c: 'ankleL', label: 'Lurus' },
          ],
        },
        {
          t: 1,
          phaseLabel: 'Dorong Naik (Concentric)',
          contractionLevel: 0.5,
          joints: sidePose({
            head: [0.24, 0.45],
            neck: [0.3, 0.5],
            shoulder: [0.34, 0.53],
            elbow: [0.34, 0.69],
            wrist: [0.34, 0.84],
            hip: [0.58, 0.65],
            knee: [0.73, 0.74],
            ankle: [0.87, 0.83],
          }),
          highlightAngles: [
            { a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku' },
          ],
        },
      ],
    },
  },
  {
    id: 'dumbbell-bench-press',
    name: 'Dumbbell Bench Press',
    muscleGroupId: 'chest',
    primaryMuscles: ['Pectoralis Major'],
    secondaryMuscles: ['Anterior Deltoid', 'Triceps Brachii'],
    difficulty: 'Intermediate',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping bench sehingga lintasan siku, pergelangan, dan bahu terlihat jelas.',
    cameraGuidance: {
      distance: '1.8–2.2 meter di samping bench',
      height: 'Setinggi permukaan bench (50–70 cm)',
      visibleParts: 'Bahu, siku, pergelangan tangan, dan torso atas',
    },
    targetAnglesSummary: 'Siku turun hingga ~80°–90°, dorong vertikal lurus hingga 165°–175°.',
    education: {
      overview:
        'Latihan hipertrofi dada terbaik menggunakan dumbbell yang memungkinkan rentang gerak lebih bebas dan menyeimbangkan kekuatan sisi kiri-kanan.',
      anatomyFocus:
        'Memberikan peregangan maksimal pada serat sternokostal Pectoralis Major di titik bawah dan kontraksi puncak saat dumbbell mendekat di atas dada.',
      breathingTip: 'Tarik napas saat menurunkan dumbbell ke samping dada, embuskan saat mendorong ke atas.',
      steps: [
        'Berbaring di bench datar, telapak kaki menapak mantap di lantai, tulang belikat ditarik ke belakang.',
        'Angkat dumbbell lurus di atas dada dengan pergelangan tangan netral dan kokoh.',
        'Turunkan dumbbell perlahan ke samping dada bagian tengah hingga siku sejajar atau sedikit di bawah bench.',
        'Dorong kembali ke atas mengikuti lengkungan halus tanpa membenturkan kedua dumbbell.',
      ],
      commonMistakes: [
        {
          mistake: 'Pergelangan tangan menekuk ke belakang',
          fix: 'Jaga buku-buku jari mengarah lurus ke langit-langit.',
        },
        {
          mistake: 'Menurunkan beban terlalu cepat (memantul)',
          fix: 'Gunakan tempo turun 2–3 detik untuk tegangan otot optimal.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 3000,
      viewBox: 'side',
      prop: 'bench',
      activeSegments: [
        ['shoulderL', 'elbowL'],
        ['neck', 'shoulderL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Posisi Atas (Lockout Terkontrol)',
          contractionLevel: 0.4,
          joints: sidePose({
            head: [0.22, 0.62],
            neck: [0.29, 0.63],
            shoulder: [0.35, 0.63],
            elbow: [0.36, 0.45],
            wrist: [0.36, 0.27],
            hip: [0.6, 0.64],
            knee: [0.74, 0.66],
            ankle: [0.76, 0.85],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Posisi Bawah (Stretch Dada)',
          contractionLevel: 0.95,
          joints: sidePose({
            head: [0.22, 0.62],
            neck: [0.29, 0.63],
            shoulder: [0.35, 0.63],
            elbow: [0.39, 0.72],
            wrist: [0.38, 0.51],
            hip: [0.6, 0.64],
            knee: [0.74, 0.66],
            ankle: [0.76, 0.85],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~85°' }],
        },
        {
          t: 1,
          phaseLabel: 'Dorong Naik (Concentric)',
          contractionLevel: 0.6,
          joints: sidePose({
            head: [0.22, 0.62],
            neck: [0.29, 0.63],
            shoulder: [0.35, 0.63],
            elbow: [0.36, 0.45],
            wrist: [0.36, 0.27],
            hip: [0.6, 0.64],
            knee: [0.74, 0.66],
            ankle: [0.76, 0.85],
          }),
        },
      ],
    },
  },
  {
    id: 'chest-fly',
    name: 'Standing Cable / Band Chest Fly',
    muscleGroupId: 'chest',
    primaryMuscles: ['Pectoralis Major (Inner & Mid)'],
    secondaryMuscles: ['Anterior Deltoid', 'Biceps (Stabilizer)'],
    difficulty: 'Intermediate',
    cameraView: 'front',
    cameraSetupTip: 'Hadapkan tubuh lurus ke kamera dari depan agar simetri bukaan dan pertemuan kedua lengan terukur.',
    cameraGuidance: {
      distance: '2–2.5 meter lurus di depan tubuh',
      height: 'Setinggi dada (120–140 cm)',
      visibleParts: 'Kedua bahu, kedua siku, dan kedua pergelangan tangan',
    },
    targetAnglesSummary: 'Siku sedikit menekuk stabil (145°–165°), kedua tangan bertemu di depan dada.',
    education: {
      overview:
        'Gerakan isolasi murni untuk melatih fungsi horizontal adduction otot dada tanpa keterlibatan besar dari trisep.',
      anatomyFocus:
        'Memaksimalkan kontraksi puncak (peak contraction) Pectoralis Major saat kedua lengan menyapu melingkar seperti memeluk pohon besar.',
      breathingTip: 'Embuskan napas saat menyatukan tangan di depan dada, tarik napas saat membuka lengan.',
      steps: [
        'Berdiri tegak dengan sedikit condong ke depan, pegang handle kabel/band setinggi dada.',
        'Buka lengan ke samping dengan siku sedikit menekuk (sekitar 155°).',
        'Satukan kedua tangan di depan dada sambil meremas otot dada selama 1 detik.',
        'Buka kembali lengan secara terkontrol tanpa membiarkan bahu tertarik ke depan.',
      ],
      commonMistakes: [
        {
          mistake: 'Menekuk siku berlebihan hingga berubah menjadi gerakan press',
          fix: 'Kunci sudut siku tetap sedikit menekuk (150°–165°) sepanjang gerakan.',
        },
        {
          mistake: 'Lengan kanan dan kiri tidak simetris',
          fix: 'Pantau garis bahu dan tinggi kedua pergelangan di layar.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2900,
      viewBox: 'front',
      prop: 'cable',
      activeSegments: [
        ['shoulderL', 'shoulderR'],
        ['shoulderL', 'elbowL'],
        ['shoulderR', 'elbowR'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Buka Lengan (Stretch Dada)',
          contractionLevel: 0.35,
          joints: frontPose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulderW: 0.22,
            shoulderY: 0.29,
            elbowL: [0.24, 0.34],
            elbowR: [0.76, 0.34],
            wristL: [0.13, 0.38],
            wristR: [0.87, 0.38],
            hipW: 0.16,
            hipY: 0.56,
            kneeW: 0.17,
            kneeY: 0.74,
            ankleW: 0.18,
            ankleY: 0.9,
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~155°' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Squeeze di Depan Dada (Concentric)',
          contractionLevel: 1,
          joints: frontPose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulderW: 0.22,
            shoulderY: 0.29,
            elbowL: [0.38, 0.37],
            elbowR: [0.62, 0.37],
            wristL: [0.47, 0.38],
            wristR: [0.53, 0.38],
            hipW: 0.16,
            hipY: 0.56,
            kneeW: 0.17,
            kneeY: 0.74,
            ankleW: 0.18,
            ankleY: 0.9,
          }),
        },
        {
          t: 1,
          phaseLabel: 'Kembali Buka Terkontrol',
          contractionLevel: 0.35,
          joints: frontPose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulderW: 0.22,
            shoulderY: 0.29,
            elbowL: [0.24, 0.34],
            elbowR: [0.76, 0.34],
            wristL: [0.13, 0.38],
            wristR: [0.87, 0.38],
            hipW: 0.16,
            hipY: 0.56,
            kneeW: 0.17,
            kneeY: 0.74,
            ankleW: 0.18,
            ankleY: 0.9,
          }),
        },
      ],
    },
  },

  // =========================================================================
  // 2. BACK (PUNGGUNG)
  // =========================================================================
  {
    id: 'bent-over-row',
    name: 'Bent-Over Row',
    muscleGroupId: 'back',
    primaryMuscles: ['Latissimus Dorsi', 'Rhomboids', 'Mid Trapezius'],
    secondaryMuscles: ['Posterior Deltoid', 'Biceps', 'Erector Spinae'],
    difficulty: 'Intermediate',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping agar sudut kemiringan punggung (hinge) dan tarikan siku terpantau.',
    cameraGuidance: {
      distance: '2–2.5 meter di samping tubuh',
      height: 'Setinggi pinggul (80–100 cm)',
      visibleParts: 'Bahu, siku, pergelangan tangan, pinggul, dan lutut',
    },
    targetAnglesSummary: 'Kemiringan torso 35°–60° stabil, punggung rata, siku ditarik melewati garis torso.',
    education: {
      overview:
        'Latihan tarikan horizontal utama untuk membangun ketebalan punggung tengah, kekuatan lats, dan postur tubuh yang kokoh.',
      anatomyFocus:
        'Lats menarik humerus ke belakang (ekstensi bahu), sementara Rhomboids dan Mid-Traps merapatkan tulang belikat di puncak tarikan.',
      breathingTip: 'Embuskan napas saat menarik beban ke arah pinggul/perut bawah, tarik napas saat menurunkan.',
      steps: [
        'Berdiri selebar bahu, tekuk lutut sedikit dan dorong pinggul ke belakang hingga torso miring ~45°.',
        'Jaga tulang belakang netral (dada busung, leher segaris punggung).',
        'Tarik siku ke belakang mengarah ke pinggul, rasakan tulang belikat saling merapat.',
        'Turunkan beban perlahan hingga lengan lurus penuh tanpa membungkukkan punggung.',
      ],
      commonMistakes: [
        {
          mistake: 'Punggung membungkuk atau mengayun naik-turun',
          fix: 'Kunci sudut pinggul & kencangkan core sebelum menarik.',
        },
        {
          mistake: 'Menarik beban ke arah dada atas dengan bahu terangkat',
          fix: 'Arahkan tarikan siku menuju saku celana/pinggul untuk aktivasi Lats maksimal.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2800,
      viewBox: 'side',
      prop: 'barbell',
      activeSegments: [
        ['shoulderL', 'hipL'],
        ['shoulderL', 'elbowL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Lengan Lurus (Stretch Lats)',
          contractionLevel: 0.3,
          joints: sidePose({
            head: [0.3, 0.33],
            neck: [0.36, 0.38],
            shoulder: [0.4, 0.41],
            elbow: [0.39, 0.56],
            wrist: [0.39, 0.71],
            hip: [0.6, 0.53],
            knee: [0.54, 0.71],
            ankle: [0.58, 0.88],
          }),
          highlightAngles: [
            { a: 'shoulderL', b: 'hipL', c: 'kneeL', label: 'Hinge' },
            { a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku' },
          ],
        },
        {
          t: 0.48,
          phaseLabel: 'Tarik Siku ke Pinggul (Concentric)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.3, 0.33],
            neck: [0.36, 0.38],
            shoulder: [0.4, 0.41],
            elbow: [0.52, 0.38],
            wrist: [0.5, 0.53],
            hip: [0.6, 0.53],
            knee: [0.54, 0.71],
            ankle: [0.58, 0.88],
          }),
          highlightAngles: [
            { a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~80°' },
          ],
        },
        {
          t: 1,
          phaseLabel: 'Turunkan Terkontrol (Eccentric)',
          contractionLevel: 0.3,
          joints: sidePose({
            head: [0.3, 0.33],
            neck: [0.36, 0.38],
            shoulder: [0.4, 0.41],
            elbow: [0.39, 0.56],
            wrist: [0.39, 0.71],
            hip: [0.6, 0.53],
            knee: [0.54, 0.71],
            ankle: [0.58, 0.88],
          }),
        },
      ],
    },
  },
  {
    id: 'pull-up',
    name: 'Pull-Up / Lat Pulldown',
    muscleGroupId: 'back',
    primaryMuscles: ['Latissimus Dorsi', 'Teres Major'],
    secondaryMuscles: ['Biceps Brachii', 'Lower Trapezius', 'Core'],
    difficulty: 'Advanced',
    cameraView: 'front',
    cameraSetupTip: 'Posisikan kamera dari depan atau belakang agar kedua siku, bahu, dan ketinggian tarikan terlihat penuh.',
    cameraGuidance: {
      distance: '2.2–2.8 meter di depan/belakang bar',
      height: 'Setinggi dada (120–140 cm)',
      visibleParts: 'Kedua bahu, kedua siku, kedua pergelangan, dan pinggul',
    },
    targetAnglesSummary: 'Ekstensi penuh di atas (≥ 155°), tarik hingga siku ≤ 75° secara simetris.',
    education: {
      overview:
        'Raja latihan tarikan vertikal untuk membentuk lebar punggung (V-taper) dan kekuatan tubuh bagian atas.',
      anatomyFocus:
        'Latissimus Dorsi bekerja maksimal melakukan aduksi bahu saat menarik siku ke arah sisi rusuk.',
      breathingTip: 'Embuskan napas saat menarik tubuh ke atas / bar ke bawah, tarik napas saat kembali lurus.',
      steps: [
        'Genggam palang/bar sedikit lebih lebar dari bahu dengan telapak menghadap depan.',
        'Awali dengan menurunkan bahu (scapular depression) sebelum menekuk siku.',
        'Tarik siku ke bawah menuju samping tubuh hingga dada atas mendekati palang.',
        'Turunkan perlahan sampai lengan kembali lurus terkontrol.',
      ],
      commonMistakes: [
        {
          mistake: 'Mengayunkan kaki (kipping) untuk mencuri momentum',
          fix: 'Kencangkan core dan jaga kaki tetap stabil.',
        },
        {
          mistake: 'Bahu terangkat mendekati telinga saat menarik',
          fix: 'Tekan bahu ke bawah dan busungkan dada ke arah bar.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 3000,
      viewBox: 'front',
      prop: 'pullup-bar',
      activeSegments: [
        ['shoulderL', 'hipL'],
        ['shoulderR', 'hipR'],
        ['shoulderL', 'elbowL'],
        ['shoulderR', 'elbowR'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Dead Hang / Lengan Lurus',
          contractionLevel: 0.25,
          joints: frontPose({
            head: [0.5, 0.34],
            neck: [0.5, 0.41],
            shoulderW: 0.2,
            shoulderY: 0.44,
            elbowL: [0.35, 0.3],
            elbowR: [0.65, 0.3],
            wristL: [0.33, 0.16],
            wristR: [0.67, 0.16],
            hipW: 0.15,
            hipY: 0.66,
            kneeW: 0.15,
            kneeY: 0.8,
            ankleW: 0.14,
            ankleY: 0.92,
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Puncak Tarikan (Squeeze Lats)',
          contractionLevel: 1,
          joints: frontPose({
            head: [0.5, 0.16],
            neck: [0.5, 0.23],
            shoulderW: 0.22,
            shoulderY: 0.27,
            elbowL: [0.31, 0.36],
            elbowR: [0.69, 0.36],
            wristL: [0.33, 0.16],
            wristR: [0.67, 0.16],
            hipW: 0.15,
            hipY: 0.51,
            kneeW: 0.15,
            kneeY: 0.67,
            ankleW: 0.14,
            ankleY: 0.81,
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~65°' }],
        },
        {
          t: 1,
          phaseLabel: 'Turun Terkontrol (Eccentric)',
          contractionLevel: 0.3,
          joints: frontPose({
            head: [0.5, 0.34],
            neck: [0.5, 0.41],
            shoulderW: 0.2,
            shoulderY: 0.44,
            elbowL: [0.35, 0.3],
            elbowR: [0.65, 0.3],
            wristL: [0.33, 0.16],
            wristR: [0.67, 0.16],
            hipW: 0.15,
            hipY: 0.66,
            kneeW: 0.15,
            kneeY: 0.8,
            ankleW: 0.14,
            ankleY: 0.92,
          }),
        },
      ],
    },
  },
  {
    id: 'face-pull',
    name: 'Face Pull',
    muscleGroupId: 'back',
    primaryMuscles: ['Posterior Deltoid', 'Rhomboids', 'External Rotators'],
    secondaryMuscles: ['Mid Trapezius', 'Biceps'],
    difficulty: 'Beginner',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping agar ketinggian siku sejajar bahu dan posisi tubuh tegak terlihat.',
    cameraGuidance: {
      distance: '1.8–2.2 meter di samping tubuh',
      height: 'Setinggi bahu (130–150 cm)',
      visibleParts: 'Bahu, siku, pergelangan tangan, dan pinggul',
    },
    targetAnglesSummary: 'Siku ditarik setinggi bahu hingga sudut siku ≤ 90°, torso tetap tegak.',
    education: {
      overview:
        'Latihan korektif dan penguat punggung atas & bahu belakang yang sangat penting untuk kesehatan sendi bahu dan memperbaiki postur membungkuk.',
      anatomyFocus:
        'Melatih kombinasi retraksi skapula (Rhomboids) dan rotasi eksternal bahu (Infraspinatus & Teres Minor) yang sering lemah akibat sering duduk.',
      breathingTip: 'Embuskan napas saat menarik tali ke arah dahi/telinga, tarik napas saat kembali.',
      steps: [
        'Atur tali kabel atau resistance band setinggi wajah, pegang dengan ibu jari menghadap ke belakang.',
        'Tarik tali menuju dahi sambil membuka siku ke samping setinggi bahu.',
        'Di puncak gerakan, putar tangan ke luar seperti pose double-biceps dan tahan 1 detik.',
        'Kembalikan lengan lurus ke depan secara perlahan tanpa membungkukkan bahu.',
      ],
      commonMistakes: [
        {
          mistake: 'Condong ke belakang terlalu jauh menggunakan berat badan',
          fix: 'Gunakan beban moderat dan pertahankan torso tegak.',
        },
        {
          mistake: 'Siku turun terlalu rendah di bawah bahu',
          fix: 'Jaga siku tetap sejajar tinggi bahu sepanjang tarikan.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2600,
      viewBox: 'side',
      prop: 'cable',
      activeSegments: [
        ['neck', 'shoulderL'],
        ['shoulderL', 'elbowL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Lengan Lurus ke Depan',
          contractionLevel: 0.25,
          joints: sidePose({
            head: [0.55, 0.17],
            neck: [0.55, 0.25],
            shoulder: [0.55, 0.3],
            elbow: [0.39, 0.3],
            wrist: [0.24, 0.3],
            hip: [0.56, 0.56],
            knee: [0.55, 0.74],
            ankle: [0.56, 0.9],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Tarik ke Arah Dahi (Rotasi Eksternal)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.55, 0.17],
            neck: [0.55, 0.25],
            shoulder: [0.55, 0.3],
            elbow: [0.64, 0.31],
            wrist: [0.58, 0.18],
            hip: [0.56, 0.56],
            knee: [0.55, 0.74],
            ankle: [0.56, 0.9],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~75°' }],
        },
        {
          t: 1,
          phaseLabel: 'Kembali Terkontrol',
          contractionLevel: 0.25,
          joints: sidePose({
            head: [0.55, 0.17],
            neck: [0.55, 0.25],
            shoulder: [0.55, 0.3],
            elbow: [0.39, 0.3],
            wrist: [0.24, 0.3],
            hip: [0.56, 0.56],
            knee: [0.55, 0.74],
            ankle: [0.56, 0.9],
          }),
        },
      ],
    },
  },

  // =========================================================================
  // 3. SHOULDERS (BAHU)
  // =========================================================================
  {
    id: 'overhead-press',
    name: 'Overhead Press (OHP)',
    muscleGroupId: 'shoulders',
    primaryMuscles: ['Anterior Deltoid', 'Lateral Deltoid'],
    secondaryMuscles: ['Triceps Brachii', 'Upper Trapezius', 'Core'],
    difficulty: 'Intermediate',
    cameraView: 'either',
    cameraSetupTip: 'Posisikan kamera dari depan (atau sedikit serong/samping) agar ekstensi lengan di atas kepala dan ketegakan torso terlihat penuh.',
    cameraGuidance: {
      distance: '2.2–2.8 meter dari tubuh',
      height: 'Setinggi dada (120–140 cm)',
      visibleParts: 'Pinggul, bahu, siku, hingga pergelangan tangan di atas kepala',
    },
    targetAnglesSummary: 'Siku mulai ~80° di bahu, dorong lurus ke atas hingga ≥ 165° tanpa condong ke belakang.',
    education: {
      overview:
        'Latihan dorongan vertikal utama untuk membangun kekuatan dan massa bahu secara menyeluruh sekaligus melatih stabilitas core.',
      anatomyFocus:
        'Anterior dan Lateral Deltoid mengangkat lengan melewati bidang kepala, dibantu rotasi atas tulang belikat dan ekstensi siku oleh Triceps.',
      breathingTip: 'Tarik napas & kencangkan perut di posisi bahu, embuskan saat mendorong beban melewati kepala.',
      steps: [
        'Berdiri tegak dengan beban di depan bahu, siku sedikit mengarah ke depan.',
        'Kencangkan glutes dan core agar pinggang tidak melengkung (hyperextension).',
        'Dorong beban lurus ke atas hingga lengan hampir lurus penuh sejajar telinga.',
        'Turunkan perlahan kembali ke depan bahu secara terkontrol.',
      ],
      commonMistakes: [
        {
          mistake: 'Punggung bawah melengkung ke belakang saat mendorong beban berat',
          fix: 'Kencangkan bokong dan tarik tulang rusuk ke bawah (rib cage down).',
        },
        {
          mistake: 'Dorongan lengan kiri dan kanan tidak seimbang',
          fix: 'Dorong kedua tangan pada lintasan vertikal yang simetris.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2800,
      viewBox: 'front',
      prop: 'dumbbell',
      activeSegments: [
        ['neck', 'shoulderL'],
        ['neck', 'shoulderR'],
        ['shoulderL', 'elbowL'],
        ['shoulderR', 'elbowR'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Posisi Rack di Bahu',
          contractionLevel: 0.35,
          joints: frontPose({
            head: [0.5, 0.22],
            neck: [0.5, 0.29],
            shoulderW: 0.22,
            shoulderY: 0.34,
            elbowL: [0.3, 0.44],
            elbowR: [0.7, 0.44],
            wristL: [0.33, 0.3],
            wristR: [0.67, 0.3],
            hipW: 0.16,
            hipY: 0.59,
            kneeW: 0.16,
            kneeY: 0.75,
            ankleW: 0.17,
            ankleY: 0.91,
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~80°' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Dorong Penuh di Atas Kepala (Concentric)',
          contractionLevel: 1,
          joints: frontPose({
            head: [0.5, 0.22],
            neck: [0.5, 0.29],
            shoulderW: 0.22,
            shoulderY: 0.33,
            elbowL: [0.38, 0.2],
            elbowR: [0.62, 0.2],
            wristL: [0.39, 0.08],
            wristR: [0.61, 0.08],
            hipW: 0.16,
            hipY: 0.59,
            kneeW: 0.16,
            kneeY: 0.75,
            ankleW: 0.17,
            ankleY: 0.91,
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~170°' }],
        },
        {
          t: 1,
          phaseLabel: 'Turun Terkontrol ke Bahu',
          contractionLevel: 0.4,
          joints: frontPose({
            head: [0.5, 0.22],
            neck: [0.5, 0.29],
            shoulderW: 0.22,
            shoulderY: 0.34,
            elbowL: [0.3, 0.44],
            elbowR: [0.7, 0.44],
            wristL: [0.33, 0.3],
            wristR: [0.67, 0.3],
            hipW: 0.16,
            hipY: 0.59,
            kneeW: 0.16,
            kneeY: 0.75,
            ankleW: 0.17,
            ankleY: 0.91,
          }),
        },
      ],
    },
  },
  {
    id: 'lateral-raise',
    name: 'Dumbbell Lateral Raise',
    muscleGroupId: 'shoulders',
    primaryMuscles: ['Lateral Deltoid'],
    secondaryMuscles: ['Supraspinatus', 'Upper Trapezius'],
    difficulty: 'Beginner',
    cameraView: 'front',
    cameraSetupTip: 'Hadap langsung ke kamera dari depan dengan jarak cukup agar rentangan kedua lengan terlihat penuh.',
    cameraGuidance: {
      distance: '2.2–2.8 meter lurus di depan tubuh',
      height: 'Setinggi dada (120–140 cm)',
      visibleParts: 'Kedua pinggul, kedua bahu, kedua siku, dan kedua pergelangan',
    },
    targetAnglesSummary: 'Angkat lengan hingga sudut bahu 80°–95° (sejajar bahu), siku sedikit menekuk.',
    education: {
      overview:
        'Latihan isolasi terbaik untuk membentuk bahu samping (Lateral Deltoid) agar bahu tampak lebih lebar dan proporsional.',
      anatomyFocus:
        'Lateral Deltoid merupakan penggerak utama abduksi bahu dari sudut 15° hingga 90°. Mengangkat lebih tinggi dari 90° akan memindahkan beban ke Upper Traps.',
      breathingTip: 'Embuskan napas saat mengangkat dumbbell ke samping, tarik napas saat menurunkan pelan.',
      steps: [
        'Berdiri tegak memegang dumbbell di samping paha dengan siku sedikit menekuk.',
        'Angkat kedua lengan ke samping (sedikit condong 20° ke depan) hingga sejajar tinggi bahu.',
        'Jaga bahu tetap rileks/turun — jangan mengangkat bahu ke arah telinga.',
        'Turunkan perlahan selama 2 detik kembali ke samping paha.',
      ],
      commonMistakes: [
        {
          mistake: 'Mengangkat lengan terlalu tinggi (> 105°) atau shrugging bahu',
          fix: 'Berhenti tepat saat lengan sejajar bahu (~90°) dan bayangkan mendorong dumbbell menjauh ke dinding samping.',
        },
        {
          mistake: 'Mengayunkan badan untuk mengangkat beban berat',
          fix: 'Gunakan beban lebih ringan dengan torso stabil.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2600,
      viewBox: 'front',
      prop: 'dumbbell',
      activeSegments: [
        ['neck', 'shoulderL'],
        ['neck', 'shoulderR'],
        ['shoulderL', 'elbowL'],
        ['shoulderR', 'elbowR'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Posisi Awal di Samping Paha',
          contractionLevel: 0.2,
          joints: frontPose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulderW: 0.22,
            shoulderY: 0.29,
            elbowL: [0.36, 0.43],
            elbowR: [0.64, 0.43],
            wristL: [0.37, 0.56],
            wristR: [0.63, 0.56],
            hipW: 0.16,
            hipY: 0.56,
            kneeW: 0.16,
            kneeY: 0.74,
            ankleW: 0.17,
            ankleY: 0.9,
          }),
          highlightAngles: [{ a: 'hipL', b: 'shoulderL', c: 'elbowL', label: 'Bahu' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Puncak Elevasi Sejajar Bahu (90°)',
          contractionLevel: 1,
          joints: frontPose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulderW: 0.22,
            shoulderY: 0.29,
            elbowL: [0.24, 0.3],
            elbowR: [0.76, 0.3],
            wristL: [0.11, 0.31],
            wristR: [0.89, 0.31],
            hipW: 0.16,
            hipY: 0.56,
            kneeW: 0.16,
            kneeY: 0.74,
            ankleW: 0.17,
            ankleY: 0.9,
          }),
          highlightAngles: [{ a: 'hipL', b: 'shoulderL', c: 'elbowL', label: 'Bahu ~88°' }],
        },
        {
          t: 1,
          phaseLabel: 'Turunkan Terkontrol (Eccentric)',
          contractionLevel: 0.25,
          joints: frontPose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulderW: 0.22,
            shoulderY: 0.29,
            elbowL: [0.36, 0.43],
            elbowR: [0.64, 0.43],
            wristL: [0.37, 0.56],
            wristR: [0.63, 0.56],
            hipW: 0.16,
            hipY: 0.56,
            kneeW: 0.16,
            kneeY: 0.74,
            ankleW: 0.17,
            ankleY: 0.9,
          }),
        },
      ],
    },
  },
  {
    id: 'front-raise',
    name: 'Dumbbell Front Raise',
    muscleGroupId: 'shoulders',
    primaryMuscles: ['Anterior Deltoid'],
    secondaryMuscles: ['Upper Pectoralis', 'Serratus Anterior'],
    difficulty: 'Beginner',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping agar sudut angkatan lengan ke depan dan kestabilan torso terlihat.',
    cameraGuidance: {
      distance: '2–2.5 meter di samping tubuh',
      height: 'Setinggi dada (120–140 cm)',
      visibleParts: 'Pinggul, bahu, siku, dan pergelangan tangan',
    },
    targetAnglesSummary: 'Angkat lengan ke depan hingga ~85°–95° sejajar bahu, torso tetap tegak.',
    education: {
      overview:
        'Latihan isolasi untuk menguatkan kepala bahu depan (Anterior Deltoid) dengan kontrol torso yang ketat.',
      anatomyFocus:
        'Anterior Deltoid melakukan fleksi bahu untuk mengangkat beban lurus ke depan tubuh hingga sejajar pandangan.',
      breathingTip: 'Embuskan napas saat mengangkat lengan ke depan, tarik napas saat menurunkan.',
      steps: [
        'Berdiri tegak dengan dumbbell di depan paha, siku sedikit rileks (hampir lurus).',
        'Angkat lengan lurus ke depan hingga setinggi bahu.',
        'Tahan sejenak di puncak tanpa mencondongkan punggung ke belakang.',
        'Turunkan perlahan kembali ke depan paha.',
      ],
      commonMistakes: [
        {
          mistake: 'Mengayunkan pinggul atau condong ke belakang',
          fix: 'Kencangkan otot perut dan jaga posisi punggung tetap vertikal.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2600,
      viewBox: 'side',
      prop: 'dumbbell',
      activeSegments: [
        ['neck', 'shoulderL'],
        ['shoulderL', 'elbowL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Posisi Awal di Depan Paha',
          contractionLevel: 0.2,
          joints: sidePose({
            head: [0.54, 0.16],
            neck: [0.54, 0.24],
            shoulder: [0.54, 0.29],
            elbow: [0.53, 0.44],
            wrist: [0.5, 0.57],
            hip: [0.55, 0.56],
            knee: [0.54, 0.74],
            ankle: [0.55, 0.9],
          }),
          highlightAngles: [{ a: 'hipL', b: 'shoulderL', c: 'elbowL', label: 'Bahu' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Angkat Sejajar Bahu (90°)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.54, 0.16],
            neck: [0.54, 0.24],
            shoulder: [0.54, 0.29],
            elbow: [0.39, 0.29],
            wrist: [0.25, 0.28],
            hip: [0.55, 0.56],
            knee: [0.54, 0.74],
            ankle: [0.55, 0.9],
          }),
          highlightAngles: [{ a: 'hipL', b: 'shoulderL', c: 'elbowL', label: 'Bahu ~90°' }],
        },
        {
          t: 1,
          phaseLabel: 'Turunkan Terkontrol',
          contractionLevel: 0.2,
          joints: sidePose({
            head: [0.54, 0.16],
            neck: [0.54, 0.24],
            shoulder: [0.54, 0.29],
            elbow: [0.53, 0.44],
            wrist: [0.5, 0.57],
            hip: [0.55, 0.56],
            knee: [0.54, 0.74],
            ankle: [0.55, 0.9],
          }),
        },
      ],
    },
  },

  // =========================================================================
  // 4. ARMS (LENGAN)
  // =========================================================================
  {
    id: 'bicep-curl',
    name: 'Dumbbell Bicep Curl',
    muscleGroupId: 'arms',
    primaryMuscles: ['Biceps Brachii'],
    secondaryMuscles: ['Brachialis', 'Forearm Flexors'],
    difficulty: 'Beginner',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping agar sudut fleksi siku dan kestabilan lengan atas (tidak mengayun) terdeteksi.',
    cameraGuidance: {
      distance: '1.8–2.2 meter di samping tubuh',
      height: 'Setinggi siku/dada (110–135 cm)',
      visibleParts: 'Bahu, siku, pergelangan tangan, dan pinggul',
    },
    targetAnglesSummary: 'Siku terkunci di sisi tubuh, tekuk penuh ≤ 50°, luruskan terkontrol ≥ 155°.',
    education: {
      overview:
        'Latihan isolasi klasik untuk membangun puncak dan kekuatan otot lengan depan (Biceps Brachii).',
      anatomyFocus:
        'Biceps Brachii melakukan fleksi siku dan supinasi lengan bawah. Mengunci lengan atas di samping rusuk memastikan beban 100% ditanggung Biceps, bukan bahu depan.',
      breathingTip: 'Embuskan napas saat mengangkat dumbbell ke bahu, tarik napas saat menurunkan.',
      steps: [
        'Berdiri tegak, pegang dumbbell dengan telapak menghadap ke depan (supinated).',
        'Tempelkan dan kunci siku di samping tubuh.',
        'Tekuk siku mengangkat beban hingga mendekati bahu sambil meremas otot biceps.',
        'Turunkan perlahan sampai lengan hampir lurus penuh.',
      ],
      commonMistakes: [
        {
          mistake: 'Siku maju jauh ke depan atau mengayunkan punggung',
          fix: 'Kunci lengan atas tetap sejajar torso dan kencangkan perut.',
        },
        {
          mistake: 'Tidak menurunkan lengan penuh di bawah',
          fix: 'Turunkan hingga sudut siku ≥ 155° agar otot mendapat peregangan penuh.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2500,
      viewBox: 'side',
      prop: 'dumbbell',
      activeSegments: [
        ['shoulderL', 'elbowL'],
        ['elbowL', 'wristL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Lengan Lurus (Full Stretch)',
          contractionLevel: 0.2,
          joints: sidePose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulder: [0.5, 0.29],
            elbow: [0.5, 0.45],
            wrist: [0.49, 0.59],
            hip: [0.51, 0.56],
            knee: [0.51, 0.74],
            ankle: [0.51, 0.9],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~170°' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Kontraksi Puncak Biceps (Concentric)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulder: [0.5, 0.29],
            elbow: [0.49, 0.45],
            wrist: [0.41, 0.34],
            hip: [0.51, 0.56],
            knee: [0.51, 0.74],
            ankle: [0.51, 0.9],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~40°' }],
        },
        {
          t: 1,
          phaseLabel: 'Turun Terkontrol (Eccentric)',
          contractionLevel: 0.3,
          joints: sidePose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulder: [0.5, 0.29],
            elbow: [0.5, 0.45],
            wrist: [0.49, 0.59],
            hip: [0.51, 0.56],
            knee: [0.51, 0.74],
            ankle: [0.51, 0.9],
          }),
        },
      ],
    },
  },
  {
    id: 'hammer-curl',
    name: 'Hammer Curl',
    muscleGroupId: 'arms',
    primaryMuscles: ['Brachialis', 'Brachioradialis'],
    secondaryMuscles: ['Biceps Brachii (Long Head)'],
    difficulty: 'Beginner',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping untuk memantau stabilitas siku dan rentang gerak fleksi.',
    cameraGuidance: {
      distance: '1.8–2.2 meter di samping tubuh',
      height: 'Setinggi siku/dada (110–135 cm)',
      visibleParts: 'Bahu, siku, pergelangan tangan, dan pinggul',
    },
    targetAnglesSummary: 'Genggaman netral (ibu jari ke atas), siku diam di samping tubuh, fleksi ≤ 50°.',
    education: {
      overview:
        'Variasi curl dengan genggaman netral yang menargetkan otot Brachialis (di bawah biceps) dan lengan bawah agar lengan tampak lebih tebal dan kuat.',
      anatomyFocus:
        'Posisi genggaman netral memindahkan beban kerja utama ke Brachialis dan Brachioradialis sekaligus ramah bagi pergelangan tangan.',
      breathingTip: 'Embuskan napas saat mengangkat, tarik napas saat menurunkan pelan.',
      steps: [
        'Pegang dumbbell dengan telapak saling berhadapan (posisi palu / ibu jari di atas).',
        'Kunci siku di samping tubuh.',
        'Angkat dumbbell ke arah bahu dengan tempo stabil tanpa mengayunkan bahu.',
        'Turunkan perlahan sampai lengan lurus penuh.',
      ],
      commonMistakes: [
        {
          mistake: 'Mengayunkan tubuh bagian atas untuk mengangkat beban',
          fix: 'Jaga torso vertikal dan stabilkan bahu.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2500,
      viewBox: 'side',
      prop: 'dumbbell',
      activeSegments: [
        ['shoulderL', 'elbowL'],
        ['elbowL', 'wristL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Posisi Awal Netral',
          contractionLevel: 0.2,
          joints: sidePose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulder: [0.5, 0.29],
            elbow: [0.5, 0.45],
            wrist: [0.49, 0.59],
            hip: [0.51, 0.56],
            knee: [0.51, 0.74],
            ankle: [0.51, 0.9],
          }),
        },
        {
          t: 0.5,
          phaseLabel: 'Fleksi Puncak (Brachialis)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulder: [0.5, 0.29],
            elbow: [0.49, 0.45],
            wrist: [0.4, 0.35],
            hip: [0.51, 0.56],
            knee: [0.51, 0.74],
            ankle: [0.51, 0.9],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~45°' }],
        },
        {
          t: 1,
          phaseLabel: 'Turun Terkontrol',
          contractionLevel: 0.25,
          joints: sidePose({
            head: [0.5, 0.16],
            neck: [0.5, 0.24],
            shoulder: [0.5, 0.29],
            elbow: [0.5, 0.45],
            wrist: [0.49, 0.59],
            hip: [0.51, 0.56],
            knee: [0.51, 0.74],
            ankle: [0.51, 0.9],
          }),
        },
      ],
    },
  },
  {
    id: 'overhead-tricep-extension',
    name: 'Overhead Tricep Extension',
    muscleGroupId: 'arms',
    primaryMuscles: ['Triceps Brachii (Long Head)'],
    secondaryMuscles: ['Lateral & Medial Triceps Head', 'Core'],
    difficulty: 'Intermediate',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping agar lengan atas yang tegak di samping telinga dan ekstensi siku terlihat jelas.',
    cameraGuidance: {
      distance: '2–2.5 meter di samping tubuh',
      height: 'Setinggi bahu (130–150 cm)',
      visibleParts: 'Pinggul, bahu, siku, hingga pergelangan di atas kepala',
    },
    targetAnglesSummary: 'Lengan atas tegak di atas kepala, tekuk siku ≤ 75°, luruskan penuh ≥ 160°.',
    education: {
      overview:
        'Latihan isolasi trisep terbaik untuk menargetkan Long Head Triceps karena posisi lengan di atas kepala memberikan peregangan anatomis maksimal.',
      anatomyFocus:
        'Long Head Triceps menempel pada tulang belikat; mengangkat lengan ke atas meregangkan kepala otot ini sepenuhnya sehingga hipertrofi lebih optimal.',
      breathingTip: 'Tarik napas saat menurunkan beban di belakang kepala, embuskan saat meluruskan lengan ke atas.',
      steps: [
        'Berdiri atau duduk tegak, angkat dumbbell lurus di atas kepala.',
        'Kunci lengan atas di samping telinga agar tidak bergerak maju-mundur.',
        'Tekuk siku menurunkan beban ke belakang kepala hingga terasa regangan kuat di lengan belakang.',
        'Dorong kembali ke atas hingga siku lurus terkontrol.',
      ],
      commonMistakes: [
        {
          mistake: 'Lengan atas ikut turun ke depan',
          fix: 'Jaga siku tetap mengarah ke langit-langit di samping kepala.',
        },
        {
          mistake: 'Punggung bawah melengkung berlebihan',
          fix: 'Aktifkan otot perut untuk menjaga tulang belakang netral.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2600,
      viewBox: 'side',
      prop: 'dumbbell',
      activeSegments: [
        ['shoulderL', 'elbowL'],
        ['elbowL', 'wristL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Ekstensi Penuh di Atas Kepala',
          contractionLevel: 0.45,
          joints: sidePose({
            head: [0.5, 0.24],
            neck: [0.5, 0.31],
            shoulder: [0.5, 0.36],
            elbow: [0.5, 0.2],
            wrist: [0.5, 0.06],
            hip: [0.51, 0.61],
            knee: [0.51, 0.77],
            ankle: [0.51, 0.92],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~175°' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Stretch di Belakang Kepala (Eccentric)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.5, 0.24],
            neck: [0.5, 0.31],
            shoulder: [0.5, 0.36],
            elbow: [0.5, 0.2],
            wrist: [0.59, 0.31],
            hip: [0.51, 0.61],
            knee: [0.51, 0.77],
            ankle: [0.51, 0.92],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'elbowL', c: 'wristL', label: 'Siku ~60°' }],
        },
        {
          t: 1,
          phaseLabel: 'Dorong Lurus ke Atas (Concentric)',
          contractionLevel: 0.85,
          joints: sidePose({
            head: [0.5, 0.24],
            neck: [0.5, 0.31],
            shoulder: [0.5, 0.36],
            elbow: [0.5, 0.2],
            wrist: [0.5, 0.06],
            hip: [0.51, 0.61],
            knee: [0.51, 0.77],
            ankle: [0.51, 0.92],
          }),
        },
      ],
    },
  },

  // =========================================================================
  // 5. LEGS (KAKI)
  // =========================================================================
  {
    id: 'squat',
    name: 'Bodyweight / Barbell Squat',
    muscleGroupId: 'legs',
    primaryMuscles: ['Quadriceps', 'Gluteus Maximus'],
    secondaryMuscles: ['Hamstrings', 'Adductors', 'Core & Erector Spinae'],
    difficulty: 'Beginner',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping agar kedalaman pinggul terhadap lutut dan kemiringan torso terlihat penuh.',
    cameraGuidance: {
      distance: '2.2–2.8 meter di samping tubuh',
      height: 'Setinggi pinggul (80–100 cm)',
      visibleParts: 'Bahu, pinggul, lutut, hingga pergelangan kaki',
    },
    targetAnglesSummary: 'Sudut lutut ≤ 95° di bawah (paha sejajar lantai), torso tegak (< 45° lean), tumit menapak.',
    demo3d: {
      model: '/models/character.vrm',
      clip: '/models/squat.vrma',
      loop: true,
      cameraPreset: 'side',
      highlightMeshHints: ['quad', 'glute', 'thigh', 'leg'],
      targetAngleArcs: [
        {
          a: 'leftUpperLeg',
          b: 'leftLowerLeg',
          c: 'leftFoot',
          label: 'Lutut ≤ 95°',
        },
        {
          a: 'chest',
          b: 'hips',
          c: 'leftUpperLeg',
          label: 'Pinggul',
        },
      ],
    },
    education: {
      overview:
        'Gerakan compound paling fundamental untuk melatih kekuatan seluruh tubuh bagian bawah, mobilitas pinggul, dan stabilitas core.',
      anatomyFocus:
        'Quadriceps mengontrol fleksi & ekstensi lutut, sementara Gluteus Maximus menghasilkan tenaga besar saat mendorong pinggul naik dari posisi bawah.',
      breathingTip: 'Tarik napas dalam dan kencangkan perut (brace) sebelum turun, embuskan saat melewati titik terberat naik.',
      steps: [
        'Berdiri selebar bahu, ujung kaki sedikit membuka keluar (~15°–30°).',
        'Dorong pinggul ke belakang sambil menekuk lutut seolah hendak duduk di kursi.',
        'Turun hingga paha minimal sejajar lantai (sudut lutut ≤ 95°) dengan dada tetap terbuka.',
        'Dorong melalui tengah telapak kaki & tumit hingga berdiri tegak penuh.',
      ],
      commonMistakes: [
        {
          mistake: 'Squat terlalu dangkal (setengah jalan)',
          fix: 'Turunkan pinggul hingga sejajar atau sedikit di bawah lutut.',
        },
        {
          mistake: 'Torso terlalu membungkuk ke depan (> 45°)',
          fix: 'Jaga dada tetap terbuka, pandangan ke depan, dan aktifkan punggung atas.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 3000,
      viewBox: 'side',
      prop: 'floor',
      activeSegments: [
        ['hipL', 'kneeL'],
        ['kneeL', 'ankleL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Berdiri Tegak (Posisi Awal)',
          contractionLevel: 0.25,
          joints: sidePose({
            head: [0.5, 0.14],
            neck: [0.5, 0.22],
            shoulder: [0.5, 0.27],
            elbow: [0.43, 0.36],
            wrist: [0.35, 0.34],
            hip: [0.51, 0.53],
            knee: [0.5, 0.72],
            ankle: [0.51, 0.9],
          }),
          highlightAngles: [
            { a: 'hipL', b: 'kneeL', c: 'ankleL', label: 'Lutut' },
          ],
        },
        {
          t: 0.5,
          phaseLabel: 'Posisi Bawah (Parallel Depth)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.43, 0.34],
            neck: [0.46, 0.41],
            shoulder: [0.48, 0.45],
            elbow: [0.36, 0.45],
            wrist: [0.26, 0.44],
            hip: [0.6, 0.67],
            knee: [0.42, 0.68],
            ankle: [0.51, 0.9],
          }),
          highlightAngles: [
            { a: 'hipL', b: 'kneeL', c: 'ankleL', label: 'Lutut ~82°' },
            { a: 'shoulderL', b: 'hipL', c: 'kneeL', label: 'Pinggul' },
          ],
        },
        {
          t: 1,
          phaseLabel: 'Dorong Naik ke Atas (Concentric)',
          contractionLevel: 0.6,
          joints: sidePose({
            head: [0.5, 0.14],
            neck: [0.5, 0.22],
            shoulder: [0.5, 0.27],
            elbow: [0.43, 0.36],
            wrist: [0.35, 0.34],
            hip: [0.51, 0.53],
            knee: [0.5, 0.72],
            ankle: [0.51, 0.9],
          }),
        },
      ],
    },
  },
  {
    id: 'romanian-deadlift',
    name: 'Romanian Deadlift (RDL)',
    muscleGroupId: 'legs',
    primaryMuscles: ['Hamstrings', 'Gluteus Maximus'],
    secondaryMuscles: ['Erector Spinae', 'Lats', 'Forearms'],
    difficulty: 'Intermediate',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping agar pola hip hinge, sudut lutut stabil, dan kelurusan punggung terdeteksi.',
    cameraGuidance: {
      distance: '2.2–2.8 meter di samping tubuh',
      height: 'Setinggi pinggul (80–100 cm)',
      visibleParts: 'Bahu, pinggul, lutut, hingga pergelangan kaki',
    },
    targetAnglesSummary: 'Hip hinge hingga sudut pinggul 80°–105°, lutut sedikit menekuk stabil (150°–172°).',
    education: {
      overview:
        'Latihan hip-hinge terbaik untuk membangun paha belakang (Hamstrings) dan bokong (Glutes) yang kuat sekaligus mencegah cedera hamstring.',
      anatomyFocus:
        'Berbeda dengan squat yang menekuk lutut dalam, RDL menjaga lutut hanya sedikit menekuk sehingga seluruh regangan terkonsentrasi di sepanjang Hamstrings dan Glutes.',
      breathingTip: 'Tarik napas dan kunci core sebelum mendorong pinggul ke belakang, embuskan saat berdiri tegak.',
      steps: [
        'Berdiri selebar pinggul, pegang beban rapat di depan paha.',
        'Tekuk lutut sedikit (~15°) dan kunci sudut lutut tersebut.',
        'Dorong pinggul lurus ke belakang sambil menurunkan beban menyusuri tulang kering hingga torso hampir sejajar lantai.',
        'Kencangkan glutes dan dorong pinggul ke depan untuk kembali berdiri tegak.',
      ],
      commonMistakes: [
        {
          mistake: 'Menekuk lutut terlalu dalam hingga menjadi squat',
          fix: 'Jaga sudut lutut tetap di rentang 150°–170° dan fokus dorong bokong ke belakang.',
        },
        {
          mistake: 'Beban menjauh dari kaki sehingga punggung bawah melengkung',
          fix: 'Aktifkan lats agar beban selalu menempel dekat paha & tulang kering.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 3100,
      viewBox: 'side',
      prop: 'barbell',
      activeSegments: [
        ['hipL', 'kneeL'],
        ['shoulderL', 'hipL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Berdiri Tegak (Lockout Glutes)',
          contractionLevel: 0.35,
          joints: sidePose({
            head: [0.5, 0.14],
            neck: [0.5, 0.22],
            shoulder: [0.5, 0.27],
            elbow: [0.49, 0.42],
            wrist: [0.48, 0.56],
            hip: [0.51, 0.53],
            knee: [0.5, 0.72],
            ankle: [0.51, 0.9],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'hipL', c: 'kneeL', label: 'Pinggul' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Hip Hinge Penuh (Stretch Hamstrings)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.27, 0.43],
            neck: [0.34, 0.45],
            shoulder: [0.39, 0.47],
            elbow: [0.39, 0.62],
            wrist: [0.4, 0.75],
            hip: [0.63, 0.53],
            knee: [0.54, 0.72],
            ankle: [0.52, 0.9],
          }),
          highlightAngles: [
            { a: 'shoulderL', b: 'hipL', c: 'kneeL', label: 'Hinge ~95°' },
            { a: 'hipL', b: 'kneeL', c: 'ankleL', label: 'Lutut ~160°' },
          ],
        },
        {
          t: 1,
          phaseLabel: 'Dorong Pinggul ke Depan (Concentric)',
          contractionLevel: 0.7,
          joints: sidePose({
            head: [0.5, 0.14],
            neck: [0.5, 0.22],
            shoulder: [0.5, 0.27],
            elbow: [0.49, 0.42],
            wrist: [0.48, 0.56],
            hip: [0.51, 0.53],
            knee: [0.5, 0.72],
            ankle: [0.51, 0.9],
          }),
        },
      ],
    },
  },
  {
    id: 'forward-lunge',
    name: 'Forward Lunge',
    muscleGroupId: 'legs',
    primaryMuscles: ['Quadriceps', 'Gluteus Maximus'],
    secondaryMuscles: ['Gluteus Medius (Stabilizer)', 'Hamstrings', 'Calves'],
    difficulty: 'Beginner',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping agar sudut 90° pada kedua lutut dan ketegakan torso terlihat jelas.',
    cameraGuidance: {
      distance: '2.5–3 meter di samping tubuh',
      height: 'Setinggi pinggul (80–100 cm)',
      visibleParts: 'Bahu, pinggul, kedua lutut, hingga pergelangan kaki',
    },
    targetAnglesSummary: 'Lutut depan turun hingga ~90°, torso tetap tegak vertikal.',
    education: {
      overview:
        'Latihan unilateral (satu kaki dominan) yang sangat efektif memperbaiki ketidakseimbangan kekuatan kaki kiri-kanan serta meningkatkan keseimbangan.',
      anatomyFocus:
        'Menuntut kerja keras Quadriceps dan Glutes pada kaki depan untuk menahan beban turun dan mendorong balik, sambil melatih stabilisator panggul (Gluteus Medius).',
      breathingTip: 'Tarik napas saat melangkah dan menurunkan pinggul, embuskan saat mendorong kembali berdiri.',
      steps: [
        'Berdiri tegak dengan tangan di pinggang atau memegang dumbbell di samping.',
        'Langkahkan satu kaki ke depan cukup jauh, lalu turunkan pinggul lurus ke bawah.',
        'Berhenti saat kedua lutut membentuk sudut ~90° dan lutut belakang hampir menyentuh lantai.',
        'Dorong kuat melalui tumit kaki depan untuk kembali ke posisi berdiri.',
      ],
      commonMistakes: [
        {
          mistake: 'Langkah terlalu pendek sehingga tumit depan terangkat',
          fix: 'Perlebar langkah agar tulang kering kaki depan hampir vertikal.',
        },
        {
          mistake: 'Torso terlalu jatuh ke depan menumpu paha',
          fix: 'Jaga dada tegak dan pandangan lurus ke depan.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 3000,
      viewBox: 'side',
      prop: 'floor',
      activeSegments: [
        ['hipL', 'kneeL'],
        ['kneeL', 'ankleL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Berdiri Awal',
          contractionLevel: 0.2,
          joints: sidePose({
            head: [0.5, 0.14],
            neck: [0.5, 0.22],
            shoulder: [0.5, 0.27],
            elbow: [0.52, 0.42],
            wrist: [0.51, 0.54],
            hip: [0.51, 0.53],
            knee: [0.5, 0.72],
            ankle: [0.51, 0.9],
          }),
        },
        {
          t: 0.5,
          phaseLabel: 'Posisi Bawah Lunge (90°/90°)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.47, 0.28],
            neck: [0.47, 0.36],
            shoulder: [0.47, 0.41],
            elbow: [0.49, 0.55],
            wrist: [0.48, 0.65],
            hip: [0.48, 0.66],
            knee: [0.31, 0.67],
            ankle: [0.31, 0.9],
            backKnee: [0.55, 0.85],
            backAnkle: [0.73, 0.88],
          }),
          highlightAngles: [{ a: 'hipL', b: 'kneeL', c: 'ankleL', label: 'Lutut ~90°' }],
        },
        {
          t: 1,
          phaseLabel: 'Dorong Kembali Berdiri',
          contractionLevel: 0.5,
          joints: sidePose({
            head: [0.5, 0.14],
            neck: [0.5, 0.22],
            shoulder: [0.5, 0.27],
            elbow: [0.52, 0.42],
            wrist: [0.51, 0.54],
            hip: [0.51, 0.53],
            knee: [0.5, 0.72],
            ankle: [0.51, 0.9],
          }),
        },
      ],
    },
  },

  // =========================================================================
  // 6. CORE (PERUT & STABILIZER)
  // =========================================================================
  {
    id: 'forearm-plank',
    name: 'Forearm Plank',
    muscleGroupId: 'core',
    primaryMuscles: ['Transverse Abdominis', 'Rectus Abdominis'],
    secondaryMuscles: ['Obliques', 'Glutes', 'Serratus Anterior'],
    difficulty: 'Beginner',
    cameraView: 'side',
    cameraSetupTip: 'Letakkan kamera di samping matras agar garis lurus bahu, pinggul, dan pergelangan kaki terukur akurat.',
    cameraGuidance: {
      distance: '2–2.5 meter di samping matras',
      height: 'Rendah (20–35 cm dari lantai)',
      visibleParts: 'Bahu, siku, pinggul, lutut, hingga pergelangan kaki',
    },
    isIsometric: true,
    targetAnglesSummary: 'Tahan garis bahu–pinggul–pergelangan kaki lurus (165°–185°), siku tepat di bawah bahu.',
    education: {
      overview:
        'Latihan isometrik anti-ekstensi terbaik untuk membangun kekuatan dinding perut dalam dan melindungi tulang belakang bagian bawah.',
      anatomyFocus:
        'Transverse Abdominis dan Rectus Abdominis berkontraksi isometrik mencegah gravitasi menarik pinggul ke bawah.',
      breathingTip: 'Bernapas tenang dan teratur (jangan menahan napas) sambil menjaga perut tetap kencang.',
      steps: [
        'Tumpukan lengan bawah di lantai dengan siku tepat berada di bawah bahu.',
        'Luruskan kaki ke belakang bertumpu pada ujung jari kaki.',
        'Kencangkan otot perut dan bokong sehingga tubuh membentuk satu garis lurus.',
        'Pertahankan posisi selama mungkin tanpa membiarkan pinggul turun atau terlalu tinggi.',
      ],
      commonMistakes: [
        {
          mistake: 'Pinggul turun (sagging) memberi tekanan pada pinggang bawah',
          fix: 'Kencangkan glutes dan tarik pusar ke arah tulang belakang.',
        },
        {
          mistake: 'Pinggul terlalu tinggi seperti segitiga',
          fix: 'Turunkan panggul hingga segaris dengan bahu dan tumit.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 3200,
      viewBox: 'side',
      prop: 'floor',
      activeSegments: [
        ['shoulderL', 'hipL'],
        ['hipL', 'kneeL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Tahan Isometrik (Garis Tubuh Lurus)',
          contractionLevel: 0.8,
          joints: sidePose({
            head: [0.21, 0.62],
            neck: [0.28, 0.65],
            shoulder: [0.33, 0.66],
            elbow: [0.33, 0.82],
            wrist: [0.21, 0.83],
            hip: [0.57, 0.71],
            knee: [0.73, 0.77],
            ankle: [0.87, 0.83],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'hipL', c: 'ankleL', label: 'Garis ~176°' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Aktifkan Core & Glutes (Stabil)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.21, 0.61],
            neck: [0.28, 0.64],
            shoulder: [0.33, 0.65],
            elbow: [0.33, 0.82],
            wrist: [0.21, 0.83],
            hip: [0.57, 0.7],
            knee: [0.73, 0.76],
            ankle: [0.87, 0.83],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'hipL', c: 'ankleL', label: 'Garis ~178°' }],
        },
        {
          t: 1,
          phaseLabel: 'Pertahankan Pernapasan Stabil',
          contractionLevel: 0.8,
          joints: sidePose({
            head: [0.21, 0.62],
            neck: [0.28, 0.65],
            shoulder: [0.33, 0.66],
            elbow: [0.33, 0.82],
            wrist: [0.21, 0.83],
            hip: [0.57, 0.71],
            knee: [0.73, 0.77],
            ankle: [0.87, 0.83],
          }),
        },
      ],
    },
  },
  {
    id: 'lying-leg-raise',
    name: 'Lying Leg Raise',
    muscleGroupId: 'core',
    primaryMuscles: ['Rectus Abdominis (Lower Focus)', 'Hip Flexors'],
    secondaryMuscles: ['Transverse Abdominis', 'Obliques'],
    difficulty: 'Intermediate',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping matras agar sudut angkatan kaki (0°–90°) terlihat penuh.',
    cameraGuidance: {
      distance: '2–2.5 meter di samping matras',
      height: 'Rendah (30–50 cm dari lantai)',
      visibleParts: 'Bahu, pinggul, lutut, hingga pergelangan kaki',
    },
    targetAnglesSummary: 'Angkat kaki lurus hingga sudut pinggul ≤ 105°, turunkan terkontrol tanpa membanting.',
    education: {
      overview:
        'Latihan dinamis yang menargetkan bagian bawah dinding perut (lower abs) sekaligus melatih kontrol panggul.',
      anatomyFocus:
        'Rectus Abdominis bekerja menahan rotasi panggul agar punggung bawah tetap menempel matras saat beban kaki bergerak naik-turun.',
      breathingTip: 'Embuskan napas saat mengangkat kaki ke atas, tarik napas pelan saat menurunkan kaki.',
      steps: [
        'Berbaring telentang dengan tangan di samping badan atau sedikit di bawah pinggul.',
        'Tempelkan punggung bawah rapat ke matras (posterior pelvic tilt).',
        'Angkat kedua kaki lurus ke atas hingga membentuk sudut ~90° dengan lantai.',
        'Turunkan perlahan mendekati lantai tanpa membiarkan punggung bawah terangkat.',
      ],
      commonMistakes: [
        {
          mistake: 'Punggung bawah melengkung terangkat saat kaki turun',
          fix: 'Tekan punggung bawah ke matras; jika mulai terangkat, cukup turunkan kaki sampai sudut 30°.',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2900,
      viewBox: 'side',
      prop: 'floor',
      activeSegments: [
        ['shoulderL', 'hipL'],
        ['hipL', 'kneeL'],
      ],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Kaki Rendah Terkontrol',
          contractionLevel: 0.4,
          joints: sidePose({
            head: [0.18, 0.8],
            neck: [0.25, 0.82],
            shoulder: [0.31, 0.82],
            elbow: [0.41, 0.84],
            wrist: [0.51, 0.84],
            hip: [0.54, 0.82],
            knee: [0.71, 0.79],
            ankle: [0.87, 0.76],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'hipL', c: 'ankleL', label: 'Pinggul' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Angkat Kaki Lurus 90° (Concentric)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.18, 0.8],
            neck: [0.25, 0.82],
            shoulder: [0.31, 0.82],
            elbow: [0.41, 0.84],
            wrist: [0.51, 0.84],
            hip: [0.54, 0.82],
            knee: [0.55, 0.62],
            ankle: [0.56, 0.43],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'hipL', c: 'ankleL', label: 'Pinggul ~92°' }],
        },
        {
          t: 1,
          phaseLabel: 'Turun Pelan (Eccentric)',
          contractionLevel: 0.5,
          joints: sidePose({
            head: [0.18, 0.8],
            neck: [0.25, 0.82],
            shoulder: [0.31, 0.82],
            elbow: [0.41, 0.84],
            wrist: [0.51, 0.84],
            hip: [0.54, 0.82],
            knee: [0.71, 0.79],
            ankle: [0.87, 0.76],
          }),
        },
      ],
    },
  },
  {
    id: 'crunch',
    name: 'Abdominal Crunch',
    muscleGroupId: 'core',
    primaryMuscles: ['Rectus Abdominis (Upper Focus)'],
    secondaryMuscles: ['External Obliques'],
    difficulty: 'Beginner',
    cameraView: 'side',
    cameraSetupTip: 'Posisikan kamera dari samping matras agar elevasi bahu dan sudut torso-panggul terukur.',
    cameraGuidance: {
      distance: '1.8–2.2 meter di samping matras',
      height: 'Rendah (30–50 cm dari lantai)',
      visibleParts: 'Bahu, pinggul, dan lutut yang ditekuk',
    },
    targetAnglesSummary: 'Angkat bahu & tulang belikat dari lantai (fleksi perut terkontrol), hindari menarik leher.',
    education: {
      overview:
        'Latihan isolasi klasik untuk mengontraksikan Rectus Abdominis secara langsung melalui fleksi tulang belakang bagian atas.',
      anatomyFocus:
        'Rectus Abdominis mendekatkan tulang rusuk ke arah panggul; cukup mengangkat bahu 20–30 cm dari matras untuk kontraksi maksimal.',
      breathingTip: 'Embuskan seluruh udara saat mengangkat bahu agar kontraksi perut makin dalam.',
      steps: [
        'Berbaring telentang dengan lutut ditekuk dan telapak kaki menapak lantai.',
        'Silangkan tangan di dada atau letakkan ujung jari ringan di pelipis (jangan menarik kepala).',
        'Gulung bahu dan punggung atas naik mendekati lutut menggunakan kontraksi perut.',
        'Tahan 1 detik di puncak lalu turunkan perlahan.',
      ],
      commonMistakes: [
        {
          mistake: 'Menarik leher ke depan dengan kedua tangan',
          fix: 'Jaga dagu sedikit terpisah dari dada (seperti menahan buah apel di bawah dagu).',
        },
      ],
    },
    proceduralAnimation: {
      durationMs: 2400,
      viewBox: 'side',
      prop: 'floor',
      activeSegments: [['shoulderL', 'hipL']],
      keyframes: [
        {
          t: 0,
          phaseLabel: 'Berbaring Awal',
          contractionLevel: 0.2,
          joints: sidePose({
            head: [0.2, 0.8],
            neck: [0.27, 0.82],
            shoulder: [0.33, 0.82],
            elbow: [0.3, 0.72],
            wrist: [0.25, 0.77],
            hip: [0.56, 0.82],
            knee: [0.7, 0.64],
            ankle: [0.83, 0.83],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'hipL', c: 'kneeL', label: 'Torso' }],
        },
        {
          t: 0.5,
          phaseLabel: 'Kontraksi Perut (Angkat Bahu)',
          contractionLevel: 1,
          joints: sidePose({
            head: [0.33, 0.58],
            neck: [0.37, 0.64],
            shoulder: [0.41, 0.67],
            elbow: [0.45, 0.59],
            wrist: [0.37, 0.57],
            hip: [0.56, 0.82],
            knee: [0.7, 0.64],
            ankle: [0.83, 0.83],
          }),
          highlightAngles: [{ a: 'shoulderL', b: 'hipL', c: 'kneeL', label: 'Fleksi ~85°' }],
        },
        {
          t: 1,
          phaseLabel: 'Turun Terkontrol',
          contractionLevel: 0.2,
          joints: sidePose({
            head: [0.2, 0.8],
            neck: [0.27, 0.82],
            shoulder: [0.33, 0.82],
            elbow: [0.3, 0.72],
            wrist: [0.25, 0.77],
            hip: [0.56, 0.82],
            knee: [0.7, 0.64],
            ankle: [0.83, 0.83],
          }),
        },
      ],
    },
  },
];

export const EXERCISE_MAP: Record<string, ExerciseDefinition> = EXERCISES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, ExerciseDefinition>
);

export function getExercisesByMuscle(muscleId: MuscleGroupId): ExerciseDefinition[] {
  return EXERCISES.filter((ex) => ex.muscleGroupId === muscleId);
}

export function formatCameraViewLabel(view: CameraView): string {
  if (view === 'side') return 'Samping';
  if (view === 'front') return 'Depan';
  return 'Depan / Samping';
}
