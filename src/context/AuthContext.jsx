import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured, initSupabaseRuntime } from '../services/supabase.js';
import {
  fetchOrCreateProfile,
  mergeAndSyncUserData,
  pushVocabHistoryToCloud,
  deleteCloudVocabItem,
  clearCloudVocabHistory,
  pushPracticeProgressToCloud,
  pushLearningStateToCloud,
  classifySyncError,
} from '../services/userSync.js';
import {
  getVocabHistory,
  replaceVocabHistory,
  replaceVocabFavorites,
  replaceVocabMasteryMap,
  VOCAB_META_EVENT,
} from '../services/storage.js';
import {
  getPracticeProgress,
  replacePracticeProgress,
  clearActiveQuizSession,
} from '../services/practiceStorage.js';
import {
  CHAT_CHANGED_EVENT,
  replaceAllChatSessions,
  replaceAllMayaDrawerChats,
} from '../services/chatService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [isSupabaseReady, setIsSupabaseReady] = useState(() => isSupabaseConfigured());
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'
  const [syncError, setSyncError] = useState(null); // null | 'SCHEMA_MISSING' | 'AUTH_ERROR' | 'NETWORK_ERROR'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);

  const syncedUserIdRef = useRef(null);
  const vocabSyncTimerRef = useRef(null);
  const practiceSyncTimerRef = useRef(null);
  const learningStateSyncTimerRef = useRef(null);

  const markSyncSuccess = () => {
    setSyncStatus('synced');
    setSyncError(null);
    setLastSyncedAt(new Date().toISOString());
  };

  const markSyncFailure = (err) => {
    setSyncStatus('error');
    setSyncError(classifySyncError(err) || 'NETWORK_ERROR');
  };

  const hydrateUserSession = async (authUser) => {
    if (!authUser?.id) {
      setUser(null);
      setProfile(null);
      syncedUserIdRef.current = null;
      setSyncStatus('idle');
      setSyncError(null);
      setLastSyncedAt(null);
      return;
    }

    setUser(authUser);

    const shouldInitialSync = syncedUserIdRef.current !== authUser.id;
    if (shouldInitialSync) {
      syncedUserIdRef.current = authUser.id;
      setSyncStatus('syncing');
      setSyncError(null);
    }

    try {
      const prof = await fetchOrCreateProfile(authUser);
      setProfile(prof);
    } catch (err) {
      console.warn('[Auth] Failed loading profile:', err);
    }

    if (shouldInitialSync) {
      try {
        await mergeAndSyncUserData(authUser.id);
        markSyncSuccess();
      } catch (err) {
        console.warn('[Auth] Initial cloud sync warning:', err);
        markSyncFailure(err);
      }
    }
  };

  useEffect(() => {
    let isMounted = true;
    let authSubscription = null;

    const bootAuth = async () => {
      if (!isSupabaseConfigured() || !supabase) {
        const hydrated = await initSupabaseRuntime();
        if (!isMounted) return;
        if (!hydrated || !supabase) {
          setIsSupabaseReady(false);
          setIsLoadingAuth(false);
          return;
        }
        setIsSupabaseReady(true);
      }

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!isMounted) return;
        await hydrateUserSession(session?.user || null);
      } catch (err) {
        console.warn('[Auth] getSession error:', err);
      } finally {
        if (isMounted) setIsLoadingAuth(false);
      }

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, session) => {
        if (!isMounted) return;
        if (event === 'PASSWORD_RECOVERY') {
          setIsRecoveryMode(true);
        }
        hydrateUserSession(session?.user || null);
      });
      authSubscription = subscription;
    };

    bootAuth();

    return () => {
      isMounted = false;
      authSubscription?.unsubscribe();
    };
  }, []);

  // Sinkronisasi otomatis perubahan lokal ke cloud ketika user sudah login
  useEffect(() => {
    if (!user?.id || !isSupabaseReady) return undefined;

    const handleHistoryChange = (e) => {
      const detail = e.detail;
      if (detail?.source === 'cloud_sync') return;

      if (detail?.action === 'delete' && detail?.wordKey) {
        setSyncStatus('syncing');
        deleteCloudVocabItem(user.id, detail.wordKey)
          .then(markSyncSuccess)
          .catch(markSyncFailure);
        return;
      }

      if (detail?.action === 'clear') {
        setSyncStatus('syncing');
        Promise.all([
          clearCloudVocabHistory(user.id),
          pushLearningStateToCloud(user.id, { favorites: [], mastery: {} }),
        ])
          .then(markSyncSuccess)
          .catch(markSyncFailure);
        return;
      }

      if (vocabSyncTimerRef.current) clearTimeout(vocabSyncTimerRef.current);
      vocabSyncTimerRef.current = setTimeout(async () => {
        setSyncStatus('syncing');
        try {
          const latestHistory = Array.isArray(detail)
            ? detail
            : Array.isArray(detail?.items)
            ? detail.items
            : getVocabHistory();
          await pushVocabHistoryToCloud(user.id, latestHistory);
          markSyncSuccess();
        } catch (err) {
          markSyncFailure(err);
        }
      }, 750);
    };

    const handlePracticeChange = (e) => {
      const detail = e.detail;
      if (detail?.source === 'cloud_sync') return;

      if (practiceSyncTimerRef.current) clearTimeout(practiceSyncTimerRef.current);
      practiceSyncTimerRef.current = setTimeout(async () => {
        setSyncStatus('syncing');
        try {
          const latestProgress = detail?.progress || getPracticeProgress();
          await pushPracticeProgressToCloud(user.id, latestProgress);
          markSyncSuccess();
        } catch (err) {
          markSyncFailure(err);
        }
      }, 750);
    };

    const scheduleLearningStateSync = (delayMs = 800, includeVocabMeta = false) => {
      if (learningStateSyncTimerRef.current) clearTimeout(learningStateSyncTimerRef.current);
      learningStateSyncTimerRef.current = setTimeout(async () => {
        setSyncStatus('syncing');
        try {
          await pushLearningStateToCloud(user.id);
          if (includeVocabMeta) {
            const hist = getVocabHistory();
            if (hist.length > 0) {
              await pushVocabHistoryToCloud(user.id, hist);
            }
          }
          markSyncSuccess();
        } catch (err) {
          markSyncFailure(err);
        }
      }, delayMs);
    };

    const handleVocabMetaChange = (e) => {
      if (e.detail?.source === 'cloud_sync') return;
      scheduleLearningStateSync(750, true);
    };

    const handleChatChanged = (e) => {
      if (e.detail?.source === 'cloud_sync') return;
      scheduleLearningStateSync(1000, false);
    };

    window.addEventListener('ranglish_history_changed', handleHistoryChange);
    window.addEventListener('ranglish_practice_changed', handlePracticeChange);
    window.addEventListener(VOCAB_META_EVENT, handleVocabMetaChange);
    window.addEventListener(CHAT_CHANGED_EVENT, handleChatChanged);

    return () => {
      window.removeEventListener('ranglish_history_changed', handleHistoryChange);
      window.removeEventListener('ranglish_practice_changed', handlePracticeChange);
      window.removeEventListener(VOCAB_META_EVENT, handleVocabMetaChange);
      window.removeEventListener(CHAT_CHANGED_EVENT, handleChatChanged);
      if (vocabSyncTimerRef.current) clearTimeout(vocabSyncTimerRef.current);
      if (practiceSyncTimerRef.current) clearTimeout(practiceSyncTimerRef.current);
      if (learningStateSyncTimerRef.current) clearTimeout(learningStateSyncTimerRef.current);
    };
  }, [user?.id, isSupabaseReady]);

  const signInWithEmail = async (email, password) => {
    if (!supabase) throw new Error('Layanan akun cloud sedang belum tersedia.');
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) throw error;
    return data;
  };

  const signUpWithEmail = async ({ email, password, displayName }) => {
    if (!supabase) throw new Error('Layanan akun cloud sedang belum tersedia.');
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (displayName || '').trim() || cleanEmail.split('@')[0];
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          display_name: cleanName,
          full_name: cleanName,
        },
      },
    });
    if (error) throw error;
    return data;
  };

  const resendVerificationEmail = async (email) => {
    if (!supabase) throw new Error('Layanan akun cloud sedang belum tersedia.');
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) throw error;
    return data;
  };

  const signInWithGoogle = async () => {
    if (!supabase) throw new Error('Layanan akun cloud sedang belum tersedia.');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) throw error;
    return data;
  };

  const resetPassword = async (email) => {
    if (!supabase) throw new Error('Layanan akun cloud sedang belum tersedia.');
    const { data, error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo: window.location.origin,
      }
    );
    if (error) throw error;
    return data;
  };

  const updatePassword = async (newPassword) => {
    if (!supabase) throw new Error('Layanan akun cloud sedang belum tersedia.');
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) throw error;
    setIsRecoveryMode(false);
    return data;
  };

  const signOut = async () => {
    if (vocabSyncTimerRef.current) clearTimeout(vocabSyncTimerRef.current);
    if (practiceSyncTimerRef.current) clearTimeout(practiceSyncTimerRef.current);
    if (learningStateSyncTimerRef.current) clearTimeout(learningStateSyncTimerRef.current);

    if (supabase) {
      await supabase.auth.signOut();
    }

    setUser(null);
    setProfile(null);
    syncedUserIdRef.current = null;
    setSyncStatus('idle');
    setSyncError(null);
    setLastSyncedAt(null);
    setIsRecoveryMode(false);

    // Bersihkan data pribadi lokal agar tidak bocor ke akun berikutnya di browser yang sama
    clearActiveQuizSession();
    replaceVocabHistory([]);
    replacePracticeProgress({});
    replaceVocabFavorites([], 'cloud_sync');
    replaceVocabMasteryMap({}, 'cloud_sync');
    replaceAllChatSessions({}, 'cloud_sync');
    replaceAllMayaDrawerChats({}, 'cloud_sync');
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem('ranglish_last_search');
        localStorage.removeItem('ranglish_pinned_msg_maya');
        localStorage.removeItem('ranglish_target_prompt');
        localStorage.removeItem('ranglish_ai_vocab_bank');
      } catch {
        // Ignore storage errors gracefully
      }
    }
  };

  const refreshSync = async () => {
    if (!user?.id) return { ok: false, errorCode: null };
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const prof = await fetchOrCreateProfile(user);
      setProfile(prof);
      await mergeAndSyncUserData(user.id);
      markSyncSuccess();
      return { ok: true, errorCode: null };
    } catch (err) {
      markSyncFailure(err);
      return { ok: false, errorCode: classifySyncError(err) };
    }
  };

  const role = profile?.role === 'admin' ? 'admin' : 'user';
  const isAdmin = Boolean(user && role === 'admin');
  const isAuthenticated = Boolean(user);

  const value = {
    user,
    profile,
    role,
    isAdmin,
    isAuthenticated,
    isLoadingAuth,
    isSupabaseReady,
    syncStatus,
    syncError,
    lastSyncedAt,
    isRecoveryMode,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    signInWithGoogle,
    resetPassword,
    updatePassword,
    signOut,
    refreshSync,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam <AuthProvider>');
  }
  return ctx;
}
