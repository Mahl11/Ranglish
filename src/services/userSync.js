import { supabase, isSupabaseConfigured } from './supabase.js';
import { getVocabHistory, replaceVocabHistory } from './storage.js';
import { getPracticeProgress, replacePracticeProgress } from './practiceStorage.js';

export function getWordKey(item) {
  return String(item?.teks_asli || item?.word || '').trim().toLowerCase();
}

function mapLocalVocabToRow(userId, item) {
  const teks = String(item?.teks_asli || item?.word || '').trim();
  const wordKey = teks.toLowerCase();
  if (!teks || !item?.arti) return null;

  return {
    user_id: userId,
    word_key: wordKey,
    teks_asli: teks,
    arti: String(item.arti),
    cara_baca: item.cara_baca || '',
    penggunaan: Array.isArray(item.penggunaan) ? item.penggunaan : [],
    catatan: item.catatan || '',
    source_type: item.sourceType || 'standard',
    song_metadata: item.songMetadata || null,
    searched_at: item.timestamp || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function mapCloudRowToLocalVocab(row) {
  return {
    id: row.id || `vocab_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    teks_asli: row.teks_asli,
    arti: row.arti,
    cara_baca: row.cara_baca || '',
    penggunaan: Array.isArray(row.penggunaan) ? row.penggunaan : [],
    catatan: row.catatan || '',
    sourceType: row.source_type || 'standard',
    songMetadata: row.song_metadata || null,
    timestamp: row.searched_at || row.updated_at || new Date().toISOString(),
    status: 'learning',
    reviewCount: 0,
    nextReviewDate: row.searched_at || new Date().toISOString(),
  };
}

export function mergePracticeObjects(localProg, cloudProg) {
  const mergedLevels = { ...(cloudProg?.levels || {}) };
  for (const [key, localLvl] of Object.entries(localProg?.levels || {})) {
    const cloudLvl = mergedLevels[key];
    if (!cloudLvl) {
      mergedLevels[key] = localLvl;
      continue;
    }
    const localTime = localLvl?.lastPlayedAt ? new Date(localLvl.lastPlayedAt).getTime() : 0;
    const cloudTime = cloudLvl?.lastPlayedAt ? new Date(cloudLvl.lastPlayedAt).getTime() : 0;
    mergedLevels[key] = {
      ...cloudLvl,
      ...localLvl,
      bestScore: Math.max(localLvl?.bestScore || 0, cloudLvl?.bestScore || 0),
      stars: Math.max(localLvl?.stars || 0, cloudLvl?.stars || 0),
      passed: Boolean(localLvl?.passed || cloudLvl?.passed),
      attempts: Math.max(localLvl?.attempts || 0, cloudLvl?.attempts || 0),
      speakingRating:
        (localTime >= cloudTime ? localLvl?.speakingRating : cloudLvl?.speakingRating) ||
        localLvl?.speakingRating ||
        cloudLvl?.speakingRating ||
        null,
      lastPlayedAt:
        localTime >= cloudTime
          ? localLvl?.lastPlayedAt || cloudLvl?.lastPlayedAt
          : cloudLvl?.lastPlayedAt || localLvl?.lastPlayedAt,
    };
  }

  const mergedPrep = { ...(cloudProg?.prep || {}) };
  for (const [key, localEntry] of Object.entries(localProg?.prep || {})) {
    const cloudEntry = mergedPrep[key];
    if (!cloudEntry) {
      mergedPrep[key] = localEntry;
      continue;
    }
    const localTime = localEntry?.updatedAt ? new Date(localEntry.updatedAt).getTime() : 0;
    const cloudTime = cloudEntry?.updatedAt ? new Date(cloudEntry.updatedAt).getTime() : 0;
    const newer = localTime >= cloudTime ? localEntry : cloudEntry;
    mergedPrep[key] = {
      ...cloudEntry,
      ...localEntry,
      ...newer,
      completed: Boolean(localEntry?.completed || cloudEntry?.completed),
    };
  }

  const localDate = localProg?.lastActiveDate || '';
  const cloudDate = cloudProg?.lastActiveDate || '';
  const latestDate = localDate >= cloudDate ? localDate || null : cloudDate || null;

  return {
    levels: mergedLevels,
    prep: mergedPrep,
    streak: Math.max(localProg?.streak || 0, cloudProg?.streak || 0),
    lastActiveDate: latestDate,
  };
}

/**
 * Ambil profil user dari tabel profiles, atau buat baru jika belum ada
 */
export async function fetchOrCreateProfile(authUser) {
  if (!isSupabaseConfigured() || !supabase || !authUser?.id) return null;

  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (existing) return existing;

  if (fetchError && fetchError.code !== 'PGRST116') {
    console.warn('[UserSync] Profile fetch warning:', fetchError.message);
  }

  const fallbackName =
    authUser.user_metadata?.display_name ||
    authUser.user_metadata?.full_name ||
    authUser.user_metadata?.name ||
    (authUser.email ? authUser.email.split('@')[0] : 'Pelajar');

  const { data: inserted, error: insertError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: authUser.id,
        email: authUser.email || '',
        display_name: fallbackName,
        role: 'user',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select()
    .maybeSingle();

  if (insertError) {
    console.warn('[UserSync] Profile create warning:', insertError.message);
    return {
      id: authUser.id,
      email: authUser.email || '',
      display_name: fallbackName,
      role: 'user',
    };
  }

  return inserted;
}

/**
 * Gabungkan data lokal (Mode Tamu) dan data cloud saat login agar tidak ada progres yang hilang
 */
export async function mergeAndSyncUserData(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId) return;

  // 1. Gabung Riwayat Kosakata
  const localHistory = getVocabHistory() || [];
  const { data: cloudHistoryRows, error: historyError } = await supabase
    .from('user_vocab_history')
    .select('*')
    .eq('user_id', userId)
    .order('searched_at', { ascending: false })
    .limit(300);

  if (historyError) {
    console.warn('[UserSync] Pull history warning:', historyError.message);
  } else {
    const byKey = new Map();

    for (const row of cloudHistoryRows || []) {
      const localShape = mapCloudRowToLocalVocab(row);
      const key = getWordKey(localShape);
      if (key) byKey.set(key, localShape);
    }

    for (const item of localHistory) {
      const key = getWordKey(item);
      if (!key) continue;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, item);
      } else {
        const localTs = new Date(item.timestamp || 0).getTime();
        const cloudTs = new Date(existing.timestamp || 0).getTime();
        if (localTs >= cloudTs) {
          byKey.set(key, { ...existing, ...item });
        }
      }
    }

    const mergedHistory = Array.from(byKey.values()).sort((a, b) => {
      const ta = new Date(a.timestamp || 0).getTime();
      const tb = new Date(b.timestamp || 0).getTime();
      return tb - ta;
    });

    replaceVocabHistory(mergedHistory);

    const rowsToPush = mergedHistory
      .slice(0, 300)
      .map((item) => mapLocalVocabToRow(userId, item))
      .filter(Boolean);

    if (rowsToPush.length > 0) {
      const { error: upsertErr } = await supabase
        .from('user_vocab_history')
        .upsert(rowsToPush, { onConflict: 'user_id,word_key' });
      if (upsertErr) {
        console.warn('[UserSync] Push merged history warning:', upsertErr.message);
      }
    }
  }

  // 2. Gabung Progres Latihan & PREP
  const localProgress = getPracticeProgress();
  const { data: cloudPracticeRow, error: practiceError } = await supabase
    .from('user_practice_progress')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (practiceError && practiceError.code !== 'PGRST116') {
    console.warn('[UserSync] Pull practice warning:', practiceError.message);
  } else {
    const cloudProgress = cloudPracticeRow
      ? {
          levels: cloudPracticeRow.levels || {},
          prep: cloudPracticeRow.prep || {},
          streak: cloudPracticeRow.streak || 0,
          lastActiveDate: cloudPracticeRow.last_active_date || null,
        }
      : { levels: {}, prep: {}, streak: 0, lastActiveDate: null };

    const mergedProgress = mergePracticeObjects(localProgress, cloudProgress);
    replacePracticeProgress(mergedProgress);

    const { error: upsertPracticeErr } = await supabase
      .from('user_practice_progress')
      .upsert(
        {
          user_id: userId,
          levels: mergedProgress.levels,
          prep: mergedProgress.prep,
          streak: mergedProgress.streak,
          last_active_date: mergedProgress.lastActiveDate,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
    if (upsertPracticeErr) {
      console.warn('[UserSync] Push practice warning:', upsertPracticeErr.message);
    }
  }
}

export async function pushVocabHistoryToCloud(userId, items) {
  if (!isSupabaseConfigured() || !supabase || !userId || !Array.isArray(items)) return;
  const rows = items
    .slice(0, 50)
    .map((item) => mapLocalVocabToRow(userId, item))
    .filter(Boolean);
  if (rows.length === 0) return;

  const { error } = await supabase
    .from('user_vocab_history')
    .upsert(rows, { onConflict: 'user_id,word_key' });
  if (error) {
    console.warn('[UserSync] Push vocab item warning:', error.message);
  }
}

export async function deleteCloudVocabItem(userId, wordKey) {
  if (!isSupabaseConfigured() || !supabase || !userId || !wordKey) return;
  const { error } = await supabase
    .from('user_vocab_history')
    .delete()
    .eq('user_id', userId)
    .eq('word_key', String(wordKey).trim().toLowerCase());
  if (error) {
    console.warn('[UserSync] Delete cloud vocab warning:', error.message);
  }
}

export async function clearCloudVocabHistory(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId) return;
  const { error } = await supabase
    .from('user_vocab_history')
    .delete()
    .eq('user_id', userId);
  if (error) {
    console.warn('[UserSync] Clear cloud vocab warning:', error.message);
  }
}

export async function pushPracticeProgressToCloud(userId, progress) {
  if (!isSupabaseConfigured() || !supabase || !userId || !progress) return;
  const { error } = await supabase.from('user_practice_progress').upsert(
    {
      user_id: userId,
      levels: progress.levels || {},
      prep: progress.prep || {},
      streak: progress.streak || 0,
      last_active_date: progress.lastActiveDate || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) {
    console.warn('[UserSync] Push practice warning:', error.message);
  }
}

// ============================================================================
// ADMIN PANEL DATA SERVICES
// ============================================================================

export async function fetchAdminOverview() {
  if (!isSupabaseConfigured() || !supabase) {
    return { totalUsers: 0, totalVocabBank: 0, totalActiveLearners: 0 };
  }

  const [usersRes, vocabRes, learnersRes] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('vocab_bank').select('*', { count: 'exact', head: true }),
    supabase.from('user_practice_progress').select('*', { count: 'exact', head: true }),
  ]);

  return {
    totalUsers: usersRes.count || 0,
    totalVocabBank: vocabRes.count || 0,
    totalActiveLearners: learnersRes.count || 0,
  };
}

export async function fetchAdminVocabBank({ search = '', limit = 50 } = {}) {
  if (!isSupabaseConfigured() || !supabase) return [];

  let query = supabase
    .from('vocab_bank')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (search && search.trim()) {
    query = query.ilike('word', `%${search.trim()}%`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function updateAdminVocabItem(id, { arti, cara_baca, catatan }) {
  if (!isSupabaseConfigured() || !supabase) return null;
  const { data, error } = await supabase
    .from('vocab_bank')
    .update({
      arti,
      cara_baca: cara_baca || '',
      catatan: catatan || '',
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteAdminVocabItem(id) {
  if (!isSupabaseConfigured() || !supabase) return;
  const { error } = await supabase.from('vocab_bank').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchAdminUsers() {
  if (!isSupabaseConfigured() || !supabase) return [];
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data || [];
}

export async function updateAdminUserRole(targetUserId, nextRole) {
  if (!isSupabaseConfigured() || !supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .update({
      role: nextRole === 'admin' ? 'admin' : 'user',
      updated_at: new Date().toISOString(),
    })
    .eq('id', targetUserId)
    .select()
    .single();
  if (error) throw error;
  return data;
}
