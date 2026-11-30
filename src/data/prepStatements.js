export const PREP_GUIDE = {
  title: 'Metode PREP (Point · Reason · Example · Point)',
  subtitle: 'Rumus anti-blank saat menjawab soal "Do you agree or disagree?" dalam bahasa Inggris.',
  intro:
    'Banyak orang langsung nge-blank pas ditanya "Do you agree or disagree?" karena bingung mau ngomong sepanjang apa. Pakai rumus PREP: cukup jawab 4 kalimat pendek yang runtut, jawabanmu otomatis terdengar terstruktur, natural, dan pede!',
  steps: [
    {
      code: 'P',
      label: 'Point',
      roleIndo: 'Nyatakan posisimu dengan tegas (Setuju / Tidak Setuju / Tergantung)',
      accent: 'indigo',
      explanation:
        'Langsung jawab di kalimat pertama tanpa bertele-tele. Pendengar langsung tahu posisi kamu dari detik awal.',
      phrases: [
        { text: 'I strongly agree that...', stance: 'agree', note: 'Sangat setuju' },
        { text: "Personally, I'm on board with...", stance: 'agree', note: 'Setuju secara pribadi' },
        { text: 'I have to disagree because...', stance: 'disagree', note: 'Tidak setuju dengan sopan' },
        { text: "Personally, I don't think that...", stance: 'disagree', note: 'Berbeda pendapat' },
        {
          text: 'It really depends on the situation, because...',
          stance: 'depends',
          note: 'Netral / melihat dua sisi',
        },
      ],
    },
    {
      code: 'R',
      label: 'Reason',
      roleIndo: 'Jelaskan 1 alasan utama kenapa kamu berpendapat begitu',
      accent: 'amber',
      explanation:
        'Tidak perlu 5 alasan sekaligus—cukup 1 alasan paling kuat supaya penjelasanmu fokus dan gampang diikuti.',
      phrases: [
        { text: 'The main reason is that...', note: 'Alasan utamanya' },
        { text: 'First of all, ...', note: 'Pertama-tama' },
        { text: 'This happens because...', note: 'Ini terjadi karena' },
      ],
    },
    {
      code: 'E',
      label: 'Example',
      roleIndo: 'Beri 1 contoh nyata dari pengalaman atau situasi sehari-hari',
      accent: 'emerald',
      explanation:
        'Contoh konkret bikin argumenmu hidup dan meyakinkan—boleh cerita pengalaman sendiri, teman, atau fakta umum.',
      phrases: [
        { text: 'For example, ...', note: 'Contohnya' },
        { text: 'For instance, in my own experience, ...', note: 'Dari pengalamanku' },
        { text: 'Take ... as a real example.', note: 'Ambil contoh nyata' },
      ],
    },
    {
      code: 'P',
      label: 'Point (Wrap-up)',
      roleIndo: 'Tutup dengan menegaskan ulang posisimu biar rapi',
      accent: 'rose',
      explanation:
        'Kalimat penutup mencegah jawabanmu berhenti menggantung. Ulangi poin awal dengan kata-kata sedikit berbeda.',
      phrases: [
        { text: "That's why I truly believe...", note: 'Karena itulah aku yakin' },
        { text: 'So overall, I still think...', note: 'Jadi secara keseluruhan' },
        { text: 'For that reason, I agree that...', note: 'Untuk alasan itu (setuju)' },
        { text: 'For that reason, I disagree that...', note: 'Untuk alasan itu (tidak setuju)' },
      ],
    },
  ],
  fullExample: {
    statement: 'Working from home is better than working in an office.',
    agree: {
      point: 'I strongly agree that working from home is better than going to an office every day.',
      reason: 'The main reason is that remote work saves hours of tiring commute time and helps me focus.',
      example:
        'For example, instead of sitting in traffic for two hours, I can use that morning energy to finish deep work before noon.',
      wrapUp:
        "That's why I truly believe working from home creates better balance and higher productivity.",
    },
    disagree: {
      point: "Personally, I have to disagree because working in an office still brings stronger teamwork.",
      reason: 'The main reason is that face-to-face conversations solve problems much faster than endless chat threads.',
      example:
        'For instance, in my own experience, a five-minute quick chat beside a teammate’s desk cleared up a bug that took two days over email.',
      wrapUp:
        'So overall, I still think working from an office is better for collaboration and learning.',
    },
  },
  antiBlankTips: [
    'Pilih 1 sisi paling gampang kamu ceritain—di latihan bahasa Inggris, nggak ada opini yang salah!',
    'Targetkan durasi 30–45 detik (sekitar 40–75 kata): 1 kalimat Point, 1 kalimat Reason, 1–2 kalimat Example, 1 kalimat Wrap-up.',
    'Kalau lupa satu kata Inggris, pakai kata sederhana atau sinonimnya daripada berhenti diam lama.',
  ],
};

export const PREP_CATEGORIES = [
  'Semua',
  'Daily Life',
  'Work & Study',
  'Tech & Social',
  'Mindset',
];

export const PREP_STATEMENTS = [
  {
    id: 'stmt-1',
    category: 'Daily Life',
    level: 'Beginner',
    emoji: '☕',
    statement: 'Cooking at home is much better than ordering food online.',
    indoContext: 'Masak sendiri di rumah jauh lebih baik daripada pesan makanan online.',
    usefulVocab: [
      { word: 'budget-friendly', meaning: 'ramah di kantong / hemat' },
      { word: 'convenient', meaning: 'praktis / serba cepat' },
      { word: 'ingredients', meaning: 'bahan-bahan masakan' },
    ],
    ideaHints: {
      agree: [
        'Lebih hemat biaya bulanan dan lebih sehat karena kita atur sendiri bahannya.',
        'Bisa jadi kegiatan santai pelepas stres sepulang kerja/kuliah.',
      ],
      disagree: [
        'Pesan online hemat waktu saat jadwal kerja lagi super padat.',
        'Kadang masak untuk satu orang malah lebih mahal dan ribet cuciannya.',
      ],
    },
    modelAnswers: {
      agree: {
        point: 'I strongly agree that cooking at home is better than ordering food online every day.',
        reason: 'The main reason is that home-cooked meals are much healthier and more budget-friendly.',
        example:
          'For example, when I cook simple rice bowls for a week, I spend half as much money and control how much oil and salt I use.',
        wrapUp:
          "That's why I truly believe cooking at home is the smarter habit for daily life.",
      },
      disagree: {
        point: "Personally, I don't think cooking at home is always better than ordering online.",
        reason: 'The main reason is that delivery apps are super convenient when you have a busy schedule.',
        example:
          'For instance, after working overtime until nine PM, ordering a warm meal lets me rest right away instead of washing dishes.',
        wrapUp:
          'So overall, I think ordering food online can be the better choice for busy people.',
      },
    },
  },
  {
    id: 'stmt-2',
    category: 'Daily Life',
    level: 'Beginner',
    emoji: '🌅',
    statement: 'Waking up early is the key to a productive day.',
    indoContext: 'Bangun pagi adalah kunci utama supaya hari kita produktif.',
    usefulVocab: [
      { word: 'quiet hours', meaning: 'jam-jam tenang tanpa gangguan' },
      { word: 'night owl', meaning: 'orang yang lebih aktif malam hari' },
      { word: 'consistent', meaning: 'konsisten / teratur' },
    ],
    ideaHints: {
      agree: [
        'Pagi hari suasananya sepi, pikiran masih segar, dan belum banyak chat masuk.',
        'Kita punya waktu lebih buat olahraga atau sarapan tanpa terburu-buru.',
      ],
      disagree: [
        'Tiap orang punya jam biologis berbeda; night owl justru fokus maksimal di malam hari.',
        'Yang penting jumlah jam tidur cukup dan fokus kerja, bukan jam berapa bangunnya.',
      ],
    },
    modelAnswers: {
      agree: {
        point: 'I strongly agree that waking up early helps me have a more productive day.',
        reason: 'First of all, the quiet hours in the early morning help me think clearly without distractions.',
        example:
          'For example, when I wake up at six AM, I can plan my tasks and drink coffee calmly before messages start coming in.',
        wrapUp:
          "That's why I believe starting early sets a positive tone for the whole day.",
      },
      disagree: {
        point: "I have to disagree because productivity depends more on energy than on waking up early.",
        reason: 'The main reason is that some people are natural night owls who focus much better after sunset.',
        example:
          'For instance, my friend designs websites at eleven PM and finishes twice as fast as he does at seven in the morning.',
        wrapUp:
          'So overall, I still think consistent sleep matters more than waking up early.',
      },
    },
  },
  {
    id: 'stmt-3',
    category: 'Daily Life',
    level: 'Intermediate',
    emoji: '🎧',
    statement: 'Traveling alone is more rewarding than traveling in a big group.',
    indoContext: 'Jalan-jalan sendirian (solo travel) lebih memuaskan daripada pergi rombongan besar.',
    usefulVocab: [
      { word: 'flexible', meaning: 'fleksibel / bebas atur jadwal' },
      { word: 'compromise', meaning: 'kompromi / mengalah demi kesepakatan' },
      { word: 'independent', meaning: 'mandiri' },
    ],
    ideaHints: {
      agree: [
        'Bebas menentukan jadwal, mau bangun siang atau mampir kafe dadakan tanpa debat.',
        'Lebih gampang kenalan sama warga lokal dan melatih kemandirian.',
      ],
      disagree: [
        'Pergi bareng teman bikin momen seru bisa dibagi bersama dan lebih aman.',
        'Biaya penginapan, sewa mobil, dan makan tengah bisa patungan jadi lebih murah.',
      ],
    },
    modelAnswers: {
      agree: {
        point: "Personally, I'm on board with the idea that solo travel is more rewarding than group trips.",
        reason: 'The main reason is that traveling alone gives you complete freedom without needing to compromise.',
        example:
          'For example, last year I spent three hours in a small local bookshop because nobody was rushing me to the next spot.',
        wrapUp:
          'For that reason, I agree that solo travel lets you grow more independent.',
      },
      disagree: {
        point: "I have to disagree because traveling with friends creates memories you can share together.",
        reason: 'This happens because big groups make long rides fun and allow everyone to split travel costs.',
        example:
          'Take my recent road trip as a real example: sharing snacks and laughing in the car was the highlight of the whole weekend.',
        wrapUp:
          "That's why I truly believe group travel is more enjoyable than going alone.",
      },
    },
  },
  {
    id: 'stmt-4',
    category: 'Work & Study',
    level: 'Beginner',
    emoji: '💻',
    statement: 'Working from home is better than working in an office.',
    indoContext: 'Kerja dari rumah (WFH) lebih baik dibanding kerja langsung di kantor.',
    usefulVocab: [
      { word: 'commute', meaning: 'perjalanan pulang-pergi kerja' },
      { word: 'collaboration', meaning: 'kerja sama tim' },
      { word: 'work-life balance', meaning: 'keseimbangan kerja & hidup' },
    ],
    ideaHints: {
      agree: [
        'Nggak buang waktu dan ongkos di macetnya jalan setiap pagi dan sore.',
        'Lingkungan kerja bisa diatur senyaman mungkin sehingga lebih fokus.',
      ],
      disagree: [
        'Komunikasi tatap muka lebih cepat menyelesaikan masalah daripada chat panjang.',
        'Di rumah batas antara jam kerja dan jam istirahat sering jadi kabur.',
      ],
    },
    modelAnswers: {
      agree: {
        point: 'I strongly agree that working from home is better than commuting to an office.',
        reason: 'The main reason is that skipping daily traffic saves hours of energy and improves work-life balance.',
        example:
          'For example, instead of sitting on a crowded train for ninety minutes, I can exercise and start work feeling fresh.',
        wrapUp:
          "That's why I truly believe remote work helps people stay happier and more productive.",
      },
      disagree: {
        point: "Personally, I don't think working from home is better than working in an office.",
        reason: 'First of all, real-life collaboration builds stronger trust and solves urgent questions much faster.',
        example:
          'For instance, in my own experience, a quick two-minute chat with a teammate fixed an issue that took hours over messages.',
        wrapUp:
          'So overall, I still think working in an office is better for teamwork.',
      },
    },
  },
  {
    id: 'stmt-5',
    category: 'Work & Study',
    level: 'Intermediate',
    emoji: '🎓',
    statement: 'Practical skills are more important than a university degree.',
    indoContext: 'Keahlian praktis lebih penting daripada sekadar ijazah kuliah.',
    usefulVocab: [
      { word: 'hands-on', meaning: 'praktik langsung' },
      { word: 'portfolio', meaning: 'kumpulan hasil karya nyata' },
      { word: 'foundation', meaning: 'dasar / pondasi pengetahuan' },
    ],
    ideaHints: {
      agree: [
        'Perusahaan sekarang melihat apa yang benar-benar bisa kita kerjakan lewat portofolio.',
        'Banyak skill digital terbaru dipelajari lewat praktik proyek nyata, bukan teori lama.',
      ],
      disagree: [
        'Kuliah melatih cara berpikir terstruktur, disiplin jangka panjang, dan jaringan pertemanan.',
        'Bidang seperti kedokteran, hukum, atau teknik tetap wajib punya dasar akademis kuat.',
      ],
    },
    modelAnswers: {
      agree: {
        point: 'I strongly agree that practical skills carry more weight than a degree in many modern jobs.',
        reason: 'The main reason is that companies want proof of what you can actually build or solve today.',
        example:
          'For example, a self-taught designer with a strong portfolio often gets hired faster than a graduate with only theory notes.',
        wrapUp:
          "That's why I truly believe hands-on skills matter most for career growth.",
      },
      disagree: {
        point: "I have to disagree because a university degree gives you a strong foundation that skills alone may miss.",
        reason: 'This happens because formal study trains critical thinking and opens doors in specialized fields.',
        example:
          'Take engineering or medicine as a real example: you cannot rely on short tutorials when people’s safety is involved.',
        wrapUp:
          'For that reason, I disagree that degrees are less important than practical skills.',
      },
    },
  },
  {
    id: 'stmt-6',
    category: 'Work & Study',
    level: 'Beginner',
    emoji: '📚',
    statement: 'Studying for thirty minutes every day beats cramming before an exam.',
    indoContext: 'Belajar 30 menit tiap hari jauh lebih efektif daripada sistem kebut semalam sebelum ujian.',
    usefulVocab: [
      { word: 'retain', meaning: 'menyimpan / mengingat informasi' },
      { word: 'overwhelmed', meaning: 'kewalahan / pusing kebanyakan beban' },
      { word: 'steady', meaning: 'stabil / pelan tapi pasti' },
    ],
    ideaHints: {
      agree: [
        'Otak lebih gampang menyerap memori jangka panjang kalau diulang rutin sedikit demi sedikit.',
        'Bebas stres dan nggak perlu begadang sampai kurang tidur malam sebelum ujian.',
      ],
      disagree: [
        'Tekanan deadline kadang justru bikin sebagian orang super fokus dan cepat hafal.',
        'Materi yang dipelajari mepet masih segar di ingatan jangka pendek pas ujian.',
      ],
    },
    modelAnswers: {
      agree: {
        point: 'I strongly agree that thirty minutes of daily study is way better than cramming.',
        reason: 'The main reason is that steady practice helps your brain retain information without feeling overwhelmed.',
        example:
          'For instance, when I review ten English words every evening, I still remember them months later during real conversations.',
        wrapUp:
          "That's why I truly believe small daily habits always beat last-minute cramming.",
      },
      disagree: {
        point: "Personally, I don't think cramming is always useless for every student.",
        reason: 'The main reason is that tight exam deadlines push some learners into deep focus right away.',
        example:
          'For example, I once reviewed an entire history chapter the night before a quiz and remembered every date the next morning.',
        wrapUp:
          'So overall, I think short intensive study can still work in urgent situations.',
      },
    },
  },
  {
    id: 'stmt-7',
    category: 'Tech & Social',
    level: 'Beginner',
    emoji: '📱',
    statement: 'Social media does more harm than good for teenagers.',
    indoContext: 'Media sosial membawa lebih banyak dampak buruk daripada manfaat bagi remaja.',
    usefulVocab: [
      { word: 'comparison', meaning: 'membanding-bandingkan diri' },
      { word: 'screen time', meaning: 'durasi menatap layar' },
      { word: 'connect', meaning: 'terhubung dengan orang lain' },
    ],
    ideaHints: {
      agree: [
        'Gampang bikin insecure karena terus membandingkan hidup sendiri dengan sorotan orang lain.',
        'Mengganggu jam tidur dan menurunkan fokus belajar karena scrolling tanpa sadar.',
      ],
      disagree: [
        'Banyak remaja belajar bahasa Inggris, desain, dan cari komunitas positif dari sosmed.',
        'Masalahnya bukan di aplikasinya, tapi cara penggunaan dan pengawasan waktunya.',
      ],
    },
    modelAnswers: {
      agree: {
        point: 'I strongly agree that social media brings more harm than good when teenagers use it too much.',
        reason: 'First of all, endless comparison online hurts self-confidence and steals valuable sleep.',
        example:
          'For example, many students stay up until two AM scrolling short videos and feel exhausted in class the next morning.',
        wrapUp:
          "That's why I believe heavy social media use is risky for young people.",
      },
      disagree: {
        point: 'I have to disagree because social media also helps teenagers learn new skills and find support.',
        reason: 'The main reason is that online platforms connect young people with free educational content worldwide.',
        example:
          'For instance, my younger cousin learned video editing and improved her English just by following creative tutorials online.',
        wrapUp:
          'So overall, I think social media is helpful as long as screen time stays balanced.',
      },
    },
  },
  {
    id: 'stmt-8',
    category: 'Tech & Social',
    level: 'Intermediate',
    emoji: '🤖',
    statement: 'Artificial intelligence will create more opportunities than it replaces.',
    indoContext: 'Kecerdasan buatan (AI) akan menciptakan lebih banyak peluang baru daripada menggantikan pekerjaan.',
    usefulVocab: [
      { word: 'automate', meaning: 'mengotomatiskan tugas berulang' },
      { word: 'adapt', meaning: 'beradaptasi / menyesuaikan diri' },
      { word: 'creativity', meaning: 'kreativitas manusia' },
    ],
    ideaHints: {
      agree: [
        'AI mengurus pekerjaan repetitif sehingga manusia bisa fokus ke ide kreatif & strategi.',
        'Setiap gelombang teknologi baru selalu melahirkan profesi dan bisnis yang belum ada sebelumnya.',
      ],
      disagree: [
        'Banyak pekerjaan entry-level mulai dipangkas jauh lebih cepat daripada kesiapan tenaga kerja.',
        'Tidak semua pekerja punya akses pelatihan ulang untuk langsung beradaptasi.',
      ],
    },
    modelAnswers: {
      agree: {
        point: "Personally, I'm on board with the view that AI creates more opportunities than it takes away.",
        reason: 'The main reason is that AI automates boring tasks so humans can focus on creativity and strategy.',
        example:
          'For example, small business owners can now translate ads and draft product ideas in minutes instead of hiring huge teams.',
        wrapUp:
          'For that reason, I agree that people who adapt to AI will find bigger opportunities.',
      },
      disagree: {
        point: "I have to disagree because AI is replacing entry-level roles faster than new jobs appear.",
        reason: 'This happens because companies want to cut costs immediately rather than retrain current staff.',
        example:
          'Take basic customer support or simple translation as a real example: many beginner openings have already shrunk sharply.',
        wrapUp:
          "That's why I truly believe AI poses a serious challenge to job security.",
      },
    },
  },
  {
    id: 'stmt-9',
    category: 'Tech & Social',
    level: 'Intermediate',
    emoji: '💬',
    statement: 'Voice notes are more annoying than regular text messages.',
    indoContext: 'Pesan suara (voice note) lebih menyebalkan daripada chat teks biasa.',
    usefulVocab: [
      { word: 'skim', meaning: 'membaca sekilas dengan cepat' },
      { word: 'tone of voice', meaning: 'nada suara / emosi bicara' },
      { word: 'inconvenient', meaning: 'kurang praktis di situasi tertentu' },
    ],
    ideaHints: {
      agree: [
        'Chat teks bisa dibaca sekilas dalam 2 detik, bahkan pas lagi rapat atau di tempat ramai.',
        'Voice note panjang susah dicari lagi informasinya kalau lupa di menit ke berapa.',
      ],
      disagree: [
        'Voice note jauh lebih cepat buat menjelaskan cerita panjang daripada ngetik.',
        'Nada suara bikin pesan terasa lebih hangat dan mengurangi salah paham.',
      ],
    },
    modelAnswers: {
      agree: {
        point: 'I strongly agree that voice notes are often more annoying than plain text messages.',
        reason: 'The main reason is that you cannot skim a three-minute audio clip when you are in a quiet meeting.',
        example:
          'For example, if a friend sends an address inside a long voice note, it becomes inconvenient to replay it twice later.',
        wrapUp:
          "That's why I still prefer clear text messages for everyday chats.",
      },
      disagree: {
        point: "Personally, I don't think voice notes are annoying when someone has a long story to tell.",
        reason: 'First of all, hearing someone’s tone of voice feels warmer and prevents silly misunderstandings.',
        example:
          'For instance, in my own experience, sending a quick thirty-second voice note saved me from typing five long paragraphs.',
        wrapUp:
          'So overall, I think voice notes are actually great for close friends.',
      },
    },
  },
  {
    id: 'stmt-10',
    category: 'Mindset',
    level: 'Beginner',
    emoji: '💳',
    statement: 'Spending money on experiences brings more happiness than buying things.',
    indoContext: 'Menghabiskan uang untuk pengalaman (liburan, konser, kursus) lebih membahagiakan daripada beli barang.',
    usefulVocab: [
      { word: 'fade quickly', meaning: 'cepat memudar rasa senangnya' },
      { word: 'lasting memory', meaning: 'kenangan yang bertahan lama' },
      { word: 'practical', meaning: 'bermanfaat secara nyata sehari-hari' },
    ],
    ideaHints: {
      agree: [
        'Rasa senang beli barang baru cepat hilang begitu muncul model lebih baru, sedangkan kenangan bertahan selamanya.',
        'Pengalaman seperti nonton konser atau jalan bareng mempererat hubungan dengan orang terdekat.',
      ],
      disagree: [
        'Barang berkualitas seperti kasur empuk, laptop kerja, atau sepatu bagus dipakai dan dinikmati tiap hari.',
        'Pengalaman cuma sebentar, sedangkan barang bisa membantu hidup lebih nyaman jangka panjang.',
      ],
    },
    modelAnswers: {
      agree: {
        point: 'I strongly agree that paying for experiences makes us happier than buying material items.',
        reason: 'The main reason is that excitement over new gadgets fades quickly, while shared stories become lasting memories.',
        example:
          'For example, I barely remember the shoes I bought three years ago, yet I still smile thinking about a weekend camp with friends.',
        wrapUp:
          "That's why I truly believe experiences are worth much more than stuff.",
      },
      disagree: {
        point: "Personally, I don't think experiences always beat buying practical things.",
        reason: 'The main reason is that a good everyday item improves your comfort every single day for years.',
        example:
          'For instance, buying an ergonomic chair stopped my back pain every workday, while a short vacation ends in two days.',
        wrapUp:
          'So overall, I think smart purchases can bring steady daily happiness.',
      },
    },
  },
  {
    id: 'stmt-11',
    category: 'Mindset',
    level: 'Intermediate',
    emoji: '🛡️',
    statement: 'Making mistakes is the fastest way to learn a new language.',
    indoContext: 'Berani membuat kesalahan adalah cara tercepat untuk menguasai bahasa baru.',
    usefulVocab: [
      { word: 'hesitate', meaning: 'ragu-ragu / takut salah' },
      { word: 'correction', meaning: 'koreksi / perbaikan' },
      { word: 'fluency', meaning: 'kelancaran berbahasa' },
    ],
    ideaHints: {
      agree: [
        'Kalau nunggu grammar sempurna 100%, kita nggak akan pernah mulai ngomong.',
        'Kesalahan yang dikoreksi langsung di percakapan nyata nempel jauh lebih kuat di ingatan.',
      ],
      disagree: [
        'Terlalu sering asal ngomong tanpa belajar pola dasar bisa bikin kesalahan jadi kebiasaan permanen.',
        'Mendengarkan input yang benar dan membaca dulu juga mempercepat kelancaran tanpa banyak salah.',
      ],
    },
    modelAnswers: {
      agree: {
        point: 'I strongly agree that making mistakes is the fastest path toward language fluency.',
        reason: 'First of all, people who hesitate to make errors rarely practice speaking out loud enough.',
        example:
          'For example, once I mispronounced a simple word at a cafe, got a friendly correction, and never forgot the right sound again.',
        wrapUp:
          "That's why I truly believe every mistake is a stepping stone in learning English.",
      },
      disagree: {
        point: 'I have to disagree because repeating the same mistakes without feedback can form bad habits.',
        reason: 'This happens when learners speak quickly before understanding basic sentence structure.',
        example:
          'For instance, listening carefully to clear podcasts first helps you pick up natural phrases accurately from day one.',
        wrapUp:
          'For that reason, I think balanced input matters just as much as making mistakes.',
      },
    },
  },
  {
    id: 'stmt-12',
    category: 'Mindset',
    level: 'Intermediate',
    emoji: '🌱',
    statement: 'Having a small circle of close friends is better than knowing lots of people.',
    indoContext: 'Punya lingkaran teman dekat yang kecil lebih baik daripada punya banyak kenalan.',
    usefulVocab: [
      { word: 'genuine', meaning: 'tulus / apa adanya' },
      { word: 'rely on', meaning: 'mengandalkan di saat susah' },
      { word: 'network', meaning: 'jaringan relasi' },
    ],
    ideaHints: {
      agree: [
        'Lebih tulus, nggak capek jaga image, dan benar-benar ada saat kita lagi jatuh.',
        'Energi dan waktu kita cukup buat merawat hubungan yang mendalam.',
      ],
      disagree: [
        'Kenalan yang luas membuka peluang kerja, ide baru, dan perspektif hidup yang beragam.',
        'Kita bisa tetap punya 2 sahabat dekat sambil menjaga relasi luas di luar.',
      ],
    },
    modelAnswers: {
      agree: {
        point: "Personally, I'm on board with having a small circle of close, genuine friends.",
        reason: 'The main reason is that deep friendships give you real support you can rely on during hard weeks.',
        example:
          'For example, when I needed help moving apartments last month, my three closest friends showed up without hesitation.',
        wrapUp:
          "That's why I truly believe quality always beats quantity in friendship.",
      },
      disagree: {
        point: 'I have to disagree because knowing many people opens doors to fresh ideas and opportunities.',
        reason: 'This happens because a wider network connects you with different backgrounds, industries, and advice.',
        example:
          'Take job hunting as a real example: many great roles are shared through casual acquaintances, not only best friends.',
        wrapUp:
          'So overall, I still think building a wide circle is very valuable.',
      },
    },
  },
];
