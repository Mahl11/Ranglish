export const CRITIQUE_CATEGORIES = [
  'Semua',
  'Film & Serial',
  'Kebijakan',
  'Teknologi & AI',
  'Layanan & Kafe',
  'Kampus & Kerja',
];

export const CRITIQUE_TONES = [
  {
    id: 'gentle',
    label: 'Gentle',
    sub: 'Lembut & Empatik',
    badge: 'Ramah untuk teman & rekan tim',
    accentClass: 'bg-emerald-500 text-white border-emerald-500 shadow-sm',
    starters: {
      context: 'Recently, I had the chance to experience...',
      praise: 'I genuinely appreciate how...',
      critique: 'One small area that felt a bit challenging was...',
      suggest: 'Perhaps it could feel even smoother if...',
    },
  },
  {
    id: 'balanced',
    label: 'Balanced',
    sub: 'Objektif & Profesional',
    badge: 'Ideal untuk presentasi, IELTS, & review',
    accentClass: 'bg-[#5842f5] text-white border-[#5842f5] shadow-sm',
    starters: {
      context: 'Looking closely at this case...',
      praise: 'On the bright side, one clear strength is...',
      critique: 'However, a noticeable drawback is that...',
      suggest: 'Moving forward, a smarter approach would be...',
    },
  },
  {
    id: 'sharp',
    label: 'Sharp',
    sub: 'Tegas & Analitis',
    badge: 'Tajam tapi tetap logis & solutif',
    accentClass: 'bg-amber-500 text-zinc-950 border-amber-500 shadow-sm',
    starters: {
      context: 'To put things in context...',
      praise: 'Credit where credit is due, ... clearly works well.',
      critique: 'That being said, the core flaw here is that...',
      suggest: 'If this wants to succeed long term, it needs to...',
    },
  },
];

export const CPCS_GUIDE = {
  tagline: 'Rumus 4 langkah untuk mengkritik film, kebijakan, atau produk dengan elegan, diplomatis, dan solutif dalam Bahasa Inggris.',
  steps: [
    {
      code: 'C',
      title: 'Context',
      indoTitle: 'Konteks Singkat',
      desc: 'Sebutkan objek atau aturan apa yang sedang kamu bahas di kalimat pertama agar pendengar langsung nyambung.',
      starter: 'Recently, I watched / noticed...',
      badgeClass: 'bg-sky-500/15 text-sky-600 border-sky-500/30',
    },
    {
      code: 'P',
      title: 'Praise',
      indoTitle: 'Apresiasi Dulu',
      desc: 'Akui satu sisi positif atau niat baiknya. Pendengar langsung terbuka dan merasa kamu objektif, bukan sekadar komplain.',
      starter: 'On the bright side, I really appreciate...',
      badgeClass: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
    },
    {
      code: 'C',
      title: 'Critique',
      indoTitle: 'Kritik Spesifik',
      desc: 'Sampaikan celah atau masalah utamanya secara spesifik pakai kata penghubung halus, bukan menyerang secara emosional.',
      starter: 'However, one noticeable drawback is that...',
      badgeClass: 'bg-amber-500/15 text-amber-700 border-amber-500/30',
    },
    {
      code: 'S',
      title: 'Suggest',
      indoTitle: 'Saran Solutif',
      desc: 'Tutup kritik dengan usulan konkret agar terdengar berkelas, visioner, dan membangun.',
      starter: 'Moving forward, it would work much better if...',
      badgeClass: 'bg-[#5842f5]/15 text-[#5842f5] border-[#5842f5]/30',
    },
  ],
  softeners: [
    {
      phrase: 'That being said...',
      meaning: 'Meski begitu / Di sisi lain (halus sebelum mengkritik)',
    },
    {
      phrase: 'One noticeable drawback is that...',
      meaning: 'Salah satu kekurangan yang terasa adalah...',
    },
    {
      phrase: 'It tends to feel a bit too...',
      meaning: 'Cenderung terasa agak terlalu... (jauh lebih sopan daripada "it is bad")',
    },
    {
      phrase: 'Credit where credit is due...',
      meaning: 'Harus diakui kelebihannya / Salut untuk bagian ini...',
    },
    {
      phrase: 'A smarter approach would be...',
      meaning: 'Pendekatan yang lebih cerdas/tepat adalah...',
    },
    {
      phrase: 'It would be far more effective if...',
      meaning: 'Akan jauh lebih efektif jika...',
    },
  ],
  sampleContrast: {
    topic: 'Kebijakan kampus melarang HP & laptop di kelas',
    indo: '[C] Belakangan ini kampus melarang total HP dan laptop di kelas. [P] Sisi positifnya, mahasiswa jadi lebih fokus tanpa distraksi medsos. [C] Hanya saja, aturan ini menyamaratakan perangkat padahal banyak mahasiswa butuh laptop untuk mencatat cepat. [S] Ke depannya, lebih bijak kalau larangannya khusus HP saja sementara laptop tetap boleh dipakai belajar.',
    english:
      '[C] Recently, our campus banned all phones and laptops inside classrooms. [P] On the bright side, it definitely reduces social media distractions during lectures. [C] However, a major drawback is that many students rely on laptops to take structured notes. [S] Moving forward, a smarter approach would be banning phones only while still allowing laptops for study.',
  },
};

export const CRITIQUE_CASES = [
  {
    id: 'crit-1',
    category: 'Film & Serial',
    emoji: '🎬',
    level: 'Menengah',
    title: 'Film Visual Memukau, Alur Terburu-buru',
    scenario:
      'A big-budget sci-fi movie has jaw-dropping visuals and soundtrack, but the second half rushes major character arcs.',
    indoContext:
      'Film sci-fi berbiaya besar punya sinematografi dan musik kelas atas, tapi paruh kedua ceritanya terasa lompat-lompat.',
    usefulVocab: [
      { word: 'cinematography', meaning: 'tata kamera & visual film' },
      { word: 'uneven pacing', meaning: 'tempo alur cerita tidak seimbang' },
      { word: 'character arc', meaning: 'perkembangan karakter tokoh' },
      { word: 'hit emotionally', meaning: 'menyentuh secara emosional' },
    ],
    ideaHints: {
      praise: [
        'Efek visual, tata warna, dan sound design terasa sangat imersif di bioskop.',
        'Akting pemeran utama di paruh awal berhasil membangun rasa penasaran.',
      ],
      critique: [
        'Paruh kedua memadatkan terlalu banyak konflik sehingga perubahan emosi tokoh terasa mendadak.',
        'Ending terlihat terburu-buru demi durasi 2 jam.',
      ],
      suggest: [
        'Tambahkan 20–30 menit untuk memperdalam konflik, atau adaptasi jadi mini-series 6 episode.',
      ],
    },
    modelAnswer: {
      context:
        'I just watched the new sci-fi blockbuster that everyone has been praising online this week.',
      praise:
        'In terms of production, the cinematography and sound design were genuinely breathtaking on the big screen.',
      critique:
        'However, its biggest drawback was the uneven pacing in the final act, which made key character arcs feel rushed.',
      suggest:
        'In my view, a story this ambitious would work far better as a focused mini-series rather than squeezing everything into one movie.',
    },
  },
  {
    id: 'crit-2',
    category: 'Kebijakan',
    emoji: '🏫',
    level: 'Populer',
    title: 'Larangan Total HP & Laptop di Kelas',
    scenario:
      'A university bans all smartphones and laptops during lectures in the name of better classroom focus.',
    indoContext:
      'Kampus melarang total mahasiswa membuka HP maupun laptop selama jam kuliah agar lebih fokus.',
    usefulVocab: [
      { word: 'good intention', meaning: 'niat awal yang baik' },
      { word: 'a bit too rigid', meaning: 'terlalu kaku / kurang fleksibel' },
      { word: 'rely on', meaning: 'bergantung pada' },
      { word: 'middle ground', meaning: 'jalan tengah yang seimbang' },
    ],
    ideaHints: {
      praise: [
        'Mengurangi kebiasaan mahasiswa scrolling media sosial saat dosen sedang menjelaskan.',
      ],
      critique: [
        'Menyamaratakan HP dengan laptop menghambat mahasiswa yang mencatat atau membuka slide digital.',
      ],
      suggest: [
        'Larang penggunaan HP di kelas, tapi tetap izinkan laptop/tablet khusus untuk mencatat materi.',
      ],
    },
    modelAnswer: {
      context:
        'Recently, several departments introduced a strict rule banning all phones and laptops inside lecture halls.',
      praise:
        'On the bright side, I appreciate the intention because it clearly helps cut down on mindless scrolling during class.',
      critique:
        'That being said, a total ban feels a bit too rigid since many students rely on laptops for fast note-taking and reading slides.',
      suggest:
        'A smarter middle ground would be banning phones only while still allowing laptops in designated note-taking rows.',
    },
  },
  {
    id: 'crit-3',
    category: 'Teknologi & AI',
    emoji: '🤖',
    level: 'Hot Topic',
    title: 'Chatbot Layanan Pelanggan Full Otomatis',
    scenario:
      'An e-commerce app replaces all human support agents with an automated AI chatbot that loops generic replies.',
    indoContext:
      'Aplikasi belanja mengganti semua CS manusia dengan chatbot AI otomatis yang sering memberi jawaban muter-muter.',
    usefulVocab: [
      { word: 'instant response', meaning: 'balasan seketika / cepat' },
      { word: 'talk in circles', meaning: 'jawaban berputar-putar tanpa solusi' },
      { word: 'escalate', meaning: 'mengalihkan ke tingkat lanjut/manusia' },
      { word: 'hybrid system', meaning: 'sistem gabungan AI + manusia' },
    ],
    ideaHints: {
      praise: [
        'Membantu untuk pertanyaan sederhana 24 jam seperti cek resi atau jam operasional.',
      ],
      critique: [
        'Saat terjadi masalah refund atau barang rusak, bot gagal paham konteks dan tidak menyediakan tombol ke CS manusia.',
      ],
      suggest: [
        'Gunakan AI untuk filter awal, lalu wajib sediakan tombol instan "Hubungi Agen Manusia" untuk kasus mendesak.',
      ],
    },
    modelAnswer: {
      context:
        'Lately, a major shopping platform replaced its live support team with a fully automated AI chatbot.',
      praise:
        'Credit where credit is due, the bot gives instant answers for basic questions like tracking a package at midnight.',
      critique:
        'However, when an order arrives damaged, it tends to talk in circles and traps users without real empathy.',
      suggest:
        'It would be far more effective if the app used a hybrid system with an instant button to escalate urgent cases to a human agent.',
    },
  },
  {
    id: 'crit-4',
    category: 'Layanan & Kafe',
    emoji: '☕',
    level: 'Santai',
    title: 'Kafe Estetik Tapi Stopkontak Minim & Wi-Fi Lemot',
    scenario:
      'A viral cafe has gorgeous interior design and great coffee, yet offers almost no power outlets and unstable Wi-Fi.',
    indoContext:
      'Kafe hits viral di medsos karena desain estetik dan kopinya enak, tapi tidak ramah untuk kerja/belajar karena minim colokan dan Wi-Fi lambat.',
    usefulVocab: [
      { word: 'aesthetic vibe', meaning: 'suasana visual yang estetik' },
      { word: 'fall short on', meaning: 'kurang memenuhi di bagian...' },
      { word: 'reliable Wi-Fi', meaning: 'Wi-Fi yang stabil & dapat diandalkan' },
      { word: 'dedicated zone', meaning: 'area khusus yang dipisah' },
    ],
    ideaHints: {
      praise: [
        'Racikan kopi dan dekorasi pencahayaannya nyaman dan fotogenik untuk nongkrong.',
      ],
      critique: [
        'Banyak pengunjung bawa laptop kerja, tapi cuma ada 2 stopkontak dan sinyal Wi-Fi sering putus.',
      ],
      suggest: [
        'Sediakan zona khusus laptop dengan colokan + Wi-Fi stabil, atau beri keterangan jelas kalau kafe fokus untuk ngobrol santai.',
      ],
    },
    modelAnswer: {
      context:
        'I tried working from a newly trending cafe downtown that looks stunning all over social media.',
      praise:
        'Honestly, the espresso was great and the warm wooden interior created a really welcoming vibe.',
      critique:
        'That being said, it fell short on practicality because there were barely any power outlets and the Wi-Fi kept dropping.',
      suggest:
        'Perhaps they could set up one dedicated work-friendly corner with outlets and reliable Wi-Fi so both remote workers and casual guests stay happy.',
    },
  },
  {
    id: 'crit-5',
    category: 'Kampus & Kerja',
    emoji: '📅',
    level: 'Realistis',
    title: 'Rapat Mendadak di Luar Jam Kerja / Kuliah',
    scenario:
      'A team leader frequently schedules "quick 15-minute" online meetings at 9 PM without an advance agenda.',
    indoContext:
      'Ketua tim/organisasi sering mengadakan rapat online dadakan jam 9 malam tanpa agenda tertulis sebelumnya.',
    usefulVocab: [
      { word: 'dedication', meaning: 'dedikasi / kesungguhan kerja' },
      { word: 'blur boundaries', meaning: 'mengaburkan batas waktu pribadi' },
      { word: 'async update', meaning: 'laporan tertulis tanpa harus live meeting' },
      { word: 'clear agenda', meaning: 'agenda rapat yang jelas' },
    ],
    ideaHints: {
      praise: [
        'Terlihat semangat ingin menjaga koordinasi tim tetap cepat dan sigap.',
      ],
      critique: [
        'Rapat malam mendadak menguras energi istirahat dan sering melebar jadi 1 jam karena tanpa agenda.',
      ],
      suggest: [
        'Ganti update ringan jadi pesan tertulis (async) dan batasi rapat hanya di jam produktif dengan agenda minimal sehari sebelumnya.',
      ],
    },
    modelAnswer: {
      context:
        'In many student clubs and remote teams, leaders often call late-night online meetings for "quick updates."',
      praise:
        'I genuinely appreciate their dedication to keeping everyone aligned and solving problems fast.',
      critique:
        'However, unscheduled evening calls blur personal boundaries and usually drag on much longer when there is no clear agenda.',
      suggest:
        'Moving forward, a healthier approach would be using short async text updates for routine checks and booking live calls during daytime hours.',
    },
  },
  {
    id: 'crit-6',
    category: 'Kebijakan',
    emoji: '🚇',
    level: 'Hot Topic',
    title: 'Tarif Parkir Naik Drastis Tanpa Upgrade Transportasi Umum',
    scenario:
      'A city doubles parking fees in business districts to reduce traffic, yet feeder buses remain rare and delayed.',
    indoContext:
      'Pemerintah kota menaikkan tarif parkir 2x lipat untuk mengurangi macet, tapi bus penghubung masih jarang dan sering telat.',
    usefulVocab: [
      { word: 'sustainability', meaning: 'keberlanjutan lingkungan' },
      { word: 'viable alternative', meaning: 'pilihan pengganti yang layak' },
      { word: 'disproportionately hit', meaning: 'berdampak paling berat pada...' },
      { word: 'phased rollout', meaning: 'penerapan bertahap' },
    ],
    ideaHints: {
      praise: [
        'Tujuan mengurangi kemacetan dan polusi kendaraan pribadi sangat layak didukung.',
      ],
      critique: [
        'Kenaikan tarif langsung memberatkan pekerja harian saat alternatif transportasi umumnya belum andal.',
      ],
      suggest: [
        'Perbanyak dulu jadwal bus penghubung tepat waktu, lalu terapkan kenaikan parkir secara bertahap.',
      ],
    },
    modelAnswer: {
      context:
        'Recently, the city announced plans to double downtown parking fees in order to tackle heavy traffic.',
      praise:
        'On the bright side, encouraging people to drive less is a positive step toward cleaner air and greener streets.',
      critique:
        'Unfortunately, this policy puts an unfair burden on daily commuters because local feeder buses are still infrequent and unpredictable.',
      suggest:
        'A smarter sequence would be upgrading bus frequency first, then rolling out higher parking rates in gradual phases.',
    },
  },
  {
    id: 'crit-7',
    category: 'Film & Serial',
    emoji: '📺',
    level: 'Santai',
    title: 'Serial Populer Dipaksa Lanjut Season 4',
    scenario:
      'A beloved thriller series wrapped up nicely in Season 2, yet the studio stretched the story into Season 4 with repetitive twists.',
    indoContext:
      'Serial thriller favorit sebenarnya sudah tamat rapi di Season 2, tapi terus diperpanjang sampai Season 4 dengan konflik berulang.',
    usefulVocab: [
      { word: 'captivating premise', meaning: 'ide awal cerita yang memikat' },
      { word: 'drag out', meaning: 'mengulur-ulur cerita' },
      { word: 'repetitive twist', meaning: 'kejutan plot yang diulang-ulang' },
      { word: 'spin-off', meaning: 'cerita sempalan karakter lain' },
    ],
    ideaHints: {
      praise: [
        'Musim 1–2 sangat menegangkan dan chemistry antar tokohnya bikin penonton setia.',
      ],
      critique: [
        'Alur di Season 4 terasa mengulang formula lama sehingga kehilangan kejutan dan bobot emosionalnya.',
      ],
      suggest: [
        'Berani tamatkan seri utama tepat waktu, lalu kembangkan universe-nya lewat spin-off atau prekuel singkat.',
      ],
    },
    modelAnswer: {
      context:
        'Look at how several hit thriller shows get renewed past Season 4 long after resolving their main mystery.',
      praise:
        'To be fair, the original cast and captivating premise deserved huge praise during the first two seasons.',
      critique:
        'That being said, dragging the plot out creates repetitive twists that slowly weaken a once-brilliant ending.',
      suggest:
        'Rather than stretching the core storyline endlessly, studios should let strong shows end cleanly and explore fresh spin-offs instead.',
    },
  },
  {
    id: 'crit-8',
    category: 'Teknologi & AI',
    emoji: '📱',
    level: 'Populer',
    title: 'Aplikasi Belajar Terlalu Banyak Notifikasi Maksa',
    scenario:
      'A language learning app uses guilt-trip push notifications every few hours just to force users to protect their streak.',
    indoContext:
      'Aplikasi belajar mengirim notifikasi bernada memaksa berkali-kali dalam sehari demi menjaga streak harian.',
    usefulVocab: [
      { word: 'stay consistent', meaning: 'tetap konsisten' },
      { word: 'guilt-trip', meaning: 'membuat merasa bersalah' },
      { word: 'notification fatigue', meaning: 'kelelahan karena kebanyakan notifikasi' },
      { word: 'customizable reminder', meaning: 'pengingat yang bisa diatur sendiri' },
    ],
    ideaHints: {
      praise: [
        'Pengingat harian membantu pelajar yang sibuk supaya tidak lupa latihan 5 menit.',
      ],
      critique: [
        'Pesan bernada menyalahkan dan frekuensi tinggi malah memicu stres lalu bikin pengguna mute/uninstall.',
      ],
      suggest: [
        'Ganti notifikasi dengan 1 pengingat ramah pada jam pilihan user plus fitur streak freeze yang adil.',
      ],
    },
    modelAnswer: {
      context:
        'Many modern study apps rely on multiple push notifications a day to remind users about their daily streak.',
      praise:
        'On the positive side, gentle reminders really help busy learners build a consistent five-minute habit.',
      critique:
        'However, sending guilt-trip alerts every few hours creates notification fatigue and actually makes learning feel like a chore.',
      suggest:
        'It would be much healthier if apps limited alerts to one friendly daily nudge at a user-chosen time.',
    },
  },
  {
    id: 'crit-9',
    category: 'Kampus & Kerja',
    emoji: '🎓',
    level: 'Populer',
    title: 'Bobot Nilai Kelompok Sama Rata Padahal Kontribusi Beda',
    scenario:
      'A course gives every group member the exact same final grade even when one student disappears until the presentation day.',
    indoContext:
      'Mata kuliah memberi nilai tugas kelompok sama persis untuk semua anggota walau ada yang menghilang hingga hari presentasi.',
    usefulVocab: [
      { word: 'teamwork', meaning: 'kerja sama tim' },
      { word: 'free-rider problem', meaning: 'masalah penumpang gelap / titip nama' },
      { word: 'peer evaluation', meaning: 'penilaian kontribusi antar anggota tim' },
      { word: 'fair accountability', meaning: 'akuntabilitas yang adil' },
    ],
    ideaHints: {
      praise: [
        'Tugas kelompok penting untuk melatih koordinasi, komunikasi, dan pembagian peran.',
      ],
      critique: [
        'Penilaian tanpa cek kontribusi memicu free-rider dan menurunkan semangat mahasiswa yang bekerja keras.',
      ],
      suggest: [
        'Sisipkan form evaluasi rekan (peer review) singkat atau log kontribusi individu di penilaian akhir.',
      ],
    },
    modelAnswer: {
      context:
        'At many universities, group assignments still award one identical score to every member on the list.',
      praise:
        'I truly value group projects because they teach real-world collaboration and communication under deadlines.',
      critique:
        'However, grading everyone blindly encourages the free-rider problem and feels discouraging to students who carry the workload.',
      suggest:
        'Adding a brief peer evaluation and individual task log would keep the assessment fair while preserving teamwork.',
    },
  },
  {
    id: 'crit-10',
    category: 'Layanan & Kafe',
    emoji: '🛍️',
    level: 'Realistis',
    title: 'Restoran Wajib Scan QR Menu Padahal Sinyal Susah',
    scenario:
      'A restaurant removes all printed menus and forces every guest to order via a slow QR web page in a low-signal basement.',
    indoContext:
      'Restoran menghapus semua buku menu fisik dan mewajibkan pesan lewat QR web di ruangan yang sinyalnya susah.',
    usefulVocab: [
      { word: 'streamline orders', meaning: 'mempercepat proses pemesanan' },
      { word: 'weak signal', meaning: 'sinyal internet lemah' },
      { word: 'elderly guests', meaning: 'tamu lansia / orang tua' },
      { word: 'printed backup', meaning: 'menu cetak cadangan' },
    ],
    ideaHints: {
      praise: [
        'Sistem QR membantu dapur menerima pesanan langsung dan mengurangi salah catat saat jam ramai.',
      ],
      critique: [
        'Menghilangkan menu fisik total merepotkan orang tua, baterai HP habis, atau saat jaringan lemah.',
      ],
      suggest: [
        'Tetap sediakan beberapa buku menu cetak di meja kasir/pelayan sebagai opsi cadangan yang ramah semua tamu.',
      ],
    },
    modelAnswer: {
      context:
        'More restaurants now replace printed menus entirely with QR-code web ordering, even inside basement dining rooms.',
      praise:
        'Credit where credit is due, digital ordering helps kitchens process tickets faster and reduces mistakes during rush hour.',
      critique:
        'That being said, forcing QR-only menus creates frustration when cell reception is weak or when older guests prefer reading paper.',
      suggest:
        'Keeping a few laminated printed menus available upon request would give guests the best of both convenience and hospitality.',
    },
  },
];
