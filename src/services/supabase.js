import { createClient } from '@supabase/supabase-js';
import { getVocabHistory, getLearnedVocabBank } from './storage.js';
import { classifyText } from '../utils/textClassifier.js';

let supabaseUrl =
  (typeof import.meta !== 'undefined' &&
    (import.meta.env?.VITE_SUPABASE_URL || import.meta.env?.NEXT_PUBLIC_SUPABASE_URL)) ||
  (typeof process !== 'undefined' &&
    (process.env?.VITE_SUPABASE_URL ||
      process.env?.NEXT_PUBLIC_SUPABASE_URL ||
      process.env?.SUPABASE_URL)) ||
  '';

let supabaseAnonKey =
  (typeof import.meta !== 'undefined' &&
    (import.meta.env?.VITE_SUPABASE_ANON_KEY ||
      import.meta.env?.NEXT_PUBLIC_SUPABASE_ANON_KEY)) ||
  (typeof process !== 'undefined' &&
    (process.env?.VITE_SUPABASE_ANON_KEY ||
      process.env?.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env?.SUPABASE_ANON_KEY)) ||
  '';

export const isSupabaseConfigured = () => {
  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    String(supabaseUrl).startsWith('https://') &&
    String(supabaseAnonKey).length > 20
  );
};

export let supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

let runtimeConfigPromise = null;

/**
 * Hydrates Supabase client from serverless runtime /api/config when build-time VITE_SUPABASE_*
 * env vars were absent (e.g. SUPABASE_URL configured on server runtime or added post-build).
 */
export async function initSupabaseRuntime() {
  if (isSupabaseConfigured() && supabase) return true;
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;

  if (!runtimeConfigPromise) {
    runtimeConfigPromise = (async () => {
      try {
        const res = await fetch('/api/config', { cache: 'no-store' });
        if (!res.ok) return false;
        const data = await res.json().catch(() => null);
        if (
          data?.configured &&
          typeof data.supabaseUrl === 'string' &&
          data.supabaseUrl.startsWith('https://') &&
          typeof data.supabaseAnonKey === 'string' &&
          data.supabaseAnonKey.length > 20
        ) {
          supabaseUrl = data.supabaseUrl;
          supabaseAnonKey = data.supabaseAnonKey;
          supabase = createClient(supabaseUrl, supabaseAnonKey);
          window.dispatchEvent(new CustomEvent('ranglish_supabase_ready'));
          return true;
        }
      } catch {
        // Silent fallback to guest/local account mode when backend config endpoint is unavailable
      }
      return false;
    })();
  }

  return runtimeConfigPromise;
}

/**
 * Checks which OAuth/auth providers are actually enabled on Supabase so disabled buttons are never shown.
 */
export async function fetchSupabaseAuthCapabilities() {
  if (!isSupabaseConfigured()) {
    return { emailEnabled: false, googleEnabled: false };
  }
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
    });
    if (!res.ok) {
      return { emailEnabled: true, googleEnabled: false };
    }
    const data = await res.json().catch(() => null);
    return {
      emailEnabled: data?.external?.email !== false,
      googleEnabled: Boolean(data?.external?.google),
    };
  } catch {
    return { emailEnabled: true, googleEnabled: false };
  }
}

/**
 * Cari kata dari Supabase Cloud (Otak Kedua)
 */
export async function searchCloudVocab(word) {
  if (!supabase || !word) return null;
  try {
    const clean = word.toLowerCase().trim();
    if (!clean || /^__.*__$/.test(clean)) return null;

    const { data: rows, error } = await supabase
      .from('vocab_bank')
      .select('*')
      .ilike('word', clean)
      .limit(5);

    if (error) {
      console.warn('[Supabase Cloud] Search warning:', error.message);
      return null;
    }

    if (Array.isArray(rows) && rows.length > 0) {
      // Pick best row: prefer valid Indonesian arti (not raw echo) and populated penggunaan
      const validRows = rows.filter((r) => {
        const w = String(r?.word || '').trim().toLowerCase();
        const a = String(r?.arti || '').trim();
        if (!w || !a || /^__.*__$/.test(w)) return false;
        if (w === 'compare' && a.toLowerCase() === 'comparison') return false;
        if (w === 'floor' && a === 'FLOOR') return false;
        if (/AI lagi error|Maaf ya, saya tidak|thinking process/i.test(a)) return false;
        return true;
      });
      if (validRows.length === 0) return null;

      validRows.sort((a, b) => {
        const lenA = Array.isArray(a.penggunaan) ? a.penggunaan.length : 0;
        const lenB = Array.isArray(b.penggunaan) ? b.penggunaan.length : 0;
        return lenB - lenA;
      });
      const data = validRows[0];

      // Increment search_count via RPC SECURITY DEFINER (aman untuk non-admin)
      supabase
        .rpc('increment_vocab_search_count', { target_word: data.word })
        .then(() => {}, () => {});

      return {
        teks_asli: data.word,
        word: data.word,
        arti: data.arti,
        cara_baca: data.cara_baca || '',
        penggunaan: Array.isArray(data.penggunaan) ? data.penggunaan : [],
        catatan: data.catatan || '',
        source: 'supabase_cloud',
        category_type: data.category_type || 'word'
      };
    }
  } catch (err) {
    console.warn('[Supabase Cloud] Search exception:', err);
  }
  return null;
}

/**
 * Simpan atau perbarui kata baru ke Supabase Cloud
 */
export async function saveWordToCloud(vocabData) {
  if (!supabase || !vocabData) return false;
  try {
    const rawWord = vocabData.teks_asli || vocabData.word;
    if (!rawWord || !vocabData.arti) return false;

    const word = String(rawWord).trim().toLowerCase();
    const classification = classifyText(word);

    const payload = {
      word: word,
      arti: vocabData.arti,
      cara_baca: vocabData.cara_baca || '',
      penggunaan: vocabData.penggunaan || [],
      catatan: vocabData.catatan || '',
      category_type: vocabData.category_type || classification.type || 'word',
      updated_at: new Date().toISOString()
    };

    const { error } = await supabase
      .from('vocab_bank')
      .upsert(payload, { onConflict: 'word', ignoreDuplicates: true });

    if (error) {
      if (/no unique or exclusion constraint/i.test(error.message || '')) {
        const { data: existingRows } = await supabase
          .from('vocab_bank')
          .select('id')
          .ilike('word', word)
          .limit(1);
        if (!Array.isArray(existingRows) || existingRows.length === 0) {
          const { error: insertErr } = await supabase.from('vocab_bank').insert(payload);
          if (!insertErr) return true;
        } else {
          return true;
        }
      }
      console.warn('[Supabase Cloud] Upsert failed:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[Supabase Cloud] Save exception:', err);
    return false;
  }
}

/**
 * Sinkronisasi Seluruh Bank Kosakata Lokal (~172 entri) ke Supabase Cloud
 * Menggabungkan riwayat pencarian (History) + AI Learned Vocab Bank tanpa duplikasi.
 */
export async function syncLocalBankToCloud(onProgress = null) {
  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi di file .env');
  }

  const localHistory = getVocabHistory() || [];
  const learnedBank = getLearnedVocabBank() || {};

  // Map unik berdasarkan lower(word)
  const combinedMap = new Map();

  // 1. Masukkan data dari learnedBank
  Object.keys(learnedBank).forEach((key) => {
    const item = learnedBank[key];
    if (item && item.arti) {
      const cleanKey = key.trim().toLowerCase();
      combinedMap.set(cleanKey, {
        word: cleanKey,
        arti: item.arti,
        cara_baca: item.cara_baca || cleanKey,
        penggunaan: Array.isArray(item.penggunaan) ? item.penggunaan : [],
        catatan: item.catatan || '',
        category_type: classifyText(cleanKey).type || 'word'
      });
    }
  });

  // 2. Masukkan / gabungkan dari riwayat pencarian
  localHistory.forEach((item) => {
    const rawWord = item.teks_asli || item.word;
    if (rawWord && item.arti) {
      const cleanWord = String(rawWord).trim().toLowerCase();
      const lowerKey = cleanWord;
      const existing = combinedMap.get(lowerKey);

      combinedMap.set(lowerKey, {
        word: cleanWord,
        arti: item.arti,
        cara_baca: item.cara_baca || existing?.cara_baca || '',
        penggunaan: (item.penggunaan && item.penggunaan.length > 0)
          ? item.penggunaan
          : (existing?.penggunaan || []),
        catatan: item.catatan || existing?.catatan || '',
        category_type: item.category_type || classifyText(cleanWord).type || 'word'
      });
    }
  });

  const allItems = Array.from(combinedMap.values());
  if (allItems.length === 0) {
    return { success: true, count: 0, message: 'Tidak ada kosakata lokal untuk diunggah.' };
  }

  // Upload secara batch (50 item per batch) agar ringan dan stabil
  const BATCH_SIZE = 50;
  let uploadedCount = 0;

  for (let i = 0; i < allItems.length; i += BATCH_SIZE) {
    const batch = allItems.slice(i, i + BATCH_SIZE);
    const { error } = await supabase
      .from('vocab_bank')
      .upsert(batch, { onConflict: 'word', ignoreDuplicates: true });

    if (error) {
      throw new Error(`Gagal upload batch: ${error.message}`);
    }

    uploadedCount += batch.length;
    if (onProgress) {
      onProgress(uploadedCount, allItems.length);
    }
  }

  return {
    success: true,
    count: uploadedCount,
    message: `${uploadedCount} kosakata berhasil disinkronkan ke Supabase Cloud!`
  };
}
