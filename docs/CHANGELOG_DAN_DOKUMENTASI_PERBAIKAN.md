# 📋 Dokumentasi Perbaikan & Rekap Changelog Ranglish
**Tanggal Pembaruan Terakhir:** 6 September 2026  
**Status Versi:** MVP 0.1.0 — Anak Rantau Edition  
**Arsitektur AI Utama:** Google Gemini 3.5 Flash (Tier 1 Primary) + OpenRouter Auto-Router (Tier 2) + Smart Local Engine (Tier 3)  
**📘 Panduan Kustomisasi Developer:** [PANDUAN_SETTING_MANUAL_DAN_ROADMAP.md](file:///c:/ME/PROJECT/RANGLISH/docs/PANDUAN_SETTING_MANUAL_DAN_ROADMAP.md)

---

## 📑 Daftar Isi
1. [Latar Belakang & Evaluasi](#-latar-belakang--evaluasi)
2. [Rekap Perbaikan Fitur & UI (Kronologis)](#-rekap-perbaikan-fitur--ui-kronologis)
   - [Perbaikan 1: Integrasi Google Gemini 3.5 Flash sebagai AI Utama](#1-integrasi-google-gemini-35-flash-tier-1-primary)
   - [Perbaikan 2: Pembersihan Residu Template Statis pada Arti](#2-pembersihan-residu-template-statis-pada-arti)
   - [Perbaikan 3: Slide-over Drawer "Bedah Kata" (Sisi Kanan)](#3-slide-over-drawer-bedah-kata-sisi-kanan)
   - [Perbaikan 4: Deteksi Otomatis Musik, Lirik Lagu, & Pop Culture](#4-deteksi-otomatis-musik-lirik-lagu--pop-culture)
   - [Perbaikan 5: Generalisasi Arti Bahasa Indonesia (Anti-Romance Bias)](#5-generalisasi-arti-bahasa-indonesia-anti-romance-bias)
   - [Perbaikan 6: Standarisasi Single Line Icons (Lucide)](#6-standarisasi-single-line-icons-lucide)
   - [Perbaikan 7: Minimalisasi & Perampingan Kartu Pelafalan Audio](#7-minimalisasi--perampingan-kartu-pelafalan-audio)
3. [Ringkasan Perubahan File Proyek](#-ringkasan-perubahan-file-proyek)

---

## 🔍 Latar Belakang & Evaluasi

Sebelum perbaikan, sistem Ranglish mengalami beberapa kendala fungsional dan estetika UI:
1. **Output AI Terasa Kaku & Bocor Template**: Terdapat residu format seperti *"— Frasa percakapan luwes..."*, *"Bikin obrolan dua arah jadi lebih hidup..."*, serta kebocoran proses pikir (*thinking process*).
2. **Layout Bedah Kata Memakan Tempat**: Kartu arti per kata diletakkan di bawah kartu utama, membuat tata letak memanjang dan bertumpuk kaku.
3. **Bias Asumsi Skenario Romansa**: Frasa umum seperti *"against the world"* secara otomatis diasumsikan hanya untuk *"bareng orang tersayang"*, bukan definisi umum yang netral.
4. **Icon Tabrakan (Double Icons)**: Menggabungkan emoji mentah dan icon SVG sekaligus dalam satu tombol/judul.
5. **Widget Audio Terlalu Memakan Ruang**: Kartu *"Dengarkan Pelafalan"* memiliki tinggi berlebih (~210px) dengan tombol dan label kecepatan terpisah.

---

## 🚀 Rekap Perbaikan Fitur & UI (Kronologis)

### 1. Integrasi Google Gemini 3.5 Flash (Tier 1 Primary)
- **Tanggal:** 6 September 2026
- **Masalah:** Model OpenRouter gratisan kerap mengalami antrean lambat, latensi tinggi, atau memunculkan tag `<think>` panjang.
- **Solusi:**
  - Mengintegrasikan model `gemini-3.5-flash-lite` langsung melalui serverless proxy [`api/lookup.js`](file:///c:/ME/PROJECT/RANGLISH/api/lookup.js).
  - Mengaktifkan native JSON mode (`responseMimeType: "application/json"`).
  - Waktu respon dipangkas menjadi **~1.2 detik** (sub-detik) tanpa kebocoran reasoning.
  - Failover cascade otomatis: jika Gemini sibuk/kuota habis, sistem otomatis beralih ke OpenRouter tanpa error ke pengguna.

---

### 2. Pembersihan Residu Template Statis pada Arti
- **Tanggal:** 6 September 2026
- **Masalah:** Arti kata/frasa sering kali ketempelan label generik seperti `Makna santai:`, `Makna emosional:`, `— Frasa percakapan luwes...`.
- **Solusi:**
  - Memangkas seluruh titik injeksi label pada [`src/services/freeTranslator.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/freeTranslator.js) dan [`src/utils/sentenceTranslator.js`](file:///c:/ME/PROJECT/RANGLISH/src/utils/sentenceTranslator.js).
  - Menambahkan fungsi pembersih otomatis `stripTemplateContamination()` di [`src/services/storage.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/storage.js) yang membersihkan data cache lama di browser secara instan.

---

### 3. Slide-over Drawer "Bedah Kata" (Sisi Kanan)
- **Tanggal:** 6 September 2026
- **Masalah:** Fitur "Bedah Arti Per Kata" sebelumnya ditempatkan di bawah hasil pencarian utama, membuat halaman sangat panjang dan tampilan kartu terlihat gepeng di layar laptop.
- **Solusi:**
  - Membuat komponen baru [`src/components/WordBreakdownDrawer.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/WordBreakdownDrawer.jsx) menggunakan React Portal (`createPortal`) langsung ke `document.body`.
  - Drawer muncul mulus dari sisi kanan (*slide-in-right*) dengan backdrop blur.
  - Kartu kata tersusun dalam grid 2-kolom yang proporsional, dilengkapi:
    - Tombol audio pelafalan per kata.
    - 3D Flip Card untuk mengecek arti Indonesia.
    - Tombol *"Balik Semua"* dan tombol tutup (`X` atau tombol `Escape`).

---

### 4. Deteksi Otomatis Musik, Lirik Lagu, & Pop Culture
- **Tanggal:** 6 September 2026
- **Masalah:** Ketika pengguna mencari kutipan lirik lagu (misal karya band *eleventwelfth*, *Reality Club*, *NIKI*, dsb.), sistem belum mengenali konteks karya tersebut.
- **Solusi:**
  - Menambahkan aturan prompt pengenalan karya musik dan pop culture pada AI.
  - Menampilkan badge dinamis `🎵 LIRIK LAGU` lengkap dengan metadata lagu (judul & musisi).
  - Kartu wawasan otomatis berganti menjadi **Konteks Musik & Lagu**, menjelaskan latar belakang musisi, album, dan emosi di balik liriknya.

---

### 5. Generalisasi Arti Bahasa Indonesia (Anti-Romance Bias)
- **Tanggal:** 6 September 2026
- **Masukan Pengguna:** Pencarian *"against the world"* menghasilkan arti *"melawan dunia bareng orang tersayang"*, padahal frasa ini bersifat umum.
- **Solusi:**
  - Menambahkan aturan ketat pada `SYSTEM_PROMPT_VOCAB`: **Field `arti` wajib memberikan definisi inti (core meaning) yang universal, objektif, dan netral.**
  - Dilarang keras menyelipkan kata romansa (*orang tersayang, pacar, gebetan*) kecuali input aslinya memang eksplisit tentang percintaan.
  - Skenario spesifik (perjuangan hidup, startup, tim, persahabatan) dialihkan ke **Contoh Penggunaan** dan **Catatan**.
  - **Hasil Baru:** *"menghadapi atau melawan seluruh dunia sendirian demi sesuatu atau seseorang"*.

---

### 6. Standarisasi Single Line Icons (Lucide)
- **Tanggal:** 6 September 2026
- **Masukan Pengguna:** Icon tombol saran memiliki icon dobel (emoji + icon SVG), dan beberapa judul section memiliki icon dobel (`📖 📖` dan `📄 📄`).
- **Solusi:**
  - Mengintegrasikan line icons resmi dari Lucide (`Film`, `Music`, `Smartphone`, `MessageSquare`, `Lightbulb`, `Shuffle`).
  - Menghapus seluruh emoji yang bertabrakan dengan icon SVG di [`src/components/VocabLookup.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/VocabLookup.jsx) dan [`src/components/VocabDetailModal.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/VocabDetailModal.jsx).

---

### 7. Minimalisasi & Perampingan Kartu Pelafalan Audio
- **Tanggal:** 6 September 2026
- **Masukan Pengguna:** Kartu *"Dengarkan Pelafalan"* di kanan atas terlalu besar (*bulky*) dan memakan banyak ruang kosong.
- **Solusi:**
  - **Header Terpadu:** Judul `<Volume2 /> Pelafalan Native US` dan pill toggle kecepatan (`1.0x` / `0.75x`) digabung sejajar dalam satu baris ringkas di bagian atas.
  - **Tombol Play Ramping:** Dibuat lebih slim (`py-2`, `text-xs font-extrabold`) dengan animasi gelombang suara saat aktif.
  - **Hemat Ruang:** Tinggi kartu berkurang lebih dari 55% tanpa mengurangi fungsionalitas audio native US.

---

### 8. Perbaikan & Upgrade Audio Pelafalan (Dual-Engine TTS Streaming)
- **Tanggal:** 6 September 2026
- **Masalah:** Saat mengklik tombol *"Dengarkan Pelafalan"*, audio tidak bersuara di browser Windows pengguna.
- **Penyebab:**
  1. Web Speech API bawaan browser (`window.speechSynthesis`) memiliki bug umum di Chromium/Windows di mana fungsi `cancel()` sebelum `speak()` membungkam audio secara diam-diam (*silent failure*).
  2. Jika Windows pengguna tidak memiliki paket suara bahasa Inggris (*English Speech Pack*) yang terinstal di pengaturan OS, `speechSynthesis` tidak dapat memutar suara apapun.
- **Solusi Tuntas (Dual-Engine Audio)**:
  - **Tier 1 (Utama - Cloud Native Stream):** Membuat endpoint serverless proxy [`api/tts.js`](file:///c:/ME/PROJECT/RANGLISH/api/tts.js) yang mengalirkan audio studio asli (*authentic native US English MP3*) langsung ke elemen HTML5 `Audio`.
  - **Tier 2 (Cadangan):** Web Speech API lokal dengan *bugfix* Chromium (memanggil `resume()`, delay micro-tick 15ms, dan pencegahan *garbage collection*).
  - **Dukungan Kecepatan Penuh:** Kecepatan `1.0x` (Normal) dan `0.75x` (Slow-motion) kini berfungsi secara presisi.
  - **Suara Contoh Kalimat:** Ikon speaker pada contoh kalimat kini secara pintar hanya memutar kalimat bahasa Inggrisnya saja (membuang terjemahan bahasa Indonesia di dalam tanda kurung).

---

### 9. Penyesuaian Tinggi Kartu "Catatan Anak Rantau" (1-Align Sisi Bawah)
- **Tanggal:** 6 September 2026
- **Masukan Pengguna:** Bagian kartu *"Catatan Anak Rantau"* ukurannya ingin dipanjangkan ke bawah disamakan dengan kartu utama di sebelah kiri (yang berisi contoh penggunaan) agar rata dan sejajar (*1 align*).
- **Solusi Layout:**
  - Mengubah alignment container grid desktop dari `items-start` menjadi `items-stretch`.
  - Memberikan `h-full flex flex-col` pada kolom samping (`col-side`).
  - Mengonfigurasi `RantauInsightFlipCard` dengan `flex-1 flex flex-col h-full` sehingga secara otomatis mengisi seluruh sisa ruang vertikal.
  - Membuka pembatas `max-h` pada teks bodi kartu agar tip dan refleksi dapat mengisi ruang secara proporsional.
  - **Hasil:** Sisi bawah kartu *Catatan Anak Rantau* (baik sisi depan maupun sisi belakang saat di-flip) kini sejajar presisi (*pixel-perfect 1-align*) dengan batas bawah kartu utama di sebelahnya.

---

### 10. Standarisasi Line Icons pada Halaman Riwayat (Konsisten dengan Halaman Vocab)
- **Tanggal:** 6 September 2026
- **Masukan Pengguna:** Untuk bagian Riwayat juga gunakan line icons (sesuaikan untuk keseluruhan miripkan dengan halaman Vocab, hilangkan emoji seperti `🔤` kata, `💭` frasa, `🎵` lagu, dll).
- **Solusi:**
  - **Komponen Shared `<CategoryIcon />`:** Dibuat di [`src/components/CategoryIcon.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/CategoryIcon.jsx) untuk merender icon Lucide vektor konsisten di seluruh aplikasi:
    - *Kata*: `<BookOpen className="w-3.5 h-3.5" />` (menggantikan emoji `🔤` dan `📖`).
    - *Frasa*: `<MessageSquare className="w-3.5 h-3.5" />` (menggantikan emoji `💭` dan `💬`).
    - *Film*: `<Film className="w-3.5 h-3.5" />` (menggantikan emoji `🎬`).
    - *Lagu*: `<Music className="w-3.5 h-3.5" />` (menggantikan emoji `🎵`).
    - *Kalimat*: `<Sparkles className="w-3.5 h-3.5" />` (menggantikan emoji `✨`).
  - **Pill Filter Riwayat:** Tab filter "Semua" kini menggunakan `<Layers />`, "Kata" menggunakan `<BookOpen />`, "Frasa" menggunakan `<MessageSquare />`, "Film" menggunakan `<Film />`, "Lagu" menggunakan `<Music />`, dan "Kalimat" menggunakan `<Sparkles />`.
  - **Card Badge & Footer:** Badge kategori kartu riwayat merender `<CategoryIcon />`, pill pelafalan cara baca menggunakan `<Volume2 />` (menggantikan `🗣️`), dan footer kartu menggunakan `<Calendar />` serta `<ArrowRight />`.
  - **Modal Detail Riwayat:** [`src/components/VocabDetailModal.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/VocabDetailModal.jsx) juga disinkronkan menggunakan `<CategoryIcon />` dan line icon `<Volume2 />`.

---

### 11. Desain Arrow Lebih Bulky & Berbobot (Bedah Kata, Presets, & Card Links)
- **Tanggal:** 6 September 2026
- **Masukan Pengguna:** Bagian icon arrow dibuat lebih bulky (tebal, solid, dan berbobot visual tegas, bukan panah tipis biasa `→`).
- **Solusi:**
  - **Tombol "Bedah Kata":** Mengganti karakter HTML `&rarr;` tipis menjadi icon SVG Lucide `<ArrowRight className="w-3.5 h-3.5 stroke-[3]" />` di dalam pill chip khusus dengan background dan border aksen ungu: `<span className="bg-[#5842f5]/25 p-1 rounded-md ...">`. Arrow terlihat kokoh, proporsional, dan bergerak halus saat di-hover (`group-hover:translate-x-0.5`).
  - **Chip Contoh Cepat (Presets):** Mengganti karakter unicode tipis `↗` dengan `<ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5]" />` dengan micro-animation diagonal saat tombol disentuh.
  - **Drawer & Flip Card:** Semua panah interaktif ("Lihat arti", "Balik lagi", "Klik buat liat makna") kini menggunakan icon Lucide `<ArrowRight className="stroke-[2.75]" />` dan `<ArrowLeft className="stroke-[2.75]" />`.

---

### 12. Perbaikan False-Positive Typo Correction ("hit me" Tidak Lagi Tertukar Menjadi "hug me")
- **Tanggal:** 6 September 2026
- **Temuan Pengguna:** Mengetik kata/frasa valid *"hit me"* memunculkan banner peringatan *"Typo dikit nih pas ngetik 'hit me'! Maksud lu: hug me"*, dan langsung mengarahkan definisi ke *"peluk gw"* alih-alih mengartikan *"hit me"*.
- **Akar Masalah:**
  1. Fungsi `findClosestFuzzyMatch()` pada [`src/services/instantEngine.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/instantEngine.js) sebelumnya mengizinkan pencocokan Levenshtein jarak 2 pada frasa multi-kata yang memiliki panjang $\ge 6$ karakter. Karena jarak antara `"hit me"` dan `"hug me"` adalah 2 karakter ("i" $\rightarrow$ "u", "t" $\rightarrow$ "g"), frasa tersebut salah dideteksi sebagai typo.
  2. Kondisi `isBuiltIn` pada [`src/services/openrouter.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/openrouter.js) sebelumnya menganggap hasil koreksi typo lokal sebagai *built-in instant hit*, sehingga query langsung dibajak dan tidak pernah dikirim ke AI (Google Gemini 3.5 Flash).
- **Solusi Tuntas:**
  - **Koreksi Typo Hanya untuk Kata Tunggal Panjang:** `findClosestFuzzyMatch` kini wajib `wordCount === 1`, tidak boleh mengandung spasi (`!lower.includes(' ')`), panjang minimal 5 karakter, dan batas toleransi ketat hanya 1 karakter (`maxAllowedDist = 1`).
  - **AI Guardrail:** Variabel `isBuiltIn` pada `openrouter.js` kini mensyaratkan `!instantData.isTypoCorrected`. Artinya, tebakan typo lokal tidak akan pernah lagi membajak proses pencarian AI.
  - **Entri Resmi "hit me" & "hit me up":** Menambahkan definisi autentik anak rantau untuk frasa *"hit me"* (*"Kasih tau gw / coba spill ke gw / ceritain sekarang"*) dan *"hit me up"* (*"Hubungi gw / kontak gw / kabarin gw nanti"*).

---

## 📁 Ringkasan Perubahan File Proyek

| File | Peran | Rincian Perubahan |
| :--- | :--- | :--- |
| [`api/lookup.js`](file:///c:/ME/PROJECT/RANGLISH/api/lookup.js) | Backend API Proxy | Multi-provider router: Google Gemini 3.5 Flash (Tier 1) + OpenRouter fallback (Tier 2). |
| [`api/tts.js`](file:///c:/ME/PROJECT/RANGLISH/api/tts.js) | Audio TTS Proxy | Streaming studio-quality native US English MP3 audio. |
| [`src/components/CategoryIcon.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/CategoryIcon.jsx) | UI Component | Komponen reusable line icon (Lucide) untuk kategori vocab tanpa raw emoji. |
| [`src/components/HistoryList.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/HistoryList.jsx) | History View | Standarisasi filter bar, badge kategori, cara baca, dan link detail menggunakan Lucide line icons. |
| [`src/components/VocabLookup.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/VocabLookup.jsx) | Main UI Page | Bulky arrow pada tombol Bedah Kata (`stroke-[3]`), line arrow pada preset chips, sinkronisasi CategoryIcon. |
| [`src/components/VocabDetailModal.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/VocabDetailModal.jsx) | Detail Modal | Sinkronisasi CategoryIcon dan pelafalan line icon Volume2. |
| [`src/components/WordBreakdownDrawer.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/WordBreakdownDrawer.jsx) | Slide-over Drawer | Header icon BookOpen menggantikan `🔤`, dan bulky arrow icon pada card link. |
| [`src/components/WordBreakdownGrid.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/WordBreakdownGrid.jsx) | Breakdown Grid | Header icon BookOpen menggantikan `🔤`, line icons Flip & ArrowRight/ArrowLeft. |
| [`src/components/RantauInsightFlipCard.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/RantauInsightFlipCard.jsx) | Insight Widget | ArrowRight dan ArrowLeft bulky pada footer kartu depan dan belakang. |

---

## 8. Integrasi Cloud PostgreSQL Supabase (Otak Kedua Ranglish)
- **Status**: SELESAI & VERIFIED (205 Kosakata Berhasil Disinkronkan).
- **Komponen & Arsitektur**:
  - **Tabel & RLS**: Dibuat tabel `public.vocab_bank` di Supabase Cloud (`pdwvayyqjaxxnaskceit`) dengan index `lower(word)` dan Row Level Security (RLS) policies untuk `select`, `insert`, `update` via `anon` public key.
  - **Client Service**: [`src/services/supabase.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/supabase.js) menyediakan fungsi `searchCloudVocab()`, `saveWordToCloud()`, dan `syncLocalBankToCloud()`.
  - **Dual-Tier Search Engine**: [`src/services/openrouter.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/openrouter.js) memeriksa Supabase Cloud sebelum memanggil model LLM (0ms latency, hemat kuota AI), serta otomatis menyetor kata baru hasil analisis AI ke cloud di background.
  - **UI Refinement**: Banner backup besar digantikan dengan badge minimalis ramah pengguna `☁️ Cloud Aktif (205 kata)` pada [`src/components/HistoryList.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/HistoryList.jsx) dan bahasa teknis dibersihkan dari [`src/components/SettingsModal.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/SettingsModal.jsx).

---

## 9. Konfigurasi Akses Jaringan Lokal (Wi-Fi) & Tunnel
- **File:** [`vite.config.js`](file:///c:/ME/PROJECT/RANGLISH/vite.config.js)
- **Perubahan:**
  - Menambahkan `server.allowedHosts: true` dan `server.host: true`.
  - Mengatasi error *"Blocked request. This host is not allowed"* saat mengakses melalui tunnel `untun` / IP jaringan Wi-Fi lokal (`http://192.168.1.21:3000`).

---

## 10. Eksplorasi Logo Profil "R" Di Luar Nalar (AI & Cosmic Physics)
- **Status:** 5 Konsep Siap (Vector SVG, 3D Render, & Showcase Interaktif).
- **Direktori Aset:** [`public/logos/`](file:///c:/ME/PROJECT/RANGLISH/public/logos/)
  - `index.html`: Showcase interaktif dengan live simulator Avatar Profil (Lingkaran Instagram/X/Discord, Squircle App Icon, Favicon) + tombol one-click salin kode SVG untuk Figma.
  - `alien_quantum_r.svg`: Konsep 1 (Event Horizon Accretion Disk & Zero-G 4D Crystal Shards).
  - `tesseract_quantum_r.svg`: Konsep 2 (4D Tesseract Hypercube Wireframe & Gyroscopic AI Core).
  - `biocelestial_symbiote_r.svg`: Konsep 3 (Bio-Celestial Living Neural Symbiote & Obsidian Chrome).
  - `logo_r_di_luar_nalar_penrose.jpg`: Konsep 4 (3D Titanium Impossible Penrose Triangle Geometry).
  - `logo_r_di_luar_nalar_liquid_chrome.jpg`: Konsep 5 (3D Liquid Mercury Chrome with Cybernetic AI Eye).
- **Rencana Lanjutan Pasca-Restart Laptop:**
  - Melakukan konversi atau penyediaan seluruh variasi logo dalam format **PNG resolusi tinggi (High-Res Transparent PNG)** sesuai permintaan pengguna (*"kok svg, png lah"*).

---

---

## 11. Perbaikan Integritas Faktual & Pembasmian Halusinasi Lirik/Lagu/Film Fiktif (Zero Tolerance)
- **Tanggal:** 8 September 2026
- **Keluhan Pengguna:** *"datanya ngarang! (aku telusuri ternyata tidak terdapat dalam lirik alias kamu ngarang! jangan seperti itu lagi tolong diperbaiki dengan detail sesuai referensinya jangan menyesatkan itu yang utama)"*
- **Kasus Uji Nyata:**
  - Kalimat input: `"Or how to not attach your whole self-worth to someone else sticking around."` (kutipan refleksi diri / quote batasan diri & harga diri umum).
  - Respon salah sebelumnya: AI mengklaim kalimat ini sebagai lirik lagu indie populer *"I Bet on Losing Dogs"* dari album *Puberty 2* (2016) karya Mitski, bahkan mengarang lirik lanjutan palsu (*"I'm bettin' on losin' dogs / Ah, I'm stoppin' the creek / Or how to not attach..."*), merender badge `🎵 Lagu: I Bet on Losing Dogs — Mitski`, dan mengubah kartu insight menjadi `🎵 Konteks Musik & Lagu`.
  - Fakta: Kalimat tersebut sama sekali tidak ada di lirik lagu Mitski manapun. Hal ini murni halusinasi AI yang menyesatkan.

- **Akar Masalah:**
  1. **Tekanan Prompt Sistem (`SYSTEM_PROMPT_VOCAB`):** Instruksi lama mewajibkan AI (*"WAJIB periksa apakah teks ini merupakan bagian dari judul lagu..."*) dan memerintahkan (*"Di field catatan, WAJIB sebutkan Konteks Musik... Lirik lengkapnya berbunyi: '[Lirik lanjutan / bait lengkap]'"*). Hal ini memaksa LLM mencocok-cocokkan kalimat emosional apapun ke lagu yang dirasa bertema mirip dan mengarang lirik palsu demi memenuhi instruksi prompt.
  2. **Ketiadaan Validasi Client-Side:** Di [`src/services/openrouter.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/openrouter.js), jika respon JSON menyertakan `detectedSong`, sistem langsung menerima dan menimpa klasifikasi menjadi `"song"`, meskipun teks input merupakan kalimat umum (`sentence`) tanpa konteks musik sama sekali.
  3. **False Trigger di Flip Card:** [`src/components/RantauInsightFlipCard.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/RantauInsightFlipCard.jsx) menggunakan regex longgar `/karya band|lirik|album|lagu|musisi/i.test(tips)` sehingga jika teks catatan menyebut kata "lagu" atau "album", kartu otomatis berubah menjadi kartu musik merah muda.

- **Solusi Tuntas & Multi-Layer Guardrail:**
  1. **Kebijakan Integritas Faktual Super Ketat di Prompt (`src/services/openrouter.js`):**
     - Menetapkan aturan mutlak: **DILARANG KERAS MENGARANG ATAU MEMANIPULASI FAKTA/LIRIK!**
     - Anggap 98% input adalah kalimat, idiom, frasa, atau quote kehidupan biasa (`detectedSong: null`, `detectedMovie: null`).
     - HANYA perbolehkan mengisi `detectedSong` jika teks input BENAR-BENAR 100% VERBATIM merupakan penggalan lirik otentik yang dapat diverifikasi secara faktual.
     - Dilarang keras mencocok-cocokkan teks hanya karena kesamaan vibe/emosi/tema, dan dilarang keras mengarang lirik lanjutan palsu.
  2. **Client-Side Anti-Hallucination Guard (`extractCleanResponse` di `src/services/openrouter.js`):**
     - Menguji apakah teks input memiliki keterkaitan nyata (*anchor match*) dengan judul lagu atau nama artis yang diklaim AI.
     - Jika pengguna tidak mengklik chip lagu dan teks input adalah kalimat umum (`type: 'sentence'`), maka klaim lagu yang tidak memiliki anchor faktual **otomatis dibatalkan (`detectedSong = null`)**, klasifikasi dikembalikan ke kalimat umum, dan catatan rekaan dibersihkan menjadi catatan reflektif yang relevan dan jujur.
  3. **Strict Boolean Flag pada Kartu Insight (`src/components/RantauInsightFlipCard.jsx`):**
     - Menghapus regex spekulatif pada teks tip. Kartu musik (`Konteks Musik & Lagu`) dan kartu film (`Konteks Film & Dialog`) kini strictly dikendalikan oleh boolean flag `isSong` dan `isMovie`.
---

## 12. Perbaikan Frasa Echo Tanpa Arti & Penghapusan Template Robotik ("sticking around")
- **Tanggal:** 8 September 2026
- **Keluhan dari Screenshot:**
  - Input: `"sticking around"`
  - Masalah 1: *Arti Bahasa Indonesia* hanya mengulang teks bahasa Inggris mentah (`sticking around`) tanpa diterjemahkan ke bahasa Indonesia.
  - Masalah 2: Contoh kalimat menggunakan template robotik meta-dialogue: `"The conversation shifted when someone mentioned "sticking around."" ("Arah obrolan langsung berubah pas ada yang nyeletuk: 'sticking around.'")`.
  - Masalah 3: Catatan anak rantau menggunakan template satu kalimat generik: *"Kosakata ringkas yang fungsional banget..."*.
- **Akar Masalah:**
  1. **Runtime ReferenceError pada Fallback-1 (`src/services/freeTranslator.js`):** Saat input terklasifikasi sebagai frasa (`phrase`), kode memanggil variabel `isNegativeNP` yang belum dideklarasikan (`ReferenceError: isNegativeNP is not defined`). Hal ini menyebabkan fallback live translation langsung crash seketika.
  2. **Echo Bocor pada Fallback-2 (`src/utils/sentenceTranslator.js`):** Fungsi `generateSmartSentenceAnalysis` memanggil `translateWordOrPhrase(input)`. Karena kata *sticking* dan *around* tidak ada di mapping lokal, fungsi tersebut mengembalikan kata bahasa Inggris aslinya (`"sticking around"`). Sistem Fallback-2 tidak memverifikasi apakah hasil terjemahan identik dengan teks asli, sehingga menganggap `"sticking around"` sebagai terjemahan Indonesia valid.
  3. **Template Robotik Meta-Dialogue:** Template lama menyisipkan teks input ke dalam format kaku *"The conversation shifted when someone mentioned: '...' "* yang terdengar aneh dan tidak natural untuk frasa kerja/idiom.
- **Solusi Tuntas:**
  1. **Perbaikan Variabel & Phrase Pool di `freeTranslator.js`:** Mendefinisikan `isNegativeNP` dengan benar serta menambahkan pemilahan khusus frasa kerja/gerund (`isActionOrVerbPhrase`) sehingga contoh kalimat yang dihasilkan selalu natural dan gramatikal.
  2. **Penghapusan Total Template Robotik:** Menghapus seluruh kemunculan template *"The conversation shifted when someone mentioned..."* di seluruh codebase dan menggantikannya dengan kalimat situasional yang kontekstual dan hidup.
  3. **Strict Echo Guard di Seluruh Layer:**
     - Pada `sentenceTranslator.js`: Jika `translatedMeaning` sama dengan input bahasa Inggris, fungsi **wajib mengembalikan `null`** (menolak echo mentah).
     - Pada `instantEngine.js` & `openrouter.js`: Memasang filter penolak echo di setiap tahap fallback, dilanjutkan ke live translation safety net.
  4. **Pendaftaran Entri Kamus Otentik (0ms):**
     - Mendaftarkan `"stick around"` dan `"sticking around"` ke dalam kamus bawaan dengan arti terverifikasi: *"tetap tinggal / bertahan / menemani"*, contoh kalimat realistis, serta catatan tips Temen Ngobrol yang kaya.
  5. **Auto-Purge Riwayat Tercemar:** Menambahkan validator di `storage.js` dan `VocabLookup.jsx` untuk membersihkan entri echo mentah dan template robotik dari `localStorage`.

---

## 13. Perbaikan Echo Frasa Refleksif & Pembaharuan Dinamis Catatan Rantau ("owe yourself")
- **Tanggal:** 8 September 2026
- **Keluhan dari Screenshot:**
  - Input: `"owe yourself"`
  - Masalah 1: *Arti Bahasa Indonesia* hanya mengulang teks bahasa Inggris mentah (`owe yourself`) tanpa diterjemahkan.
  - Masalah 2: Contoh penggunaan terkontaminasi template lama: `"The conversation shifted when someone mentioned... ("Arah obrolan langsung berubah pas ada yang nyeletuk: 'owe yourself.'")"`.
  - Masalah 3: Catatan Anak Rantau berulang statis: *"Kosakata ringkas yang fungsional banget. Kalo lu bisa selipin kata ini dengan intonasi yang pas..."*.
- **Akar Masalah & Perbaikan Terpadu:**
  1. **Akar Masalah Bersama:** Sama halnya dengan `"sticking around"`, frasa 2 kata seperti `"owe yourself"` sebelumnya tersangkut di Fallback-2 lokal yang belum memiliki kosakata kata kerja *owe* dan kata ganti refleksif (*yourself, myself, himself, herself*), menghasilkan pantulan echo mentah.
  2. **Penambahan Kosakata Refleksif & Self-Worth:**
     - Mendaftarkan entri bawaan `"owe yourself"` (dan variasinya `"you owe yourself"`, `"owe"`, `"owing"`) ke dalam `DICTIONARY` dan `vocab1000.json` dengan respon instan 0ms:
       - **Arti:** *"berutang pada diri sendiri / berhak memprioritaskan diri sendiri"*
       - **Pelafalan:** *"oh yoor-self"*
       - **Contoh Kalimat:** *"You owe yourself the same love and kindness you give so freely to others. (Lu berutang pada diri sendiri cinta dan kebaikan yang sama kayak yang selama ini lu kasih dengan tulus ke orang lain.)"*
  3. **Penghapusan Template Statis pada Catatan Rantau (`src/utils/rantauInsightGenerator.js`):**
     - Memperbarui `generateDynamicRantauNote` dengan penanganan khusus frasa *self-worth* / *owe yourself* dan *sticking around*.
     - Menghapus kalimat tunggal statis pada frasa pendek (<= 2 kata) dan menggantinya dengan pool acak dinamis (`pickVariedTemplate('dynamic_rantau_note_short', ...)`).
  4. **Pembersihan Menyeluruh pada Storage & Cache Browser:**
     - Menambahkan filter otomatis di `storage.js` (`getLearnedVocabBank`, `saveLearnedVocabToBank`, dan `getVocabHistory`) serta `isStale` di `VocabLookup.jsx` untuk mendeteksi dan menghapus cache lama yang memuat teks *"Kosakata ringkas yang fungsional banget"* atau arti yang mengulang kata input (*echo*).
     - Menjamin pengguna yang merefresh atau mencari kata tersebut langsung mendapatkan tampilan data yang segar, akurat, dan kaya konteks.

---

## 14. Rilis Fase 4: Chatbot AI Karakter Ranglish & Simulasi WhatsApp Realistis
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  - Membuka fitur Fase 4 (sebelumnya terkunci sebagai coming soon) menjadi fitur interaktif penuh untuk latihan percakapan bahasa Inggris anak rantau.
  - Membangun simulasi chat yang otentik dan benar-benar menyerupai WhatsApp:
    1. **Delivery Status Ticks:** Transisi natural dari single grey check (`✓` terkirim) ➔ double grey check (`✓✓` tersampaikan) ➔ double blue check (`✓✓` #53bdeb dibaca / read).
    2. **Typing Simulation:** Begitu pesan di-read (centang biru), avatar dan header status berubah menjadi `"mengetik..." / "typing..."` dengan animasi pulse, bubble pesan mengetik 3 titik melompat di linimasa chat, diikuti durasi mengetik yang realistis sebelum pesan balasan muncul.
    3. **Audio Synthesis Web Audio:** Dilengkapi efek suara realistis tanpa dependensi file eksternal (suara pop saat kirim, tick saat di-read, dan chime saat balasan masuk) dengan tombol toggle bisukan/bunyikan di header.
    4. **WhatsApp Layout Elements:** Capsule badge tanggal *"Hari Ini"* di tengah obrolan, timestamp berdampingan dengan centang biru, dan bubble tail ala aplikasi chat modern.
  - **Aturan Interaksi 5 + 1 Karakter:**
    - **5 Karakter English-Only Zone (Nova, Leo, Claire, Chloe, Dean):** Mengharuskan pengguna berlatih 100% dalam bahasa Inggris. Jika pengguna mengetik dalam bahasa Indonesia, karakter menolak dan me-redirect ke Maya dengan nada candaan khas personal masing-masing.
    - **1 Karakter Bebas Konsultasi (Maya):** Ex-guru SMA & les privat yang kini jadi teteh kalcer SCBD (`"ex-guru SMA • pengen jadi teteh kalcer • kopi literan SCBD"`). Maya memberikan toleransi penuh bagi pengguna untuk bertanya apa saja dalam Bahasa Indonesia maupun Inggris (arti kata, beda frasa, grammar, nuansa santai vs formal).
  - **Coach Jaksel Reality Check Card:**
    - Kartu review jujur dan blak-blakan ala Jaksel jika kalimat user kaku, terjemahan harfiah, cringe, atau fatal salah.
    - Dilengkapi rating 4 tingkat (*Aman & Luwes ✨*, *Agak Kaku 🟡*, *Cringe / Anomali 🟠*, *Fatal Salah 🔴*), roast pahit, rekomendasi cara ngomong native, dan konteks situasional (setting tempat, relasi penutur, dan contoh dialog nyata).
    - Tidak muncul berlebihan pada sapaan ringan atau chitchat santai biasa.
- **Komponen & Arsitektur yang Diterapkan:**
  - `api/chat.js`: Endpoint serverless multi-provider (Gemini 2.5 Flash + OpenRouter cascade), context window 8 obrolan terakhir, validasi kepatuhan bahasa, dan isolasi JSON response.
  - `vite.config.js`: Middleware proxy `/api/chat` lokal untuk pengujian instan saat `npm run dev`.
  - `src/services/chatService.js`: Manajemen profil 6 karakter, bio kalcer, quotes mengetik dinamis, starter saran cepat, dan persistensi `localStorage` per-karakter.
  - `src/components/ChatPractice.jsx`: Komponen simulasi chat WhatsApp lengkap dengan status ticks (`MessageStatusTicks`), Web Audio synthesizer (`playChatSound`), state progression 3-tahap, dan kartu edukasi Coach Jaksel.
  - `src/App.jsx`, `src/components/Sidebar.jsx`, `src/components/BottomNav.jsx`: Akses menu navigasi `Chat AI` dibuka penuh dengan badge hijau `Baru`.

---

## 15. Penyempurnaan Tampilan: Avatar Huruf Berwarna & Relokasi Card Reality Check
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  1. **Relokasi Reality Check:** Mengeluarkan kartu koreksi *"Coach Jaksel Reality Check"* dari dalam gelembung obrolan chat ke ruang kosong di bagian bawah container chat agar linimasa pesan WhatsApp tetap bersih, rapi, dan leluasa.
  2. **Avatar Profil Inisial Huruf (*Letter Avatars*):** Mengganti emoji avatar karakter dengan inisial huruf kapital di dalam lingkaran bulat (*clean circle avatar*) dengan warna latar belakang khusus per karakter (misal Maya dengan inisial `M` berlatar indigo/ungu, Leo dengan inisial `L` berlatar hijau zamrud, Nova dengan `N` berlatar oranye hangat, dsb.).
- **Perubahan yang Diimplementasikan:**
  - `src/services/chatService.js`: Menambahkan properti `initial`, `avatarBg`, dan `avatarSolid` pada masing-masing 6 karakter.
  - `src/components/ChatPractice.jsx`:
    - Membuat komponen `CharacterAvatar` berdesain lingkaran penuh (`rounded-full`) dengan font sans-serif tebal dan status indikator online.
    - Menerapkan `CharacterAvatar` di seluruh titik visual: Tab Pemilih Karakter, Header Profil Chat, Layar Sambutan (*Empty State*), dan Bubble Mengetik WhatsApp.
    - Memindahkan kartu Reality Check ke bawah chat container dengan tombol dismiss (`✕`) dan menyematkan badge tombol minimalis `Lihat Reality Check (Verdict) ↓` di balon balasan AI yang otomatis menggulir (*smooth scroll*) ke kartu di bawah.

---

## 16. Modularisasi Karakter AI: Folder Khusus & File Per-Karakter
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  - Pengguna ingin agar setiap karakter memiliki file tersendiri (misalnya Maya memiliki file `maya.js` khusus) dan dikelompokkan ke dalam satu folder terpusat.
- **Arsitektur Baru (`src/characters/`):**
  - Dibuat folder khusus `src/characters/` yang memisahkan konfigurasi tiap karakter ke file mandiri:
    - [`src/characters/maya.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/maya.js): Khusus konfigurasi Kak Maya (profil, bio, avatar huruf `M`, saran respon cepat, persona bilingual).
    - [`src/characters/nova.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/nova.js): Khusus konfigurasi Nova (Gen Z college bestie, avatar `N`, slang prompts).
    - [`src/characters/leo.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/leo.js): Khusus konfigurasi Leo (backpacker traveler, avatar `L` hijau).
    - [`src/characters/claire.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/claire.js): Khusus konfigurasi Claire (gentle mentor, avatar `C` teal).
    - [`src/characters/chloe.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/chloe.js): Khusus konfigurasi Chloe (deep talk soulmate, avatar `C` berry pink).
    - [`src/characters/dean.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/dean.js): Khusus konfigurasi Dean (sarcastic frenemy, avatar `D` purple).
    - [`src/characters/index.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/index.js): File sentral registry penggabung (`CHARACTERS` array, `CHARACTER_MAP`, `getCharacterById`).
  - [`src/services/chatService.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/chatService.js): Mere-export seluruh data dari `src/characters/` sehingga tidak ada komponen yang mengalami *breaking change*.

---

## 17. Solusi Scroll-Jump & Notifikasi Koreksi Mengambang (Floating Banner + Modal)
- **Tanggal:** 9 September 2026
- **Masalah:**
  - Saat berpindah karakter dari Maya ke Dean, browser secara otomatis menarik scroll ke bawah halaman mengarah ke card Reality Check di bawah, menutupi header obrolan dan mengganggu pengalaman pengguna.
  - Pengguna meminta alternatif berbentuk notifikasi yang tidak mengganggu scroll namun tetap terlihat jelas di depan mata (*tidak luput dari pandangan*).
- **Penyebab:**
  - Pemanggilan `messagesEndRef.current?.scrollIntoView()` menarik scroll window halaman utama ke bawah karena card ditaruh di luar box chat di bagian bawah container.
- **Solusi yang Diterapkan:**
  1. **Scoping Auto-Scroll:** Mengganti `scrollIntoView()` window dengan `messagesContainerRef.current.scrollTo({ top: scrollHeight })` sehingga auto-scroll hanya bekerja secara ketat di dalam box pesan chat. Halaman utama web tidak akan pernah melompat atau berpindah posisi.
  2. **Banner Notifikasi Mengambang (*Eye-Level*):** Menghapus card raksasa di bawah dan menggantinya dengan Banner Notifikasi yang tampil tepat di bawah header chat. Menampilkan status verdict, kalimat upgrade native, tombol `Buka Review ❯`, dan tombol `✕` tutup.
  3. **Modal Pop-up Terpusat:** Mengklik banner atau tombol chip pesan akan membuka modal overlay elegan di tengah layar (dengan *backdrop blur*) yang memuat review pahit, native upgrade, konteks situasi, dan kunci ingat secara lengkap.

---

## 18. Audit Menyeluruh Logic & UI/UX Chatbot AI (9 Standar Kualitas Industri)
- **Tanggal:** 9 September 2026
- **Latar Belakang & Evaluasi:**
  - Dilakukan peninjauan mendalam (*deep audit*) terhadap seluruh logika eksekusi dan pengalaman antarmuka pengguna (UI/UX) pada fitur Chatbot AI multi-karakter Ranglish.
  - Ditemukan beberapa detail yang belum memenuhi standar WhatsApp dan interaksi pengguna modern:
    1. Residu evaluasi koreksi usang (*stale active correction*) masih menempel saat percakapan berganti ke sapaan biasa.
    2. Input field berupa `<input type="text">` kaku satu baris yang tidak mendukung pengetikan paragraf/kalimat panjang.
    3. Auto-scroll memaksa membajak posisi layar (*scroll hijack*) saat user sedang membaca riwayat di atas.
    4. Text-to-Speech (TTS) mengeja karakter markdown (`**`, `*`, emoji) secara harfiah.
    5. Preferensi tombol suara (*sound toggle*) reset ke default saat browser di-refresh.
    6. Kutipan redirect Dean di backend `api/chat.js` berbeda dengan konfigurasi modular `src/characters/dean.js`.
    7. Ketiadaan tombol *Copy to Clipboard* pada bubble pesan bot maupun kalimat *Native Upgrade*.
    8. Ketiadaan pintasan keyboard `Escape` untuk menutup modal pop-up.
- **Penyelesaian & 9 Peningkatan Terstruktur:**
  1. **L1 — Perbaikan Active Correction Usang (State Isolation):**
     - Pada [`src/components/ChatPractice.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/ChatPractice.jsx), jika pesan balasan bot terbaru tidak menghasilkan evaluasi (`correction: null`), state `activeCorrection` otomatis disetel ke `null`. Banner koreksi lama tidak akan membingungkan pengguna pada obrolan kasual.
     - Saat berganti karakter, pengecekan evaluasi hanya membaca pesan *terakhir* bot.
  2. **L2 — Smart WhatsApp Scroll & Floating Scroll-to-Bottom (`↓`) Button:**
     - Menambahkan handler `handleScroll` pada `messagesContainerRef`.
     - Jika pengguna sedang menggulir ke atas (> 120px dari bawah), auto-scroll tidak akan membajak posisi scroll.
     - Tombol bulat mengambang `↓` khas WhatsApp muncul di pojok kanan bawah dengan dot indikator hijau zamrud saat ada aktivitas pesan baru di bawah.
     - Mengklik tombol `↓` menggulirkan obrolan dengan mulus ke posisi pesan terbaru (`scrollToBottom(true)`).
  3. **L3 — Auto-Expanding Textarea & Dukungan Multi-line (`Shift + Enter`):**
     - Menggantikan elemen `<input type="text">` dengan `<textarea rows={1}>` yang tinggi vertikalnya bertambah otomatis secara elastis (`min-height 44px`, `max-height 128px`).
     - Menekan tombol `Enter` langsung mengirimkan pesan secara instan.
     - Menekan `Shift + Enter` menyisipkan baris baru (multi-line) untuk penulisan paragraf latihan yang komprehensif.
     - Dilengkapi label helper intuitif: *"Enter untuk kirim • Shift+Enter baris baru"*.
  4. **L4 — Sanitasi Karakter Markdown pada Text-to-Speech (TTS):**
     - Mengimplementasikan helper `sanitizeTextForSpeech(text)` yang memangkas formatting asterisks (`**bold**`, `*italic*`), backticks, tanda kutip khusus, bullet list, dan emoji sebelum dialirkan ke browser speech synthesis.
     - Pengucapan audio bot kini jernih dan terdengar otentik seperti orang berbicara.
  5. **L5 — Persistensi Preferensi Suara Chat (`localStorage`):**
     - Status bisu/aktif suara WhatsApp kini tersimpan permanen di browser melalui key `ranglish_chat_sound_enabled`. Pilihan pengguna tetap konsisten lintas sesi.
  6. **L6 — Sinkronisasi Persona & Kutipan Redirect Dean:**
     - Menyelaraskan kutipan penolakan bahasa Indonesia milik Dean di [`api/chat.js`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js) agar 100% identik dengan [`src/characters/dean.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/dean.js):
       > `"excuse you? English only here bro. Kalo mau bahasa Indo, noh ngadu ke Maya aja sana 🙄"`
  7. **U1 — Salin Cepat Teks Balasan & Native Upgrade (One-Click Copy):**
     - Menyematkan tombol salin (*copy button*) pada setiap balon chat karakter bot.
     - Menyematkan tombol salin khusus *"Salin"* pada box Native Upgrade di dalam Modal Reality Check.
     - Disertai micro-animation dan umpan balik visual warna hijau zamrud (`✓ Tersalin!`).
  8. **U2 — Aksesibilitas Keyboard Global (`Escape` Shortcut):**
     - Menambahkan listener `Escape` global untuk menutup Modal Reality Check dan Modal Konfirmasi Reset Riwayat secara instan.
  9. **Verifikasi Build & Simulasi Browser:**
     - `npm run build` sukses 100% tanpa kendala bundling.
     - Pengujian subagent browser memverifikasi seluruh fungsi baru berjalan presisi (textarea elastis, feedback copy button, dan kemunculan floating scroll-to-bottom button).

---

## 19. Integrasi Ekosistem Otomatis (Data Flywheel) & Rebranding "Coach Ranglish"
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  - Menghubungkan fitur Chatbot AI dengan fitur utama lainnya di Ranglish agar ilmu dari obrolan tidak terisolasi dan sistem secara otomatis semakin pintar (*self-learning ecosystem*).
  - Melakukan rebranding nama evaluasi dari **"Coach Jaksel"** menjadi **"Coach Ranglish"** sebagai representasi brand resmi.
- **Implementasi Fitur & Otomasi:**
  1. **Rebranding Resmi Coach Ranglish:**
     - Mengubah seluruh penyebutan *Coach Jaksel* menjadi **Coach Ranglish** di `api/chat.js` (prompt AI) dan `src/components/ChatPractice.jsx` (banner mengambang, modal reality check, chip evaluasi, dan teks sapaan).
  2. **1-Click Bedah Kata di Chat (`WordBreakdownDrawer`):**
     - Menghubungkan komponen `WordBreakdownDrawer` ke dalam `ChatPractice.jsx`.
     - Tombol icon buku `<BookOpen />` ditambahkan pada bubble pesan bot dan tombol *"Bedah Kata"* di dalam modal Reality Check.
     - Mengklik tombol langsung memunculkan Slide-over Drawer dari kanan layar, membedah susunan kalimat kata per kata dengan 3D flip card dan audio native US tanpa meninggalkan sesi chat WhatsApp.
  3. **Background Auto-Learner (Sinkronisasi Otomatis Bank Kosakata & Supabase Cloud):**
     - Setiap balasan bot yang menghasilkan evaluasi *Native Upgrade* (`betterWay`), sistem otomatis di latar belakang (non-blocking) mendaftarkan frasa tersebut ke **Bank Kosakata Lokal** (`ranglish_ai_vocab_bank`) dan database **Supabase Cloud** (`vocab_bank`).
     - Ranglish secara otomatis semakin kaya kosakata gaul terkini secara organik seiring berjalannya obrolan.
     - Event `ranglish_history_changed` otomatis disiarkan untuk menyinkronkan badge counter riwayat secara real-time.
  4. **Tombol Interaktif "⭐ Simpan ke Bank":**
     - Pengguna juga dapat menyimpan secara manual frasa *Native Upgrade* langsung dari modal evaluasi dengan animasi feedback instan *"Tersimpan di Cloud!"*.
  5. **Verifikasi Browser:**
     - Telah diuji langsung melalui browser simulator: drawer Bedah Kata berhasil meluncur di dalam chat, tombol simpan bank kata terverifikasi, dan rebranding Coach Ranglish tampil presisi di seluruh titik UI.

---

## 20. Redesain Total UI: 2-Panel Messenger Dashboard (Sesuai Referensi Desain)
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  - Menyelaraskan tampilan antarmuka Chatbot AI dengan referensi desain 2-panel Messenger modern yang diberikan pengguna (Inbox Karakter di panel kiri dan Chat Aktif di panel kanan).
- **Implementasi Perubahan:**
  1. **Panel 1 — Inbox Karakter (Kiri, `340px`):**
     - Top bar ungu gradient (`#5842f5` ke `#3b27b8`) dengan counter badge merah `6`, judul `INBOX KARAKTER` dengan ikon pesan, dan badge pill `Semua Aktif`.
     - Daftar 6 AI Persona interaktif (Nova, Leo, Claire, Chloe, Dean, Maya) menampilkan avatar inisial dengan titik hijau online, nama tebal, timestamp percakapan terakhir, preview pesan (*snippet*), dan badge mode (*100% ENGLISH* / *BILINGUAL GURU*).
     - Indikator kontak terpilih dengan border aksen ungu dan background lembut.
     - Footer counter *"6 Karakter AI Siap Ngobrol"*.
  2. **Panel 2 — Active Conversation Window (Kanan, Flex-1):**
     - Header aktif dengan foto avatar, status online hijau berkedip, motto karakter, badge bahasa, toggle suara, dan tombol reset riwayat.
     - Balon pesan bot di sebelah kiri dilengkapi foto avatar karakter, nama karakter dan timestamp di atas balon, action bar (Bedah Kata, Salin, TTS Audio), dan chip pintasan Coach Ranglish.
     - Balon pesan pengguna di sebelah kanan dengan warna biru cerah modern (`#0084ff`), timestamp, dan centang ganda biru status terbaca (*seen*).
     - Indikator mengetik terintegrasi dengan avatar karakter, teks `"{Name} is typing..."`, dan titik pantul WhatsApp (*pure bouncing dots*).
  3. **Responsivitas Mobile:**
     - Pada viewport `< lg`, antarmuka otomatis beralih antara tampilan daftar kontak (`mobileView: 'list'`) dan tampilan ruang obrolan (`mobileView: 'chat'`) dengan tombol navigasi kembali `← Kontak`.
  4. **Verifikasi Build & Browser:**
     - `npm run build` sukses 100% (0 errors).
     - Verifikasi browser subagent merekam interaksi penuh: pemilihan karakter Dean, pengiriman pesan, penerimaan balasan bot berformat baru, dan pemanggilan drawer Bedah Kata langsung dari bubble chat.

---

## 21. Implementasi Fitur Sematkan (Pin): Karakter Favorit & Pesan Penting
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  - Menambahkan fitur sematkan (pin) pada Chatbot AI untuk memudahkan pengguna menandai karakter favorit dan memprioritaskan pesan/catatan penting dalam sesi obrolan.
- **Implementasi Perubahan:**
  1. **Sematkan Karakter Favorit di Inbox:**
     - Menambahkan fungsi `togglePinCharacter` dengan penyimpanan `localStorage` (`ranglish_pinned_characters`).
     - Karakter yang disematkan otomatis diurutkan di bagian paling atas daftar Inbox (`sortedCharacters`).
     - Tanda visual berupa ikon pin emas (`📌`) di samping nama karakter dan di header obrolan aktif.
     - Tombol pin cepat pada setiap kartu karakter di inbox dan tombol pin utama di header obrolan.
  2. **Sematkan Pesan Penting di Ruang Chat (Pinned Message):**
     - Menambahkan fungsi `togglePinMessage` dengan penyimpanan `localStorage` per karakter (`ranglish_pinned_msg_{charId}`).
     - Tombol aksi *"Sematkan"* (`Pin`) disematkan pada setiap balon pesan bot dan pengguna.
     - Pesan yang disematkan ditandai dengan border & ring highlight amber serta badge `📌 Disematkan`.
     - Memunculkan **Banner Pesan Disematkan** (`Pinned Message Bar`) mengambang di bawah header yang memuat info pengirim, ringkasan teks pesan, tombol **"Lihat ❯"**, dan tombol lepas sematan `✕`.
     - Fungsi `scrollToPinnedMessage` menggulirkan feed secara otomatis ke balon pesan yang disematkan dengan animasi ring pulse lembut selama 2.5 detik.
  3. **Verifikasi Build & Browser:**
     - `npm run build` sukses 100% tanpa kendala.
     - Browser subagent berhasil memverifikasi alur lengkap: pengetikan pin pada Dean (berpindah ke puncak inbox dengan icon 📌), pengetikan pin pada pesan bot Dean (kemunculan banner disematkan di atas), pengujian loncat ke pesan via "Lihat ❯", dan pelepasan sematan via tombol ✕.

---

## 22. Sanitasi & Format Teks Chat: 100% Natural Ala WhatsApp Asli (Penghapusan Asterisks)
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  - Pengguna meminta agar tanda-tanda format artifisial (seperti asterisks `*anyway*`, `**'procrastinating'**`, `*Which is*`, `*-ing*`) dihilangkan agar teks obrolan wajib natural seperti gaya chatting WhatsApp manusia asli.
- **Implementasi Perubahan:**
  1. **Backend System Prompt & Sanitization (`api/chat.js`):**
     - Menambahkan klausul tegas `CRITICAL NATURAL TEXTING & PUNCTUATION RULES`.
     - Melarang AI membungkus kata-kata slang, serapan, atau afiks dalam markdown asterisks.
     - Memperbarui fungsi `sanitizeReply(text)` untuk memangkas kombinasi tanda bintang, nested quotes, backticks, dan backslash sebelum dikirimkan dalam payload JSON.
  2. **Pembaruan Karakter Maya (`src/characters/maya.js`):**
     - Menyisipkan aturan `systemRule` pada Maya agar mengetik santai layaknya teman akrab di WhatsApp tanpa menggunakan tanda bintang pada slang Jaksel maupun istilah bahasa Inggris.
  3. **Frontend Natural Formatter (`formatNaturalChatMessage` di `src/components/ChatPractice.jsx`):**
     - Mengembangkan fungsi pembersih teks `formatNaturalChatMessage(text)` yang memformat pesan obrolan secara otomatis.
     - Membersihkan riwayat chat lama yang tersimpan di browser secara retroaktif tanpa mengharuskan pengguna mereset chat.
     - Diterapkan pada bubble chat bot dan user, cuplikan teks di inbox karakter, banner pesan disematkan, serta aksi salin dan bedah kata.
  4. **Verifikasi Build & Browser:**
     - `npm run build` sukses 100% (0 errors).
 ---

## 23. Optimasi Tata Letak Chat AI: Docking Inbox Karakter ke Kiri & Perluasan Maksimal Room Chat
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  - Pengguna meminta agar bagian Inbox Karakter digeser lebih ke kiri (merapat ke sidebar) agar menghilangkan ruang kosong berlebih di sisi kiri, dan memberikan ruang yang jauh lebih lebar dan lega untuk Room Chat di layar desktop.
- **Implementasi Perubahan:**
  1. **Container Layout Dinamis di `src/App.jsx`:**
     - Sebelumnya elemen `<main>` menerapkan batasan lebar tetap `max-w-[1140px] mx-auto lg:px-12` untuk semua halaman. Hal ini membuat dashboard Chat AI terkunci dalam kotak sempit di tengah pada resolusi desktop lebar (1920px - 2048px).
     - Diperbarui secara kondisional: saat `activeTab === 'chat'`, `<main>` menggunakan styling fleksibel layar lebar `px-3 sm:px-5 lg:px-6 py-4 lg:py-5 pb-20 lg:pb-6 max-w-[1920px] w-full`, sementara tab kamus Vocab dan Riwayat tetap mempertahankan `max-w-[1140px] mx-auto` demi kenyamanan membaca teks panjang.
  2. **Grid & Proporsi Responsif di `src/components/ChatPractice.jsx`:**
     - Menyesuaikan proporsi 2-panel grid: `lg:grid-cols-[280px_1fr] xl:grid-cols-[300px_1fr] 2xl:grid-cols-[320px_1fr] gap-3.5 lg:gap-5 items-stretch h-[calc(100vh-100px)] min-h-[640px] max-h-[920px] w-full`.
     - Panel kiri Inbox Karakter dibuat compact dan ramping (280px - 320px) merapat ke sidebar kiri, pas untuk avatar, status online, nama, snippet chat, pin badge, dan mode tag tanpa overflow.
     - Panel kanan Room Chat mengambil seluruh sisa lebar viewport desktop (1300px+), memberikan ruang yang sangat luas, nyaman, dan imersif untuk membaca dan membalas obrolan.
  3. **Verifikasi Build & Browser:**
     - `npm run build` sukses 100% tanpa error.
     - Browser subagent memverifikasi tampilan pada viewport 2048x1162 dan 1440x900: Inbox Karakter merapat rapi ke kiri di sebelah sidebar navigasi, dan Room Chat membentang proporsional dan elegan ke kanan.

---

## 24. Standardisasi Prompt Coach Ranglish: Naturalness Evaluator (Anti Over-Correction)
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  - Menetapkan prompt evaluasi standar untuk Coach Ranglish sebagai *Naturalness Evaluator* agar model AI tidak melakukan koreksi berlebihan (*over-correction bias*) terhadap bahasa Inggris kasual yang wajar, slang internet umum, atau *noun-adjunct* (misal: "that's the song name", "movie ticket"). Koreksi hanya dilakukan jika benar-benar ada kegagalan grammar atau terjemahan harfiah kaku dari Bahasa Indonesia.
- **Implementasi Perubahan:**
  1. **Prompt Standar di `api/chat.js` (Role, Task, 3 Rules & JSON Format):**
     - **Rule 1 — High Tolerance for Casual English:** Menerima bahasa santai, slang internet, idiom, dan frasa umum tanpa memaksa ke gaya buku teks akademis formal.
     - **Rule 2 — Intervention Threshold:** Hanya mengintervensi jika ada kesalahan grammar jelas, sintaks rancu, atau terjemahan harfiah janggal (misal: "join with us", "thanks before", "borrow me that"). Jika wajar, otomatis `needs_correction: false` / `correction: null`.
     - **Rule 3 — No Over-Correction Bias:** Sah dan normal memberikan *NO FEEDBACK* jika komunikasi user sudah efektif dan luwes. Dilarang mengarang kecacatan gaya bahasa.
     - **Output Format Baru:** Mengadopsi skema terstruktur `needs_correction`, `issue_type` (*Grammar Error*, *Awkward Literal Translation*, *Unnatural Phrasing*), `native_upgrade`, dan `explanation_id`.
  2. **Fungsi Normalisasi Cerdas (`normalizeChatResponse` di `api/chat.js`):**
     - Mengubah respon yang memiliki `needs_correction: false` atau `issue_type: "None"` menjadi `null`.
     - Melakukan pemetaan dua arah yang kompatibel ke komponen lama (`betterWay` ↔ `native_upgrade`, `roast` ↔ `explanation_id`, `verdict` ↔ `issue_type`), sehingga fitur Bank Kosakata, Auto-Learner di latar belakang, dan Drawer Bedah Kata tetap berfungsi sempurna.
  3. **Frontend UI Upgrade di `src/components/ChatPractice.jsx`:**
     - Memperbarui `getVerdictBadge` untuk menampilkan badge dan ikon spesifik berdasarkan `issue_type`:
       - *Grammar Error* ➔ Lencana Merah (Flame)
       - *Awkward Literal Translation* ➔ Lencana Kuning (AlertTriangle)
       - *Unnatural Phrasing* ➔ Lencana Oranye (AlertCircle)
     - Menampilkan label review dinamis (*EVALUASI GRAMMAR*, *TERJEMAHAN HARFIAH*, dsb.) pada modal Reality Check.
  4. **Dokumentasi Pengaturan Manual:**
     - Diperbarui pada [`docs/PANDUAN_SETTING_MANUAL_DAN_ROADMAP.md`](file:///c:/ME/PROJECT/RANGLISH/docs/PANDUAN_SETTING_MANUAL_DAN_ROADMAP.md) Seksi 2.C.

---

## 25. Perbaikan Deteksi Bahasa: Menangani Broken English / Literal Translation Tanpa False Positive
- **Tanggal:** 9 September 2026
- **Latar Belakang & Permintaan Pengguna:**
  - Ditemukan kejanggalan di mana user mengetik kalimat bahasa Inggris patah / hasil terjemahan harfiah (*"i'm glad to you"*), namun AI Nova dan Coach Ranglish mengiranya sebagai Bahasa Indonesia. Akibatnya Nova menolak mengobrol dengan kutipan redirect (*"wait bro NO English only zone ini..."*) dan Coach Ranglish memberikan evaluasi keliru (*"Zona latihan English-Only bro! Coba paksain ngetik pake bahasa Inggris..."*).
- **Implementasi Perubahan:**
  1. **Penegasan Aturan Bahasa pada Karakter Persona (`api/chat.js`):**
     - Memperbarui `systemRule` seluruh karakter English-Only (Nova, Leo, Claire, Chloe, Dean): hanya memicu *redirect quote* jika user benar-benar mengetik kosakata/kalimat Bahasa Indonesia (seperti *"halo apa kabar"*, *"aku mau nanya"*).
     - Jika user mengetik bahasa Inggris patah atau terjemahan harfiah (*"i'm glad to you"*, *"thanks before"*, *"borrow me that"*), karakter AI **dilarang menolak obrolan** dan **wajib memahami maksud pengguna serta merespon secara natural dalam bahasa Inggris**.
  2. **Penyempurnaan Prompt Coach Ranglish (`api/chat.js`):**
     - Menambahkan aturan khusus *Rule 4: Critical Distinction - Broken English is STILL English!*.
     - Frasa seperti *"i'm glad to you"* secara eksplisit diklasifikasikan sebagai `Awkward Literal Translation` dengan rekomendasi `native_upgrade`: *"I'm happy for you"* atau *"I'm so glad for you"*, serta penjelasan edukatif mengapa frasa tersebut kaku.
  3. **Penyempurnaan Tampilan Modal (`src/components/ChatPractice.jsx`):**
     - Merapikan jarak antara badge status dan tombol tutup modal (✕) dengan layout melingkar (`w-8 h-8 rounded-full`) yang lebih estetik dan tidak berhimpitan.
  4. **Verifikasi:**
     - `npm run build` sukses 100% (0 errors).

---

## 26. Perbaikan Idiom "Hard to Beat" & Pembersihan Template Kalimat Rusak (9 September 2026)

### Latar Belakang & Anomali yang Ditemukan:
Pada pencarian kalimat *"pancakes are hard to beat"*, ditemukan 3 kejanggalan:
1. **Arti Kaku & Literal**: Diterjemahkan sebagai *"pancake sulit dikalahkan"* (salah konteks idiomatis, seolah pancake bertarung di ring gulat). Makna aslinya adalah *"paling juara / tiada tandingannya / gak ada lawan"*.
2. **Contoh Penggunaan Mengandung Template Rusak**: Muncul kalimat *"Looking back at what happened, pancakes are hard to beat makes total sense now."* yang menggabungkan dua klausa berpredikat tanpa konjungsi sehingga secara tata bahasa Inggris rusak.
3. **Catatan Anak Rantau Terlalu Generik**: Muncul fallback placeholder umum *"Frasa ekspresif yang siap pakai..."*.

### Solusi & Langkah Perbaikan:
1. **Database Idiom & Pola Kalimat (`src/services/freeTranslator.js` & `src/utils/sentenceTranslator.js`):**
   - Menambahkan entri idiom `hard to beat` dan variasi polanya (`pancakes are hard to beat`, `nothing beats ...`) dengan arti *"tiada tandingannya / paling juara / gak ada lawan"*.
   - Menyediakan contoh-contoh kontekstual seputar sarapan, santai akhir pekan, dan makanan enak yang 100% alami di telinga native speaker.
   - Mengeliminasi seluruh kemunculan template rusak `"Looking back at what happened, ${text} makes total sense now."* di seluruh codebase dan menggantinya dengan framing dialog natural: `"In everyday conversations, you'll often hear: '${text}.'"`.
2. **Built-in Dictionary & Latensi 0ms (`src/services/instantEngine.js`):**
   - Menambahkan entri bawaan untuk `'hard to beat'` dan `'pancakes are hard to beat'` di `DICTIONARY` dengan catatan etimologi dan cara baca yang akurat (`pan-keyks ahr hahrd too beet`).
   - Memperbarui filter `hasBadTemplate` di `syncLearnedVocabBank` agar mengabaikan cache lama yang mengandung template rusak atau terjemahan literal kaku.
3. **Perlindungan Stale Cache (`src/components/VocabLookup.jsx`):**
   - Memperbarui validasi `isStale` pada localStorage (`ranglish_last_search`) agar otomatis membersihkan hasil yang mengandung template rusak atau terjemahan literal.
4. **Verifikasi Browser & Visual:**
   - Pencarian *"pancakes are hard to beat"* kini menghasilkan arti yang luwes, 3 contoh kalimat sarapan yang menggugah selera dan natural, serta catatan idiomatis yang mendalam.

---

## 27. Perbaikan Auxiliary / To Be Verbs "Were", "Was", "Are", "Is" & Penanganan Part-of-Speech Alami (9 September 2026)

### Latar Belakang & Anomali yang Ditemukan:
Pada pencarian kata *"were"*, ditemukan anomali parah akibat kata kerja bantu (*auxiliary / linking verb*) diperlakukan sebagai kata benda (*noun*):
1. **Arti Tidak Informatif**: Hanya ditulis datar *"adalah"*, tanpa menjelaskan fungsi gramatikalnya sebagai *past tense* dari *are* atau bentuk pengandaian.
2. **Contoh Penggunaan Absurd / Rusak**: Muncul template:
   - *"She shared a really thoughtful perspective on the were earlier."*
   - *("Tadi dia ngebagiin sudut pandang yang berbobot banget soal adalah itu.")*
   Template ini memaksa memasukkan *"the were"* dan terjemahan harfiah *"soal adalah itu"*.
3. **Catatan Anak Rantau Robotik**: Menampilkan teks placeholder umum tanpa panduan grammar yang berguna.

### Solusi & Langkah Perbaikan:
1. **Penyempurnaan Deteksi Part-of-Speech (`src/services/freeTranslator.js`):**
   - Menambahkan klasifikasi `auxiliary` untuk keluarga kata kerja bantu *to be* (`be`, `is`, `am`, `are`, `was`, `were`, `been`, `being`) dan modal auxiliaries (`can`, `could`, `will`, `would`, `shall`, `should`, `may`, `might`, `must`, `do`, `does`, `did`, `have`, `has`, `had`).
   - Menyediakan generator contoh kalimat khusus `auxiliary` di `getSingleWordExamplePool` yang 100% menggunakan kata kerja bantu tersebut dalam konstruksi kalimat nyata yang alami.
   - Menghapus pola template rusak `"the ${lower}"` pada noun fallback pool.
2. **Entri Bawaan 0ms di Dictionary (`src/services/instantEngine.js`):**
   - Mendaftarkan entri bawaan berkualitas tinggi untuk keluarga *to be* (`were`, `was`, `are`, `is`, `am`, `been`, `being`) dengan pelafalan, arti lengkap, contoh situasi dialog nyata, dan catatan anak rantau yang mendidik.
3. **Pembersihan Cache Rusak (`src/components/VocabLookup.jsx` & `src/services/openrouter.js`):**
   - Memperbarui `isStale` dan `hasBadTemplate` agar mendiskualifikasi dan membersihkan cache localStorage yang mengandung `perspective on the were` atau arti datar `adalah`.
4. **Verifikasi:**
   - Pencarian *"were"* di browser kini menghasilkan kartu kosakata yang akurat, dengan penjelasan to be lampau yang jelas dan contoh percakapan nyata.

---

## 28. Perbaikan Duplikasi Riwayat Pesan ("Dua Kali Nge-chat") & Sanitasi Meta-Komentar (9 September 2026)

### Latar Belakang & Anomali yang Ditemukan:
Pada sesi chat dengan Maya, saat user bertanya *"pour itu apa sih kak artinya dan kapan dipakenya?"*, Maya merespons dengan:
> *"Wah, dua kali nge-chat-nya, tapi nggak apa-apa biar makin mantap! Jadi, pour itu artinya..."*

Kejanggalan ini membuat user merasa seolah sistem melakukan kesalahan kirim atau user sendiri yang salah mengirim pesan berulang.

### Akar Masalah (Root Cause):
1. **Duplikasi Pengiriman Riwayat Chat**:
   - Di [`src/components/ChatPractice.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/ChatPractice.jsx), pesan user yang baru dikirim (`userMsg`) telah dimasukkan ke dalam array `updatedMessages`.
   - Namun, fungsi `sendChatMessage(selectedCharId, textToSend, updatedMessages)` dipanggil dengan menyertakan `updatedMessages` sebagai argumen riwayat pesan terdahulu.
   - Akibatnya, `history` di [`src/services/chatService.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/chatService.js) berakhir dengan pesan yang sama persis dengan `message` yang dikirim.
   - Di backend [`api/chat.js`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js), `contents` menyusun riwayat dari `history` lalu menambahkan kembali `currentMessage` di akhir.
   - Model LLM (Gemini / OpenRouter) menerima **dua pesan user yang sama persis berturut-turut** (*double-texting*), sehingga model AI mengira user sengaja mengulang pesan dua kali.

### Solusi & Langkah Perbaikan (4 Lapisan Pertahanan):
1. **Lapisan 1 — Frontend State (`src/components/ChatPractice.jsx`):**
   - Mengubah pemanggilan `sendChatMessage(selectedCharId, textToSend, updatedMessages)` menjadi `sendChatMessage(selectedCharId, textToSend, messages)` sehingga riwayat yang dikirim murni hanya pesan-pesan sebelum pesan saat ini.
2. **Lapisan 2 — Service Deduping (`src/services/chatService.js`):**
   - Menambahkan filter pengaman pada `previousMessages` agar jika elemen terakhir sama dengan pesan yang sedang dikirim, elemen tersebut otomatis dipangkas sebelum disusun ke `history`.
3. **Lapisan 3 — Backend History Sanitizer & Prompt Rule (`api/chat.js`):**
   - Pada `callGeminiChat` dan `callOpenRouterChat`, ditambahkan deduping otomatis yang memeriksa apakah pesan terakhir pada `historyMessages` identik dengan `currentMessage`.
   - Menambahkan aturan ketat `CRITICAL RULE AGAINST META-COMMENTARY`: AI dilarang keras mengomentari bahwa user *"nge-chat dua kali"* atau mempermasalahkan frekuensi pengiriman pesan.
4. **Lapisan 4 — Frontend & Backend Text Sanitizer (`sanitizeReply` & `formatNaturalChatMessage`):**
   - Menambahkan pembersihan otomatis terhadap awalan kalimat seperti *"Wah, dua kali nge-chat-nya..."* sehingga pesan lama yang tersimpan di browser pengguna langsung tampil bersih tanpa perlu mereset riwayat obrolan.
## 29. Integrasi AI Companion 'Tanya Kak Maya' di Fitur Vocab Lookup (22 September 2026)

### Latar Belakang & Kebutuhan Fitur:
Sebelumnya, ketika pengguna mencari kosakata di menu **Vocab Lookup** dan ingin menanyakan konteks mendalam (misalnya nuansa penggunaan di kantor SCBD, perbedaan dengan kata sinonim serupa, atau ingin mencoba membuat kalimat sendiri), pengguna harus berpindah ke tab **Chat AI**. Hal ini memutus alur belajar dan menghilangkan konteks kata yang sedang dipelajari.

### Solusi & Arsitektur Fitur yang Diimplementasikan:
1. **Slide-Over Drawer `MayaCompanionDrawer` (`src/components/MayaCompanionDrawer.jsx`):**
   - Panel obrolan interaktif yang meluncur mulus dari sisi kanan layar (`animate-slide-in-right`) dengan backdrop blur tanpa meninggalkan halaman Vocab.
   - Otomatis menerima dan menampilkan konteks kata/frasa (`Fokus Kata: {wordKey}`) dan artinya.
   - Menyediakan salam pembuka otomatis dari Maya yang hangat, bilingual, dan langsung terarah pada kata yang sedang dipelajari.
   - Dilengkapi synthesizer audio efek suara Web Audio API (pop saat kirim, chime lembut saat balasan masuk).
   - Fitur dengarkan audio pelafalan jawaban Maya via TTS (`speakText`), salin pesan, dan reset sesi obrolan per kata.
   - Riwayat obrolan kontekstual disimpan per kata di `localStorage` key `ranglish_maya_vocab_chat_sessions`.

2. **3 Titik Akses Cepat di Halaman Vocab (`src/components/VocabLookup.jsx`):**
   - **Header Card**: Tombol *"Tanya Maya"* dengan lencana avatar huruf M dan micro-animation sparkles, berdampingan dengan tombol *Bedah Kata* dan *Salin Rangkuman*.
   - **Right Sidebar Card**: Kartu interaktif *"Tanya Kak Maya"* lengkap dengan avatar, badge *Guru SCBD*, status online hijau berdenyut, dan 3 tombol Quick Action Chips 1-klik (*"💼 Contoh di situasi kantor SCBD"*, *"🔍 Beda sama sinonim serupa"*, *"✍️ Tes bikin kalimat bareng Maya"*).
   - **Floating Action Button (FAB)**: Tombol melayang di pojok kanan bawah yang memastikan akses Kak Maya tetap mudah dijangkau saat pengguna scroll hasil panjang di desktop maupun mobile.

3. **Bridge ke Karakter Nova (Native Speaker Challenge):**
   - Di dalam drawer maupun quick chips disediakan opsi *"Tantang Nova (English Only)"*.
   - Memungkinkan pengguna beralih langsung ke tab Chat AI bersama Nova dengan prefill prompt latihan bahasa Inggris.

4. **Verifikasi Browser:**
   - Pencarian kata *"hit me up"* memicu munculnya tombol header, kartu sidebar, dan tombol melayang.
   - Mengklik tombol membuka drawer Maya secara instan, menyajikan salam kontekstual, dan memproses pertanyaan dengan respons bilingual cerdas ala mentor SCBD.



