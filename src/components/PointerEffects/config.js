/**
 * Konfigurasi terpusat untuk modul PointerEffects.
 * Ubah angka atau warna di sini untuk menyesuaikan tampilan tiap efek.
 */
export const CONFIG = {
  // Lapisan z-index tinggi agar di atas konten, tetapi tetap di bawah modal (z-[9998]) dan drawer (z-[9999])
  Z_INDEX: 9990,

  // Palet warna sesuai tema Ranglish (ungu/indigo utama, hijau Agree, oranye aksen)
  COLORS: {
    primary: '#5842f5', // Ungu/indigo utama
    primaryLight: '#7c6cf0', // Ungu muda
    agree: '#10b981', // Hijau (I Agree)
    disagree: '#ef4444', // Merah (I Disagree)
    disagreeMuted: '#64748b', // Abu-abu netral
    accent: '#f59e0b', // Oranye aksen
    gradient: ['#5842f5', '#f59e0b'], // Gradasi ungu-oranye
    palette: ['#5842f5', '#7c6cf0', '#10b981', '#f59e0b', '#fb923c'], // Warna acak partikel
    bubbleRainbow: [
      'rgba(88, 66, 245, 0.55)',
      'rgba(14, 165, 233, 0.55)',
      'rgba(16, 185, 129, 0.55)',
      'rgba(245, 158, 11, 0.55)',
    ],
  },

  // EFEK 1: Jejak Bintang Kecil
  STAR_TRAIL: {
    maxParticles: 25, // Batas maksimal partikel bintang aktif di layar
    minSize: 8, // Ukuran minimal bintang (px)
    maxSize: 18, // Ukuran maksimal bintang (px)
    durationMs: 700, // Durasi hidup bintang sebelum memudar dan dihapus (ms)
    spawnDistance: 16, // Jarak minimal gerak pointer untuk memunculkan bintang baru (px)
    fallSpeedMin: 0.45, // Kecepatan jatuh minimal (px/frame)
    fallSpeedMax: 1.15, // Kecepatan jatuh maksimal (px/frame)
    spinSpeedMax: 5, // Kecepatan putar maksimal (derajat/frame)
  },

  // EFEK 2: Kursor Cincin Kontekstual
  CONTEXTUAL_RING: {
    lerp: 0.15, // Kehalusan gerakan mengikuti pointer (0.05 = lambat, 0.3 = cepat)
    baseSize: 30, // Diameter cincin standar (px)
    hoverScale: 1.5, // Pembesaran cincin saat menyorot tombol/kartu/menu
    clickBounceDurationMs: 320, // Durasi animasi pantulan klik (1 -> 0.8 -> 1.1 -> 1)
    textBarWidth: 3, // Lebar garis vertikal saat di atas input teks (px)
    textBarHeight: 24, // Tinggi garis vertikal saat di atas input teks (px)
    dotSize: 5, // Ukuran titik oranye di tengah cincin (px)
    icons: {
      sound: '🔊',
      agree: '👍',
      disagree: '👎',
      depends: '⚖️',
    },
  },

  // EFEK 3: Konfeti Saat Aksi Berhasil
  CONFETTI: {
    particleCount: 20, // Jumlah partikel konfeti tiap kali dipicu
    durationMs: 1000, // Durasi konfeti hingga memudar dan dihapus (ms)
    gravity: 0.28, // Tarikan gravitasi ke bawah (px/frame^2)
    minSpeed: 3.2, // Kecepatan awal minimal ledakan
    maxSpeed: 7.5, // Kecepatan awal maksimal ledakan
    minSize: 5, // Ukuran minimal potongan konfeti (px)
    maxSize: 9, // Ukuran maksimal potongan konfeti (px)
    drag: 0.985, // Hambatan udara per frame
    maxActive: 100, // Batas pengaman total partikel konfeti bersamaan
  },

  // EFEK 4: Riak (Ripple) Pada Tombol Suara
  SOUND_RIPPLE: {
    ringCount: 3, // Jumlah lingkaran riak bertahap (2-3 lingkaran)
    staggerMs: 110, // Jeda antar lingkaran riak (ms)
    durationMs: 650, // Durasi tiap lingkaran menyebar dan memudar (ms)
    startSize: 14, // Diameter awal lingkaran (px)
    maxSize: 92, // Diameter maksimal saat menyebar (px)
    borderWidth: 2, // Ketebalan garis riak (px)
  },

  // EFEK 5: Gelembung Melayang
  BUBBLES: {
    maxBubbles: 20, // Batas maksimal gelembung aktif di layar
    minSize: 20, // Diameter minimal gelembung (px)
    maxSize: 50, // Diameter maksimal gelembung (px)
    spawnDistance: 36, // Jarak gerak pointer untuk memunculkan gelembung baru (px)
    riseSpeedMin: 0.6, // Kecepatan naik minimal (px/frame)
    riseSpeedMax: 1.35, // Kecepatan naik maksimal (px/frame)
    sineAmpMin: 10, // Amplitudo ayunan kiri-kanan minimal (px)
    sineAmpMax: 24, // Amplitudo ayunan kiri-kanan maksimal (px)
    sineFreqMin: 0.0022, // Frekuensi gelombang sinus minimal
    sineFreqMax: 0.0045, // Frekuensi gelombang sinus maksimal
    lifeMs: 4200, // Durasi hidup gelembung sebelum menghilang alami (ms)
    splashCount: 6, // Jumlah percikan air saat gelembung pecah
    splashDurationMs: 420, // Durasi animasi percikan pecah (ms)
    touchPadding: 4, // Toleransi jarak sentuh pointer untuk memecahkan gelembung (px)
  },

  // EFEK LOVE LOVE: Hati Melayang
  LOVE_TRAIL: {
    maxParticles: 25, // Batas maksimal partikel love aktif di layar
    minSize: 10, // Ukuran minimal ikon love (px)
    maxSize: 20, // Ukuran maksimal ikon love (px)
    durationMs: 850, // Durasi hidup partikel love sebelum memudar (ms)
    spawnDistance: 20, // Jarak gerak pointer untuk memunculkan love baru (px)
    riseSpeedMin: 0.7, // Kecepatan melayang naik minimal (px/frame)
    riseSpeedMax: 1.5, // Kecepatan melayang naik maksimal (px/frame)
    swayAmp: 10, // Amplitudo goyangan kiri-kanan (px)
    clickBurstCount: 6, // Jumlah love kecil yang meletup saat klik/tap
    colors: ['#f43f5e', '#ec4899', '#fb7185', '#ff4d8d', '#c084fc'], // Palet pink/merah/lilac
  },
};
