import { MuscleGroup, MuscleGroupId } from '@/types/exercise';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  {
    id: 'chest',
    name: 'Chest',
    indonesianName: 'Dada',
    scientificName: 'Pectoralis Major & Minor',
    color: 'emerald',
    accentHex: '#10b981',
    summary:
      'Otot pendorong utama tubuh bagian atas yang berperan pada gerakan horizontal pushing dan aduksi lengan.',
    anatomyDetails:
      'Terdiri dari Pectoralis Major (serat klavikular/atas, sternokostal/tengah, dan abdominal/bawah) serta Pectoralis Minor di lapisan dalam yang menstabilkan skapula.',
    biomechanicalFunction:
      'Menarik lengan melintasi dada (horizontal adduction), fleksi bahu, dan rotasi internal humerus.',
    injuryPreventionTips: [
      'Jaga sudut siku sekitar 45°–60° dari badan (jangan melebar 90° penuh) untuk melindungi sendi bahu depan.',
      'Tarik tulang belikat (retraction) dan turunkan bahu sebelum memulai dorongan.',
      'Kontrol fase turun (eccentric) selama 2–3 detik agar tendon dada tidak mengalami beban kejut.',
    ],
    subMuscles: [
      { name: 'Clavicular Head (Upper Chest)', role: 'Dominan saat sudut dorongan miring ke atas (incline).' },
      { name: 'Sternocostal Head (Mid Chest)', role: 'Pendorong utama pada gerakan datar seperti Push-Up & Bench Press.' },
      { name: 'Pectoralis Minor', role: 'Menstabilkan tulang belikat (scapula) selama fase dorong.' },
    ],
    bodyView: 'front',
  },
  {
    id: 'back',
    name: 'Back',
    indonesianName: 'Punggung',
    scientificName: 'Latissimus Dorsi, Trapezius & Rhomboids',
    color: 'sky',
    accentHex: '#0ea5e9',
    summary:
      'Otot penarik utama yang menjaga postur tegak, stabilitas tulang belakang, dan kekuatan tarikan vertikal maupun horizontal.',
    anatomyDetails:
      'Mencakup Latissimus Dorsi (sayap punggung), Trapezius (atas, tengah, bawah), Rhomboids di antara tulang belikat, dan Erector Spinae di sepanjang tulang belakang.',
    biomechanicalFunction:
      'Ekstensi bahu, aduksi bahu, retraksi skapula, dan menjaga tulang belakang tetap netral di bawah beban.',
    injuryPreventionTips: [
      'Hindari punggung bawah membulat (lumbar flexion) saat menarik beban seperti Bent-Over Row.',
      'Awali setiap tarikan dengan menggerakkan siku dan merapatkan tulang belikat, bukan menarik dengan pergelangan.',
      'Aktifkan core (bracing) untuk melindungi diskus tulang belakang.',
    ],
    subMuscles: [
      { name: 'Latissimus Dorsi', role: 'Memberikan lebar punggung dan menarik lengan ke bawah/belakang.' },
      { name: 'Rhomboids & Mid Traps', role: 'Menarik tulang belikat saling mendekat untuk postur sehat.' },
      { name: 'Erector Spinae', role: 'Menjaga stabilitas dan ketegakan tulang belakang.' },
    ],
    bodyView: 'back',
  },
  {
    id: 'shoulders',
    name: 'Shoulders',
    indonesianName: 'Bahu',
    scientificName: 'Deltoideus (Anterior, Lateral, Posterior)',
    color: 'amber',
    accentHex: '#f59e0b',
    summary:
      'Sendi paling fleksibel di tubuh manusia yang menggerakkan lengan ke segala arah dan menopang dorongan vertikal.',
    anatomyDetails:
      'Otot Deltoid terbagi menjadi 3 kepala: Anterior (depan), Lateral (samping), dan Posterior (belakang), didukung oleh 4 otot Rotator Cuff sebagai stabilisator sendi.',
    biomechanicalFunction:
      'Abduksi lengan (Lateral), fleksi bahu (Anterior), dan ekstensi horizontal/rotasi eksternal (Posterior).',
    injuryPreventionTips: [
      'Hindari mengangkat bahu ke arah telinga (shrugging) saat Lateral Raise agar beban tidak pindah ke Upper Traps.',
      'Gunakan sudut bidang skapula (~30° ke depan) agar sendi bahu bergerak alami tanpa jepitan (impingement).',
      'Jaga core tetap kencang saat Overhead Press agar punggung bawah tidak melengkung berlebihan.',
    ],
    subMuscles: [
      { name: 'Anterior Deltoid', role: 'Aktif pada dorongan ke atas (OHP) dan Front Raise.' },
      { name: 'Lateral Deltoid', role: 'Membentuk lebar bahu dan mengangkat lengan ke samping.' },
      { name: 'Posterior Deltoid', role: 'Menyeimbangkan postur bahu dan aktif saat Face Pull.' },
    ],
    bodyView: 'both',
  },
  {
    id: 'arms',
    name: 'Arms',
    indonesianName: 'Lengan (Biceps & Triceps)',
    scientificName: 'Biceps Brachii, Brachialis & Triceps Brachii',
    color: 'violet',
    accentHex: '#8b5cf6',
    summary:
      'Kelompok otot fleksor dan ekstensor siku yang esensial untuk semua gerakan menarik, mendorong, dan menggenggam.',
    anatomyDetails:
      'Bagian depan terdiri dari Biceps Brachii (long & short head) dan Brachialis; bagian belakang adalah Triceps Brachii (long, lateral, medial head) yang menyumbang ~2/3 massa lengan.',
    biomechanicalFunction:
      'Biceps menekuk siku dan memutar telapak ke atas (supinasi); Triceps meluruskan siku dan membantu ekstensi bahu.',
    injuryPreventionTips: [
      'Kunci posisi siku di samping rusuk atau di atas kepala — hindari mengayunkan punggung (momentum cheating).',
      'Gunakan rentang gerak penuh (full stretch di bawah dan kontraksi penuh di puncak).',
      'Jaga pergelangan tangan tetap netral agar tendon lengan bawah tidak tegang.',
    ],
    subMuscles: [
      { name: 'Biceps Brachii', role: 'Fleksi siku dan supinasi lengan bawah (Bicep Curl).' },
      { name: 'Brachialis & Brachioradialis', role: 'Fleksor siku kuat saat posisi genggaman netral (Hammer Curl).' },
      { name: 'Triceps Brachii', role: 'Ekstensi siku penuh (Overhead Extension & Pushdown).' },
    ],
    bodyView: 'both',
  },
  {
    id: 'legs',
    name: 'Legs',
    indonesianName: 'Kaki (Quads, Hamstrings & Glutes)',
    scientificName: 'Quadriceps Femoris, Hamstrings & Gluteus Maximus',
    color: 'rose',
    accentHex: '#f43f5e',
    summary:
      'Pondasi kekuatan tubuh terbesar yang menopang lokomosi, lompatan, stabilitas lutut, dan daya dorong pinggul.',
    anatomyDetails:
      'Quadriceps (4 otot paha depan), Hamstrings (3 otot paha belakang), Gluteus Maximus/Medius (bokong), serta Gastrocnemius & Soleus (betis).',
    biomechanicalFunction:
      'Ekstensi lutut (Quads), ekstensi pinggul & fleksi lutut (Hamstrings & Glutes), serta stabilisasi panggul.',
    injuryPreventionTips: [
      'Pastikan lutut mengikuti arah jari kaki (hindari knee valgus / lutut menekuk ke dalam).',
      'Jaga tumit tetap menapak penuh di lantai saat Squat dan Lunge.',
      'Pada Romanian Deadlift, fokus dorong pinggul ke belakang (hip hinge) dengan punggung tetap rata.',
    ],
    subMuscles: [
      { name: 'Quadriceps', role: 'Meluruskan lutut dan dominan saat Squat & Lunge.' },
      { name: 'Hamstrings', role: 'Paha belakang yang bekerja kuat pada gerakan Hip Hinge (RDL).' },
      { name: 'Gluteus Maximus', role: 'Penggerak ekstensi pinggul terkuat di tubuh.' },
    ],
    bodyView: 'both',
  },
  {
    id: 'core',
    name: 'Core',
    indonesianName: 'Perut & Stabilizer',
    scientificName: 'Rectus Abdominis, Transverse Abdominis & Obliques',
    color: 'cyan',
    accentHex: '#06b6d4',
    summary:
      'Pusat transmisi tenaga antara tubuh atas dan bawah serta pelindung utama tulang belakang dari gaya tekuk/puntir.',
    anatomyDetails:
      'Meliputi Rectus Abdominis (six-pack), Transverse Abdominis (sabuk dalam penstabil tekanan intra-abdominal), Internal/External Obliques, dan otot dasar panggul.',
    biomechanicalFunction:
      'Anti-ekstensi (Plank), fleksi tulang belakang terkontrol (Crunch), dan stabilisasi panggul (Leg Raise).',
    injuryPreventionTips: [
      'Saat Plank, kencangkan bokong dan tarik pusar ke arah tulang belakang agar pinggul tidak turun (sagging).',
      'Hindari menarik leher dengan tangan saat Crunch; angkat tulang belikat menggunakan kontraksi perut.',
      'Saat Leg Raise, tempelkan punggung bawah ke matras agar beban tidak pindah ke pinggang.',
    ],
    subMuscles: [
      { name: 'Rectus Abdominis', role: 'Fleksi torso dan stabilisasi dinding perut depan.' },
      { name: 'Transverse Abdominis', role: 'Sabuk pengaman alami tulang belakang saat menahan beban.' },
      { name: 'Obliques', role: 'Rotasi dan anti-rotasi tubuh bagian tengah.' },
    ],
    bodyView: 'front',
  },
];

export const MUSCLE_GROUP_MAP: Record<MuscleGroupId, MuscleGroup> = MUSCLE_GROUPS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MuscleGroupId, MuscleGroup>
);
