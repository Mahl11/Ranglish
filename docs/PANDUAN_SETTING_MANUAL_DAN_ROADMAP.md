# 🛠️ Panduan Kustomisasi Manual & Roadmap Developer Ranglish
**Dokumen ini dibuat khusus sebagai panduan teknis bagi kamu untuk menyetel (*fine-tune*) gaya bahasa, persona, prompt AI, serta memetakan bagian mana saja yang perlu digarap manual sekarang dan di masa mendatang.**

---

## 📑 Daftar Isi
1. [Prinsip Pemisahan Kode (Frontend vs Backend Brain)](#-1-prinsip-pemisahan-kode)
2. [Modul Karakter Chatbot AI (Fase 4) — Setting Gaya & Persona](#-2-modul-karakter-chatbot-ai-fase-4)
   - [A. File Frontend (Tampilan, Bio, & Saran Cepat)](#a-file-frontend-tampilan-bio--saran-cepat)
   - [B. File Backend (Otak Respon & Prompt AI)](#b-file-backend-otak-respon--prompt-ai)
   - [C. Kustomisasi Evaluasi "Coach Ranglish"](#c-kustomisasi-evaluasi-coach-ranglish)
   - [D. Cara Menambahkan Karakter Baru](#d-cara-menambahkan-karakter-baru)
3. [Modul Pencarian Kosakata & Slang (Fase 1 & 2)](#-3-modul-pencarian-kosakata--slang-fase-1--2)
   - [A. Prompt Kamus AI & Nuansa Anak Rantau](#a-prompt-kamus-ai--nuansa-anak-rantau)
   - [B. Bank Kosakata Bawaan 0ms (Kamus Instan)](#b-bank-kosakata-bawaan-0ms-kamus-instan)
   - [C. Template & Gaya Bahasa "Catatan Anak Rantau"](#c-template--gaya-bahasa-catatan-anak-rantau)
4. [Fitur-Fitur Mendatang (Roadmap & Belum Disetting)](#-4-fitur-fitur-mendatang-roadmap--belum-disetting)
   - [A. Fase 3: Writing Checker (Anak Rantau Persona)](#a-fase-3-writing-checker-anak-rantau-persona)
   - [B. Mode Flashcard / Quiz Spaced Repetition](#b-mode-flashcard--quiz-spaced-repetition)
   - [C. Ekspor Catatan / Ringkasan PDF Belajar](#c-ekspor-catatan--ringkasan-pdf-belajar)
5. [Tabel Rekapitulasi & Checklist Kustomisasi Manual](#-5-tabel-rekapitulasi--checklist-kustomisasi-manual)

---

## 🧭 1. Prinsip Pemisahan Kode

Agar aplikasi tetap rapi dan tidak saling bentrok, arsitektur Ranglish memisahkan kustomisasi menjadi 2 lapis:
1. **Lapisan Tampilan (Frontend - `src/`)**: 
   - Mengatur elemen visual yang dilihat mata: Huruf avatar, warna gradient, kutipan bio, teks saat mengetik (*typing indicator*), dan tombol rekomendasi pertanyaan awal (*quick starters*).
2. **Lapisan Kecerdasan (Backend Brain - `api/`)**:
   - Mengatur proses pikir AI (Google Gemini / OpenRouter): Gaya bicara (*vibe*), seberapa sering pakai slang, respons saat user melanggar aturan bahasa, dan ketajaman evaluasi Coach Ranglish.

---

## 🎭 2. Modul Karakter Chatbot AI (Fase 4)

### A. File Frontend (Tampilan, Bio, & Saran Cepat)
Setiap karakter memiliki 1 file mandiri di dalam folder [`src/characters/`](file:///c:/ME/PROJECT/RANGLISH/src/characters/):

| Karakter | File Konfigurasi | Role Utama |
| :--- | :--- | :--- |
| **Nova** | [`src/characters/nova.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/nova.js) | Chaotic College Bestie (Gen Z Slang) |
| **Maya** | [`src/characters/maya.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/maya.js) | Ex-Guru SMA & Kakak Kalcer SCBD (Bilingual) |
| **Leo** | [`src/characters/leo.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/leo.js) | Backpacker & Solo Traveler |
| **Claire** | [`src/characters/claire.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/claire.js) | Gentle & Mindful English Mentor |
| **Chloe** | [`src/characters/chloe.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/chloe.js) | Deep Talk Soulmate |
| **Dean** | [`src/characters/dean.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/dean.js) | Annoying & Sarcastic Frenemy |

#### 🛠️ Bagian yang Bisa Kamu Setting Manual di File Karakter:
Buka salah satu file (misalnya [`src/characters/nova.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/nova.js)):

* **Line 11 (`tag`)**: Gelar atau peran singkat yang tampil di samping nama.
* **Line 19 (`avatarSolid`)**: Warna latar avatar huruf inisial (format Tailwind seperti `bg-[#ea580c]`).
* **Line 22 (`bio`)**: Teks status/bio di profil chat (misal: `"24/7 online, sleep is for the weak fr fr"`).
* **Line 23–28 (`typingMessages`)**: Variasi teks status acak saat karakter sedang mengetik (misal: `"Nova is typing... 👀"`, `"Nova is spamming a novel rn 💀"`).
* **Line 29–33 (`starterSuggestions`)**: Daftar tombol saran pertanyaan cepat yang muncul saat chat masih kosong. Ganti teks ini sesuai topik yang ingin kamu jadikan pembuka obrolan!

---

### B. File Backend (Otak Respon & Prompt AI)
📁 **File:** [`api/chat.js`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js)  
Cari objek `CHARACTER_PERSONAS` pada **Baris 24 s.d. 72**.

Di sinilah kamu menentukan **jiwa dan gaya bicara AI** saat membalas ketikanmu:

```javascript
// Contoh konfigurasi Nova di api/chat.js (Line 25 - 32):
nova: {
  name: 'Nova',
  title: 'Chaotic College Bestie',

  // 1. VIBE (Gaya Bahasa): Tentukan slang apa saja yang wajib sering dipakai AI
  vibe: 'Chaotic, fast-paced, Gen Z slang heavy ("fr fr", "ngl", "lowkey", "no cap", "tbh", "bro"), sends punchy texts, talks about college life, memes, and random drama.',
  
  isEnglishOnly: true,

  // 2. REDIRECT QUOTE: Kalimat penolakan jika user nekat ketik Bahasa Indonesia
  redirectQuote: 'wait bro NO 💀 English only zone ini, kalo mau curhat bahasa Indo cus ke Maya aja',

  // 3. SYSTEM RULE: Perintah mutlak ke model AI Gemini
  systemRule: 'You are Nova, the user\'s chaotic college bestie. Speak 100% in vibrant English with Gen Z slang. If the user writes in Indonesian, tease them and deliver your exact redirect quote: "wait bro NO 💀 English only zone ini, kalo mau curhat bahasa Indo cus ke Maya aja".'
}
```

#### 💡 Panduan Kustomisasi Gaya:
- **Ingin Nova lebih gaul lagi?** Tambahkan daftar kata di `vibe`, misal: `"slay", "rizz", "delulu", "it's giving"`.
- **Ingin Chloe lebih hangat?** Di `chloe.systemRule`, perintahkan: `"Always validate user's feelings first and ask gentle reflective questions about adulthood."`
- **Ingin Dean lebih savage?** Di `dean.systemRule`, perintahkan: `"Use dry wit, sarcastic banter, lightly roast user's excuses, but remain a loyal friend."`

---

### C. Kustomisasi Evaluasi "Coach Ranglish" (Naturalness Evaluator)
📁 **File:** [`api/chat.js`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js) pada **Baris 92 s.d. 145**

Coach Ranglish bertindak sebagai **Naturalness Evaluator** yang mengevaluasi apakah bahasa Inggris yang kamu ketik sudah luwes atau kaku/salah, dengan 3 Aturan Emas anti over-correction:

```javascript
2. ROLE: English Language Coach (Ranglish / Naturalness Evaluator)
   TASK: Analyze the user's English chat message for severe grammatical errors or awkward/unnatural phrasing (e.g., direct literal translations from Indonesian that sound bizarre in English).

   EVALUATION RULES:
   1. High Tolerance for Casual English:
      - Accept standard informal English, modern internet slang, common idioms, and noun-adjunct phrases (e.g., "that's the song name", "movie ticket", "morning walk").
      - Do NOT rewrite natural conversational English into overly formal, textbook academic style (e.g., do NOT force "that's the name of the song" when "that's the song name" is completely natural).

   2. Intervention Threshold (Strictly Necessary Only):
      - Only trigger a correction IF the sentence contains a clear grammatical failure, unintelligible syntax, or a literal translation that sounds truly alien/unnatural to native speakers (e.g., "join with us", "thanks before", "borrow me that", "take care you").
      - If the sentence is grammatically acceptable and commonly used in casual contexts, set needs_correction: false or return null.

   3. No Over-Correction Bias:
      - It is completely valid to provide NO feedback if the user communicated effectively and naturally. Never invent minor stylistic flaws just to show a correction.

   4. Critical Distinction: Broken English is STILL English!
      - Bahasa Inggris kaku / terjemahan harfiah ("i'm glad to you", "thanks before", "borrow me that") BUKAN Bahasa Indonesia!
      - Karakter AI dilarang mengeluarkan kalimat penolakan redirect (misal "wait bro NO English only zone ini") jika user sedang berusaha ngetik Inggris patah-patah.
      - Coach Ranglish WAJIB mengevaluasi frasa tersebut sebagai "Awkward Literal Translation" dan memberikan Native Upgrade yang benar (misal "I'm happy for you").
```

#### ⚙️ Format Output Evaluasi (JSON):
* `needs_correction`: `true` (jika ada kesalahan nyata) atau `false` / `null` (jika kalimat sudah wajar & luwes).
* `issue_type`:
  - `"Grammar Error"`: Kesalahan tata bahasa fatal yang merusak makna (Lencana merah 🔴).
  - `"Awkward Literal Translation"`: Terjemahan kata-per-kata dari Bahasa Indonesia yang terdengar aneh bagi native speaker (Lencana kuning 🟡).
  - `"Unnatural Phrasing"`: Pilihan frasa yang kurang lazim digunakan dalam percakapan kasual (Lencana oranye 🟠).
* `native_upgrade`: Rekomendasi kalimat/frasa versi native speaker yang luwes.
* `explanation_id`: Penjelasan ringkas & bersahabat dalam Bahasa Indonesia mengenai letak kekakuan atau kesalahannya.
* `situationalContext`: Info latar tempat (*setting*), lawan bicara (*speakers*), dan contoh dialog nyata.
* `keyTakeaway`: Kunci hafalan idiom/vocab penting.

---

### D. Cara Menambahkan Karakter Baru
Jika suatu saat kamu ingin menambah karakter ke-7 (misal: **"Alex"** si Gamer / Tech Bro):
1. Buat file baru di [`src/characters/alex.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/).
2. Daftarkan di [`src/characters/index.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/index.js) (masukkan ke array `CHARACTERS`).
3. Daftarkan prompt persona otaknya di [`api/chat.js`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js) pada `CHARACTER_PERSONAS`.
4. Karakter baru langsung otomatis muncul di tab dan siap diajak chat!

---

## 🔍 3. Modul Pencarian Kosakata & Slang (Fase 1 & 2)

### A. Prompt Kamus AI & Nuansa Anak Rantau
📁 **File:** [`src/services/openrouter.js`](file:///c:/ME/PROJECT/RANGLISH/src/services/openrouter.js)  
* **Baris 140–210 (`SYSTEM_PROMPT_VOCAB`)**:
  - Mengatur bagaimana AI menganalisis kosakata bahasa Inggris menjadi Bahasa Indonesia gaul anak rantau.
  - Memuat aturan **Anti-Halusinasi Musik/Film**: AI dilarang keras mengarang lirik palsu jika input bukan lagu asli.
  - Format output JSON: `arti`, `cara_baca`, `penggunaan`, `catatan`.

### B. Bank Kosakata Bawaan 0ms (Kamus Instan)
📁 **File:** [`public/data/vocab1000.json`](file:///c:/ME/PROJECT/RANGLISH/public/data/vocab1000.json) dan [`src/data/dictionary.js`](file:///c:/ME/PROJECT/RANGLISH/src/data/dictionary.js)  
* Jika ada idiom atau frasa yang sering kamu cari dan ingin hasilnya muncul **instan 0 milidetik tanpa memanggil kuota AI**, kamu bisa mendaftarkannya langsung ke file JSON ini.

### C. Template & Gaya Bahasa "Catatan Anak Rantau"
📁 **File:** [`src/utils/rantauInsightGenerator.js`](file:///c:/ME/PROJECT/RANGLISH/src/utils/rantauInsightGenerator.js)  
* **Baris 50–150**: Mengatur variasi kalimat celetukan santai yang muncul di kartu flip depan/belakang (*"Tips Temen Ngobrol"*).

---

## 🚀 4. Fitur-Fitur Mendatang (Roadmap & Belum Disetting)

Bagian-bagian ini disiapkan dalam arsitektur proyek dan siap untuk kamu kembangkan/setting secara bertahap:

### A. Fase 3: Writing Checker (Anak Rantau Persona)
* **Status Saat Ini:** Placeholder / Preview Aktif ([`src/components/PhasePreview.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/PhasePreview.jsx)).
* **Bagian yang Perlu Digarap:**
  1. Membuat komponen form input paragraf/esai di `src/components/WritingChecker.jsx`.
  2. Membuat endpoint API di `api/writing.js`.
  3. Menyusun prompt evaluasi tulisan: mengecek *naturalness*, *grammar*, dan *word choice* dengan feedback santai bahasa Indonesia ala teman dekat.

### B. Mode Flashcard / Quiz Spaced Repetition
* **Status Saat Ini:** Rencana Integrasi dari Chat AI.
* **Bagian yang Perlu Digarap:**
  1. Mengambil data dari `localStorage` key `ranglish_ai_vocab_bank` (yang otomatis terisi dari koreksi Coach Ranglish).
  2. Membuat kuis tebak kalimat: menampilkan kalimat kaku yang pernah diketik pengguna, dan meminta pengguna memilih/mengetik *Native Upgrade*-nya.

### C. Ekspor Catatan / Ringkasan PDF Belajar
* **Status Saat Ini:** Belum Digarap (Backlog).
* **Bagian yang Perlu Digarap:**
  1. Tombol download ringkasan kosakata mingguan di tab Riwayat.

---

## 📋 5. Tabel Rekapitulasi & Checklist Kustomisasi Manual

Gunakan tabel checklist ini untuk menandai apa saja yang ingin kamu kustomisasi:

| Modul | File Target | Yang Perlu Disetting | Status |
| :--- | :--- | :--- | :---: |
| **Nova Persona** | [`src/characters/nova.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/nova.js) & [`api/chat.js:25`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js#L25) | Bio, starters, slang Gen Z favorit | 🟡 *Siap Dikustomisasi* |
| **Chloe Persona** | [`src/characters/chloe.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/chloe.js) & [`api/chat.js:49`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js#L49) | Topik deep talk & respons empati | 🟡 *Siap Dikustomisasi* |
| **Dean Persona** | [`src/characters/dean.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/dean.js) & [`api/chat.js:57`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js#L57) | Level sarkas & celetukan roast | 🟡 *Siap Dikustomisasi* |
| **Maya Persona** | [`src/characters/maya.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/maya.js) & [`api/chat.js:65`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js#L65) | Istilah korporat Jaksel & gaya tutor | 🟡 *Siap Dikustomisasi* |
| **Leo Persona** | [`src/characters/leo.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/leo.js) & [`api/chat.js:33`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js#L33) | Cerita backpacker & negara impian | 🟡 *Siap Dikustomisasi* |
| **Claire Persona** | [`src/characters/claire.js`](file:///c:/ME/PROJECT/RANGLISH/src/characters/claire.js) & [`api/chat.js:41`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js#L41) | Latihan English formal & sopan | 🟡 *Siap Dikustomisasi* |
| **Coach Ranglish** | [`api/chat.js:83`](file:///c:/ME/PROJECT/RANGLISH/api/chat.js#L83) | Standar roasting & native upgrade | 🟡 *Siap Dikustomisasi* |
| **Writing Checker**| `src/components/WritingChecker.jsx` | Form esai & prompt grammar check | ⚪ *Belum Dibuat (Fase 3)* |
| **Quiz Evaluasi** | `src/components/QuizReview.jsx` | Kuis dari bank kesalahan chat | ⚪ *Fitur Mendatang* |
| **Maya Vocab Companion** | [`src/components/MayaCompanionDrawer.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/MayaCompanionDrawer.jsx) & [`src/components/VocabLookup.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/VocabLookup.jsx) | Drawer AI pendamping kontekstual per kata | 🟢 *Selesai & Terintegrasi* |
| **Layout 2-Panel** | [`src/components/ChatPractice.jsx`](file:///c:/ME/PROJECT/RANGLISH/src/components/ChatPractice.jsx) | Tampilan Messenger ala referensi gambar | 🔄 *Sedang Dikerjakan* |

---

*Catatan: Dokumen ini disimpan permanen di dalam folder `docs/` repositori Ranglish sehingga kamu bisa membukanya kapan saja saat ingin mengedit kode proyek.*
