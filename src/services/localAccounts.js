import {
  getVocabHistory,
  replaceVocabHistory,
  getFavoriteWords,
  replaceVocabFavorites,
  getVocabMasteryMap,
  replaceVocabMasteryMap,
} from './storage.js';
import {
  getPracticeProgress,
  replacePracticeProgress,
  clearActiveQuizSession,
} from './practiceStorage.js';
import {
  getAllChatSessions,
  replaceAllChatSessions,
  getAllMayaDrawerChats,
  replaceAllMayaDrawerChats,
} from './chatService.js';
import {
  mergeVocabHistoryLists,
  mergePracticeObjects,
  mergeFavoriteWordLists,
  mergeVocabMasteryMaps,
  mergeChatSessionMaps,
} from './userSync.js';
import {
  getSavedArticles,
  replaceArticleLibrary,
  mergeArticleLists,
} from './articleService.js';

const LOCAL_ACCOUNTS_KEY = 'ranglish_local_accounts_v1';
const LOCAL_ACTIVE_SESSION_KEY = 'ranglish_local_active_session_v1';
const USER_VAULT_PREFIX = 'ranglish_user_vault_v1_';
export const PRIMARY_DEVELOPER_EMAIL = 'mahli@ranglish.com';

export function resolveAccountRole(email = '') {
  const clean = String(email || '').trim().toLowerCase();
  return clean === PRIMARY_DEVELOPER_EMAIL ? 'developer' : 'user';
}

function readJsonStorage(key, fallback) {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[LocalAccounts] Failed writing ${key}:`, err);
  }
}

async function hashPasswordWithSalt(password, salt) {
  const input = `${salt}:${String(password || '')}`;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback FNV-1a mix for non-crypto Node/test contexts
  let h1 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fnv_${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function generateSalt() {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const arr = new Uint8Array(12);
    globalThis.crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Collects current active browser learning state for backup or per-account vault snapshot.
 */
export function collectCurrentLearningSnapshot() {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    vocabHistory: getVocabHistory() || [],
    favorites: getFavoriteWords() || [],
    mastery: getVocabMasteryMap() || {},
    practiceProgress: getPracticeProgress(),
    chatSessions: getAllChatSessions() || {},
    drawerChats: getAllMayaDrawerChats() || {},
    articleLibrary: getSavedArticles() || [],
  };
}

/**
 * Applies a learning snapshot into active browser state without triggering infinite cloud loops.
 */
export function applyLearningSnapshot(snapshot, { mergeWithCurrent = false, source = 'cloud_sync' } = {}) {
  const incoming = snapshot && typeof snapshot === 'object' ? snapshot : {};
  const current = mergeWithCurrent ? collectCurrentLearningSnapshot() : null;

  const nextHistory = mergeWithCurrent
    ? mergeVocabHistoryLists(current.vocabHistory, incoming.vocabHistory || [])
    : Array.isArray(incoming.vocabHistory)
    ? incoming.vocabHistory
    : [];

  const nextFavorites = mergeWithCurrent
    ? mergeFavoriteWordLists(current.favorites, incoming.favorites || [])
    : Array.isArray(incoming.favorites)
    ? incoming.favorites
    : [];

  const nextMastery = mergeWithCurrent
    ? mergeVocabMasteryMaps(current.mastery, incoming.mastery || {})
    : incoming.mastery && typeof incoming.mastery === 'object'
    ? incoming.mastery
    : {};

  const nextPractice = mergeWithCurrent
    ? mergePracticeObjects(current.practiceProgress, incoming.practiceProgress || {})
    : incoming.practiceProgress && typeof incoming.practiceProgress === 'object'
    ? incoming.practiceProgress
    : {};

  const nextChats = mergeWithCurrent
    ? mergeChatSessionMaps(current.chatSessions, incoming.chatSessions || {}, 80)
    : incoming.chatSessions && typeof incoming.chatSessions === 'object'
    ? incoming.chatSessions
    : {};

  const nextDrawerChats = mergeWithCurrent
    ? mergeChatSessionMaps(current.drawerChats, incoming.drawerChats || {}, 60)
    : incoming.drawerChats && typeof incoming.drawerChats === 'object'
    ? incoming.drawerChats
    : {};

  const nextArticles = mergeWithCurrent
    ? mergeArticleLists(current.articleLibrary, incoming.articleLibrary || [])
    : Array.isArray(incoming.articleLibrary)
    ? incoming.articleLibrary
    : [];

  replaceVocabHistory(nextHistory);
  replaceVocabFavorites(nextFavorites, source);
  replaceVocabMasteryMap(nextMastery, source);
  replacePracticeProgress(nextPractice);
  replaceAllChatSessions(nextChats, source);
  replaceAllMayaDrawerChats(nextDrawerChats, source);
  replaceArticleLibrary(nextArticles, source);

  return {
    vocabHistory: nextHistory,
    favorites: nextFavorites,
    mastery: nextMastery,
    practiceProgress: nextPractice,
    chatSessions: nextChats,
    drawerChats: nextDrawerChats,
    articleLibrary: nextArticles,
  };
}

export function clearWorkingLearningState(source = 'cloud_sync') {
  clearActiveQuizSession();
  replaceVocabHistory([]);
  replacePracticeProgress({});
  replaceVocabFavorites([], source);
  replaceVocabMasteryMap({}, source);
  replaceAllChatSessions({}, source);
  replaceAllMayaDrawerChats({}, source);
  replaceArticleLibrary([], source);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem('ranglish_last_search');
      localStorage.removeItem('ranglish_pinned_msg_maya');
      localStorage.removeItem('ranglish_target_prompt');
      localStorage.removeItem('ranglish_ai_vocab_bank');
    } catch {
      // Ignore storage errors gracefully
    }
  }
}

export function saveUserVaultSnapshot(userId) {
  if (!userId) return;
  const snapshot = collectCurrentLearningSnapshot();
  writeJsonStorage(`${USER_VAULT_PREFIX}${userId}`, snapshot);
}

export function loadUserVaultSnapshot(userId) {
  if (!userId) return null;
  const data = readJsonStorage(`${USER_VAULT_PREFIX}${userId}`, null);
  return data && typeof data === 'object' ? data : null;
}

export function exportLearningBundle(accountMeta = {}) {
  return {
    app: 'ranglish',
    exportedAt: new Date().toISOString(),
    account: {
      email: accountMeta.email || null,
      displayName: accountMeta.displayName || null,
    },
    data: collectCurrentLearningSnapshot(),
  };
}

export function importLearningBundle(rawInput, { merge = true } = {}) {
  const parsed = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput;
  const payload = parsed?.app === 'ranglish' && parsed?.data ? parsed.data : parsed;
  if (
    !payload ||
    typeof payload !== 'object' ||
    (!Array.isArray(payload.vocabHistory) &&
      !payload.practiceProgress &&
      !payload.chatSessions &&
      !Array.isArray(payload.favorites) &&
      !Array.isArray(payload.articleLibrary))
  ) {
    throw new Error('Format file backup Ranglish tidak valid.');
  }
  return applyLearningSnapshot(payload, { mergeWithCurrent: merge, source: 'local' });
}

export function listLocalAccounts() {
  const list = readJsonStorage(LOCAL_ACCOUNTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function toPublicLocalSession(account) {
  if (!account) return null;
  const resolvedRole = resolveAccountRole(account.email);
  return {
    user: {
      id: account.id,
      email: account.email,
      created_at: account.createdAt,
      user_metadata: { display_name: account.displayName },
    },
    profile: {
      id: account.id,
      email: account.email,
      display_name: account.displayName,
      role: resolvedRole,
    },
  };
}

export function getActiveLocalAccountSession() {
  const activeId = readJsonStorage(LOCAL_ACTIVE_SESSION_KEY, null);
  if (!activeId) return null;
  const account = listLocalAccounts().find((a) => a.id === activeId);
  if (!account) return null;
  return toPublicLocalSession(account);
}

export async function registerLocalAccount({ email, password, displayName }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) throw new Error('Email wajib diisi.');
  if (!password || String(password).length < 6) {
    throw new Error('Password minimal 6 karakter.');
  }

  const accounts = listLocalAccounts();
  if (accounts.some((a) => a.email === cleanEmail)) {
    throw new Error('User already registered');
  }

  const cleanName = String(displayName || '').trim() || cleanEmail.split('@')[0];
  const salt = generateSalt();
  const passwordHash = await hashPasswordWithSalt(password, salt);
  const newAccount = {
    id: `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    email: cleanEmail,
    displayName: cleanName,
    role: resolveAccountRole(cleanEmail),
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  writeJsonStorage(LOCAL_ACCOUNTS_KEY, [...accounts, newAccount]);
  writeJsonStorage(LOCAL_ACTIVE_SESSION_KEY, newAccount.id);

  // Preserve current guest data cleanly into the newly registered local account vault
  saveUserVaultSnapshot(newAccount.id);
  return toPublicLocalSession(newAccount);
}

export async function signInLocalAccount(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const accounts = listLocalAccounts();
  const match = accounts.find((a) => a.email === cleanEmail);
  if (!match) {
    throw new Error('Invalid login credentials');
  }

  const attemptedHash = await hashPasswordWithSalt(password, match.salt);
  if (attemptedHash !== match.passwordHash) {
    throw new Error('Invalid login credentials');
  }

  const prevActiveId = readJsonStorage(LOCAL_ACTIVE_SESSION_KEY, null);
  if (prevActiveId && prevActiveId !== match.id) {
    saveUserVaultSnapshot(prevActiveId);
    clearWorkingLearningState('cloud_sync');
  }

  const vault = loadUserVaultSnapshot(match.id);
  if (vault) {
    applyLearningSnapshot(vault, {
      mergeWithCurrent: !prevActiveId,
      source: 'cloud_sync',
    });
  } else {
    // Switching from guest mode with no prior vault migrates guest progress cleanly
    if (prevActiveId) clearWorkingLearningState('cloud_sync');
  }

  writeJsonStorage(LOCAL_ACTIVE_SESSION_KEY, match.id);
  saveUserVaultSnapshot(match.id);
  return toPublicLocalSession(match);
}

export function signOutLocalAccount() {
  const activeId = readJsonStorage(LOCAL_ACTIVE_SESSION_KEY, null);
  if (activeId) {
    saveUserVaultSnapshot(activeId);
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(LOCAL_ACTIVE_SESSION_KEY);
    } catch {
      // ignore
    }
  }
  clearWorkingLearningState('cloud_sync');
}
