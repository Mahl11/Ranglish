import { supabase, isSupabaseConfigured } from './supabase.js';
import {
  getVocabHistory,
  replaceVocabHistory,
  getFavoriteWords,
  getVocabMasteryMap,
  replaceVocabFavorites,
  replaceVocabMasteryMap,
  normalizeVocabKey,
} from './storage.js';
import { getPracticeProgress, replacePracticeProgress } from './practiceStorage.js';
import {
  getAllChatSessions,
  replaceAllChatSessions,
  getAllMayaDrawerChats,
  replaceAllMayaDrawerChats,
} from './chatService.js';

export function getWordKey(item) {
  return normalizeVocabKey(item?.teks_asli || item?.word || '');
}

export function isSchemaMissingError(err) {
  if (!err) return false;
  const code = String(err.code || '').toUpperCase();
  const msg = String(err.message || '');
  return (
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42703' ||
    code === '42P01' ||
    err.status === 404 ||
    /schema cache|could not find the table|relation .* does not exist|column .* does not exist/i.test(
      msg
    )
  );
}

export function classifySyncError(err) {
  if (!err) return null;
  if (err.syncCode) return err.syncCode;
  if (isSchemaMissingError(err)) return 'SCHEMA_MISSING';
  const status = err.status || err.code;
  if (status === 401 || status === 403 || /jwt|auth|permission/i.test(err.message || '')) {
    return 'AUTH_ERROR';
  }
  return 'NETWORK_ERROR';
}

function createSyncError(err, fallbackMsg = 'Sinkronisasi cloud gagal.') {
  const wrapped = new Error(err?.message || fallbackMsg);
  wrapped.syncCode = classifySyncError(err);
  wrapped.originalError = err;
  return wrapped;
}

function mapLocalVocabToCoreRow(userId, item) {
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

function mapLocalVocabToRow(userId, item, favSet = new Set(), masteryMap = {}) {
  const core = mapLocalVocabToCoreRow(userId, item);
  if (!core) return null;
  const mastery = masteryMap[core.word_key];
  const isMastered =
    mastery?.status === 'mastered' || item?.status === 'mastered';
  return {
    ...core,
    makna_filosofis: item.maknaFilosofis || '',
    original_query: item.originalQuery || '',
    is_favorite: favSet.has(core.word_key),
    mastery_status: isMastered ? 'mastered' : 'learning',
    review_count: Number.isFinite(mastery?.reviewCount)
      ? mastery.reviewCount
      : Number(item?.reviewCount || 0),
    last_reviewed_at: mastery?.lastReviewedAt || item?.lastReviewedAt || null,
    next_review_at: mastery?.nextReviewAt || item?.nextReviewDate || core.searched_at,
  };
}

function mapCloudRowToLocalVocab(row) {
  const searchedAt = row.searched_at || row.updated_at || new Date().toISOString();
  return {
    id: row.id || `vocab_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    teks_asli: row.teks_asli,
    arti: row.arti,
    cara_baca: row.cara_baca || '',
    penggunaan: Array.isArray(row.penggunaan) ? row.penggunaan : [],
    catatan: row.catatan || '',
    maknaFilosofis: row.makna_filosofis || '',
    originalQuery: row.original_query || '',
    sourceType: row.source_type || 'standard',
    songMetadata: row.song_metadata || null,
    timestamp: searchedAt,
    status: row.mastery_status === 'mastered' ? 'mastered' : 'learning',
    reviewCount: Number.isFinite(row.review_count) ? row.review_count : 0,
    lastReviewedAt: row.last_reviewed_at || null,
    nextReviewDate: row.next_review_at || searchedAt,
  };
}

export function mergeVocabHistoryLists(localItems = [], cloudItems = []) {
  const byKey = new Map();

  for (const item of Array.isArray(cloudItems) ? cloudItems : []) {
    const key = getWordKey(item);
    if (key && item?.arti) byKey.set(key, item);
  }

  for (const item of Array.isArray(localItems) ? localItems : []) {
    const key = getWordKey(item);
    if (!key || !item?.arti) continue;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, item);
    } else {
      const localTs = new Date(item.timestamp || 0).getTime();
      const cloudTs = new Date(existing.timestamp || 0).getTime();
      const primary = localTs >= cloudTs ? item : existing;
      const secondary = localTs >= cloudTs ? existing : item;
      byKey.set(key, {
        ...secondary,
        ...primary,
        maknaFilosofis: primary.maknaFilosofis || secondary.maknaFilosofis || '',
        originalQuery: primary.originalQuery || secondary.originalQuery || '',
        catatan: primary.catatan || secondary.catatan || '',
        penggunaan:
          Array.isArray(primary.penggunaan) && primary.penggunaan.length > 0
            ? primary.penggunaan
            : Array.isArray(secondary.penggunaan)
            ? secondary.penggunaan
            : [],
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const ta = new Date(a.timestamp || 0).getTime();
    const tb = new Date(b.timestamp || 0).getTime();
    return tb - ta;
  });
}

export function mergeFavoriteWordLists(localFavs = [], cloudFavs = []) {
  const seen = new Set();
  const merged = [];
  for (const raw of [...(Array.isArray(localFavs) ? localFavs : []), ...(Array.isArray(cloudFavs) ? cloudFavs : [])]) {
    const k = normalizeVocabKey(raw);
    if (k && !seen.has(k)) {
      seen.add(k);
      merged.push(k);
    }
  }
  return merged;
}

export function mergeVocabMasteryMaps(localMap = {}, cloudMap = {}) {
  const merged = {};
  const keys = new Set([
    ...Object.keys(cloudMap && typeof cloudMap === 'object' ? cloudMap : {}),
    ...Object.keys(localMap && typeof localMap === 'object' ? localMap : {}),
  ]);

  for (const rawKey of keys) {
    const key = normalizeVocabKey(rawKey);
    if (!key) continue;
    const l = localMap?.[rawKey] || localMap?.[key];
    const c = cloudMap?.[rawKey] || cloudMap?.[key];
    if (!l && !c) continue;
    if (!l) {
      merged[key] = c;
      continue;
    }
    if (!c) {
      merged[key] = l;
      continue;
    }
    const lCount = Number(l.reviewCount || 0);
    const cCount = Number(c.reviewCount || 0);
    const lTime = l.lastReviewedAt ? new Date(l.lastReviewedAt).getTime() : 0;
    const cTime = c.lastReviewedAt ? new Date(c.lastReviewedAt).getTime() : 0;
    const pick = lTime !== cTime ? (lTime > cTime ? l : c) : lCount >= cCount ? l : c;
    merged[key] = {
      status: pick.status === 'mastered' ? 'mastered' : 'learning',
      reviewCount: Math.max(lCount, cCount),
      lastReviewedAt: pick.lastReviewedAt || l.lastReviewedAt || c.lastReviewedAt || null,
      nextReviewAt: pick.nextReviewAt || l.nextReviewAt || c.nextReviewAt || null,
    };
  }
  return merged;
}

export function mergeChatSessionMaps(localMap = {}, cloudMap = {}, maxPerSession = 80) {
  const merged = {};
  const keys = new Set([
    ...Object.keys(cloudMap && typeof cloudMap === 'object' ? cloudMap : {}),
    ...Object.keys(localMap && typeof localMap === 'object' ? localMap : {}),
  ]);

  for (const key of keys) {
    const cloudList = Array.isArray(cloudMap?.[key]) ? cloudMap[key] : [];
    const localList = Array.isArray(localMap?.[key]) ? localMap[key] : [];
    const byId = new Map();

    for (const msg of [...cloudList, ...localList]) {
      if (!msg || msg.isFallbackError || typeof msg.text !== 'string' || !msg.text.trim()) continue;
      const msgKey = String(msg.id || `${msg.sender}:${msg.timestamp || ''}:${msg.text.slice(0, 48)}`);
      const existing = byId.get(msgKey);
      if (!existing) {
        byId.set(msgKey, msg);
      } else {
        byId.set(msgKey, { ...existing, ...msg });
      }
    }

    const sorted = Array.from(byId.values()).sort((a, b) => {
      const ta = new Date(a.timestamp || 0).getTime();
      const tb = new Date(b.timestamp || 0).getTime();
      return ta - tb;
    });

    if (sorted.length > 0) {
      merged[key] = sorted.slice(-maxPerSession);
    }
  }
  return merged;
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
  const localStreak = localProg?.streak || 0;
  const cloudStreak = cloudProg?.streak || 0;
  // Take streak from whichever device was active more recently (only max when dates match)
  const mergedStreak =
    localDate && cloudDate
      ? localDate === cloudDate
        ? Math.max(localStreak, cloudStreak)
        : localDate > cloudDate
        ? localStreak
        : cloudStreak
      : Math.max(localStreak, cloudStreak);

  return {
    levels: mergedLevels,
    prep: mergedPrep,
    streak: mergedStreak,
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
 * Melempar SyncError bila tabel cloud belum dibuat (PGRST205) atau akses gagal.
 */
export async function mergeAndSyncUserData(userId) {
  if (!isSupabaseConfigured() || !supabase || !userId) return;

  const missingErrors = [];
  const otherErrors = [];

  const localHistory = getVocabHistory() || [];
  const localFavs = getFavoriteWords() || [];
  const localMastery = getVocabMasteryMap() || {};
  const localChats = getAllChatSessions() || {};
  const localDrawerChats = getAllMayaDrawerChats() || {};

  let favsFromHistory = [];
  const masteryFromHistory = {};
  let mergedHistory = localHistory;

  // 1. Gabung Riwayat Kosakata
  const { data: cloudHistoryRows, error: historyError } = await supabase
    .from('user_vocab_history')
    .select('*')
    .eq('user_id', userId)
    .order('searched_at', { ascending: false })
    .limit(300);

  if (historyError) {
    console.warn('[UserSync] Pull history warning:', historyError.message);
    if (isSchemaMissingError(historyError)) missingErrors.push(historyError);
    else otherErrors.push(historyError);
  } else {
    const cloudVocabItems = (cloudHistoryRows || []).map((row) => {
      const k = normalizeVocabKey(row.word_key || row.teks_asli);
      if (k && row.is_favorite) favsFromHistory.push(k);
      if (k && (row.mastery_status === 'mastered' || Number(row.review_count || 0) > 0 || row.last_reviewed_at)) {
        masteryFromHistory[k] = {
          status: row.mastery_status === 'mastered' ? 'mastered' : 'learning',
          reviewCount: Number(row.review_count || 0),
          lastReviewedAt: row.last_reviewed_at || null,
          nextReviewAt: row.next_review_at || null,
        };
      }
      return mapCloudRowToLocalVocab(row);
    });

    mergedHistory = mergeVocabHistoryLists(localHistory, cloudVocabItems);
    replaceVocabHistory(mergedHistory);
  }

  // 2. Gabung Progres Latihan, Speaking PREP/Critique & Streak
  const localProgress = getPracticeProgress();
  const { data: cloudPracticeRow, error: practiceError } = await supabase
    .from('user_practice_progress')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (practiceError && practiceError.code !== 'PGRST116') {
    console.warn('[UserSync] Pull practice warning:', practiceError.message);
    if (isSchemaMissingError(practiceError)) missingErrors.push(practiceError);
    else otherErrors.push(practiceError);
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
      if (isSchemaMissingError(upsertPracticeErr)) missingErrors.push(upsertPracticeErr);
      else otherErrors.push(upsertPracticeErr);
    }
  }

  // 3. Gabung Favorit, Mastery SRS, & Riwayat Chat Kak Maya
  let mergedFavs = mergeFavoriteWordLists(localFavs, favsFromHistory);
  let mergedMastery = mergeVocabMasteryMaps(localMastery, masteryFromHistory);
  let mergedChats = localChats;
  let mergedDrawerChats = localDrawerChats;

  const { data: learningRow, error: learningError } = await supabase
    .from('user_learning_state')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (learningError && learningError.code !== 'PGRST116') {
    console.warn('[UserSync] Pull learning state warning:', learningError.message);
    if (isSchemaMissingError(learningError)) missingErrors.push(learningError);
    else otherErrors.push(learningError);
  } else {
    const cloudFavs = Array.isArray(learningRow?.favorites) ? learningRow.favorites : [];
    const cloudMastery =
      learningRow?.mastery && typeof learningRow.mastery === 'object' ? learningRow.mastery : {};
    const cloudChats =
      learningRow?.chat_sessions && typeof learningRow.chat_sessions === 'object'
        ? learningRow.chat_sessions
        : {};
    const cloudDrawer =
      learningRow?.drawer_chats && typeof learningRow.drawer_chats === 'object'
        ? learningRow.drawer_chats
        : {};

    mergedFavs = mergeFavoriteWordLists(mergedFavs, cloudFavs);
    mergedMastery = mergeVocabMasteryMaps(mergedMastery, cloudMastery);
    mergedChats = mergeChatSessionMaps(localChats, cloudChats, 80);
    mergedDrawerChats = mergeChatSessionMaps(localDrawerChats, cloudDrawer, 60);

    replaceVocabFavorites(mergedFavs, 'cloud_sync');
    replaceVocabMasteryMap(mergedMastery, 'cloud_sync');
    replaceAllChatSessions(mergedChats, 'cloud_sync');
    replaceAllMayaDrawerChats(mergedDrawerChats, 'cloud_sync');

    const { error: upsertStateErr } = await supabase.from('user_learning_state').upsert(
      {
        user_id: userId,
        favorites: mergedFavs,
        mastery: mergedMastery,
        chat_sessions: mergedChats,
        drawer_chats: mergedDrawerChats,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (upsertStateErr) {
      console.warn('[UserSync] Push learning state warning:', upsertStateErr.message);
      if (isSchemaMissingError(upsertStateErr)) missingErrors.push(upsertStateErr);
      else otherErrors.push(upsertStateErr);
    }
  }

  // Push merged vocab history back (include latest fav/mastery metadata)
  if (!historyError) {
    try {
      await pushVocabHistoryToCloud(userId, mergedHistory, {
        favSet: new Set(mergedFavs),
        masteryMap: mergedMastery,
      });
    } catch (err) {
      if (isSchemaMissingError(err?.originalError || err)) missingErrors.push(err);
      else otherErrors.push(err);
    }
  }

  if (missingErrors.length > 0) {
    throw createSyncError(
      missingErrors[0],
      'Tabel cloud belum terpasang lengkap di Supabase.'
    );
  }
  if (otherErrors.length > 0) {
    throw createSyncError(otherErrors[0]);
  }
}

export async function pushVocabHistoryToCloud(userId, items, metaOverride = null) {
  if (!isSupabaseConfigured() || !supabase || !userId || !Array.isArray(items)) return;
  const favSet = metaOverride?.favSet || new Set(getFavoriteWords());
  const masteryMap = metaOverride?.masteryMap || getVocabMasteryMap();

  const rows = items
    .slice(0, 200)
    .map((item) => mapLocalVocabToRow(userId, item, favSet, masteryMap))
    .filter(Boolean);
  if (rows.length === 0) return;

  const { error } = await supabase
    .from('user_vocab_history')
    .upsert(rows, { onConflict: 'user_id,word_key' });

  if (error) {
    // Jika kolom SRS/filosofis belum ditambahkan di tabel lama, tetap simpan kolom inti lalu laporkan peringatan skema
    if (isSchemaMissingError(error) && /column|PGRST204|42703/i.test(`${error.code || ''} ${error.message || ''}`)) {
      const coreRows = items
        .slice(0, 200)
        .map((item) => mapLocalVocabToCoreRow(userId, item))
        .filter(Boolean);
      if (coreRows.length > 0) {
        await supabase.from('user_vocab_history').upsert(coreRows, { onConflict: 'user_id,word_key' });
      }
    }
    console.warn('[UserSync] Push vocab item warning:', error.message);
    throw createSyncError(error);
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
    throw createSyncError(error);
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
    throw createSyncError(error);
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
    throw createSyncError(error);
  }
}

export async function pushLearningStateToCloud(userId, stateOverride = null) {
  if (!isSupabaseConfigured() || !supabase || !userId) return;
  const favorites = Array.isArray(stateOverride?.favorites)
    ? stateOverride.favorites
    : getFavoriteWords();
  const mastery =
    stateOverride?.mastery && typeof stateOverride.mastery === 'object'
      ? stateOverride.mastery
      : getVocabMasteryMap();
  const chat_sessions =
    stateOverride?.chatSessions && typeof stateOverride.chatSessions === 'object'
      ? stateOverride.chatSessions
      : getAllChatSessions();
  const drawer_chats =
    stateOverride?.drawerChats && typeof stateOverride.drawerChats === 'object'
      ? stateOverride.drawerChats
      : getAllMayaDrawerChats();

  const { error } = await supabase.from('user_learning_state').upsert(
    {
      user_id: userId,
      favorites,
      mastery,
      chat_sessions,
      drawer_chats,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) {
    console.warn('[UserSync] Push learning state warning:', error.message);
    throw createSyncError(error);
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
  const safeRole =
    nextRole === 'developer' ? 'developer' : nextRole === 'admin' ? 'admin' : 'user';
  const { data, error } = await supabase
    .from('profiles')
    .update({
      role: safeRole,
      updated_at: new Date().toISOString(),
    })
    .eq('id', targetUserId)
    .select()
    .single();
  if (error) throw error;
  return data;
}
