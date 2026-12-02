import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../services/supabase.js';
import {
  fetchOrCreateProfile,
  mergeAndSyncUserData,
  pushVocabHistoryToCloud,
  deleteCloudVocabItem,
  clearCloudVocabHistory,
  pushPracticeProgressToCloud,
} from '../services/userSync.js';
import { getVocabHistory, replaceVocabHistory } from '../services/storage.js';
import { getPracticeProgress, replacePracticeProgress } from '../services/practiceStorage.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const isSupabaseReady = isSupabaseConfigured();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(() => isSupabaseReady);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'

  const syncedUserIdRef = useRef(null);
  const vocabSyncTimerRef = useRef(null);
  const practiceSyncTimerRef = useRef(null);

  const hydrateUserSession = async (authUser) => {
    if (!authUser?.id) {
      setUser(null);
      setProfile(null);
      syncedUserIdRef.current = null;
      setSyncStatus('idle');
      return;
    }

    setUser(authUser);

    try {
      const prof = await fetchOrCreateProfile(authUser);
      setProfile(prof);
    } catch (err) {
      console.warn('[Auth] Failed loading profile:', err);
    }

    if (syncedUserIdRef.current !== authUser.id) {
      syncedUserIdRef.current = authUser.id;
      setSyncStatus('syncing');
      try {
        await mergeAndSyncUserData(authUser.id);
        setSyncStatus('synced');
      } catch (err) {
        console.warn('[Auth] Initial cloud sync warning:', err);
        setSyncStatus('error');
      }
    }
  };

  useEffect(() => {
    if (!isSupabaseReady || !supabase) {
      setIsLoadingAuth(false);
      return undefined;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data: { session } }) => {
        if (!isMounted) return;
        await hydrateUserSession(session?.user || null);
      })
      .catch((err) => {
        console.warn('[Auth] getSession error:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingAuth(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      hydrateUserSession(session?.user || null);
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, [isSupabaseReady]);

  // Sinkronisasi otomatis perubahan lokal ke cloud ketika user sudah login
  useEffect(() => {
    if (!user?.id || !isSupabaseReady) return undefined;

    const handleHistoryChange = (e) => {
      const detail = e.detail;
      if (detail?.source === 'cloud_sync') return;

      if (detail?.action === 'delete' && detail?.wordKey) {
        setSyncStatus('syncing');
        deleteCloudVocabItem(user.id, detail.wordKey)
          .then(() => setSyncStatus('synced'))
          .catch(() => setSyncStatus('error'));
        return;
      }

      if (detail?.action === 'clear') {
        setSyncStatus('syncing');
        clearCloudVocabHistory(user.id)
          .then(() => setSyncStatus('synced'))
          .catch(() => setSyncStatus('error'));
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
          setSyncStatus('synced');
        } catch {
          setSyncStatus('error');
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
          setSyncStatus('synced');
        } catch {
          setSyncStatus('error');
        }
      }, 750);
    };

    window.addEventListener('ranglish_history_changed', handleHistoryChange);
    window.addEventListener('ranglish_practice_changed', handlePracticeChange);

    return () => {
      window.removeEventListener('ranglish_history_changed', handleHistoryChange);
      window.removeEventListener('ranglish_practice_changed', handlePracticeChange);
      if (vocabSyncTimerRef.current) clearTimeout(vocabSyncTimerRef.current);
      if (practiceSyncTimerRef.current) clearTimeout(practiceSyncTimerRef.current);
    };
  }, [user?.id, isSupabaseReady]);

  const signInWithEmail = async (email, password) => {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    return data;
  };

  const signUpWithEmail = async ({ email, password, displayName }) => {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const cleanName = (displayName || '').trim() || email.split('@')[0];
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          display_name: cleanName,
          full_name: cleanName,
        },
      },
    });
    if (error) throw error;
    return data;
  };

  const signInWithGoogle = async () => {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) throw error;
    return data;
  };

  const signOut = async () => {
    if (vocabSyncTimerRef.current) clearTimeout(vocabSyncTimerRef.current);
    if (practiceSyncTimerRef.current) clearTimeout(practiceSyncTimerRef.current);

    if (supabase) {
      await supabase.auth.signOut();
    }

    setUser(null);
    setProfile(null);
    syncedUserIdRef.current = null;
    setSyncStatus('idle');

    // Bersihkan data pribadi lokal agar tidak bocor ke akun berikutnya di browser yang sama
    replaceVocabHistory([]);
    replacePracticeProgress({});
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem('ranglish_last_search');
        localStorage.removeItem('ranglish_chat_sessions_v1');
        localStorage.removeItem('ranglish_maya_vocab_chat_sessions');
      } catch {
        // Ignore storage errors gracefully
      }
    }
  };

  const refreshSync = async () => {
    if (!user?.id) return;
    setSyncStatus('syncing');
    try {
      const prof = await fetchOrCreateProfile(user);
      setProfile(prof);
      await mergeAndSyncUserData(user.id);
      setSyncStatus('synced');
    } catch {
      setSyncStatus('error');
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
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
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
