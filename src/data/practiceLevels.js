import {
  EXTENDED_PRACTICE_STAGES,
  EXTENDED_PRACTICE_LEVELS,
} from './practiceLevelsExtended.js';

export const PRACTICE_STAGES = [
  {
    id: 'stage-1',
    badge: 'STAGE 1 · KAMPUNG PAGI',
    title: 'Kampung Pagi',
    subtitle: 'Langkah awal, mimpi besar',
    tierLabel: 'FOUNDATION',
    levelRange: [1, 5],
  },
  {
    id: 'stage-2',
    badge: 'STAGE 2 · KOTA BARU',
    title: 'Kota Baru',
    subtitle: 'Mulai pede ngobrol di dunia nyata',
    tierLabel: 'EXPLORER',
    levelRange: [6, 10],
  },
  ...EXTENDED_PRACTICE_STAGES,
];

const CORE_PRACTICE_LEVELS = [
  {
    id: 1,
    stageId: 'stage-1',
    stageBadge: 'STAGE 1 · KAMPUNG PAGI',
    stageSubtitle: 'Langkah awal, mimpi besar',
    levelLabel: 'LEVEL 1 · FOUNDATION',
    topic: 'Morning Coffee',
    emoji: '☕',
    factCheck: 'Daily Habit Journal · 2025',
    passage:
      'Every weekday, Dani brews a cup of warm black coffee before checking his messages. The rich aroma wakes up his senses and helps him feel ready for the day. Keeping a calm morning routine gives him a steady boost of energy.',
    keyWords: [
      {
        word: 'aroma',
        phonetic: 'uh-ROH-muh',
        meaning: 'aroma / bau harum',
        example: 'The fresh coffee aroma fills the whole kitchen.',
      },
      {
        word: 'routine',
        phonetic: 'roo-TEEN',
        meaning: 'rutinitas harian',
        example: 'A simple morning routine helps me stay calm.',
      },
      {
        word: 'boost',
        phonetic: 'boost',
        meaning: 'dorongan / tambahan semangat',
        example: 'Ten minutes of sunlight gives me an instant energy boost.',
      },
    ],
    idiom: {
      phrase: 'rise and shine',
      meaning: 'bangun pagi dengan penuh semangat',
      example: 'Rise and shine! We have an early train to catch today.',
    },
    linkingWord: {
      word: 'before',
      functionLabel: 'urutan waktu (sebelum)',
      example: 'I stretch for five minutes before making breakfast.',
    },
    questions: [
      {
        id: 'l1-q1',
        skill: 'READING',
        prompt: 'What does Dani do before checking his messages?',
        options: [
          { key: 'A', text: 'He goes for a long run outside.' },
          { key: 'B', text: 'He brews a cup of warm black coffee.' },
          { key: 'C', text: 'He calls his colleagues at the office.' },
          { key: 'D', text: 'He eats a heavy dinner.' },
        ],
        correctKey: 'B',
        explanation:
          'Di kalimat pertama bacaan tertulis jelas: "Dani brews a cup of warm black coffee before checking his messages."',
      },
      {
        id: 'l1-q2',
        skill: 'VOCABULARY',
        prompt: 'In this topic, the word "aroma" is closest in meaning to:',
        options: [
          { key: 'A', text: 'suara bising' },
          { key: 'B', text: 'cahaya terang' },
          { key: 'C', text: 'aroma atau bau harum' },
          { key: 'D', text: 'rasa pahit' },
        ],
        correctKey: 'C',
        explanation:
          '"Aroma" merujuk pada bau sedap atau wangi yang keluar dari kopi, makanan, atau bunga.',
      },
      {
        id: 'l1-q3',
        skill: 'IDIOM',
        prompt: 'What does "rise and shine" mean when someone says it in the morning?',
        options: [
          { key: 'A', text: 'Bangun dengan penuh semangat' },
          { key: 'B', text: 'Tidur lagi karena masih capek' },
          { key: 'C', text: 'Membersihkan jendela rumah' },
          { key: 'D', text: 'Menunggu matahari terbenam' },
        ],
        correctKey: 'A',
        explanation:
          'Idiom "rise and shine" dipakai buat nyemangatin orang supaya bangun pagi dengan segar dan siap beraktivitas.',
      },
      {
        id: 'l1-q4',
        skill: 'LINKING WORDS',
        prompt: 'Dani drinks his coffee ___ he opens his chat apps.',
        options: [
          { key: 'A', text: 'before' },
          { key: 'B', text: 'although' },
          { key: 'C', text: 'unless' },
          { key: 'D', text: 'however' },
        ],
        correctKey: 'A',
        explanation:
          'Kata "before" menunjukkan urutan kejadian lebih dulu: seduh/minum kopi dulu, baru buka aplikasi chat.',
      },
      {
        id: 'l1-q5',
        skill: 'GRAMMAR',
        prompt: 'Every weekday morning, Dani ___ a cup of coffee at home.',
        options: [
          { key: 'A', text: 'brew' },
          { key: 'B', text: 'brews' },
          { key: 'C', text: 'brewing' },
          { key: 'D', text: 'are brewing' },
        ],
        correctKey: 'B',
        explanation:
          'Karena subjeknya tunggal ("Dani") dan ini kebiasaan rutin ("Every weekday"), kata kerja present simple perlu akhiran -s menjadi "brews".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Share what your ideal morning looks like for 40 seconds and use at least two key words from this topic.',
      targetHint: 'Try to use "rise and shine" and "before" while you speak.',
      targetWords: ['aroma', 'routine', 'boost', 'rise and shine', 'before'],
    },
  },
  {
    id: 2,
    stageId: 'stage-1',
    stageBadge: 'STAGE 1 · KAMPUNG PAGI',
    stageSubtitle: 'Langkah awal, mimpi besar',
    levelLabel: 'LEVEL 2 · FOUNDATION',
    topic: 'Nature',
    emoji: '🐝',
    factCheck: 'Entomology Fact Sheet · 2023',
    passage:
      'Bees live together in a busy colony and visit flowers every morning to drink nectar. While they move from bloom to bloom, yellow pollen sticks to their legs and helps plants make seeds. Farmers depend on this tiny free service.',
    keyWords: [
      {
        word: 'colony',
        phonetic: 'KAH-luh-nee',
        meaning: 'koloni atau kelompok',
        example: 'Thousands of bees work together inside one colony.',
      },
      {
        word: 'nectar',
        phonetic: 'NEK-ter',
        meaning: 'nektar bunga',
        example: 'Bees collect sweet nectar from garden flowers.',
      },
      {
        word: 'pollen',
        phonetic: 'PAH-luhn',
        meaning: 'serbuk sari',
        example: 'Fine pollen grains stick gently to a bee’s legs.',
      },
    ],
    idiom: {
      phrase: 'as busy as a bee',
      meaning: 'sangat sibuk beraktivitas',
      example: 'My mother is as busy as a bee before the family dinner.',
    },
    linkingWord: {
      word: 'while',
      functionLabel: 'dua aksi bersamaan (selagi / sementara)',
      example: 'One queen lays eggs, while worker bees collect nectar.',
    },
    questions: [
      {
        id: 'l2-q1',
        skill: 'READING',
        prompt: 'How do bees help plants make seeds according to the passage?',
        options: [
          { key: 'A', text: 'By watering the leaves every night.' },
          { key: 'B', text: 'By carrying pollen from flower to flower.' },
          { key: 'C', text: 'By eating all the seeds in the soil.' },
          { key: 'D', text: 'By hiding inside tree trunks.' },
        ],
        correctKey: 'B',
        explanation:
          'Saat lebah berpindah antar bunga untuk minum nektar, serbuk sari ("pollen") menempel di kaki mereka dan membantu penyerbukan tanaman.',
      },
      {
        id: 'l2-q2',
        skill: 'VOCABULARY',
        prompt: 'In this topic, the word "pollen" is closest in meaning to:',
        options: [
          { key: 'A', text: 'akar tanaman' },
          { key: 'B', text: 'serbuk sari' },
          { key: 'C', text: 'sarang kayu' },
          { key: 'D', text: 'air hujan' },
        ],
        correctKey: 'B',
        explanation:
          '"Pollen" adalah serbuk sari halus pada bunga yang membantu tanaman berkembang biak.',
      },
      {
        id: 'l2-q3',
        skill: 'IDIOM',
        prompt: 'If someone is "as busy as a bee", what are they doing?',
        options: [
          { key: 'A', text: 'Sleeping all afternoon on the couch' },
          { key: 'B', text: 'Working nonstop with lots of energy' },
          { key: 'C', text: 'Waiting quietly in a library' },
          { key: 'D', text: 'Canceling all their weekend plans' },
        ],
        correctKey: 'B',
        explanation:
          'Idiom "as busy as a bee" menggambarkan seseorang yang super sibuk dan aktif bergerak ke sana kemari.',
      },
      {
        id: 'l2-q4',
        skill: 'LINKING WORDS',
        prompt: 'Which linking word connects two actions happening at the same time?',
        options: [
          { key: 'A', text: 'while' },
          { key: 'B', text: 'instead' },
          { key: 'C', text: 'unless' },
          { key: 'D', text: 'therefore' },
        ],
        correctKey: 'A',
        explanation:
          '"While" dipakai untuk menggabungkan dua hal yang terjadi bersamaan atau membandingkan dua aktivitas.',
      },
      {
        id: 'l2-q5',
        skill: 'GRAMMAR',
        prompt: 'Look! A worker bee ___ collecting nectar on that yellow flower now.',
        options: [
          { key: 'A', text: 'be' },
          { key: 'B', text: 'are' },
          { key: 'C', text: 'is' },
          { key: 'D', text: 'am' },
        ],
        correctKey: 'C',
        explanation:
          'Subjeknya tunggal ("A worker bee"), jadi to-be yang tepat untuk present continuous adalah "is".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Give your own opinion about why bees and nature matter for us. Speak for 40 seconds and use at least two key words from this topic.',
      targetHint: 'Try to use "as busy as a bee" and "while" while you speak.',
      targetWords: ['colony', 'nectar', 'pollen', 'as busy as a bee', 'while'],
    },
  },
  {
    id: 3,
    stageId: 'stage-1',
    stageBadge: 'STAGE 1 · KAMPUNG PAGI',
    stageSubtitle: 'Langkah awal, mimpi besar',
    levelLabel: 'LEVEL 3 · FOUNDATION',
    topic: 'Street Food Market',
    emoji: '🍜',
    factCheck: 'Southeast Asia Culinary Notes · 2024',
    passage:
      'Every Friday evening, the night market gets crowded with hungry office workers and students. Each food vendor cooks fresh, savory snacks right in front of you. Although the line can be long, the taste is always worth the wait.',
    keyWords: [
      {
        word: 'vendor',
        phonetic: 'VEN-der',
        meaning: 'penjual / pedagang kaki lima',
        example: 'That noodle vendor has been famous for ten years.',
      },
      {
        word: 'savory',
        phonetic: 'SAY-vuh-ree',
        meaning: 'gurih (bukan manis)',
        example: 'I usually prefer savory snacks over sweet desserts.',
      },
      {
        word: 'crowded',
        phonetic: 'KROW-did',
        meaning: 'ramai / penuh sesak',
        example: 'The market gets crowded right after sunset.',
      },
    ],
    idiom: {
      phrase: 'mouth-watering',
      meaning: 'bikin ngiler / sangat menggugah selera',
      example: 'The grilled satay smelled so mouth-watering from across the street.',
    },
    linkingWord: {
      word: 'although',
      functionLabel: 'pertentangan ringan (meskipun)',
      example: 'Although the stall looks simple, the broth is unforgettable.',
    },
    questions: [
      {
        id: 'l3-q1',
        skill: 'READING',
        prompt: 'Why do people still wait in line at the night market?',
        options: [
          { key: 'A', text: 'Because the food is free every Friday.' },
          { key: 'B', text: 'Because the taste of the food is worth waiting for.' },
          { key: 'C', text: 'Because there are no chairs anywhere.' },
          { key: 'D', text: 'Because the market only opens at noon.' },
        ],
        correctKey: 'B',
        explanation:
          'Kalimat terakhir menjelaskan: "Although the line can be long, the taste is always worth the wait."',
      },
      {
        id: 'l3-q2',
        skill: 'VOCABULARY',
        prompt: 'What does "savory" describe?',
        options: [
          { key: 'A', text: 'Makanan yang rasanya gurih dan sedap' },
          { key: 'B', text: 'Minuman yang terlalu hambar' },
          { key: 'C', text: 'Meja makan yang berantakan' },
          { key: 'D', text: 'Harga makanan yang mahal' },
        ],
        correctKey: 'A',
        explanation:
          '"Savory" dipakai buat makanan yang gurih/asin berbumbu—kebalikan dari "sweet" (manis).',
      },
      {
        id: 'l3-q3',
        skill: 'IDIOM',
        prompt: 'When a dish looks "mouth-watering", how does it affect you?',
        options: [
          { key: 'A', text: 'It makes you lose your appetite.' },
          { key: 'B', text: 'It looks or smells delicious and makes you want to eat it.' },
          { key: 'C', text: 'It means the dish is too spicy to touch.' },
          { key: 'D', text: 'It means the soup has too much water.' },
        ],
        correctKey: 'B',
        explanation:
          '"Mouth-watering" secara harfiah berarti "bikin air liur menetes", alias bikin ngiler karena kelihatan enak banget!',
      },
      {
        id: 'l3-q4',
        skill: 'LINKING WORDS',
        prompt: '___ the street was noisy, we enjoyed our warm bowl of noodles.',
        options: [
          { key: 'A', text: 'Although' },
          { key: 'B', text: 'Because' },
          { key: 'C', text: 'Before' },
          { key: 'D', text: 'So' },
        ],
        correctKey: 'A',
        explanation:
          'Ada dua hal yang kontras (jalannya berisik, tapi makanannya tetap nikmat), jadi kata hubung yang pas adalah "Although" (meskipun).',
      },
      {
        id: 'l3-q5',
        skill: 'GRAMMAR',
        prompt: 'There ___ many food stalls lined up along the street tonight.',
        options: [
          { key: 'A', text: 'is' },
          { key: 'B', text: 'was' },
          { key: 'C', text: 'are' },
          { key: 'D', text: 'be' },
        ],
        correctKey: 'C',
        explanation:
          'Kata bendanya jamak ("many food stalls") dan waktunya sekarang ("tonight"), maka gunakan "There are".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Describe your favorite local street food and why you love it. Speak for 40 seconds using at least two key words.',
      targetHint: 'Try to use "mouth-watering" and "although" while you speak.',
      targetWords: ['vendor', 'savory', 'crowded', 'mouth-watering', 'although'],
    },
  },
  {
    id: 4,
    stageId: 'stage-1',
    stageBadge: 'STAGE 1 · KAMPUNG PAGI',
    stageSubtitle: 'Langkah awal, mimpi besar',
    levelLabel: 'LEVEL 4 · FOUNDATION',
    topic: 'Rainy Day Commute',
    emoji: '🌧️',
    factCheck: 'Urban Mobility Insights · 2024',
    passage:
      'Heavy rain suddenly hit the city during rush hour, causing a twenty-minute bus delay. Nadia stepped under a bus shelter to avoid stepping into a deep puddle. She kept a spare umbrella in her bag because the weather changes quickly.',
    keyWords: [
      {
        word: 'shelter',
        phonetic: 'SHEL-ter',
        meaning: 'tempat berteduh',
        example: 'We waited under a shop shelter until the rain slowed down.',
      },
      {
        word: 'puddle',
        phonetic: 'PUH-duhl',
        meaning: 'genangan air',
        example: 'Watch your step so you do not splash into that puddle.',
      },
      {
        word: 'delay',
        phonetic: 'dih-LAY',
        meaning: 'keterlambatan / penundaan',
        example: 'The heavy storm caused a short delay at the station.',
      },
    ],
    idiom: {
      phrase: 'under the weather',
      meaning: 'kurang enak badan / agak meriang',
      example: 'I feel a bit under the weather after getting caught in the rain.',
    },
    linkingWord: {
      word: 'because',
      functionLabel: 'menjelaskan alasan (karena)',
      example: 'He left ten minutes early because the roads were slippery.',
    },
    questions: [
      {
        id: 'l4-q1',
        skill: 'READING',
        prompt: 'Why did Nadia carry a spare umbrella in her bag?',
        options: [
          { key: 'A', text: 'Because her friend forgot hers at home.' },
          { key: 'B', text: 'Because the weather in the city changes quickly.' },
          { key: 'C', text: 'Because she wanted to sell it at the station.' },
          { key: 'D', text: 'Because the sun was too bright.' },
        ],
        correctKey: 'B',
        explanation:
          'Di kalimat akhir tertulis: "She kept a spare umbrella in her bag because the weather changes quickly."',
      },
      {
        id: 'l4-q2',
        skill: 'VOCABULARY',
        prompt: 'What is a "puddle" on a rainy street?',
        options: [
          { key: 'A', text: 'Genangan air di jalan' },
          { key: 'B', text: 'Lampu lalu lintas' },
          { key: 'C', text: 'Atap halte bus' },
          { key: 'D', text: 'Jadwal kereta api' },
        ],
        correctKey: 'A',
        explanation:
          '"Puddle" artinya genangan air kecil di permukaan tanah atau aspal setelah hujan.',
      },
      {
        id: 'l4-q3',
        skill: 'IDIOM',
        prompt: 'If your coworker says "I am feeling under the weather", what do they mean?',
        options: [
          { key: 'A', text: 'Mereka lagi menikmati cuaca cerah' },
          { key: 'B', text: 'Mereka sedang kurang enak badan' },
          { key: 'C', text: 'Mereka terjebak di atap gedung' },
          { key: 'D', text: 'Mereka sangat bersemangat lembur' },
        ],
        correctKey: 'B',
        explanation:
          '"Under the weather" adalah idiom umum buat bilang kondisi badan lagi nggak fit atau agak sakit.',
      },
      {
        id: 'l4-q4',
        skill: 'LINKING WORDS',
        prompt: 'The train arrived late ___ the tracks were flooded.',
        options: [
          { key: 'A', text: 'because' },
          { key: 'B', text: 'while' },
          { key: 'C', text: 'unless' },
          { key: 'D', text: 'however' },
        ],
        correctKey: 'A',
        explanation:
          'Rel tergenang adalah penyebab kereta telat, sehingga kata hubung alasan yang tepat adalah "because".',
      },
      {
        id: 'l4-q5',
        skill: 'GRAMMAR',
        prompt: 'Yesterday, Nadia ___ under the shelter for fifteen minutes.',
        options: [
          { key: 'A', text: 'wait' },
          { key: 'B', text: 'waits' },
          { key: 'C', text: 'waited' },
          { key: 'D', text: 'waiting' },
        ],
        correctKey: 'C',
        explanation:
          'Penanda waktu "Yesterday" menunjukkan masa lampau (past simple), sehingga verb berubah menjadi "waited".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Talk about how you usually handle a rainy commute or sudden traffic delay. Speak for 40 seconds.',
      targetHint: 'Try to use "under the weather" and "because" while you speak.',
      targetWords: ['shelter', 'puddle', 'delay', 'under the weather', 'because'],
    },
  },
  {
    id: 5,
    stageId: 'stage-1',
    stageBadge: 'STAGE 1 · KAMPUNG PAGI',
    stageSubtitle: 'Langkah awal, mimpi besar',
    levelLabel: 'LEVEL 5 · FOUNDATION',
    topic: 'Library Quiet Hours',
    emoji: '📚',
    factCheck: 'Cognitive Focus Study · 2024',
    passage:
      'Rafi prefers studying on the third floor of the city library because there is almost no distraction. He turns off his phone so he can finish one full chapter with deep focus. You cannot reserve a quiet desk unless you arrive before ten.',
    keyWords: [
      {
        word: 'focus',
        phonetic: 'FOH-kuhs',
        meaning: 'fokus / konsentrasi penuh',
        example: 'Short breaks help me keep my focus longer.',
      },
      {
        word: 'chapter',
        phonetic: 'CHAP-ter',
        meaning: 'bab dalam buku',
        example: 'I read one chapter every night before sleeping.',
      },
      {
        word: 'distraction',
        phonetic: 'dih-STRAK-shuhn',
        meaning: 'gangguan / pengalih perhatian',
        example: 'Loud notifications are a huge distraction while studying.',
      },
    ],
    idiom: {
      phrase: 'hit the books',
      meaning: 'mulai belajar serius',
      example: 'Exams start next Monday, so it is time to hit the books.',
    },
    linkingWord: {
      word: 'unless',
      functionLabel: 'syarat pengecualian (kecuali jika)',
      example: 'You will miss the quiet corner unless you come early.',
    },
    questions: [
      {
        id: 'l5-q1',
        skill: 'READING',
        prompt: 'What does Rafi do to protect his focus at the library?',
        options: [
          { key: 'A', text: 'He plays loud music on his headphones.' },
          { key: 'B', text: 'He turns off his phone.' },
          { key: 'C', text: 'He studies near the noisy entrance.' },
          { key: 'D', text: 'He skips the first chapter.' },
        ],
        correctKey: 'B',
        explanation:
          'Bacaan menyebutkan: "He turns off his phone so he can finish one full chapter with deep focus."',
      },
      {
        id: 'l5-q2',
        skill: 'VOCABULARY',
        prompt: 'Which word means something that breaks your concentration?',
        options: [
          { key: 'A', text: 'chapter' },
          { key: 'B', text: 'library' },
          { key: 'C', text: 'distraction' },
          { key: 'D', text: 'notebook' },
        ],
        correctKey: 'C',
        explanation:
          '"Distraction" adalah hal-hal yang mengalihkan atau memecah fokus kita saat lagi belajar atau kerja.',
      },
      {
        id: 'l5-q3',
        skill: 'IDIOM',
        prompt: 'What does "hit the books" mean?',
        options: [
          { key: 'A', text: 'Menutup buku karena bosan' },
          { key: 'B', text: 'Belajar dengan serius' },
          { key: 'C', text: 'Membeli rak buku baru' },
          { key: 'D', text: 'Menjatuhkan buku di lantai' },
        ],
        correctKey: 'B',
        explanation:
          '"Hit the books" bukan memukul buku beneran, tapi ungkapan santai untuk "mulai belajar dengan tekun".',
      },
      {
        id: 'l5-q4',
        skill: 'LINKING WORDS',
        prompt: 'You will not get a window seat ___ you arrive before 10 AM.',
        options: [
          { key: 'A', text: 'unless' },
          { key: 'B', text: 'because' },
          { key: 'C', text: 'while' },
          { key: 'D', text: 'after' },
        ],
        correctKey: 'A',
        explanation:
          '"Unless" berarti "kecuali jika / kalau tidak". Jadi: nggak bakal kebagian kursi dekat jendela kecuali datang sebelum jam 10.',
      },
      {
        id: 'l5-q5',
        skill: 'GRAMMAR',
        prompt: 'Rafi enjoys ___ in a quiet corner near the window.',
        options: [
          { key: 'A', text: 'study' },
          { key: 'B', text: 'to studying' },
          { key: 'C', text: 'studying' },
          { key: 'D', text: 'studied' },
        ],
        correctKey: 'C',
        explanation:
          'Kata kerja "enjoy" selalu diikuti bentuk gerund (-ing), bukan to-infinitive. Jadi yang benar "enjoys studying".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Describe your favorite place to study or work and how you avoid distractions. Speak for 40 seconds.',
      targetHint: 'Try to use "hit the books" and "unless" while you speak.',
      targetWords: ['focus', 'chapter', 'distraction', 'hit the books', 'unless'],
    },
  },
  {
    id: 6,
    stageId: 'stage-2',
    stageBadge: 'STAGE 2 · KOTA BARU',
    stageSubtitle: 'Mulai pede ngobrol di dunia nyata',
    levelLabel: 'LEVEL 6 · EXPLORER',
    topic: 'First Day at Work',
    emoji: '💼',
    factCheck: 'Workplace Communication Guide · 2025',
    passage:
      'Joining a new team can feel nerve-wracking at first. Mira greeted every colleague warmly and asked clear questions about her first deadline. However, she also listened carefully to feedback so she could improve right away.',
    keyWords: [
      {
        word: 'colleague',
        phonetic: 'KAH-leeg',
        meaning: 'rekan kerja',
        example: 'My colleague showed me how the office printer works.',
      },
      {
        word: 'deadline',
        phonetic: 'DED-line',
        meaning: 'batas waktu pengumpulan',
        example: 'We finished the slides one day before the deadline.',
      },
      {
        word: 'feedback',
        phonetic: 'FEED-bak',
        meaning: 'masukan / umpan balik',
        example: 'Constructive feedback helps new team members grow faster.',
      },
    ],
    idiom: {
      phrase: 'get off on the right foot',
      meaning: 'memulai sesuatu dengan kesan yang baik',
      example: 'Arriving early helped me get off on the right foot with my manager.',
    },
    linkingWord: {
      word: 'however',
      functionLabel: 'penghubung kontras antar kalimat (namun)',
      example: 'The task looked complex; however, the team explained it clearly.',
    },
    questions: [
      {
        id: 'l6-q1',
        skill: 'READING',
        prompt: 'What did Mira do after greeting her colleagues?',
        options: [
          { key: 'A', text: 'She left the office before lunch.' },
          { key: 'B', text: 'She asked clear questions about her first deadline.' },
          { key: 'C', text: 'She refused to hear any feedback.' },
          { key: 'D', text: 'She worked alone without speaking.' },
        ],
        correctKey: 'B',
        explanation:
          'Di teks tertulis: "Mira greeted every colleague warmly and asked clear questions about her first deadline."',
      },
      {
        id: 'l6-q2',
        skill: 'VOCABULARY',
        prompt: 'What does "colleague" mean?',
        options: [
          { key: 'A', text: 'Rekan kerja di kantor atau tim' },
          { key: 'B', text: 'Tugas akhir kuliah' },
          { key: 'C', text: 'Ruang rapat utama' },
          { key: 'D', text: 'Jadwal cuti tahunan' },
        ],
        correctKey: 'A',
        explanation:
          '"Colleague" atau coworker artinya teman sekantor / rekan satu tim kerja.',
      },
      {
        id: 'l6-q3',
        skill: 'IDIOM',
        prompt: 'If you "get off on the right foot" on day one, what happened?',
        options: [
          { key: 'A', text: 'You tripped on the office stairs.' },
          { key: 'B', text: 'You started a relationship or job in a positive way.' },
          { key: 'C', text: 'You forgot your shoes at home.' },
          { key: 'D', text: 'You changed your job immediately.' },
        ],
        correctKey: 'B',
        explanation:
          '"Get off on the right foot" artinya mengawali suatu hal (kerjaan baru, kenalan baru) dengan awal yang mulus dan berkesan baik.',
      },
      {
        id: 'l6-q4',
        skill: 'LINKING WORDS',
        prompt: 'The new software looked tricky at first. ___, Mira learned it in two days.',
        options: [
          { key: 'A', text: 'However' },
          { key: 'B', text: 'Before' },
          { key: 'C', text: 'Because' },
          { key: 'D', text: 'During' },
        ],
        correctKey: 'A',
        explanation:
          '"However" (namun / akan tetapi) menghubungkan dua ide yang berlawanan: awalnya terlihat rumit, namun cepat dikuasai.',
      },
      {
        id: 'l6-q5',
        skill: 'GRAMMAR',
        prompt: 'She asked her manager ___ feedback on the first draft.',
        options: [
          { key: 'A', text: 'for' },
          { key: 'B', text: 'at' },
          { key: 'C', text: 'in' },
          { key: 'D', text: 'on' },
        ],
        correctKey: 'A',
        explanation:
          'Pasangan preposisi yang tepat saat meminta sesuatu adalah "ask (someone) for (something)" — di sini "asked her manager for feedback".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Imagine it is your first day in a new job or campus club. How would you introduce yourself and ask for help? Speak for 40 seconds.',
      targetHint: 'Try to use "get off on the right foot" and "however" while you speak.',
      targetWords: ['colleague', 'deadline', 'feedback', 'get off on the right foot', 'however'],
    },
  },
  {
    id: 7,
    stageId: 'stage-2',
    stageBadge: 'STAGE 2 · KOTA BARU',
    stageSubtitle: 'Mulai pede ngobrol di dunia nyata',
    levelLabel: 'LEVEL 7 · EXPLORER',
    topic: 'Solo Traveling',
    emoji: '🎒',
    factCheck: 'Independent Travel Report · 2025',
    passage:
      'Last month, Ardi packed a small backpack and traveled to Yogyakarta with a flexible itinerary. Even though he was nervous on the first night, chatting with local hosts made the trip memorable. He discovered hidden alleys far from tourist crowds.',
    keyWords: [
      {
        word: 'itinerary',
        phonetic: 'eye-TIN-uh-rer-ee',
        meaning: 'rencana perjalanan',
        example: 'Keeping a loose itinerary leaves room for surprises.',
      },
      {
        word: 'local',
        phonetic: 'LOH-kuhl',
        meaning: 'warga / khas setempat',
        example: 'Ask a local resident where to find the best breakfast.',
      },
      {
        word: 'memorable',
        phonetic: 'MEM-er-uh-buhl',
        meaning: 'berkesan / tak terlupakan',
        example: 'Watching sunrise from the hill was truly memorable.',
      },
    ],
    idiom: {
      phrase: 'off the beaten path',
      meaning: 'tempat unik yang jarang dikunjungi turis',
      example: 'We found a quiet cafe off the beaten path near the old river.',
    },
    linkingWord: {
      word: 'even though',
      functionLabel: 'penekanan kontras (walaupun)',
      example: 'Even though he traveled solo, he never felt lonely.',
    },
    questions: [
      {
        id: 'l7-q1',
        skill: 'READING',
        prompt: 'What made Ardi’s solo trip memorable?',
        options: [
          { key: 'A', text: 'Staying inside his hotel room the whole time.' },
          { key: 'B', text: 'Chatting with local hosts and exploring hidden alleys.' },
          { key: 'C', text: 'Following a strict tour bus schedule.' },
          { key: 'D', text: 'Losing his backpack at the airport.' },
        ],
        correctKey: 'B',
        explanation:
          'Di teks dijelaskan bahwa ngobrol dengan warga lokal ("local hosts") membuat perjalanannya berkesan dan ia menemukan gang-gang tersembunyi.',
      },
      {
        id: 'l7-q2',
        skill: 'VOCABULARY',
        prompt: 'An "itinerary" is best described as:',
        options: [
          { key: 'A', text: 'A detailed travel plan or schedule' },
          { key: 'B', text: 'A heavy winter suitcase' },
          { key: 'C', text: 'A passport photo' },
          { key: 'D', text: 'A ticket refund receipt' },
        ],
        correctKey: 'A',
        explanation:
          '"Itinerary" adalah rencana atau jadwal perjalanan (mau ke mana saja dan jam berapa).',
      },
      {
        id: 'l7-q3',
        skill: 'IDIOM',
        prompt: 'A destination "off the beaten path" is:',
        options: [
          { key: 'A', text: 'Always crowded with big tour buses' },
          { key: 'B', text: 'Quiet, unique, and away from main tourist spots' },
          { key: 'C', text: 'Closed permanently for repairs' },
          { key: 'D', text: 'Located inside an airport terminal' },
        ],
        correctKey: 'B',
        explanation:
          'Idiom "off the beaten path" berarti tempat antimainstream yang jarang dilewati keramaian turis.',
      },
      {
        id: 'l7-q4',
        skill: 'LINKING WORDS',
        prompt: '___ it was his first solo trip, Ardi navigated the train station easily.',
        options: [
          { key: 'A', text: 'Even though' },
          { key: 'B', text: 'Because' },
          { key: 'C', text: 'Before' },
          { key: 'D', text: 'Unless' },
        ],
        correctKey: 'A',
        explanation:
          '"Even though" (walaupun) menekankan situasi kontras yang cukup mengejutkan: baru pertama kali jalan sendiri, tapi lancar banget.',
      },
      {
        id: 'l7-q5',
        skill: 'GRAMMAR',
        prompt: 'Last month, Ardi ___ a small backpack for his weekend trip.',
        options: [
          { key: 'A', text: 'packs' },
          { key: 'B', text: 'packed' },
          { key: 'C', text: 'packing' },
          { key: 'D', text: 'has pack' },
        ],
        correctKey: 'B',
        explanation:
          'Karena ada keterangan waktu lampau "Last month", kata kerjanya harus bentuk past simple: "packed".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Tell a short story about a memorable trip or a place you want to visit someday. Speak for 40 seconds.',
      targetHint: 'Try to use "off the beaten path" and "even though" while you speak.',
      targetWords: ['itinerary', 'local', 'memorable', 'off the beaten path', 'even though'],
    },
  },
  {
    id: 8,
    stageId: 'stage-2',
    stageBadge: 'STAGE 2 · KOTA BARU',
    stageSubtitle: 'Mulai pede ngobrol di dunia nyata',
    levelLabel: 'LEVEL 8 · EXPLORER',
    topic: 'Digital Detox',
    emoji: '🌿',
    factCheck: 'Digital Wellbeing Review · 2025',
    passage:
      'Constant notification pings can drain your mental battery faster than you notice. Instead of scrolling late at night, Clara leaves her phone in the living room to recharge her mind. Taking a mindful walk outside helps her sleep deeper.',
    keyWords: [
      {
        word: 'notification',
        phonetic: 'noh-tuh-fih-KAY-shuhn',
        meaning: 'notifikasi / pemberitahuan HP',
        example: 'I muted group chat notifications during work hours.',
      },
      {
        word: 'mindful',
        phonetic: 'MYND-fuhl',
        meaning: 'sadar penuh / hadir di momen ini',
        example: 'Being mindful while eating helps you enjoy every bite.',
      },
      {
        word: 'recharge',
        phonetic: 'ree-CHARJ',
        meaning: 'mengisi ulang energi',
        example: 'A quiet Sunday afternoon helps me recharge for Monday.',
      },
    ],
    idiom: {
      phrase: 'call it a day',
      meaning: 'menyudahi pekerjaan untuk hari ini',
      example: 'It is already seven PM—let us close our laptops and call it a day.',
    },
    linkingWord: {
      word: 'instead of',
      functionLabel: 'pengganti pilihan (daripada / alih-alih)',
      example: 'She read a paper book instead of checking social media.',
    },
    questions: [
      {
        id: 'l8-q1',
        skill: 'READING',
        prompt: 'Where does Clara leave her phone at night?',
        options: [
          { key: 'A', text: 'Right next to her pillow' },
          { key: 'B', text: 'In the living room' },
          { key: 'C', text: 'Inside her office desk' },
          { key: 'D', text: 'At her neighbor’s house' },
        ],
        correctKey: 'B',
        explanation:
          'Tertulis di kalimat kedua: "Clara leaves her phone in the living room to recharge her mind."',
      },
      {
        id: 'l8-q2',
        skill: 'VOCABULARY',
        prompt: 'In this context, what does "recharge" mean?',
        options: [
          { key: 'A', text: 'Membeli kuota internet baru' },
          { key: 'B', text: 'Mengisi ulang energi dan kesegaran pikiran' },
          { key: 'C', text: 'Menghapus semua aplikasi di ponsel' },
          { key: 'D', text: 'Mengirim pesan balasan cepat' },
        ],
        correctKey: 'B',
        explanation:
          'Selain untuk baterai HP, "recharge" sering dipakai untuk manusia: istirahat biar energi mental balik lagi.',
      },
      {
        id: 'l8-q3',
        skill: 'IDIOM',
        prompt: 'When someone says "Let’s call it a day", what do they want to do?',
        options: [
          { key: 'A', text: 'Start a brand new project tonight' },
          { key: 'B', text: 'Stop working and rest until tomorrow' },
          { key: 'C', text: 'Phone everyone on their contact list' },
          { key: 'D', text: 'Work twice as fast for three hours' },
        ],
        correctKey: 'B',
        explanation:
          '"Call it a day" artinya cukup sampai di sini dulu kerja/aktivitasnya hari ini, waktunya istirahat.',
      },
      {
        id: 'l8-q4',
        skill: 'LINKING WORDS',
        prompt: '___ staring at a bright screen, try stretching for ten minutes.',
        options: [
          { key: 'A', text: 'Instead of' },
          { key: 'B', text: 'Because' },
          { key: 'C', text: 'Although' },
          { key: 'D', text: 'Unless' },
        ],
        correctKey: 'A',
        explanation:
          '"Instead of" (daripada / alih-alih) menunjukkan opsi pengganti yang lebih sehat, diikuti verb-ing ("staring").',
      },
      {
        id: 'l8-q5',
        skill: 'GRAMMAR',
        prompt: 'Taking a walk without a phone helps you ___ more relaxed.',
        options: [
          { key: 'A', text: 'feeling' },
          { key: 'B', text: 'felt' },
          { key: 'C', text: 'feel' },
          { key: 'D', text: 'to feeling' },
        ],
        correctKey: 'C',
        explanation:
          'Struktur "help + object + base verb" memakai kata kerja dasar tanpa -ing atau -ed, yaitu "feel".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Do you think taking a break from social media helps your mood? Share your thoughts for 40 seconds.',
      targetHint: 'Try to use "call it a day" and "instead of" while you speak.',
      targetWords: ['notification', 'mindful', 'recharge', 'call it a day', 'instead of'],
    },
  },
  {
    id: 9,
    stageId: 'stage-2',
    stageBadge: 'STAGE 2 · KOTA BARU',
    stageSubtitle: 'Mulai pede ngobrol di dunia nyata',
    levelLabel: 'LEVEL 9 · EXPLORER',
    topic: 'Night Sky & Stars',
    emoji: '✨',
    factCheck: 'Amateur Astronomy Digest · 2024',
    passage:
      'Whenever the city power goes out or you camp in the hills, the dark horizon reveals thousands of distant stars. With patience, you can trace a bright constellation across the sky. Seeing a clear Milky Way happens only once in a blue moon in big cities.',
    keyWords: [
      {
        word: 'constellation',
        phonetic: 'kon-stuh-LAY-shuhn',
        meaning: 'rasi bintang',
        example: 'Orion is an easy constellation to spot in December.',
      },
      {
        word: 'distant',
        phonetic: 'DIS-tuhnt',
        meaning: 'sangat jauh',
        example: 'Light from distant stars travels for years to reach Earth.',
      },
      {
        word: 'horizon',
        phonetic: 'huh-RY-zuhn',
        meaning: 'cakrawala / garis batas langit',
        example: 'The orange moon slowly rose above the eastern horizon.',
      },
    ],
    idiom: {
      phrase: 'once in a blue moon',
      meaning: 'sangat jarang terjadi',
      example: 'I only get to stargaze in the mountains once in a blue moon.',
    },
    linkingWord: {
      word: 'whenever',
      functionLabel: 'setiap kali (kapan pun)',
      example: 'Whenever the sky is clear, we bring a blanket to the rooftop.',
    },
    questions: [
      {
        id: 'l9-q1',
        skill: 'READING',
        prompt: 'When is it easiest to see thousands of stars according to the passage?',
        options: [
          { key: 'A', text: 'At noon under bright clouds' },
          { key: 'B', text: 'When city lights are off or while camping in the hills' },
          { key: 'C', text: 'Inside a crowded shopping mall' },
          { key: 'D', text: 'Only during a heavy thunderstorm' },
        ],
        correctKey: 'B',
        explanation:
          'Teks menyebutkan bintang-bintang jauh terlihat jelas saat lampu kota padam atau saat berkemah di bukit.',
      },
      {
        id: 'l9-q2',
        skill: 'VOCABULARY',
        prompt: 'What is a "constellation"?',
        options: [
          { key: 'A', text: 'Sekelompok bintang yang membentuk pola rasi bintang' },
          { key: 'B', text: 'Teleskop berukuran kecil' },
          { key: 'C', text: 'Awan tebal sebelum hujan' },
          { key: 'D', text: 'Peta jalan pegunungan' },
        ],
        correctKey: 'A',
        explanation:
          '"Constellation" adalah rasi bintang—pola bintang di langit malam yang dinamai seperti Orion atau Scorpius.',
      },
      {
        id: 'l9-q3',
        skill: 'IDIOM',
        prompt: 'If something happens "once in a blue moon", how often does it happen?',
        options: [
          { key: 'A', text: 'Every single morning' },
          { key: 'B', text: 'Very rarely' },
          { key: 'C', text: 'Twice every hour' },
          { key: 'D', text: 'Only on Mondays' },
        ],
        correctKey: 'B',
        explanation:
          '"Once in a blue moon" dipakai untuk sesuatu yang kejadiannya langka atau jarang banget terjadi.',
      },
      {
        id: 'l9-q4',
        skill: 'LINKING WORDS',
        prompt: '___ I feel stressed, looking up at the night sky calms me down.',
        options: [
          { key: 'A', text: 'Whenever' },
          { key: 'B', text: 'Unless' },
          { key: 'C', text: 'However' },
          { key: 'D', text: 'Instead of' },
        ],
        correctKey: 'A',
        explanation:
          '"Whenever" berarti "setiap kali"—cocok untuk menyatakan kebiasaan atau reaksi yang selalu muncul di situasi tertentu.',
      },
      {
        id: 'l9-q5',
        skill: 'GRAMMAR',
        prompt: 'Those distant stars ___ much brighter away from city lights.',
        options: [
          { key: 'A', text: 'looks' },
          { key: 'B', text: 'look' },
          { key: 'C', text: 'looking' },
          { key: 'D', text: 'is looking' },
        ],
        correctKey: 'B',
        explanation:
          'Subjeknya jamak ("Those distant stars"), jadi kata kerja present simple tidak memakai -s: "look".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Talk about a calm evening memory or something rare you only experience once in a while. Speak for 40 seconds.',
      targetHint: 'Try to use "once in a blue moon" and "whenever" while you speak.',
      targetWords: ['constellation', 'distant', 'horizon', 'once in a blue moon', 'whenever'],
    },
  },
  {
    id: 10,
    stageId: 'stage-2',
    stageBadge: 'STAGE 2 · KOTA BARU',
    stageSubtitle: 'Mulai pede ngobrol di dunia nyata',
    levelLabel: 'LEVEL 10 · EXPLORER',
    topic: 'Building Real Friendships',
    emoji: '🤝',
    factCheck: 'Social Psychology Journal · 2025',
    passage:
      'As adults get busier, real friendship takes honest effort rather than constant texting. A supportive friend respects every personal boundary and listens without judging. Friendships stay strong as long as both people protect mutual trust.',
    keyWords: [
      {
        word: 'trust',
        phonetic: 'truhst',
        meaning: 'kepercayaan',
        example: 'Honest communication builds lasting trust between friends.',
      },
      {
        word: 'boundary',
        phonetic: 'BOWN-duh-ree',
        meaning: 'batasan pribadi yang sehat',
        example: 'Saying no politely is a healthy personal boundary.',
      },
      {
        word: 'supportive',
        phonetic: 'suh-POR-tiv',
        meaning: 'suportif / saling mendukung',
        example: 'Having supportive friends makes tough weeks much easier.',
      },
    ],
    idiom: {
      phrase: 'on the same page',
      meaning: 'sepaham / punya tujuan yang sama',
      example: 'We talked openly so we are both on the same page about our plans.',
    },
    linkingWord: {
      word: 'as long as',
      functionLabel: 'syarat keberlanjutan (selama / asalkan)',
      example: 'Distance does not matter as long as we make time to catch up.',
    },
    questions: [
      {
        id: 'l10-q1',
        skill: 'READING',
        prompt: 'According to the passage, what keeps adult friendships strong?',
        options: [
          { key: 'A', text: 'Sending memes every five minutes' },
          { key: 'B', text: 'Protecting mutual trust and respecting boundaries' },
          { key: 'C', text: 'Never disagreeing about anything' },
          { key: 'D', text: 'Only meeting once every ten years' },
        ],
        correctKey: 'B',
        explanation:
          'Bacaan menegaskan bahwa pertemanan kuat jika saling menjaga kepercayaan ("mutual trust") dan menghormati batasan ("boundary").',
      },
      {
        id: 'l10-q2',
        skill: 'VOCABULARY',
        prompt: 'What does a "boundary" mean in a healthy relationship?',
        options: [
          { key: 'A', text: 'Batasan pribadi yang jelas dan saling dihargai' },
          { key: 'B', text: 'Pertengkaran besar tanpa akhir' },
          { key: 'C', text: 'Hadiah ulang tahun yang mahal' },
          { key: 'D', text: 'Daftar kontak di telepon' },
        ],
        correctKey: 'A',
        explanation:
          '"Boundary" adalah batas kenyamanan diri (waktu, privasi, energi) yang dikomunikasikan dengan sehat.',
      },
      {
        id: 'l10-q3',
        skill: 'IDIOM',
        prompt: 'If two friends are "on the same page", they:',
        options: [
          { key: 'A', text: 'Are reading the exact same textbook together' },
          { key: 'B', text: 'Understand and agree on the same idea or plan' },
          { key: 'C', text: 'Refuse to talk to each other' },
          { key: 'D', text: 'Lost their notebooks in class' },
        ],
        correctKey: 'B',
        explanation:
          '"On the same page" artinya punya pemahaman atau kesepakatan yang sama, nggak miskomunikasi.',
      },
      {
        id: 'l10-q4',
        skill: 'LINKING WORDS',
        prompt: 'Our friendship will last ___ we stay honest with each other.',
        options: [
          { key: 'A', text: 'as long as' },
          { key: 'B', text: 'although' },
          { key: 'C', text: 'instead of' },
          { key: 'D', text: 'however' },
        ],
        correctKey: 'A',
        explanation:
          '"As long as" berarti "selama / asalkan"—menyatakan syarat agar sebuah kondisi baik terus berlanjut.',
      },
      {
        id: 'l10-q5',
        skill: 'GRAMMAR',
        prompt: 'A supportive friend always ___ without judging you.',
        options: [
          { key: 'A', text: 'listen' },
          { key: 'B', text: 'listening' },
          { key: 'C', text: 'listens' },
          { key: 'D', text: 'are listening' },
        ],
        correctKey: 'C',
        explanation:
          'Subjeknya tunggal ("A supportive friend") dan menyatakan kebenaran umum ("always"), jadi verb memakai akhiran -s: "listens".',
      },
    ],
    speaking: {
      durationSeconds: 40,
      prompt:
        'Describe what makes someone a great friend in your opinion. Speak for 40 seconds using at least two key words.',
      targetHint: 'Try to use "on the same page" and "as long as" while you speak.',
      targetWords: ['trust', 'boundary', 'supportive', 'on the same page', 'as long as'],
    },
  },
];

export const PRACTICE_LEVELS = [
  ...CORE_PRACTICE_LEVELS,
  ...EXTENDED_PRACTICE_LEVELS,
];
