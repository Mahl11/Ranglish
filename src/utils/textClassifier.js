/**
 * Detects whether the input is invalid for English language learning:
 * - Web URLs / links (e.g. http://, https://, localhost, www., .com, etc.)
 * - Email addresses (user@domain.com)
 * - File system paths (C:\..., /usr/...)
 * - Pure numbers or symbols with no alphabet characters (!@#$, 123456)
 */
export function detectInvalidInputType(text) {
  if (!text || typeof text !== "string") {
    return { isInvalid: false };
  }

  const clean = text.trim();

  // 1. Web URLs & Localhost Links
  const isUrl =
    /^(https?:\/\/|ftp:\/\/|file:\/\/)/i.test(clean) ||
    /^(https?:\/\/)?localhost(:\d+)?(\/.*)?$/i.test(clean) ||
    /^www\.[a-z0-9\-]+(\.[a-z0-9\-]+)+(\/.*)?$/i.test(clean) ||
    /^[a-z0-9\-]+(\.[a-z0-9\-]+)*:\d+(\/.*)?$/i.test(clean) ||
    /\b(https?:\/\/[^\s]+)/i.test(clean) ||
    /^[a-z0-9\-]+\.(com|org|net|io|id|gov|edu|co|dev|app|ai|tech|me|xyz)(\/.*)?$/i.test(clean);

  if (isUrl) {
    return {
      isInvalid: true,
      reason: "url",
      title: "Ini Link / URL Website, Bro! 🌐",
      message: `Waduh bro, "${clean}" itu kan tautan atau URL website, bukan kosakata atau kalimat bahasa Inggris buat dipelajari! 😅`,
      suggestion: "Coba masukin kata tunggal, frasa gaul, atau lirik lagu favorit lu ya."
    };
  }

  // 2. Email Address
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return {
      isInvalid: true,
      reason: "email",
      title: "Ini Alamat Email, Bro! 📧",
      message: `Teks "${clean}" itu alamat email, bukan kosakata bahasa Inggris! 😅`,
      suggestion: "Ketik kata atau frasa bahasa Inggris yang mau lu bedah ya."
    };
  }

  // 3. File System Path
  if (/^[a-zA-Z]:\\[^\0]+$/i.test(clean) || /^\/(etc|usr|var|bin|tmp|home|Users)\b/i.test(clean)) {
    return {
      isInvalid: true,
      reason: "path",
      title: "Ini File Path / Direktori Komputer! 📁",
      message: `Teks "${clean}" itu lokasi direktori file komputer, bukan kosakata! 💻`,
      suggestion: "Coba masukin kosakata bahasa Inggris yang mau dipelajari."
    };
  }

  // 4. Pure Numbers or Pure Symbols (no alphabet characters at all)
  if (!/[a-zA-Z]/.test(clean)) {
    return {
      isInvalid: true,
      reason: "no_letters",
      title: "Nggak Ada Hurufnya Nih, Bro! 🔢",
      message: `Teks "${clean}" cuma berisi angka atau simbol tanpa huruf alfabet sama sekali.`,
      suggestion: "Masukin kata atau kalimat yang mengandung teks bahasa Inggris ya!"
    };
  }

  return { isInvalid: false };
}

export function classifyText(text, options = {}) {
  if (!text) {
    return {
      type: "word",
      label: "KATA",
      icon: "📖",
      color: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
      badgeText: "Kata Tunggal",
    };
  }

  const clean = text.trim();
  const lower = clean.toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean);

  // 1. Explicit Chip Triggered Sources (Highest Priority)
  if (options?.isFromSongChip) {
    return {
      type: "song",
      label: "LIRIK LAGU",
      icon: "🎵",
      color: "bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30",
      badgeText: "Kutipan Lirik Lagu",
    };
  }

  if (options?.isFromMovieChip) {
    return {
      type: "movie",
      label: "DIALOG FILM",
      icon: "🎬",
      color: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
      badgeText: "Kutipan Dialog Film",
    };
  }

  // 2. Unmistakable Iconic Movie Quotes Only (Exact or strict starts-with match)
  const iconicMovieQuotes = [
    "why so serious",
    "may the force be with you",
    "may the force",
    "i'll be back",
    "to infinity and beyond",
    "houston, we have a problem",
    "here's looking at you, kid",
    "say hello to my little friend",
    "you talking to me",
  ];

  if (iconicMovieQuotes.some((m) => lower === m || lower.startsWith(m))) {
    return {
      type: "movie",
      label: "DIALOG FILM",
      icon: "🎬",
      color: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
      badgeText: "Kutipan Dialog Film",
    };
  }

  // 3. Strict Song Detection (Multi-line verse, explicit musical keywords, or exact song match)
  const lines = clean.split("\n").map((l) => l.trim()).filter(Boolean);
  const isMultiLineVerse =
    lines.length >= 2 &&
    lines.every((l) => {
      const lineWords = l.split(/\s+/).filter(Boolean);
      return lineWords.length >= 2 && lineWords.length <= 16;
    });

  const hasSongStructureKeyword =
    /\b(chorus|verse(\s+\d+)?|pre-chorus|bridge|outro|intro|lyrics?)\b/i.test(clean);

  // Exact curated song titles / iconic hooks (STRICT MATCH, NEVER LOOSE SUBSTRING!)
  const curatedSongExact = [
    "when i was your man",
    "the more i try to trace you",
    "the more i try to trace you forthwith",
    "if u could see me cry",
    "apocalypse",
    "your lips, my lips",
    "only exception",
    "somebody's pleasure",
    "soul try to figure it out",
    "flip through the pages",
    "i love you so bad",
    "i'm nothing without you",
    "do you think i have forgotten",
    "location unknown",
    "one day you'll know",
    "i have always loved you",
    "i've always loved you",
    "you kept me like a secret",
    "it's me, hi",
    "band-aids don't fix",
    "stars around my scars",
    "i knew you were trouble",
    "i'm a creep",
    "no surprises",
    "karma police",
    "you do it to yourself",
    "what makes you beautiful",
    "story of my life",
    "night changes",
  ];

  const matchesSongExact = curatedSongExact.some(
    (s) => lower === s || lines.some((l) => l.toLowerCase() === s)
  );

  if (isMultiLineVerse || hasSongStructureKeyword || matchesSongExact) {
    return {
      type: "song",
      label: "LIRIK LAGU",
      icon: "🎵",
      color: "bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30",
      badgeText: "Kutipan Lirik Lagu",
    };
  }

  // 4. Single word
  if (words.length === 1) {
    return {
      type: "word",
      label: "KATA",
      icon: "📖",
      color: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
      badgeText: "Kata Tunggal",
    };
  }

  // 5. Short phrase / idiom (2-4 words without clause punctuation)
  if (
    words.length <= 4 &&
    !clean.includes("?") &&
    !clean.includes("!") &&
    !clean.includes(",") &&
    !clean.includes(".")
  ) {
    return {
      type: "phrase",
      label: "FRASA & IDIOM",
      icon: "💬",
      color: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
      badgeText: "Frasa / Idiom",
    };
  }

  // 6. Default: Netral KALIMAT Lengkap (No assumptions of song/movie)
  return {
    type: "sentence",
    label: "KALIMAT",
    icon: "✨",
    color: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
    badgeText: "Kalimat Lengkap",
  };
}

/**
 * Normalizes formal Indonesian text to authentic Gen Z / Anak Rantau slang:
 * Replaces 'aku' -> 'gw', 'kamu' -> 'lu', 'saya' -> 'gw', etc.
 */
export function normalizeToGaulSlang(text) {
  if (!text || typeof text !== 'string') return text;

  let s = text;

  // Prepositional & compound pronoun replacements
  s = s.replace(/\btanpamu\b/gi, 'tanpa lu');
  s = s.replace(/\btanpaku\b/gi, 'tanpa gw');
  s = s.replace(/\bdenganmu\b/gi, 'sama lu');
  s = s.replace(/\bdenganku\b/gi, 'sama gw');
  s = s.replace(/\bbersamamu\b/gi, 'bareng lu');
  s = s.replace(/\bbersamaku\b/gi, 'bareng gw');
  s = s.replace(/\buntukmu\b/gi, 'buat lu');
  s = s.replace(/\buntukku\b/gi, 'buat gw');
  s = s.replace(/\bpadamu\b/gi, 'ke lu');
  s = s.replace(/\bpadaku\b/gi, 'ke gw');
  s = s.replace(/\bkepadamu\b/gi, 'ke lu');
  s = s.replace(/\bkepadaku\b/gi, 'ke gw');
  s = s.replace(/\bterhadapmu\b/gi, 'ke lu');
  s = s.replace(/\bterhadapku\b/gi, 'ke gw');
  s = s.replace(/\bmenurutmu\b/gi, 'kata lu');
  s = s.replace(/\bmenurutku\b/gi, 'kata gw');
  s = s.replace(/\bkarenamu\b/gi, 'karena lu');
  s = s.replace(/\bkarenaku\b/gi, 'karena gw');
  s = s.replace(/\bolehmu\b/gi, 'sama lu');
  s = s.replace(/\bolehku\b/gi, 'sama gw');
  s = s.replace(/\bdirimu\b/gi, 'diri lu');
  s = s.replace(/\bdiriku\b/gi, 'diri gw');
  s = s.replace(/\bmilikmu\b/gi, 'punya lu');
  s = s.replace(/\bmilikku\b/gi, 'punya gw');

  // Common relational & emotional verbs/nouns with -mu and -ku
  s = s.replace(/\bcintamu\b/gi, 'cinta lu');
  s = s.replace(/\bcintaku\b/gi, 'cinta gw');
  s = s.replace(/\bsayangmu\b/gi, 'sayang lu');
  s = s.replace(/\bsayangku\b/gi, 'sayang gw');
  s = s.replace(/\bhatimu\b/gi, 'hati lu');
  s = s.replace(/\bhatiku\b/gi, 'hati gw');
  s = s.replace(/\bmatamu\b/gi, 'mata lu');
  s = s.replace(/\bmataku\b/gi, 'mata gw');
  s = s.replace(/\bhidupmu\b/gi, 'hidup lu');
  s = s.replace(/\bhidupku\b/gi, 'hidup gw');
  s = s.replace(/\bsenyummu\b/gi, 'senyum lu');
  s = s.replace(/\bsenyumku\b/gi, 'senyum gw');
  s = s.replace(/\bjiwamu\b/gi, 'jiwa lu');
  s = s.replace(/\bjiwaku\b/gi, 'jiwa gw');
  s = s.replace(/\bpikiranmu\b/gi, 'pikiran lu');
  s = s.replace(/\bpikiranku\b/gi, 'pikiran gw');
  s = s.replace(/\bkatamu\b/gi, 'kata lu');
  s = s.replace(/\bkataku\b/gi, 'kata gw');
  s = s.replace(/\bdoamu\b/gi, 'doa lu');
  s = s.replace(/\bdoaku\b/gi, 'doa gw');

  s = s.replace(/\bmemelukku\b/gi, 'meluk gw');
  s = s.replace(/\bmemelukmu\b/gi, 'meluk lu');
  s = s.replace(/\bmembantuku\b/gi, 'bantu gw');
  s = s.replace(/\bmembantumu\b/gi, 'bantu lu');
  s = s.replace(/\bmenemaniku\b/gi, 'nemenin gw');
  s = s.replace(/\bmenemanimu\b/gi, 'nemenin lu');
  s = s.replace(/\bmencintaiku\b/gi, 'cinta sama gw');
  s = s.replace(/\bmencintaimu\b/gi, 'cinta sama lu');
  s = s.replace(/\bmeninggalkanku\b/gi, 'ninggalin gw');
  s = s.replace(/\bmeninggalkanmu\b/gi, 'ninggalin lu');
  s = s.replace(/\bmengajakmu\b/gi, 'ngajak lu');
  s = s.replace(/\bmengajakku\b/gi, 'ngajak gw');
  s = s.replace(/\bmemandangmu\b/gi, 'mandang lu');
  s = s.replace(/\bmemandangku\b/gi, 'mandang gw');
  s = s.replace(/\bmerindukanmu\b/gi, 'kangen sama lu');
  s = s.replace(/\bmerindukanku\b/gi, 'kangen sama gw');

  // Standalone pronoun replacements
  s = s.replace(/\baku\b/gi, 'gw');
  s = s.replace(/\bsaya\b/gi, 'gw');
  s = s.replace(/\bdaku\b/gi, 'gw');
  s = s.replace(/\bkamu\b/gi, 'lu');
  s = s.replace(/\banda\b/gi, 'lu');
  s = s.replace(/\bengkau\b/gi, 'lu');
  s = s.replace(/\bkau\b/gi, 'lu');

  // Trailing suffixes -mu and -ku on remaining words (e.g. ceritamu -> cerita lu)
  const NATIVE_MU_WORDS = new Set(['tamu', 'ilmu', 'temu', 'ketemu', 'bertemu', 'ramu', 'meramu', 'lemu', 'jamu', 'komu', 'kamu']);
  const NATIVE_KU_WORDS = new Set(['kuku', 'suku', 'beku', 'membeku', 'kaku', 'saku', 'laku', 'berlaku', 'perilaku', 'selaku', 'mengaku', 'paku', 'buku', 'baku', 'sudoku', 'otaku', 'haiku', 'bangku', 'tingku', 'kelaku', 'pelaku']);

  s = s.replace(/\b([a-zA-Z]{2,})mu\b/gi, (match, p1) => {
    if (NATIVE_MU_WORDS.has(match.toLowerCase())) return match;
    return `${p1} lu`;
  });
  s = s.replace(/\b([a-zA-Z]{2,})ku\b/gi, (match, p1) => {
    if (NATIVE_KU_WORDS.has(match.toLowerCase())) return match;
    return `${p1} gw`;
  });

  s = s.replace(/\b-ku\b/gi, ' gw');
  s = s.replace(/\b-mu\b/gi, ' lu');

  return s;
}

export const INDO_LEAK_REGEX = /\b(gw|gue|gua|lu|elo|elu|lo|aku|kamu|kita|kami|dia|mereka|kalian|udah|sudah|belum|masih|lagi|sedang|bakal|akan|bisa|dapat|mampu|mau|hendak|pasti|harus|mesti|cuma|hanya|aja|saja|banget|sangat|terlalu|kurang|paling|bukan|nggak|ngga|gak|tapi|tetapi|padahal|karena|sebab|walaupun|meskipun|sedangkan|melainkan|supaya|agar|kalau|kalo|jika|bila|buat|untuk|ke|pada|daripada|tentang|sama|dengan|serta|nunjuk|bilang|ngomong|bicara|ngeliat|lihat|tahu|tau|bikin|punya|ada|bener|salah|sukses|gagal|urusan|masalah|tongkrongan|nongkrong|tembusin|ambil|jalan|proses|belajar|benerin|kesalahan|sejati|omongan)\b/i;

export const INCOMPLETE_TRAIL_REGEX = /\b(say|says|said|saying|that|and|or|to|in|at|on|for|with|as|if|because|so|though|although|while|is|are|was|were|be|been|being|have|has|had|do|does|did|will|would|shall|should|can|could|may|might|must|the|a|an|my|your|his|her|its|our|their)$/i;

/**
 * Checks whether an English text contains leaked Indonesian words that are NOT part of originalText.
 */
export function containsIndonesianLeak(text, originalText = '') {
  if (!text || typeof text !== 'string') return false;
  const matches = text.match(new RegExp(INDO_LEAK_REGEX.source, 'gi'));
  if (!matches) return false;
  const origLower = (originalText || '').toLowerCase();
  const leaks = matches.filter(word => !new RegExp(`\\b${word}\\b`, 'i').test(origLower));
  return leaks.length > 0;
}

/**
 * Sanitizes an English sentence to guarantee 100% pure native English without Indonesian code-switching leaks.
 */
export function sanitizeEnglishSentence(en, originalText = '', situasi = '', id = '') {
  if (!en || typeof en !== 'string') return en;

  let clean = en.trim().replace(/^["']+|["']+$/g, '').trim();

  // If there is no Indonesian leak, return clean English
  if (!containsIndonesianLeak(clean, originalText)) {
    return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : clean;
  }

  const words = clean.split(/\s+/);
  const origLower = (originalText || '').toLowerCase();
  let firstLeakIndex = -1;

  for (let i = 0; i < words.length; i++) {
    const strippedWord = words[i].replace(/[^\w]/g, '');
    if (strippedWord && INDO_LEAK_REGEX.test(strippedWord)) {
      if (!new RegExp(`\\b${strippedWord}\\b`, 'i').test(origLower)) {
        firstLeakIndex = i;
        break;
      }
    }
  }

  if (firstLeakIndex > 0) {
    let tokensBefore = words.slice(0, firstLeakIndex);
    const lastTokenStripped = tokensBefore[tokensBefore.length - 1].replace(/[^\w]/g, '').toLowerCase();
    if (['but', 'and', 'or', 'because', 'so', 'though', 'although', 'while', 'whereas', 'yet', 'that'].includes(lastTokenStripped)) {
      tokensBefore.pop();
    }

    let candidateEn = tokensBefore.join(' ').replace(/[,;:\s\-—]+$/, '').trim();

    if (
      candidateEn.length >= 12 &&
      validateExampleContainsOriginal(candidateEn, originalText) &&
      !INCOMPLETE_TRAIL_REGEX.test(candidateEn.replace(/[^\w\s]/g, '').trim())
    ) {
      if (!/[.!?]$/.test(candidateEn)) {
        candidateEn += '.';
      }
      return candidateEn.charAt(0).toUpperCase() + candidateEn.slice(1);
    }
  }

  const prefix = originalText ? originalText.trim().replace(/[.!?]+$/, '') : clean;
  let completion = "";
  const sitLower = (situasi || '').toLowerCase();

  if (sitLower.includes('kantor') || sitLower.includes('kerja') || sitLower.includes('bisnis') || sitLower.includes('proyek')) {
    completion = "it's too risky, but we believe in our strategy.";
  } else if (sitLower.includes('teman') || sitLower.includes('nongkrong') || sitLower.includes('santai') || sitLower.includes('tongkrongan')) {
    completion = "we should just relax and let things fall into place.";
  } else if (sitLower.includes('hubungan') || sitLower.includes('cinta') || sitLower.includes('loyalitas')) {
    completion = "things have changed, but true loyalty endures.";
  } else {
    completion = "it won't work, but we're determined to prove them wrong.";
  }

  let finalEn = "";
  if (prefix.toLowerCase().endsWith('say') || prefix.toLowerCase().endsWith('that')) {
    finalEn = `${prefix} ${completion}`;
  } else {
    finalEn = `${prefix}, but ${completion}`;
  }

  if (!/[.!?]$/.test(finalEn)) {
    finalEn += '.';
  }

  return finalEn.charAt(0).toUpperCase() + finalEn.slice(1);
}

/**
 * Ensures example sentences do not mix Indonesian words into the English sentence line.
 * English part (before parentheses) must be 100% pure native English.
 * Indonesian translation must be inside parentheses (...).
 */
export function cleanExampleSentence(item, originalText = '') {
  if (!item) return item;
  if (typeof item === 'object') {
    const rawSituasi = item.situasi || item.context || item.setting || '';
    const rawEn = item.en || item.sentence || item.text || '';
    const rawId = item.id || item.arti || item.translation || '';

    const situasi = rawSituasi ? normalizeToGaulSlang(String(rawSituasi)).trim() : '';
    const en = sanitizeEnglishSentence(String(rawEn), originalText, situasi, String(rawId));
    const id = rawId ? normalizeToGaulSlang(String(rawId)).trim() : '';

    return {
      situasi,
      en,
      id
    };
  }

  const str = String(item);

  // Split English and Indonesian parts (never run Indonesian pronoun normalizer on English sentences!)
  const parenMatch = str.match(/^(.*?)\(([^()]+)\)["']?$/s);
  if (!parenMatch) {
    return sanitizeEnglishSentence(str, originalText);
  }

  let en = parenMatch[1].trim();
  let id = normalizeToGaulSlang(parenMatch[2].trim());

  const indoWordRegex = /\b(bro|tadi|kita|nonton|konser|kembang|apinya|gede|banget|nggak|ngga|beneran|kalo|kalau|udah|sudah|bisa|ini|itu|ada|yang|dari|pada|sama|dan|atau|cuma|hanya|aja|saja|lu|gw|gue|kamu|aku)\b/i;

  // If English sentence has a separator with Indonesian text (e.g. "Indonesian text — English sentence")
  if (en.includes('—') || en.includes(' - ')) {
    const segments = en.split(/—|\s-\s/);
    const pureEn = segments.find(s => !indoWordRegex.test(s) && s.trim().length > 6) || segments[segments.length - 1];
    if (pureEn && pureEn.trim().length > 3) {
      en = pureEn.trim();
    }
  }

  en = sanitizeEnglishSentence(en, originalText, '', id);

  return `${en} (${id})`;
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'am', 'was', 'were', 'be', 'been', 'being',
  'to', 'of', 'and', 'in', 'on', 'at', 'by', 'for', 'with', 'about', 'as',
  'into', 'like', 'through', 'after', 'over', 'between', 'out', 'against',
  'during', 'without', 'before', 'under', 'around', 'among', 'that', 'this',
  'these', 'those', 'it', 'its', 'you', 'your', 'i', 'my', 'me', 'we', 'our',
  'us', 'they', 'their', 'them', 'he', 'his', 'him', 'she', 'her', 'hers',
  'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'shall',
  'should', 'can', 'could', 'may', 'might', 'must', 'just', 'so', 'too', 'very'
]);

/**
 * ATURAN MUTLAK:
 * Validasi apakah kalimat contoh mengandung teks asli user (atau focusPhrase)
 * baik secara verbatim, frasa kontigu 3+ kata, atau minimal 1 kata signifikan unik.
 */
export function validateExampleContainsOriginal(exampleStr, originalText, focusPhrase = null) {
  if (!exampleStr || typeof exampleStr !== 'string') return false;

  const parenIdx = exampleStr.indexOf('(');
  const englishPart = (parenIdx !== -1 ? exampleStr.slice(0, parenIdx) : exampleStr).toLowerCase();

  // 1. Verbatim check: focusPhrase or originalText directly in English part
  if (focusPhrase && typeof focusPhrase === 'string') {
    const cleanFocus = focusPhrase.toLowerCase().trim();
    if (cleanFocus && englishPart.includes(cleanFocus)) {
      return true;
    }
  }

  const cleanOriginal = (originalText || '').toLowerCase().trim();
  if (cleanOriginal && englishPart.includes(cleanOriginal)) {
    return true;
  }

  // 2. 3+ word contiguous phrase matching
  const origWords = cleanOriginal.replace(/[^\w\s']/g, '').split(/\s+/).filter(Boolean);
  if (origWords.length >= 3) {
    for (let i = 0; i <= origWords.length - 3; i++) {
      const sub = origWords.slice(i, i + 3).join(' ');
      if (englishPart.includes(sub)) return true;
    }
  }

  // 3. Check for at least ONE significant (longest, non-stopword) word
  const significantWords = origWords
    .map(w => w.replace(/[^\w']/g, ''))
    .filter(w => w.length >= 3 && !STOPWORDS.has(w))
    .sort((a, b) => b.length - a.length);

  if (significantWords.length > 0) {
    const topKeywords = significantWords.slice(0, 3);
    const hasMatch = topKeywords.some(kw => {
      const reg = new RegExp(`\\b${kw}\\b`, 'i');
      return reg.test(englishPart);
    });
    if (hasMatch) return true;
  } else if (origWords.length > 0) {
    const anyWord = origWords.filter(w => w.length >= 3);
    if (anyWord.some(w => new RegExp(`\\b${w}\\b`, 'i').test(englishPart))) {
      return true;
    }
  }

  return false;
}

/**
 * Validates and sanitizes example inputs (either string or situational context object).
 */
export function validateAndSanitizeExample(exampleInput, originalText, translation, focusPhrase = null) {
  if (!exampleInput) {
    return `"${originalText}" ("${translation}")`;
  }

  // Handle object format: { situasi, en, id }
  if (typeof exampleInput === 'object' && exampleInput !== null) {
    let enText = String(exampleInput.en || exampleInput.sentence || exampleInput.text || '').trim();
    let idText = String(exampleInput.id || exampleInput.arti || exampleInput.translation || '').trim();
    let situasi = String(exampleInput.situasi || exampleInput.context || exampleInput.setting || '').trim();

    if (!enText) {
      return `"${originalText}" ("${translation}")`;
    }

    // Clean wrapping quotes from en
    if (enText.startsWith('"') && enText.endsWith('"') && enText.length > 2) {
      enText = enText.slice(1, -1).trim();
    }

    // Sanitize enText to eliminate any Indonesian leaks
    enText = sanitizeEnglishSentence(enText, originalText, situasi, idText);

    const isGrounded = validateExampleContainsOriginal(enText, originalText, focusPhrase);
    if (!isGrounded) {
      return {
        situasi: situasi || 'Situasi umum',
        en: `"${originalText}"`,
        id: `(${translation})`
      };
    }

    const cleanId = idText.startsWith('(') && idText.endsWith(')')
      ? idText
      : `(${idText.replace(/^\(+|\)+$/g, '').trim()})`;

    return {
      situasi,
      en: enText,
      id: cleanId
    };
  }

  const exampleStr = String(exampleInput).trim();

  // Grounding check
  const isGrounded = validateExampleContainsOriginal(exampleStr, originalText, focusPhrase);
  if (!isGrounded) {
    return `"${originalText}" ("${translation}")`;
  }

  return cleanExampleSentence(exampleStr, originalText);
}

/**
 * In-memory buffer to prevent repetitive template selection across consecutive searches.
 */
const recentTemplateIndices = new Map();

export function pickVariedTemplate(categoryKey, templates, lastUsedIndex = -1) {
  if (!templates || templates.length === 0) return "";
  if (templates.length === 1) return templates[0];

  const lastIndex = recentTemplateIndices.has(categoryKey)
    ? recentTemplateIndices.get(categoryKey)
    : lastUsedIndex;

  const availableIndices = [];
  for (let i = 0; i < templates.length; i++) {
    if (i !== lastIndex) {
      availableIndices.push(i);
    }
  }

  const chosenIndex =
    availableIndices.length > 0
      ? availableIndices[Math.floor(Math.random() * availableIndices.length)]
      : 0;

  recentTemplateIndices.set(categoryKey, chosenIndex);
  return templates[chosenIndex];
}

export function isSongInput(text, options = {}) {
  if (!text || typeof text !== "string") return false;
  return classifyText(text, options).type === "song";
}

export function sanitizeResultPayload(data) {
  if (!data || typeof data !== "object") return data;

  const sanitized = { ...data };
  const originalText = (sanitized.teks_asli || sanitized.word || sanitized.focusPhrase || '').trim();

  // Dual payload for song lyrics
  if (sanitized.displayContent) {
    sanitized.displayContent = { ...sanitized.displayContent };
    if (sanitized.displayContent.fullTranslation) {
      sanitized.displayContent.fullTranslation = normalizeToGaulSlang(
        sanitized.displayContent.fullTranslation
      );
    }
    if (sanitized.displayContent.meaningExplanation) {
      sanitized.displayContent.meaningExplanation = normalizeToGaulSlang(
        sanitized.displayContent.meaningExplanation
      );
    }
    if (sanitized.displayContent.maknaFilosofis) {
      sanitized.displayContent.maknaFilosofis = normalizeToGaulSlang(
        sanitized.displayContent.maknaFilosofis
      );
    }
  }

  if (sanitized.savedContent) {
    sanitized.savedContent = { ...sanitized.savedContent };
    if (sanitized.savedContent.focusPhraseMeaning) {
      sanitized.savedContent.focusPhraseMeaning = normalizeToGaulSlang(
        sanitized.savedContent.focusPhraseMeaning
      );
    }
    if (sanitized.savedContent.originalExampleSentence) {
      sanitized.savedContent.originalExampleSentence = cleanExampleSentence(
        sanitized.savedContent.originalExampleSentence,
        originalText
      );
    }
  }

  if (sanitized.arti) {
    sanitized.arti = normalizeToGaulSlang(sanitized.arti);
    const originalTextLower = originalText.toLowerCase();
    const hasRomanceExplicit = /\b(lover|babe|baby|darling|crush|pacar|kekasih|suami|istri|pasangan|soulmate|sweetheart|romance)\b/i.test(originalTextLower);
    if (!hasRomanceExplicit) {
      sanitized.arti = sanitized.arti
        .replace(/\s*(?:bareng|sama|dengan|bersama)\s*(?:orang\s*tersayang|ayang|pacar|gebetan)\b.*$/gi, '')
        .trim();
    }
  }

  if (Array.isArray(sanitized.penggunaan)) {
    sanitized.penggunaan = sanitized.penggunaan.map((ex) =>
      cleanExampleSentence(ex, originalText)
    );
  }

  if (sanitized.catatan) {
    sanitized.catatan = normalizeToGaulSlang(sanitized.catatan)
      .replace(/^[\s💡✨🔥📌👉•\-]+/, "")
      .trim();
  }

  if (sanitized.maknaFilosofis) {
    sanitized.maknaFilosofis = normalizeToGaulSlang(sanitized.maknaFilosofis)
      .replace(/^[\s💡✨🔥📌👉•\-]+/, "")
      .trim();
  }

  return sanitized;
}


