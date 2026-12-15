import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  supabase,
  isSupabaseConfigured,
  initSupabaseRuntime,
  fetchSupabaseAuthCapabilities,
} from '../services/supabase.js';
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
  VOCAB_META_EVENT,
  AUTO_MODEL_ID,
  setActiveRuntimeRole,
  getDevModelOverride,
  setDevModelOverride as persistDevModelOverride,
} from '../services/storage.js';
import {
  getPracticeProgress,
} from '../services/practiceStorage.js';
import {
  CHAT_CHANGED_EVENT,
} from '../services/chatService.js';
import {
  getActiveLocalAccountSession,
  registerLocalAccount,
  signInLocalAccount,
  signOutLocalAccount,
  saveUserVaultSnapshot,
  loadUserVaultSnapshot,
  applyLearningSnapshot,
  clearWorkingLearningState,
  exportLearningBundle,
  importLearningBundle,
} from '../services/localAccounts.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [isSupabaseReady, setIsSupabaseReady] = useState(() => isSupabaseConfigured());
  const [isGoogleEnabled, setIsGoogleEnabled] = useState(false);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'error'
  const [syncError, setSyncError] = useState(null); // null | 'SCHEMA_MISSING' | 'AUTH_ERROR' | 'NETWORK_ERROR'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [devModelOverride, setDevModelOverrideState] = useState(() => getDevModelOverride());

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
      const localVault = loadUserVaultSnapshot(authUser.id);
      if (localVault) {
        applyLearningSnapshot(localVault, { mergeWithCurrent: true, source: 'cloud_sync' });
      }
      try {
        await mergeAndSyncUserData(authUser.id);
        saveUserVaultSnapshot(authUser.id);
        markSyncSuccess();
      } catch (err) {
        saveUserVaultSnapshot(authUser.id);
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
          setIsGoogleEnabled(false);
          const localSession = getActiveLocalAccountSession();
          if (localSession?.user?.id) {
            setUser(localSession.user);
            setProfile(localSession.profile);
            syncedUserIdRef.current = localSession.user.id;
            const localVault = loadUserVaultSnapshot(localSession.user.id);
            if (localVault) {
              applyLearningSnapshot(localVault, { mergeWithCurrent: true, source: 'cloud_sync' });
            }
            markSyncSuccess();
          }
          setIsLoadingAuth(false);
          return;
        }
        setIsSupabaseReady(true);
      }

      fetchSupabaseAuthCapabilities().then((caps) => {
        if (isMounted) setIsGoogleEnabled(Boolean(caps.googleEnabled));
      });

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

  // Sinkronisasi otomatis perubahan lokal ke vault akun + cloud ketika user sudah login
  useEffect(() => {
    if (!user?.id) return undefined;

    const syncLocalVaultOnly = () => {
      saveUserVaultSnapshot(user.id);
      if (!isSupabaseReady) {
        markSyncSuccess();
      }
    };

    const handleHistoryChange = (e) => {
      const detail = e.detail;
      if (detail?.source === 'cloud_sync') return;
      syncLocalVaultOnly();
      if (!isSupabaseReady) return;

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
          saveUserVaultSnapshot(user.id);
          markSyncSuccess();
        } catch (err) {
          markSyncFailure(err);
        }
      }, 750);
    };

    const handlePracticeChange = (e) => {
      const detail = e.detail;
      if (detail?.source === 'cloud_sync') return;
      syncLocalVaultOnly();
      if (!isSupabaseReady) return;

      if (practiceSyncTimerRef.current) clearTimeout(practiceSyncTimerRef.current);
      practiceSyncTimerRef.current = setTimeout(async () => {
        setSyncStatus('syncing');
        try {
          const latestProgress = detail?.progress || getPracticeProgress();
          await pushPracticeProgressToCloud(user.id, latestProgress);
          saveUserVaultSnapshot(user.id);
          markSyncSuccess();
        } catch (err) {
          markSyncFailure(err);
        }
      }, 750);
    };

    const scheduleLearningStateSync = (delayMs = 800, includeVocabMeta = false) => {
      syncLocalVaultOnly();
      if (!isSupabaseReady) return;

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
          saveUserVaultSnapshot(user.id);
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
    if (!supabase || !isSupabaseReady) {
      const session = await signInLocalAccount(email, password);
      setUser(session.user);
      setProfile(session.profile);
      syncedUserIdRef.current = session.user.id;
      markSyncSuccess();
      return session;
    }
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) throw error;
    return data;
  };

  const signUpWithEmail = async ({ email, password, displayName }) => {
    if (!supabase || !isSupabaseReady) {
      const session = await registerLocalAccount({ email, password, displayName });
      setUser(session.user);
      setProfile(session.profile);
      syncedUserIdRef.current = session.user.id;
      markSyncSuccess();
      return { session, user: session.user };
    }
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

    if (user?.id) {
      saveUserVaultSnapshot(user.id);
    }

    if (supabase && isSupabaseReady) {
      await supabase.auth.signOut();
      clearWorkingLearningState('cloud_sync');
    } else {
      signOutLocalAccount();
    }

    setUser(null);
    setProfile(null);
    syncedUserIdRef.current = null;
    setSyncStatus('idle');
    setSyncError(null);
    setLastSyncedAt(null);
    setIsRecoveryMode(false);
  };

  const refreshSync = async () => {
    if (!user?.id) return { ok: false, errorCode: null };
    if (!isSupabaseReady || !supabase) {
      saveUserVaultSnapshot(user.id);
      markSyncSuccess();
      return { ok: true, errorCode: null };
    }
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const prof = await fetchOrCreateProfile(user);
      setProfile(prof);
      await mergeAndSyncUserData(user.id);
      saveUserVaultSnapshot(user.id);
      markSyncSuccess();
      return { ok: true, errorCode: null };
    } catch (err) {
      saveUserVaultSnapshot(user.id);
      markSyncFailure(err);
      return { ok: false, errorCode: classifySyncError(err) };
    }
  };

  const exportUserBackup = () =>
    exportLearningBundle({
      email: user?.email,
      displayName: profile?.display_name,
    });

  const importUserBackup = async (rawJson) => {
    const imported = importLearningBundle(rawJson, { merge: true });
    if (user?.id) {
      saveUserVaultSnapshot(user.id);
      if (isSupabaseReady && supabase) {
        try {
          await mergeAndSyncUserData(user.id);
          markSyncSuccess();
        } catch (err) {
          markSyncFailure(err);
        }
      } else {
        markSyncSuccess();
      }
    }
    return imported;
  };

  const authMode = isSupabaseReady ? 'cloud' : 'local';
  const role =
    profile?.role === 'developer' ||
    profile?.role === 'admin' ||
    String(user?.email || '').trim().toLowerCase() === 'mahli@ranglish.com'
      ? 'developer'
      : 'user';
  const isDeveloper = Boolean(user && role === 'developer');
  const isAdmin = isDeveloper;
  const isAuthenticated = Boolean(user);

  useEffect(() => {
    setActiveRuntimeRole(user ? role : 'user');
  }, [user, role]);

  const setDevModelOverride = (modelId) => {
    if (!isDeveloper) return AUTO_MODEL_ID;
    const saved = persistDevModelOverride(modelId);
    setDevModelOverrideState(saved);
    return saved;
  };

  const value = {
    user,
    profile,
    role,
    authMode,
    isDeveloper,
    isAdmin,
    isAuthenticated,
    isLoadingAuth,
    isSupabaseReady,
    isGoogleEnabled,
    syncStatus,
    syncError,
    lastSyncedAt,
    isRecoveryMode,
    devModelOverride: isDeveloper ? devModelOverride : AUTO_MODEL_ID,
    setDevModelOverride,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    signInWithGoogle,
    resetPassword,
    updatePassword,
    signOut,
    refreshSync,
    exportUserBackup,
    importUserBackup,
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
