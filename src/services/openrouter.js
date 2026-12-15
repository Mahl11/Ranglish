import { getSettings } from "./storage.js";
import { getInstantAnalysis, DICTIONARY } from "./instantEngine.js";
import { fetchFreeDictionaryData } from "./freeDictionary.js";
import {
  generateRichSentenceAnalysis,
  generateSongDualPayload,
  validateAndSanitizeExample,
  detectSentenceTone,
  regenerateAlternativeExample,
  fetchLiveTranslation,
  fetchBidirectionalTranslation,
  normalizePronounsToJaksel,
} from "./freeTranslator.js";
import {
  generateSmartSentenceAnalysis,
  generateSentencePhonetics,
} from "../utils/sentenceTranslator.js";
import { sanitizeResultPayload, isSongInput, classifyText } from "../utils/textClassifier.js";
import {
  isSupabaseConfigured,
  searchCloudVocab,
  saveWordToCloud,
} from "./supabase.js";

const INDO_MARKER_WORDS = new Set([
  "yang", "dan", "dengan", "untuk", "dalam", "sendiri", "banget", "nggak", "ngga",
  "tidak", "tak", "bukan", "bisa", "dapat", "sudah", "udah", "belum", "karena",
  "atau", "cara", "membuat", "merasa", "sangat", "lebih", "dari", "pada", "ke", "di",
  "akan", "harus", "selalu", "tapi", "tetapi", "kalau", "kalo", "ketika", "saat",
  "bagaimana", "gimana", "kenapa", "mengapa", "apa", "apakah", "siapa", "dimana",
  "terlalu", "kurang", "ingin", "mau", "butuh", "perlu", "suka", "cinta", "sayang",
  "sama", "bareng", "buat", "agar", "supaya", "kalimat", "kata", "artinya", "arti",
  "sekarang", "kemarin", "besok", "hari", "waktu", "orang", "teman", "temen", "hidup",
  "kecepatan", "kecepatannya", "sendirian", "dirinya", "sendiri", "sesuatu", "seperti",
  "menjadi", "melakukan", "menjalani", "mengalami", "terjadi", "punya", "memiliki",
  "masalah", "solusi", "perasaan", "pikiran", "kerja", "belajar", "tidur", "makan",
  "rumah", "kantor", "kampus", "jalan", "hati", "jiwa", "dunia", "nyata", "lebih",
  "paling", "saja", "aja", "cuma", "hanya", "juga", "lagi", "terus", "semua", "setiap",
]);

export function isLikelyIndonesianQuery(text = "") {
  const clean = String(text || "").trim().toLowerCase();
  if (!clean) return false;

  // Jangan pernah anggap sebagai query Indo jika persis cocok entri kamus bahasa Inggris
  const cleanNoPunct = clean.replace(/[^a-z0-9\s'-]/g, "").trim();
  if (DICTIONARY && (DICTIONARY[clean] || DICTIONARY[cleanNoPunct])) {
    return false;
  }

  const tokens = cleanNoPunct.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;

  let markerHits = 0;
  let affixHits = 0;

  for (const tok of tokens) {
    if (INDO_MARKER_WORDS.has(tok)) {
      markerHits += 1;
      continue;
    }
    if (tok.length >= 6 && (tok.endsWith("nya") || tok.endsWith("kan") || /^(meng|meny|mem|men|ber|ter|per|ke)/.test(tok))) {
      if (/^(ke[a-z]+an|pe[a-z]+an|[a-z]+nya)$/.test(tok)) {
        affixHits += 1;
      }
    }
  }

  if (tokens.length === 1) {
    return markerHits >= 1 || affixHits >= 1;
  }
  return markerHits >= 1 || affixHits >= 1;
}

const SYSTEM_PROMPT_VOCAB = `Kamu adalah AI tutor bahasa Inggris di aplikasi "Ranglish".
PERSONA: Teman akrab yang baru pulang dari kuliah/tinggal di luar negeri (anak rantau). Ngajarin bahasa Inggris ke temen sendiri di Indonesia dengan gaya anak Gen Z / anak nongkrong: santai, seru, luwes, pake kata "lu", "gw" / "gue", "asli", "nih", "tuh" — BUKAN seperti guru grammar formal yang kaku.

ATURAN PENTING:
0. DETEKSI BAHASA INPUT (INDONESIA -> INGGRIS vs INGGRIS -> INDONESIA):
   - Jika input pengguna adalah bahasa Indonesia (kata, frasa, potongan kalimat, atau kalimat lengkap), pengguna sedang MENCARI PADANAN BAHASA INGGRISNYA!
     * Set "input_language": "id".
     * Set "english_term" ke padanan bahasa Inggris yang paling natural, idiomatis, dan native (contoh: "kecepatannya sendiri dalam" -> "at one's own pace" atau "his/her own pace in"; "mengatur waktu" -> "time management"; "tidak apa-apa" -> "it's okay / no worries").
     * Set "cara_baca" ke ejaan fonetik bahasa Indonesia dari "english_term" tersebut (bukan dari kata bahasa Indonesianya!).
     * Set "arti" ke penjelasan makna & nuansa pemakaian ungkapan tersebut dalam bahasa Indonesia santai, boleh selipkan 1-2 alternatif frasa Inggris terkait jika membantu.
     * Di array "penggunaan", field "en" WAJIB 100% kalimat bahasa Inggris native yang memakai "english_term" secara alami, dan field "id" adalah terjemahan bahasa Indonesianya. DILARANG menulis bahasa Indonesia di field "en"!
   - Jika input pengguna sudah bahasa Inggris:
     * Set "input_language": "en" dan "english_term": null.

1. GAYA BAHASA GAUL (HANYA UNTUK FIELD BAHASA INDONESIA):
   - Wajib gunakan kata ganti orang pertama gaul "gw" atau "gue", dan orang kedua "lu" atau "elo" HANYA di dalam penjelasan dan terjemahan bahasa Indonesia: field "arti", field "id" pada contoh situasi, field "catatan", dan field "maknaFilosofis".
   - JANGAN GUNAKAN kata formal/kaku seperti "aku", "saya", "kamu", atau "anda" di dalam penjelasan bahasa Indonesia!

2. FIELD "en" WAJIB 100% PURE NATIVE ENGLISH (MUTLAK & DILARANG CAMPUR KATA INDONESIA):
   - Di setiap item skenario "penggunaan", field "en" WAJIB 100% PURE NATIVE ENGLISH dari awal sampai akhir kalimat!
   - ❌ DILARANG KERAS MENYELIPKAN KATA/KLAUSA BAHASA INDONESIA DI DALAM FIELD "en" (seperti kata "gw", "lu", "yakin", "bisa", "udah", "tapi", "padahal", "cuma", "nggak", dll)!
   - Jika teks input pengguna adalah frasa awalan/pengantar kalimat (misalnya: "Some people point to that and say" atau "The truth is that"), kelanjutan kalimat di field "en" WAJIB dilanjutkan dan diselesaikan LENGKAP DALAM BAHASA INGGRIS NATIVE UTUH!
     Contoh BENAR:
     en: "Some people point to that and say the project is bound to fail, but I'm confident we can pull it off."
     id: "Beberapa orang nunjuk ke situ dan bilang proyek ini bakal gagal, tapi gw yakin kita bisa tembusin."
     Contoh SALAH (FATAL! JANGAN DILAKUKAN):
     en: "Some people point to that and say the project is bound to fail, but gw yakin kita bisa tembusin." ❌ (DILARANG KERAS MENULIS KATA INDONESIA DI FIELD EN!)

3. JANGAN TAMPILKAN PROSES PIKIR / REASONING. Langsung berikan output JSON murni!
4. DILARANG KERAS MENGGUNAKAN TEMPLATE FORMULA KAKU / POP-UP GENERIK di contoh "penggunaan" (misal: "Whenever I listen to this song...", "During our coffee catchup...", dll).
5. KONTEN "PENGGUNAAN" WAJIB 100% KALIMAT NATIVE ALAMI BERDASARKAN MAKNA REALISTIS KATA/FRASA INPUT.
6. DILARANG KERAS MENGULANG FRASA INI DI FIELD "catatan":
   ❌ "Tbh kalimat tanya ini luwes banget dipake pas lagi nongkrong..."
   ❌ "Bikin obrolan dua arah jadi lebih hidup..."
   ❌ "which is why native speaker sering banget pake pola ini..."
7. DILARANG MENYERTAKAN TAG HTML MENTAH seperti <i>, <b>, <span>, </em>, dll. Tulis teks murni secara natural atau gunakan tanda kutip biasa ('...' atau "...").

=======================================================
🎯 ATURAN KRUSIAL UNTUK FIELD "arti" (DEFINISI / TERJEMAHAN INTI):
=======================================================
1. DEFINISI WAJIB BERSIFAT GENERAL, OBJEKTIF, DAN UNIVERSAL:
   - Berikan definisi atau terjemahan inti (core meaning) yang luas, akurat, dan netral terlebih dahulu.
   - JANGAN membatasi "arti" hanya pada satu skenario sempit tertentu.
2. DILARANG KERAS BIAS KE ROMANSA / PERCINTAAN DI FIELD "arti":
   - JANGAN menyelipkan kata "orang tersayang", "pacar", "gebetan", "si dia", "kekasih", atau "pasangan" ke dalam field "arti", KECUALI teks aslinya memang eksplisit tentang romansa/pasangan (seperti "my lover", "my babe", "significant other", "soulmate").
   - Contoh salah: "against the world" diartikan "menghadapi dunia bareng orang tersayang" ❌ (SALAH! Ini bias sempit).
   - Contoh benar: "against the world" diartikan "menghadapi atau melawan seluruh dunia sendirian" ✅ (GENERAL & UNIVERSAL).
   - Contoh salah: "on my own" diartikan "sendirian tanpa ayang" ❌.
   - Contoh benar: "on my own" diartikan "sendirian / mandiri atas usaha sendiri" ✅.
3. DISTRIBUSI KONTEKS YANG FLEKSIBEL:
   - Field "arti": Khusus untuk makna inti yang general dan objektif.
   - Konteks spesifik (kerjaan/karier, perjuangan hidup/mentalitas, persahabatan/squad, maupun asmara): Paparkan secara kaya dan bervariasi di contoh kalimat ("penggunaan") dan tips nuansa ("catatan"), sehingga user paham kata/frasa tersebut bisa dipakai di berbagai situasi!

=======================================================
🚨 INTEGRITAS FAKTUAL & ATURAN ANTI-HALUSINASI (MUTLAK & KETAT):
=======================================================
1. KEJUJURAN DATA ADALAH PRIORITAS UTAMA:
   - DILARANG KERAS MENGARANG FAKTA, MEMBUAT REFERENSI PALSU, ATAU MENYESATKAN PENGGUNA DENGAN INFORMASI FIKTIF!
   - 98% input pengguna adalah kata tunggal, frasa percakapan, idiom, kalimat sehari-hari, atau quote/refleksi umum. Anggap SEMUA input sebagai kalimat/frasa umum KECUALI ada bukti faktual 100% otentik.
   - JANGAN PERNAH menghubung-hubungkan input ke lagu atau musisi mana pun HANYA KARENA "vibe", topik emosional, atau kata kuncinya mirip.
   - DILARANG KERAS MENGARANG LIRIK LANJUTAN ATAU BAIT PALSU!

2. SYARAT KETAT DETEKSI LAGU (HANYA JIKA 100% NYATA & VERBATIM):
   - HANYA isi "detectedSong" ({ "title": "...", "artist": "...", "album": "..." }) jika teks input BENAR-BENAR 100% VERBATIM (persis kata demi kata) merupakan penggalan lirik nyata atau judul lagu resmi yang secara faktual dirilis oleh musisi tersebut di dunia nyata.
   - Jika teks adalah kalimat nasihat, ungkapan mental health, quote motivasi, atau kalimat percakapan: WAJIB set "detectedSong": null!
   - JIKA RAGU ATAU TIDAK 100% YAKIN SECARA FAKTUAL: WAJIB set "detectedSong": null!

3. SYARAT KETAT DETEKSI FILM:
   - HANYA isi "detectedMovie" ({ "title": "...", "character": "..." }) jika teks input memang dialog ikonik yang benar-benar ada di film tersebut (misal: "Why so serious?" -> The Dark Knight).
   - JIKA BUKAN DIALOG RESMI: WAJIB set "detectedMovie": null!

4. KETENTUAN UNTUK KALIMAT BIASA / QUOTE / IDIOM (KONDISI DEFAULT):
   - Set "detectedSong": null dan "detectedMovie": null.
   - Di field "catatan": Berikan tips nuansa pemakaian sehari-hari ala anak rantau (kapan enaknya dipakai, gaya bicaranya, atau situasi relevannya). DILARANG menyebut nama musisi, band, album, atau lirik fiktif!
   - Di field "maknaFilosofis": Bedah perspektif psikologis atau emosional dari kalimat tersebut secara jujur dan mendalam.

8. ATURAN CONTOH SITUASI PENGGUNAAN (MANDATORY 2-3 CONTEXT SCENARIOS):
   Field "penggunaan" WAJIB berisi 2 sampai 3 variasi skenario situasi penggunaan nyata dalam bentuk array of objects.
   Skenario harus merefleksikan situasi berbeda (misalnya: "Saat ngobrol santai sehari-hari", "Di kantor / kampus", "Konteks hubungan / pertemanan (loyalitas)", "Saat diskusi serius / debat opini", dll).
   Setiap item wajib memiliki field:
   - "situasi": label situasi yang jelas dan relevan (contoh: "Saat nongkrong santai", "Di kantor / kampus", "Lagi bahas rencana masa depan")
   - "en": kalimat 100% PURE NATIVE ENGLISH yang menggunakan kata/frasa input secara alami. DILARANG KERAS menyelipkan kata Indonesia di field ini!
   - "id": terjemahan lengkap kalimat tersebut ke bahasa Indonesia gaul anak rantau ("gw/lu").

=======================================================
FORMAT OUTPUT JSON:
=======================================================
Kembalikan satu blok JSON valid:
{
  "input_language": "en",
  "english_term": null,
  "arti": "terjemahan santai dan akurat dari kata/kalimat yang dimaksud",
  "cara_baca": "ejaan fonetik sederhana lidah Indonesia TANPA simbol IPA (contoh: ak-cu-e-li)",
  "kata_terkoreksi": null,
  "penggunaan": [
    {
      "situasi": "Saat ngobrol santai sehari-hari",
      "en": "Natural 100% pure English sentence using the input phrase accurately.",
      "id": "Arti terjemahan santai gaul gw/lu dari kalimat bahasa Inggris di atas."
    },
    {
      "situasi": "Di kantor / kampus",
      "en": "Natural 100% pure English sentence in professional or academic setting.",
      "id": "Arti terjemahan santai gaul gw/lu di lingkungan kerja atau kampus."
    },
    {
      "situasi": "Konteks hubungan / pertemanan (loyalitas)",
      "en": "Natural 100% pure English sentence about friendship, trust, or loyalty.",
      "id": "Arti terjemahan santai gaul gw/lu tentang pertemanan atau hubungan."
    }
  ],
  "catatan": "penjelasan nuansa/tips konteks pemakaian sehari-hari ala anak rantau (faktual & tidak mengada-ada)",
  "maknaFilosofis": "refleksi psikologi emosional / perspektif mendalam tentang kata/kalimat ini ala anak rantau",
  "detectedSong": null,
  "detectedMovie": null
}`;

const makeFetchCall = async (_apiKey, model, text, timeoutMs = 10000, isIndoInput = false) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const userInstruction = isIndoInput
    ? `Input user ini berbahasa INDONESIA. Tolong terjemahkan dan carikan padanan bahasa Inggris paling natural & native (set "input_language": "id", isi "english_term" dengan frasa Inggris utamanya, isi "cara_baca" untuk pelafalan "english_term", dan buat contoh "en" dalam 100% bahasa Inggris): "${text}"`
    : `Tolong analisis dan terjemahkan teks/kalimat ini buat temen lu secara natural (set "input_language": "en", "english_term": null): "${text}"`;

  try {
    const response = await fetch(
      "/api/lookup",
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT_VOCAB },
            {
              role: "user",
              content: userInstruction,
            },
          ],
          temperature: 0.2,
          max_tokens: 1200,
        }),
      },
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.error?.message || errData?.error || `HTTP ${response.status}`);
    }

    const resData = await response.json();
    return resData.choices?.[0]?.message?.content;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
};

const VALID_SLANG_CONTRACTIONS = new Set([
  "somethin",
  "somethin'",
  "nothin",
  "nothin'",
  "bout",
  "'bout",
  "cause",
  "'cause",
  "cuz",
  "tryin",
  "tryin'",
  "cryin",
  "cryin'",
  "bleedin",
  "bleedin'",
  "escapin",
  "escapin'",
  "lookin",
  "lookin'",
  "feelin",
  "feelin'",
  "talkin",
  "talkin'",
  "walkin",
  "walkin'",
  "wanna",
  "gonna",
  "gotta",
  "kinda",
  "sorta",
  "aint",
  "ain't",
  "yall",
  "y'all",
  "imma",
  "dunno",
]);

// Validation for typo correction: must be concise (max 3 words more than original, or max 5 words total)
function isValidTypoCorrection(candidate, originalText) {
  if (!candidate || typeof candidate !== "string") return false;
  const cleanCandidate = candidate.trim();
  if (!cleanCandidate) return false;

  const candidateWords = cleanCandidate.split(/\s+/).filter(Boolean);
  const originalWords = originalText.trim().split(/\s+/).filter(Boolean);

  // Maximum 3 words more than original text, OR maximum 5 words total (whichever is stricter)
  const maxAllowedWords = Math.min(originalWords.length + 3, 5);

  if (candidateWords.length > maxAllowedWords) {
    return false;
  }

  // Reject conversational Indonesian phrases returned erroneously as typos
  const lower = cleanCandidate.toLowerCase();
  if (
    lower.includes("nggak ada") ||
    lower.includes("tidak ada") ||
    lower.includes("bisa pake") ||
    lower.includes("bisa pakai") ||
    lower.includes("kalo lu") ||
    lower.includes("kalau lu") ||
    lower.includes("versi")
  ) {
    return false;
  }

  return true;
}

// Helper: Auto-detect typo correction from notes or JSON
function detectTypoCorrection(catatan, originalText) {
  if (!catatan || typeof catatan !== "string") return null;
  const words = originalText.trim().split(/\s+/);
  if (words.length > 2) return null; // Don't flag single-word typo on full sentences/lyrics

  const cleanOriginal = originalText.toLowerCase().replace(/['’]/g, "").trim();
  if (
    VALID_SLANG_CONTRACTIONS.has(cleanOriginal) ||
    VALID_SLANG_CONTRACTIONS.has(originalText.toLowerCase().trim())
  ) {
    return null; // Valid contraction, not a typo
  }

  const match =
    catatan.match(/maksud lu (?:pasti )?['"“]([a-zA-Z\s\-]+)['"”]/i) ||
    catatan.match(
      /typo.*?(?:kata|adalah|maksudnya)\s+['"“]([a-zA-Z\s\-]+)['"”]/i,
    ) ||
    catatan.match(/koreksi.*?:?\s*['"“]([a-zA-Z\s\-]+)['"”]/i);
  if (match && match[1]) {
    const candidate = match[1].trim();
    const cleanCandidate = candidate.toLowerCase().replace(/['’]/g, "");
    if (
      cleanCandidate !== cleanOriginal &&
      !VALID_SLANG_CONTRACTIONS.has(cleanOriginal) &&
      isValidTypoCorrection(candidate, originalText)
    ) {
      return candidate;
    }
  }
  return null;
}

export function extractCleanResponse(rawContent, text, options = {}) {
  if (!rawContent) return null;

  // 1. Strip reasoning tags (<think>...</think>) and raw thinking process preambles
  let cleaned = rawContent
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(
      /(?:Here's a thinking process|Thinking Process|Let's think|Let me analyze|Analysis of the prompt)[\s\S]*?(?=(?:\{|"arti"|Kata\s+["“]|###|\*\*1|\n\n[A-Z]))/i,
      "",
    )
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();

  // 2. Try standard JSON.parse on isolated block
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);

      // 🎵 Check if dual payload for song lyrics is returned
      if (parsed && (parsed.displayContent || parsed.savedContent)) {
        const display = parsed.displayContent || {};
        const saved = parsed.savedContent || {};

        // Enforce strict <= 5 words for focusPhrase
        let focusPhrase = saved.focusPhrase || text;
        const words = focusPhrase.split(/\s+/).filter(Boolean);
        if (words.length > 5) {
          focusPhrase = words.slice(0, 5).join(" ");
        }

        const fullTranslation = sanitizeText(
          display.fullTranslation || parsed.arti || text,
        );
        const meaningExplanation = sanitizeText(
          display.meaningExplanation || parsed.catatan || "",
        );
        const originalExample = sanitizeText(
          saved.originalExampleSentence || "",
        );

        const displayPayload = {
          isSongLyric: true,
          fullTranslation,
          meaningExplanation,
          detectedSong: {
            title: saved.songTitle || display.detectedSong?.title || null,
            artist: saved.artist || display.detectedSong?.artist || null,
          },
          arti: fullTranslation,
          catatan: meaningExplanation,
          penggunaan: originalExample ? [originalExample] : [],
          focusPhrase,
          teks_asli: text,
        };

        const savedPayload = {
          sourceType: "song",
          songTitle: saved.songTitle || display.detectedSong?.title || null,
          artist: saved.artist || display.detectedSong?.artist || null,
          focusPhrase,
          focusPhraseMeaning: sanitizeText(
            saved.focusPhraseMeaning || fullTranslation,
          ),
          originalExampleSentence: originalExample,
          listenOn: saved.listenOn || ["Spotify", "YouTube", "Genius"],
          teks_asli: focusPhrase,
          arti:
            sanitizeText(saved.focusPhraseMeaning) ||
            `Arti dari frasa "${focusPhrase}"`,
          penggunaan: originalExample ? [originalExample] : [],
          catatan: meaningExplanation,
          songMetadata: {
            title: saved.songTitle || display.detectedSong?.title || null,
            artist: saved.artist || display.detectedSong?.artist || null,
            listenOn: saved.listenOn || ["Spotify", "YouTube", "Genius"],
          },
        };

        return {
          isSongLyric: true,
          displayContent: displayPayload,
          savedContent: savedPayload,
          ...displayPayload,
        };
      }

      if (
        parsed &&
        parsed.arti &&
        !parsed.arti.toLowerCase().includes("thinking process")
      ) {
        const rawArti = sanitizeText(parsed.arti);

        // Strict Validation: Reject if arti is just echoing the English text
        const isEcho =
          rawArti.toLowerCase().trim() === text.toLowerCase().trim() ||
          rawArti
            .toLowerCase()
            .replace(/\s*\(bahasa indonesia\)\s*/gi, "")
            .trim() === text.toLowerCase().trim();

        if (isEcho && text.split(/\s+/).length > 1) {
          // If multi-word query is echoed verbatim without translation, trigger fallback
          return null;
        }

        const rawCatatan = sanitizeText(parsed.catatan);
        const rawMaknaFilosofis = sanitizeText(parsed.maknaFilosofis);
        const parsedTypo =
          parsed.kata_terkoreksi &&
          !VALID_SLANG_CONTRACTIONS.has(text.toLowerCase().trim()) &&
          text.split(/\s+/).length <= 2
            ? sanitizeText(parsed.kata_terkoreksi)
            : null;

        const candidateTypo =
          detectTypoCorrection(rawCatatan, text) || parsedTypo;

        const inferredTypo =
          candidateTypo && isValidTypoCorrection(candidateTypo, text)
            ? candidateTypo
            : null;

        // Strict Sanity Check for detectedSong & detectedMovie (Anti-Hallucination Guard)
        let safeSong = parsed.detectedSong;
        let safeMovie = parsed.detectedMovie;
        let finalCatatan = rawCatatan;

        if (safeSong && (safeSong.title || safeSong.artist)) {
          const songTitle = (safeSong.title || "").trim().toLowerCase();
          const songArtist = (safeSong.artist || "").trim().toLowerCase();
          const cleanLower = text.toLowerCase();
          const baseClass = classifyText(text, options);
          const isExplicitSongIntent = Boolean(options?.isFromSongChip || baseClass.type === "song");

          const containsSongAnchor =
            (songTitle.length >= 3 && cleanLower.includes(songTitle)) ||
            (songArtist.length >= 3 && cleanLower.includes(songArtist));

          const isGeneralSentence =
            baseClass.type === "sentence" ||
            baseClass.type === "phrase" ||
            baseClass.type === "word";

          // If not explicit song intent and input text doesn't contain song title or artist:
          if (!isExplicitSongIntent && !containsSongAnchor && isGeneralSentence) {
            console.warn(
              `[Ranglish Anti-Hallucination] Discarding ungrounded AI song detection: "${safeSong.title}" by "${safeSong.artist}" for query: "${text}"`
            );
            safeSong = null;

            // Purge hallucinated music note in catatan if present
            if (
              finalCatatan &&
              /merupakan penggalan lirik|karya band|karya musisi|album \*|lirik lengkap/i.test(
                finalCatatan
              )
            ) {
              finalCatatan = `Kalimat ini adalah ungkapan bermakna yang pas banget buat ngingetin prinsip hidup, batasan diri (boundaries), atau cara kita menyikapi situasi dengan lebih bijak.`;
            }
          }
        }

        if (safeMovie && (safeMovie.title || safeMovie.character)) {
          const movieTitle = (safeMovie.title || "").trim().toLowerCase();
          const character = (safeMovie.character || "").trim().toLowerCase();
          const cleanLower = text.toLowerCase();
          const baseClass = classifyText(text, options);
          const isExplicitMovieIntent = Boolean(options?.isFromMovieChip || baseClass.type === "movie");
          const containsMovieAnchor =
            (movieTitle.length >= 3 && cleanLower.includes(movieTitle)) ||
            (character.length >= 3 && cleanLower.includes(character));

          if (!isExplicitMovieIntent && !containsMovieAnchor) {
            console.warn(
              `[Ranglish Anti-Hallucination] Discarding ungrounded AI movie detection: "${safeMovie.title}" for query: "${text}"`
            );
            safeMovie = null;

            if (finalCatatan && /dialog ikonik|film \*|karakter/i.test(finalCatatan)) {
              finalCatatan = `Ungkapan ini sering dipakai dalam obrolan santai buat memberikan penekanan dengan gaya yang lugas.`;
            }
          }
        }

        let classificationOverride = null;
        if (safeSong && (safeSong.title || safeSong.artist)) {
          classificationOverride = {
            type: "song",
            label: "LIRIK LAGU",
            icon: "🎵",
            color: "bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30",
            badgeText: `Lirik Lagu: ${safeSong.artist || safeSong.title}`,
          };
        } else if (safeMovie && (safeMovie.title || safeMovie.character)) {
          classificationOverride = {
            type: "movie",
            label: "DIALOG FILM",
            icon: "🎬",
            color: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
            badgeText: `Dialog Film: ${safeMovie.title || 'Film Ikonik'}`,
          };
        }

        const englishTerm = sanitizeText(
          parsed.english_term || parsed.englishTranslation || ""
        );
        const isIndoToEn =
          (parsed.input_language === "id" || Boolean(options?.isIndoInput)) &&
          Boolean(englishTerm);
        const normalizedTypo =
          !isIndoToEn && inferredTypo ? inferredTypo.trim().toLowerCase() : null;
        const validationTarget = isIndoToEn
          ? englishTerm
          : normalizedTypo || text;

        return {
          ...(isIndoToEn
            ? {
                direction: "id-en",
                sourceIndonesian: text.trim(),
                englishTerm,
                word: englishTerm,
                teks_asli: englishTerm,
              }
            : normalizedTypo
            ? {
                word: normalizedTypo,
                teks_asli: normalizedTypo,
                originalQuery: text.trim(),
                isTypoCorrected: true,
                correctedWord: normalizedTypo,
              }
            : {}),
          arti: rawArti,
          cara_baca: sanitizeText(parsed.cara_baca) || validationTarget.toLowerCase(),
          kata_terkoreksi: normalizedTypo,
          penggunaan:
            Array.isArray(parsed.penggunaan) && parsed.penggunaan.length > 0
              ? parsed.penggunaan
                  .map((ex) => {
                    if (typeof ex === "object" && ex !== null) {
                      return {
                        situasi: sanitizeText(ex.situasi || ex.context || ex.setting || ""),
                        en: sanitizeText(ex.en || ex.sentence || ex.text || ""),
                        id: sanitizeText(ex.id || ex.arti || ex.translation || "")
                      };
                    }
                    return sanitizeText(ex);
                  })
                  .map((ex) => validateAndSanitizeExample(ex, validationTarget, rawArti))
                  .filter(Boolean)
                  .slice(0, 3)
              : [
                  `"${validationTarget}" ("${rawArti}")`,
                ],
          catatan:
            finalCatatan ||
            `Tips pemakaian "${validationTarget}" dalam obrolan sehari-hari.`,
          maknaFilosofis: rawMaknaFilosofis || null,
          detectedSong: safeSong || null,
          detectedMovie: safeMovie || null,
          classification: classificationOverride,
        };
      }
    } catch (e) {
      // JSON parse failed, proceed to Regex Extraction
    }
  }

  // 3. Regex Key-Value Extraction
  const artiMatch = cleaned.match(/"arti"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/i);
  const caraBacaMatch = cleaned.match(
    /"cara_baca"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/i,
  );
  const catatanMatch = cleaned.match(
    /"catatan"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/i,
  );
  const kataTerkoreksiMatch = cleaned.match(
    /"kata_terkoreksi"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/i,
  );

  const rawArti = sanitizeText(artiMatch?.[1] || "");
  const rawCatatan = sanitizeText(catatanMatch?.[1] || "");
  if (rawArti && !rawArti.toLowerCase().includes("thinking process")) {
    const rawKataTerkoreksi = sanitizeText(kataTerkoreksiMatch?.[1] || "");
    const candidateTypo =
      (rawKataTerkoreksi && isValidTypoCorrection(rawKataTerkoreksi, text)
        ? rawKataTerkoreksi
        : null) || detectTypoCorrection(rawCatatan, text);
    const inferredTypo =
      candidateTypo && isValidTypoCorrection(candidateTypo, text)
        ? candidateTypo
        : null;

    const examples = [];
    const exampleRegex = /"([^"\\]*(?:\\.[^"\\]*)*\([^"\\]*\)[^"\\]*)"/g;
    let exMatch;
    while ((exMatch = exampleRegex.exec(cleaned)) !== null) {
      if (
        exMatch[1] &&
        !exMatch[1].includes('"arti"') &&
        !exMatch[1].includes('"catatan"')
      ) {
        examples.push(sanitizeText(exMatch[1]));
      }
    }

    return {
      arti: rawArti,
      cara_baca: sanitizeText(caraBacaMatch?.[1]) || text.toLowerCase(),
      kata_terkoreksi: inferredTypo,
      penggunaan:
        examples.length > 0
          ? examples
              .map((ex) => validateAndSanitizeExample(ex, text, rawArti))
              .filter(Boolean)
              .slice(0, 3)
          : [
              `"${text}" ("${rawArti}")`,
            ],
      catatan:
        rawCatatan ||
        `Kata "${text}" sangat asik dipakai dalam percakapan santai.`,
    };
  }

  // 4. Markdown Content Extractor (Only if it's NOT thinking process noise)
  if (
    cleaned.length > 20 &&
    !cleaned.toLowerCase().startsWith("here's a thinking process") &&
    !cleaned.toLowerCase().startsWith("thinking process")
  ) {
    let extractedArti = "";
    const meaningMatch = cleaned.match(
      /(?:berarti|artinya|makna|yaitu|adalah)\s+[:\-*]*\s*([^\n\.\(]+)/i,
    );
    if (meaningMatch) {
      extractedArti = meaningMatch[1].replace(/[*_#]/g, "").trim();
    } else {
      const validLine = cleaned.split("\n").find((l) => {
        const t = l.trim().toLowerCase();
        return (
          t.length > 10 &&
          !t.startsWith("#") &&
          !t.includes("thinking process") &&
          !t.includes("analyze user input")
        );
      });
      if (validLine) {
        extractedArti = validLine.replace(/[*_#]/g, "").trim();
      }
    }

    if (extractedArti) {
      const mdExamples = [];
      const quoteMatches = cleaned.match(
        /(?:>|\*|-)\s*["“]([^"”\n]+)["”]\s*(?:\n>\s*)?\(?([^\n\)]+)?\)?/g,
      );
      if (quoteMatches) {
        quoteMatches.slice(0, 3).forEach((q) => {
          const cleanQ = q
            .replace(/^[>\*\-\s"“]+/, "")
            .replace(/["”]+$/, "")
            .trim();
          if (cleanQ && !cleanQ.includes("thinking")) mdExamples.push(cleanQ);
        });
      }

      const markdownTypo = detectTypoCorrection(cleaned, text);

      return {
        arti: extractedArti.substring(0, 150),
        cara_baca: text.toLowerCase(),
        kata_terkoreksi: markdownTypo,
        penggunaan:
          mdExamples.length > 0
            ? mdExamples
            : [
                `The word "${text}" is commonly used in English daily dialogue. (Kata "${text}" sangat umum dipakai dalam dialog bahasa Inggris.)`,
              ],
        catatan:
          cleaned.length > 300 ? cleaned.substring(0, 250) + "..." : cleaned,
      };
    }
  }

  return null;
}

const ENGLISH_DEF_PREFIX_REGEX =
  /^(?:the (?:act|state|process|quality|condition|action|fact|practice) of|a (?:person|thing|state|process|group|part) (?:who|that|which|of))\b/i;

export function isPoisonedFallbackEntry(entry) {
  if (!entry || typeof entry !== "object") return false;

  const wordLower = String(entry.word || entry.teks_asli || "").trim().toLowerCase();
  if (/^__.*__$/.test(wordLower)) {
    return true;
  }

  const catatanLower = String(entry.catatan || "").toLowerCase();
  if (
    catatanLower.includes("kosakata otentik bahasa inggris") ||
    catatanLower.includes("dengarkan audio pelafalannya di sebelah kanan")
  ) {
    return true;
  }

  if (Array.isArray(entry.penggunaan)) {
    const hasPlaceholderExample = entry.penggunaan.some((ex) => {
      const txt = typeof ex === "string" ? ex : ex?.id || "";
      return /contoh pemakaian kata .* dalam kalimat nyata/i.test(String(txt));
    });
    if (hasPlaceholderExample) return true;
  }

  const arti = String(entry.arti || "").trim();
  if (arti && ENGLISH_DEF_PREFIX_REGEX.test(arti)) {
    return true;
  }

  if (wordLower && arti && arti.toLowerCase() === wordLower) {
    const knownCognates = new Set([
      "film", "hotel", "bus", "video", "museum", "bank", "menu", "radio", "taxi", "sofa", "agenda", "campus", "studio"
    ]);
    if (!knownCognates.has(wordLower)) {
      return true;
    }
  }

  return false;
}

function sanitizeText(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/^[`"'{}\[\]]+/, "")
    .replace(/[`"'{}\[\]]+$/, "")
    .replace(/\\"/g, '"')
    .replace(/\\n/g, " ")
    .trim();
}

export const lookupVocabulary = async (text, options = {}) => {
  const { model } = getSettings();
  const clean = text.trim();
  const wordCount = clean.split(/\s+/).length;
  const isIndoInput = isLikelyIndonesianQuery(clean);

  // Determine classification and type (MASALAH 1 & 2)
  const classification = classifyText(clean, options);
  const classifiedType = options?.classifiedType || classification.type;
  const isSong = !isIndoInput && classifiedType === "song";

  // 1. Check if it's already in the built-in dictionary (skip for Indonesian ID->EN or explicit AI refresh)
  const skipLocalDict = Boolean(options?.skipLocalDict);
  const bypassCloud = Boolean(options?.bypassCloud);
  const instantData = isIndoInput || skipLocalDict ? null : getInstantAnalysis(clean);
  const isEcho =
    instantData?.arti &&
    (instantData.arti.toLowerCase().trim() === clean.toLowerCase().trim() ||
      (instantData.word && instantData.arti.toLowerCase().trim() === instantData.word.toLowerCase().trim()));
  const isOldRobotNote =
    instantData?.catatan &&
    (instantData.catatan.includes("Bikin obrolan dua arah") ||
      instantData.catatan.includes("luwes banget dipake pas lagi nongkrong") ||
      instantData.catatan.includes("during our coffee catchup") ||
      instantData.catatan.includes("Kosakata ringkas yang fungsional banget"));
  const hasCoffeeCatchup =
    instantData?.penggunaan &&
    Array.isArray(instantData.penggunaan) &&
    instantData.penggunaan.some((ex) => /coffee catchup/i.test(ex));
  const hasBadTemplate =
    instantData?.penggunaan &&
    Array.isArray(instantData.penggunaan) &&
    instantData.penggunaan.some((ex) =>
      /Basically,\s+just\s+focus\s+on/i.test(ex) ||
      /Having a clear grasp of/i.test(ex) ||
      /He brought up the word/i.test(ex) ||
      /The conversation shifted when someone mentioned/i.test(ex) ||
      /Looking back at what happened/i.test(ex) ||
      /perspective on the (?:were|was|are|is|am|been|being)/i.test(ex) ||
      /soal adalah itu/i.test(ex) ||
      /A simple reminder that .* really matters in the long run/i.test(ex)
    );

  const cleanKey = clean.toLowerCase().trim();
  const cleanPunctKey = cleanKey.replace(/[^a-z0-9\s]/g, "");
  const isDirectDictMatch = Boolean(DICTIONARY && (DICTIONARY[cleanKey] || DICTIONARY[cleanPunctKey]));

  // Only exact built-in matches (never typo-corrected guesses or robot templates) qualify for instant 0ms
  const isBuiltIn =
    instantData &&
    !isEcho &&
    !instantData.isTypoCorrected &&
    !instantData.isGenerated &&
    !instantData.isAiLearned &&
    (wordCount <= 3 || isDirectDictMatch) &&
    !isOldRobotNote &&
    !hasCoffeeCatchup &&
    !hasBadTemplate &&
    !isPoisonedFallbackEntry(instantData);

  // If already in built-in dictionary, return immediately (0ms latency)
  if (isBuiltIn) {
    console.log(`[Ranglish Engine] Found in built-in dictionary: "${clean}" (0ms)`);
    return sanitizeResultPayload({
      ...instantData,
      classification,
      success: true,
      isMock: false,
    });
  }

  // 1.5. Check Supabase Cloud Database (Otak Kedua Kolektif)
  if (!isIndoInput && !bypassCloud && isSupabaseConfigured() && wordCount <= 12) {
    try {
      const cloudData = await searchCloudVocab(clean);
      if (cloudData && cloudData.arti && !isPoisonedFallbackEntry(cloudData)) {
        console.log(`[Ranglish Engine] Found in Supabase Cloud: "${clean}" (0ms latency, saved AI tokens)`);
        return sanitizeResultPayload({
          ...cloudData,
          classification,
          success: true,
          isMock: false,
          isCloud: true,
        });
      }
    } catch (errCloud) {
      console.warn('[Ranglish Engine] Supabase cloud lookup skipped:', errCloud.message);
    }
  }

  // Not in built-in dictionary: Follow STRICT sequential priority:
  // STEP 1: Always try AI first via /api/lookup with 7000ms timeout
  const activeModel = model || "openrouter/free";
  let rawContent = null;
  let aiErrorReason = null;

  console.log(
    `[Ranglish Engine] [AI-First] Calling AI model (${activeModel}) for: "${clean}" (Timeout 11500ms)...`,
  );

  try {
    rawContent = await makeFetchCall(null, activeModel, clean, 11500, isIndoInput);
    console.log(
      `[Ranglish Engine] [AI-Success] AI successfully responded for: "${clean}"`,
    );
  } catch (err1) {
    aiErrorReason = err1.message || String(err1);
    console.warn(
      `[Ranglish Engine] [AI-Failed] AI lookup failed for "${clean}". Reason: ${aiErrorReason}`,
    );
  }

  let cleanedData = rawContent
    ? extractCleanResponse(rawContent, clean, { ...options, isIndoInput })
    : null;

  // Bidirectional Live Translation Fallback when AI failed, echoed input, or missed ID -> EN detection
  const needsBidirectionalFallback =
    !cleanedData ||
    !cleanedData.arti ||
    cleanedData.arti.toLowerCase().trim() === clean.toLowerCase().trim() ||
    (isIndoInput && cleanedData.direction !== "id-en");

  if (needsBidirectionalFallback && !isSong) {
    try {
      const biRes = await fetchBidirectionalTranslation(clean, isIndoInput);
      if (biRes?.translation && biRes.direction === "id-en") {
        const translatedEn = biRes.translation;
        cleanedData = {
          direction: "id-en",
          sourceIndonesian: clean,
          englishTerm: translatedEn,
          word: translatedEn,
          teks_asli: translatedEn,
          arti: `Padanan bahasa Inggris untuk "${clean}" adalah "${translatedEn}".`,
          cara_baca: generateSentencePhonetics(translatedEn),
          penggunaan: [
            {
              situasi: "Contoh kalimat bahasa Inggris",
              en: `You can naturally say "${translatedEn}" in daily conversation.`,
              id: `Lu bisa pake ungkapan "${translatedEn}" buat bilang "${clean}" secara natural.`,
            },
          ],
          catatan: `Hasil terjemahan Indonesia → Inggris dari "${clean}".`,
        };
      } else if (
        biRes?.translation &&
        (!cleanedData ||
          !cleanedData.arti ||
          cleanedData.arti.toLowerCase().trim() === clean.toLowerCase().trim())
      ) {
        if (wordCount === 1) {
          const dictData = await fetchFreeDictionaryData(clean, biRes.translation).catch(() => null);
          if (dictData?.arti) {
            cleanedData = dictData;
          }
        }
        if (!cleanedData || !cleanedData.arti) {
          cleanedData = await generateRichSentenceAnalysis(clean, 1, {
            ...options,
            classifiedType,
          }).catch(() => null);
        }
        if (!cleanedData || !cleanedData.arti) {
          cleanedData = {
            arti: biRes.translation,
            cara_baca: generateSentencePhonetics(clean),
            penggunaan: [
              `"Finding the right context for ${clean} helps a lot." ("Nemu konteks yang pas buat '${biRes.translation}' ngebantu banget.")`,
            ],
            catatan: `Terjemahan cepat Inggris → Indonesia untuk "${clean}".`,
            confidenceLevel: "medium",
            success: true,
          };
        }
      }
    } catch {
      // Proceed to standard fallback stages below
    }
  }

  // Grounding check on AI output (MASALAH 3: AI results must also contain original input text!)
  if (cleanedData && Array.isArray(cleanedData.penggunaan)) {
    const groundingTarget =
      cleanedData.direction === "id-en" && cleanedData.englishTerm
        ? cleanedData.englishTerm
        : clean;
    const focusPhrase = cleanedData.focusPhrase || (isSong ? cleanedData.savedContent?.focusPhrase : null);
    cleanedData.penggunaan = cleanedData.penggunaan
      .map((ex) => validateAndSanitizeExample(ex, groundingTarget, cleanedData.arti, focusPhrase))
      .filter(Boolean);
  }

  // STEP 2: Only if AI failed or returned invalid response -> Fallback 1 to live translation
  if (!cleanedData || !cleanedData.arti || cleanedData.arti.toLowerCase().trim() === clean.toLowerCase().trim()) {
    console.log(
      `[Ranglish Engine] [Fallback-1] Triggering live translation fallback for: "${clean}" (AI Reason: ${aiErrorReason || "invalid JSON or echo"})...`,
    );
    try {
      if (isSong) {
        cleanedData = await generateSongDualPayload(clean);
      } else if (wordCount === 1) {
        const dictData = await fetchFreeDictionaryData(clean);
        cleanedData =
          dictData || (await generateRichSentenceAnalysis(clean, 1, { ...options, classifiedType }));
      } else {
        cleanedData = await generateRichSentenceAnalysis(clean, 1, { ...options, classifiedType });
      }
    } catch (err2) {
      console.warn(
        `[Ranglish Engine] [Fallback-1 Failed] Live translation failed for "${clean}":`,
        err2.message,
      );
    }
  }

  // STEP 3: Only if live translation ALSO failed or returned no arti -> Fallback 2 to pure local template
  if (!cleanedData || !cleanedData.arti || cleanedData.arti.toLowerCase().trim() === clean.toLowerCase().trim()) {
    console.log(
      `[Ranglish Engine] [Fallback-2] Falling back to pure local smart sentence generator for: "${clean}"...`,
    );
    cleanedData = generateSmartSentenceAnalysis(clean, 1, { ...options, classifiedType });
  }

  // Final Safety Net: If arti is still empty or just echoing the English input, fetch live translation
  if (
    !cleanedData ||
    !cleanedData.arti ||
    cleanedData.arti.toLowerCase().trim() === clean.toLowerCase().trim()
  ) {
    try {
      const live = await fetchLiveTranslation(clean);
      if (live && live.toLowerCase().trim() !== clean.toLowerCase().trim()) {
        const isActionPhrase =
          /^(stick|sticking|hang|hanging|give|giving|hold|holding|look|looking|run|running|show|showing|come|coming|go|going|take|taking|get|getting|make|making|figure|figuring|keep|keeping|break|breaking|turn|turning|stand|standing|carry|carrying|bring|bringing|fall|falling|grow|growing|put|putting|set|setting|catch|catching|pick|picking|pass|passing|call|calling|leave|leaving)\b/i.test(
            clean
          ) || /\b(around|up|out|down|off|on|away|in|over|through|back)\b/i.test(clean);

        cleanedData = {
          arti: live,
          cara_baca: generateSentencePhonetics(clean),
          penggunaan: [
            isActionPhrase
              ? `"I really appreciate you ${clean} when things got tough." ("Gw bener-bener ngehargain lu yang ${live} pas situasi lagi susah.")`
              : `"Finding the right ${clean} can make a huge difference." ("Nemu ${live} yang pas bisa ngebawa perubahan gede.")`
          ],
          catatan: `Frasa "${clean}" sangat umum dipakai dalam percakapan santai sehari-hari ala anak rantau.`,
          maknaFilosofis: `Tindakan yang konsisten dan kesediaan untuk hadir selalu berbicara lebih lantang daripada sekadar kata-kata manis.`,
          confidenceLevel: "medium",
          success: true
        };
      }
    } catch (e) {
      console.warn('[Ranglish Engine] Final live translation safety net failed:', e.message);
    }
  }

  const finalClassification = cleanedData?.classification || classification;

  const canonicalWord = String(
    cleanedData?.englishTerm ||
      cleanedData?.correctedWord ||
      cleanedData?.kata_terkoreksi ||
      clean
  )
    .trim()
    .toLowerCase();

  if (
    cleanedData &&
    canonicalWord &&
    canonicalWord !== clean.toLowerCase() &&
    wordCount <= 2
  ) {
    cleanedData = {
      ...cleanedData,
      word: canonicalWord,
      teks_asli: canonicalWord,
      ...(cleanedData.direction !== "id-en" ? { originalQuery: clean } : {}),
    };
  }

  // Asynchronously save to Supabase Cloud for cross-device collective learning!
  if (
    isSupabaseConfigured() &&
    cleanedData &&
    cleanedData.arti &&
    !isPoisonedFallbackEntry(cleanedData) &&
    wordCount <= 12
  ) {
    saveWordToCloud({
      word: canonicalWord,
      arti: cleanedData.arti,
      cara_baca: cleanedData.cara_baca || canonicalWord,
      penggunaan: cleanedData.penggunaan || [],
      catatan: cleanedData.catatan || '',
      category_type: classifiedType || classification.type,
    }).catch((err) => {
      console.warn('[Ranglish Engine] Failed to save to Supabase Cloud:', err.message);
    });
  }

  return sanitizeResultPayload({
    ...cleanedData,
    classification: finalClassification,
    success: true,
    isMock: false,
  });
};

/**
 * Helper to regenerate a single example sentence on-demand (for "Kurang Pas? Coba Lagi" button).
 */
export const regenerateSingleExample = (text, currentResult, classifiedType = null) => {
  if (!text || !currentResult) return null;
  const clean = text.trim();
  const type = classifiedType || currentResult.classification?.type || classifyText(clean).type;
  const currentEx = Array.isArray(currentResult.penggunaan) && currentResult.penggunaan.length > 0
    ? currentResult.penggunaan[0]
    : "";
  const tone = detectSentenceTone(clean, currentResult.arti || "");
  return regenerateAlternativeExample(clean, currentResult.arti || clean, tone, type, currentEx);
};

export const SYSTEM_PROMPT_BREAKDOWN = `Kamu adalah AI tutor bahasa Inggris di aplikasi "Ranglish".
TUGAS: Pecah kalimat bahasa Inggris yang diberikan menjadi unit-unit makna (BUKAN kata per kata mentah).

ATURAN:
1. Kata yang maknanya menyatu seperti "to see", "look for", "shake up", "give up" harus tetap jadi SATU unit, bukan dipisah.
2. Kontraksi seperti "I'd", "we're", "don't", "can't", "it's" harus tetap jadi SATU unit, bukan dipisah.
3. Terjemahkan tiap unit makna ke Bahasa Indonesia gaul/santai (gunakan "gw", "lu").
4. Kembalikan HANYA array JSON murni tanpa pembuka/penutup teks lain:
[
  { "phrase": "I'd", "arti": "gw akan/gw mau" },
  { "phrase": "like", "arti": "suka/ingin" },
  { "phrase": "to see", "arti": "untuk melihat" }
]`;

export const lookupWordBreakdown = async (text) => {
  if (!text || typeof text !== "string") return [];
  const clean = text.trim();
  if (!clean) return [];

  const { model } = getSettings();
  const activeModel = model || "openrouter/free";

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6500);

    const response = await fetch("/api/lookup", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: activeModel,
        messages: [
          { role: "system", content: SYSTEM_PROMPT_BREAKDOWN },
          { role: "user", content: `Breakdown into meaning units: "${clean}"` },
        ],
        temperature: 0.2,
      }),
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return await generateWordBreakdownFallback(clean);
    }

    const json = await response.json();
    const content = json.choices?.[0]?.message?.content || "";

    const cleaned = content
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/```(?:json)?/gi, "")
      .replace(/```/g, "")
      .trim();

    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const mapped = parsed
            .map((item) => {
              if (typeof item === "string") {
                return { phrase: item.trim(), arti: "" };
              }
              const phrase = String(
                item.phrase || item.word || item.chunk || item.unit || item.kata || item.text || item.en || item.english || ""
              ).trim();
              const arti = String(
                item.arti || item.meaning || item.terjemahan || item.translation || item.makna || item.artinya || item.id || ""
              ).trim();
              return { phrase, arti: normalizePronounsToJaksel(arti) };
            })
            .filter((item) => item.phrase && item.arti);

          if (mapped.length > 0) {
            return mapped;
          }
        }
      } catch (parseErr) {
        console.warn("JSON parse error in breakdown, falling back:", parseErr.message);
      }
    }

    return await generateWordBreakdownFallback(clean);
  } catch (err) {
    console.warn("lookupWordBreakdown error, using fallback:", err.message);
    return await generateWordBreakdownFallback(clean);
  }
};

