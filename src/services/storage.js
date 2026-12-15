const SETTINGS_KEY = 'ranglish_settings';
const HISTORY_KEY = 'ranglish_vocab_history';
const VOCAB_BANK_KEY = 'ranglish_ai_vocab_bank';
const FAVORITES_KEY = 'ranglish_vocab_favorites';
const MASTERY_KEY = 'ranglish_vocab_mastery';

export const VOCAB_META_EVENT = 'ranglish_vocab_meta_changed';
export const AUTO_MODEL_ID = 'auto';
const DEV_MODEL_OVERRIDE_KEY = 'ranglish_dev_model_override';
const ACTIVE_ROLE_KEY = 'ranglish_active_role';

export const normalizeVocabKey = (word) => String(word || '').trim().toLowerCase();

export const VALID_POINTER_EFFECTS = ['none', 'halo', 'sparkle', 'ribbon'];

export const DEFAULT_MODELS = [
  { id: 'gemini-3.5-flash-lite', name: 'Google Gemini 3.5 Flash-Lite (Tercepat · Tier 1)' },
  { id: 'gemini-flash-lite-latest', name: 'Google Gemini Flash-Lite Auto-Latest (Anti-Usang)' },
  { id: 'gemini-3.1-flash-lite-preview', name: 'Google Gemini 3.1 Flash-Lite (Backup Cepat)' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', name: 'NVIDIA Nemotron 3 Ultra 550B (Free)' },
  { id: 'google/gemma-4-31b-it:free', name: 'Google Gemma 4 31B (Free)' },
  { id: 'openrouter/free', name: 'OpenRouter Free Auto-Router (Cadangan)' },
];

/**
 * Sanitizes text by stripping out legacy robotic template contamination
 */
export const stripTemplateContamination = (text) => {
  if (!text || typeof text !== 'string') return text;
  return text
    .replace(/\s*—\s*Frasa\s*(?:percakapan\s*luwes|deskriptif|reflektif)[^.]*$/i, '')
    .replace(/\s*Susunan kalimatnya lugas.*$/i, '')
    .replace(/\s*Kejelasan dalam menyampaikan pikiran.*$/i, '')
    .replace(/^(?:Makna santai|Makna emosional|Makna lugas|Makna formal|Makna gaul):\s*/i, '')
    .replace(/\s*(?:bareng|sama|dengan|bersama)\s*(?:orang\s*tersayang|ayang|pacar|gebetan)\b/gi, '')
    .trim();
};

export const setActiveRuntimeRole = (role = 'user') => {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(ACTIVE_ROLE_KEY, role);
  } catch {
    // ignore
  }
};

export const getDevModelOverride = () => {
  if (typeof localStorage === 'undefined') return AUTO_MODEL_ID;
  try {
    const val = localStorage.getItem(DEV_MODEL_OVERRIDE_KEY);
    return val && val.trim() ? val.trim() : AUTO_MODEL_ID;
  } catch {
    return AUTO_MODEL_ID;
  }
};

export const setDevModelOverride = (modelId = AUTO_MODEL_ID) => {
  if (typeof localStorage === 'undefined') return AUTO_MODEL_ID;
  const clean = modelId && String(modelId).trim() ? String(modelId).trim() : AUTO_MODEL_ID;
  try {
    if (clean === AUTO_MODEL_ID) {
      localStorage.removeItem(DEV_MODEL_OVERRIDE_KEY);
    } else {
      localStorage.setItem(DEV_MODEL_OVERRIDE_KEY, clean);
    }
  } catch {
    // ignore
  }
  return clean;
};

export const getSettings = () => {
  let effectiveModel = AUTO_MODEL_ID;
  if (typeof sessionStorage !== 'undefined') {
    try {
      const r = sessionStorage.getItem(ACTIVE_ROLE_KEY);
      if (r === 'developer' || r === 'admin') {
        effectiveModel = getDevModelOverride();
      }
    } catch {
      // ignore
    }
  }

  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return {
      apiKey: null,
      model: effectiveModel,
      theme: 'standar',
      customPrompt: ''
    };
  }

  try {
    const data = localStorage.getItem(SETTINGS_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      const theme = parsed.theme || 'standar';
      const pointerEffect = VALID_POINTER_EFFECTS.includes(parsed.pointerEffect)
        ? parsed.pointerEffect
        : 'none';

      return {
        // API key dan pemilihan/failover LLM kini dikelola otomatis di server (override hanya untuk akun developer/admin)
        apiKey: null,
        model: effectiveModel,
        theme: theme,
        pointerEffect,
      };
    }
  } catch (err) {
    console.error('Error reading settings from localStorage:', err);
  }
  return {
    apiKey: null,
    model: effectiveModel,
    theme: 'standar',
    pointerEffect: 'none',
  };
};

export const saveSettings = (settings) => {
  try {
    const current = getSettings();
    const merged = { ...current, ...settings };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    
    if (merged.theme) {
      document.documentElement.setAttribute('data-theme', merged.theme);
      document.documentElement.classList.toggle('dark', merged.theme === 'malam');
      window.dispatchEvent(new CustomEvent('ranglish_theme_changed', { detail: merged.theme }));
    }
    if (merged.pointerEffect) {
      window.dispatchEvent(new CustomEvent('ranglish_pointer_changed', { detail: merged.pointerEffect }));
    }
  } catch (err) {
    console.error('Error saving settings to localStorage:', err);
  }
};

export const getAppTheme = () => {
  return getSettings().theme || 'standar';
};

export const setAppTheme = (theme) => {
  saveSettings({ theme });
};

export const getPointerEffect = () => {
  return getSettings().pointerEffect || 'none';
};

export const setPointerEffect = (pointerEffect) => {
  saveSettings({ pointerEffect });
};

// ==========================================
// 📚 AI VOCABULARY BANK PERSISTENCE (AUTO-CLEANING & UPGRADING)
// ==========================================
export const getLearnedVocabBank = () => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return {};
  }
  try {
    const data = localStorage.getItem(VOCAB_BANK_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      let hasChanges = false;
      const cleanBank = {};

      Object.keys(parsed).forEach((k) => {
        const item = parsed[k];
        const isEcho =
          item?.arti &&
          (item.arti.toLowerCase().trim() === k.toLowerCase().trim() ||
            (item.word && item.arti.toLowerCase().trim() === item.word.toLowerCase().trim()));
        const isOldRobotNote =
          item?.catatan &&
          (item.catatan.includes('Bikin obrolan dua arah') ||
            item.catatan.includes('luwes banget dipake pas lagi nongkrong') ||
            item.catatan.includes('obrolan dua arah jadi lebih hidup') ||
            item.catatan.includes('Kosakata ringkas yang fungsional banget') ||
            item.catatan.includes('Frasa ringkas berdaya guna tinggi') ||
            item.catatan.includes('Frasa ekspresif yang siap pakai') ||
            item.catatan.toLowerCase().includes('kosakata otentik bahasa inggris'));
        const hasCoffeeCatchup =
          item?.penggunaan &&
          Array.isArray(item.penggunaan) &&
          item.penggunaan.some((ex) => /coffee catchup/i.test(typeof ex === 'string' ? ex : ex?.en || ''));
        const hasBadTemplate =
          item?.penggunaan &&
          Array.isArray(item.penggunaan) &&
          item.penggunaan.some((ex) => {
            const exText = typeof ex === 'string' ? ex : `${ex?.en || ''} ${ex?.id || ''}`;
            return (
              /Basically,\s+just\s+focus\s+on/i.test(exText) ||
              /Having a clear grasp of/i.test(exText) ||
              /He brought up the word/i.test(exText) ||
              /The conversation shifted when someone mentioned/i.test(exText) ||
              /A simple reminder that .* really matters in the long run/i.test(exText) ||
              /Contoh pemakaian kata .* dalam kalimat nyata/i.test(exText)
            );
          });
        const isEnglishDictionaryDef =
          typeof item?.arti === 'string' &&
          /^(?:the (?:act|state|process|quality|condition|action|fact|practice) of|a (?:person|thing|state|process|group|part) (?:who|that|which|of))\b/i.test(
            item.arti.trim()
          );
        const isLongSentence = k.split(/\s+/).filter(Boolean).length > 3;

        const isCorrupt =
          !item ||
          !item.arti ||
          isEcho ||
          isOldRobotNote ||
          hasCoffeeCatchup ||
          hasBadTemplate ||
          isEnglishDictionaryDef ||
          isLongSentence ||
          item.arti.toLowerCase().includes('thinking process') ||
          item.arti.toLowerCase().includes('analyze user input') ||
          item.arti.toLowerCase().includes('makna & pemakaian kata') ||
          (item.catatan && item.catatan.toLowerCase().includes('thinking process'));

        if (!isCorrupt) {
          const cleanedArti = stripTemplateContamination(item.arti);
          if (cleanedArti !== item.arti) {
            hasChanges = true;
          }
          cleanBank[k.toLowerCase()] = {
            ...item,
            arti: cleanedArti
          };
        } else {
          hasChanges = true;
        }
      });

      if (hasChanges) {
        localStorage.setItem(VOCAB_BANK_KEY, JSON.stringify(cleanBank));
      }

      return cleanBank;
    }
  } catch (err) {
    console.error('Error reading learned vocab bank from localStorage:', err);
  }
  return {};
};

export const saveLearnedVocabToBank = (word, vocabData) => {
  try {
    const cleanWord = word.toLowerCase().trim();
    const isEcho =
      vocabData.arti.toLowerCase().trim() === cleanWord ||
      (vocabData.word && vocabData.arti.toLowerCase().trim() === vocabData.word.toLowerCase().trim());
    const isGenericFiller =
      vocabData.catatan &&
      (vocabData.catatan.includes('Kosakata ringkas yang fungsional banget') ||
        vocabData.catatan.includes('Bikin obrolan dua arah') ||
        vocabData.catatan.includes('luwes banget dipake pas lagi nongkrong'));

    const hasBadTemplate =
      vocabData.penggunaan &&
      Array.isArray(vocabData.penggunaan) &&
      vocabData.penggunaan.some((ex) =>
        /Basically,\s+just\s+focus\s+on/i.test(ex) ||
        /Having a clear grasp of/i.test(ex) ||
        /He brought up the word/i.test(ex) ||
        /The conversation shifted when someone mentioned/i.test(ex) ||
        /A simple reminder that .* really matters in the long run/i.test(ex)
      );

    // Strict quality gate: never save corrupt, echoed, or thinking-process data
    const isCorrupt =
      isEcho ||
      isGenericFiller ||
      hasBadTemplate ||
      vocabData.arti.toLowerCase().includes('thinking process') ||
      vocabData.arti.toLowerCase().includes('analyze user input') ||
      vocabData.arti.toLowerCase().includes('makna & pemakaian kata') ||
      (vocabData.catatan && vocabData.catatan.toLowerCase().includes('thinking process'));

    if (isCorrupt) return;

    const currentBank = getLearnedVocabBank();
    const sanitizedArti = stripTemplateContamination(vocabData.arti);

    currentBank[cleanWord] = {
      arti: sanitizedArti,
      cara_baca: vocabData.cara_baca || cleanWord,
      penggunaan: vocabData.penggunaan || [],
      catatan: vocabData.catatan || '',
      isAiLearned: true,
      learnedAt: new Date().toISOString()
    };

    localStorage.setItem(VOCAB_BANK_KEY, JSON.stringify(currentBank));
    return currentBank;
  } catch (err) {
    console.error('Error saving new learned vocab to bank:', err);
  }
};

// ==========================================
// 🕒 USER VOCAB HISTORY (AUTO-PURGE CORRUPT ENTRIES)
// ==========================================
export const getVocabHistory = () => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return [];
  }
  try {
    const data = localStorage.getItem(HISTORY_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      let hasChanges = false;
      const cleanHistory = [];

      for (const h of parsed) {
        if (!h || !h.arti) continue;
        const artiStr = typeof h.arti === 'string' ? h.arti : String(h.arti);
        const hasBadTemplate =
          (h?.penggunaan &&
            Array.isArray(h.penggunaan) &&
            h.penggunaan.some((ex) => {
              const exStr =
                typeof ex === 'string' ? ex : `${ex?.en || ''} ${ex?.id || ''} ${ex?.situasi || ''}`;
              return (
                /Basically,\s+just\s+focus\s+on/i.test(exStr) ||
                /Having a clear grasp of/i.test(exStr) ||
                /He brought up the word/i.test(exStr) ||
                /The conversation shifted when someone mentioned/i.test(exStr) ||
                /A simple reminder that .* really matters in the long run/i.test(exStr)
              );
            })) ||
          (h.word && artiStr.toLowerCase().trim() === h.word.toLowerCase().trim()) ||
          (h.teks_asli && artiStr.toLowerCase().trim() === h.teks_asli.toLowerCase().trim());

        const isGenericFiller =
          h.catatan &&
          (h.catatan.includes('Kosakata ringkas yang fungsional banget') ||
            h.catatan.includes('Bikin obrolan dua arah') ||
            h.catatan.includes('luwes banget dipake pas lagi nongkrong') ||
            h.catatan.includes('Frasa ringkas berdaya guna tinggi') ||
            h.catatan.includes('Frasa ekspresif yang siap pakai'));

        const keyText = (h.word || h.teks_asli || '').trim();
        const isUrlOrInvalid =
          /^(https?:\/\/|ftp:\/\/|localhost|www\.)/i.test(keyText) ||
          /^[a-z0-9\-]+:\d+(\/.*)?$/i.test(keyText) ||
          !/[a-zA-Z]/.test(keyText);

        if (
          isUrlOrInvalid ||
          hasBadTemplate ||
          artiStr.toLowerCase().includes('thinking process') ||
          artiStr.toLowerCase().includes('analyze user input')
        ) {
          hasChanges = true;
          continue;
        }

        const cleanedArti = stripTemplateContamination(artiStr);
        if (cleanedArti !== artiStr || isGenericFiller) {
          hasChanges = true;
        }

        const correctedSpelling = String(h.correctedWord || h.kata_terkoreksi || '').trim().toLowerCase();
        const resolvedTeks =
          correctedSpelling && h.isTypoCorrected && String(h.teks_asli || '').toLowerCase() !== correctedSpelling
            ? correctedSpelling
            : h.teks_asli;
        if (resolvedTeks !== h.teks_asli) {
          hasChanges = true;
        }

        let itemToSave = {
          ...h,
          teks_asli: resolvedTeks,
          ...(correctedSpelling && h.isTypoCorrected ? { word: correctedSpelling } : {}),
          arti: cleanedArti,
          ...(isGenericFiller ? { catatan: '' } : {}),
        };

        // Auto-sanitize any hallucinated song citations
        if (
          itemToSave.detectedSong &&
          (itemToSave.detectedSong.title === "I Bet on Losing Dogs" ||
           (itemToSave.catatan && itemToSave.catatan.includes("I Bet on Losing Dogs")))
        ) {
          hasChanges = true;
          itemToSave.detectedSong = null;
          if (itemToSave.catatan && /I Bet on Losing Dogs/i.test(itemToSave.catatan)) {
            itemToSave.catatan = "Kalimat ini adalah ungkapan bermakna yang pas buat ngingetin batasan diri (boundaries) dan cara kita menyikapi situasi dengan lebih bijak.";
          }
          if (itemToSave.classification?.type === "song") {
            itemToSave.classification = {
              type: "sentence",
              label: "KALIMAT",
              icon: "✨",
              color: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
              badgeText: "Kalimat Lengkap",
            };
          }
        }

        cleanHistory.push(itemToSave);
      }

      if (hasChanges) {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(cleanHistory));
      }

      return cleanHistory;
    }
  } catch (err) {
    console.error('Error reading history from localStorage:', err);
  }
  return [];
};

export const saveVocabItem = (item, fallbackText = '') => {
  try {
    if (!item) return null;
    const rawArti = item.arti || item.focusPhraseMeaning || '';
    if (!rawArti) return null;
    
    const artiStr = typeof rawArti === 'string' ? rawArti : String(rawArti);
    // Quality gate: never save thinking process into history
    if (
      artiStr.toLowerCase().includes('thinking process') ||
      artiStr.toLowerCase().includes('analyze user input')
    ) {
      return null;
    }

    const sanitizedArti = stripTemplateContamination(artiStr);

    // If dual-payload savedContent or wrapper is passed, unwrap to target
    const targetItem = item.savedContent || item;

    // Strict rule: if sourceType === 'song', ensure focusPhrase is used as teks_asli and <= 5 words
    let cleanText = '';
    if (targetItem.sourceType === 'song' && targetItem.focusPhrase) {
      const words = String(targetItem.focusPhrase).trim().split(/\s+/).filter(Boolean);
      cleanText = words.slice(0, 5).join(' ');
    } else {
      const rawText = targetItem.teks_asli || targetItem.word || targetItem.query || targetItem.text || fallbackText || '';
      if (!rawText) return null;
      cleanText = String(rawText).trim();
    }
    if (!cleanText) return null;

    const history = getVocabHistory();
    const cleanLower = cleanText.toLowerCase();
    const existingIndex = history.findIndex((h) => {
      if (!h) return false;
      const hText = String(h.teks_asli || h.word || '').trim().toLowerCase();
      return hText === cleanLower;
    });

    const existingItem = existingIndex >= 0 ? history[existingIndex] : null;
    const newItem = {
      id: targetItem.id || existingItem?.id || `vocab_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      teks_asli: cleanText,
      arti: sanitizedArti,
      cara_baca: targetItem.cara_baca || '',
      penggunaan: targetItem.penggunaan || (targetItem.originalExampleSentence ? [targetItem.originalExampleSentence] : []),
      catatan: targetItem.catatan || '',
      sourceType: targetItem.sourceType || 'standard',
      songMetadata: targetItem.songMetadata || (targetItem.sourceType === 'song' ? {
        title: targetItem.songTitle || null,
        artist: targetItem.artist || null,
        listenOn: targetItem.listenOn || ['Spotify', 'YouTube', 'Genius']
      } : null),
      timestamp: targetItem.timestamp || new Date().toISOString(),
      status: existingItem?.status || 'learning',
      reviewCount: typeof existingItem?.reviewCount === 'number' ? existingItem.reviewCount : 0,
      nextReviewDate: existingItem?.nextReviewDate || new Date().toISOString()
    };

    if (existingIndex >= 0) {
      history.splice(existingIndex, 1);
    }

    history.unshift(newItem);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));

    // Dispatch global event for instant UI synchronization
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ranglish_history_changed', { detail: history }));
    }

    return newItem;
  } catch (err) {
    console.error('Error saving vocab item to localStorage:', err);
    return null;
  }
};

export const replaceVocabHistory = (items = []) => {
  try {
    const safeList = Array.isArray(items) ? items : [];
    localStorage.setItem(HISTORY_KEY, JSON.stringify(safeList));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('ranglish_history_changed', {
          detail: { items: safeList, source: 'cloud_sync' },
        })
      );
    }
    return safeList;
  } catch (err) {
    console.error('Error replacing vocab history:', err);
    return [];
  }
};

export const deleteVocabItem = (id) => {
  try {
    const history = getVocabHistory();
    const deleted = history.find((h) => h.id === id);
    const wordKey = deleted
      ? normalizeVocabKey(deleted.teks_asli || deleted.word || '')
      : null;
    const updated = history.filter((h) => h.id !== id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));

    // Also prune orphaned favorite / mastery state if no other history entry uses this key
    if (wordKey) {
      const stillExists = updated.some(
        (h) => normalizeVocabKey(h.teks_asli || h.word || '') === wordKey
      );
      if (!stillExists) {
        try {
          const favs = getFavoriteWords().filter((w) => normalizeVocabKey(w) !== wordKey);
          localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs));
          const rawMastery = localStorage.getItem(MASTERY_KEY);
          if (rawMastery) {
            const masteryObj = JSON.parse(rawMastery);
            if (masteryObj && typeof masteryObj === 'object') {
              delete masteryObj[wordKey];
              localStorage.setItem(MASTERY_KEY, JSON.stringify(masteryObj));
            }
          }
          dispatchVocabMetaChanged();
        } catch {}
      }
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('ranglish_history_changed', {
          detail: { items: updated, action: 'delete', wordKey },
        })
      );
    }
    return updated;
  } catch (err) {
    console.error('Error deleting vocab item:', err);
    return [];
  }
};

export const clearVocabHistory = () => {
  try {
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(FAVORITES_KEY);
    localStorage.removeItem(MASTERY_KEY);
    dispatchVocabMetaChanged();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('ranglish_history_changed', {
          detail: { items: [], action: 'clear' },
        })
      );
    }
  } catch (err) {
    console.error('Error clearing history:', err);
  }
};

// ==========================================
// ⭐ FAVORITES & HONEST MASTERY ENGINE
// ==========================================
function dispatchVocabMetaChanged(source = 'local') {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent(VOCAB_META_EVENT, {
        detail: { source },
      })
    );
  }
}

export const replaceVocabFavorites = (words = [], source = 'cloud_sync') => {
  if (typeof localStorage === 'undefined') return [];
  try {
    const arr = Array.isArray(words) ? words : [];
    const seen = new Set();
    const cleaned = [];
    for (const w of arr) {
      const k = normalizeVocabKey(w);
      if (k && !seen.has(k)) {
        seen.add(k);
        cleaned.push(k);
      }
    }
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(cleaned));
    dispatchVocabMetaChanged(source);
    return cleaned;
  } catch (err) {
    console.error('Error replacing favorite words:', err);
    return [];
  }
};

export const replaceVocabMasteryMap = (masteryMap = {}, source = 'cloud_sync') => {
  if (typeof localStorage === 'undefined') return {};
  try {
    const src = masteryMap && typeof masteryMap === 'object' ? masteryMap : {};
    const cleaned = {};
    for (const [rawKey, entry] of Object.entries(src)) {
      const k = normalizeVocabKey(rawKey);
      if (!k || !entry || typeof entry !== 'object') continue;
      cleaned[k] = {
        status: entry.status === 'mastered' ? 'mastered' : 'learning',
        reviewCount: Number.isFinite(entry.reviewCount) ? Math.max(0, entry.reviewCount) : 0,
        lastReviewedAt: entry.lastReviewedAt || null,
        nextReviewAt: entry.nextReviewAt || null,
      };
    }
    localStorage.setItem(MASTERY_KEY, JSON.stringify(cleaned));
    dispatchVocabMetaChanged(source);
    return cleaned;
  } catch (err) {
    console.error('Error replacing vocab mastery:', err);
    return {};
  }
};

export const getFavoriteWords = () => {
  if (typeof localStorage === 'undefined') {
    return [];
  }
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const list = [];
    for (const item of parsed) {
      const k = normalizeVocabKey(item);
      if (k && !seen.has(k)) {
        seen.add(k);
        list.push(k);
      }
    }
    return list;
  } catch {
    return [];
  }
};

export const isWordFavorite = (word) => {
  const key = normalizeVocabKey(word);
  if (!key) return false;
  return getFavoriteWords().includes(key);
};

export const toggleFavoriteWord = (word) => {
  const key = normalizeVocabKey(word);
  if (!key || typeof localStorage === 'undefined') return false;
  const current = getFavoriteWords();
  const exists = current.includes(key);
  const updated = exists ? current.filter((w) => w !== key) : [key, ...current];
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
    dispatchVocabMetaChanged();
    return !exists;
  } catch (err) {
    console.error('Error toggling favorite word:', err);
    return exists;
  }
};

export const getVocabMasteryMap = () => {
  if (typeof localStorage === 'undefined') {
    return {};
  }
  try {
    const raw = localStorage.getItem(MASTERY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const recordVocabReviewResult = (word, remembered) => {
  const key = normalizeVocabKey(word);
  if (!key || typeof localStorage === 'undefined') return null;

  const map = getVocabMasteryMap();
  const prev = map[key] || { status: 'learning', reviewCount: 0 };
  const now = new Date();
  const nowIso = now.toISOString();

  let entry;
  if (remembered === true) {
    const nextCount = (prev.reviewCount || 0) + 1;
    const daysAhead = nextCount >= 2 ? 7 : 3;
    entry = {
      status: 'mastered',
      reviewCount: nextCount,
      lastReviewedAt: nowIso,
      nextReviewAt: new Date(now.getTime() + daysAhead * 86400000).toISOString(),
    };
  } else {
    entry = {
      status: 'learning',
      reviewCount: 0,
      lastReviewedAt: nowIso,
      nextReviewAt: nowIso,
    };
  }

  const updated = { ...map, [key]: entry };
  try {
    localStorage.setItem(MASTERY_KEY, JSON.stringify(updated));
    dispatchVocabMetaChanged();
  } catch (err) {
    console.error('Error recording vocab review:', err);
  }
  return entry;
};

export const getVocabProgressStats = (historyList = null) => {
  const history = Array.isArray(historyList) ? historyList : getVocabHistory();
  const favoritesSet = new Set(getFavoriteWords());
  const masteryMap = getVocabMasteryMap();

  const seen = new Set();
  const uniqueItems = [];
  for (const item of history) {
    if (!item || !item.arti) continue;
    const key = normalizeVocabKey(item.teks_asli || item.word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    uniqueItems.push({ key, item });
  }

  const totalWords = uniqueItems.length;
  let masteredCount = 0;
  for (const { key } of uniqueItems) {
    if (masteryMap[key]?.status === 'mastered') {
      masteredCount += 1;
    }
  }

  const masteryPercent = totalWords > 0 ? Math.round((masteredCount / totalWords) * 100) : 0;
  const nowIso = new Date().toISOString();

  const favLearning = [];
  const otherLearning = [];
  const dueMastered = [];
  const recentRest = [];

  for (const { key, item } of uniqueItems) {
    const m = masteryMap[key];
    const isMastered = m?.status === 'mastered';
    const isFav = favoritesSet.has(key);

    if (!isMastered) {
      if (isFav) favLearning.push(item);
      else otherLearning.push(item);
    } else if (!m?.nextReviewAt || m.nextReviewAt <= nowIso) {
      dueMastered.push(item);
    } else {
      recentRest.push(item);
    }
  }

  const orderedDue = [...favLearning, ...otherLearning, ...dueMastered];
  const dueReviewItems =
    orderedDue.length > 0
      ? orderedDue.slice(0, 5)
      : recentRest.slice(0, 5);

  return {
    totalWords,
    favoriteCount: favoritesSet.size,
    masteredCount,
    masteryPercent,
    dueReviewItems,
    favoritesSet,
    masteryMap,
  };
};
