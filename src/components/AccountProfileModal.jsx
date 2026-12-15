import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Cloud,
  RefreshCw,
  LogOut,
  ShieldCheck,
  BookOpen,
  Star,
  GraduationCap,
  Mic,
  Flame,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Loader2,
  Download,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getVocabHistory,
  getVocabProgressStats,
  VOCAB_META_EVENT,
} from '../services/storage';
import {
  getPracticeProgress,
  getEffectiveStreak,
  getClearedCount,
  getPrepCompletedCount,
  getCritiqueCompletedCount,
  TOTAL_PRACTICE_LEVELS,
} from '../services/practiceStorage';
import {
  getAllChatSessions,
  getAllMayaDrawerChats,
  CHAT_CHANGED_EVENT,
} from '../services/chatService';

function collectStatsSnapshot() {
  const history = getVocabHistory() || [];
  const vocabStats = getVocabProgressStats(history);
  const practice = getPracticeProgress();
  const chatSessions = getAllChatSessions();
  const drawerChats = getAllMayaDrawerChats();

  const countChatMsgs = (map) =>
    Object.values(map || {}).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.filter((m) => !m?.isFallbackError).length : 0),
      0
    );

  return {
    history,
    totalWords: vocabStats.totalWords,
    favoriteCount: vocabStats.favoriteCount,
    masteredCount: vocabStats.masteredCount,
    masteryPercent: vocabStats.masteryPercent,
    clearedLevels: getClearedCount(practice),
    prepDone: getPrepCompletedCount(practice),
    critDone: getCritiqueCompletedCount(practice),
    streak: getEffectiveStreak(practice),
    lastActiveDate: practice?.lastActiveDate || null,
    totalChatMessages: countChatMsgs(chatSessions) + countChatMsgs(drawerChats),
  };
}

function formatSyncTime(iso) {
  if (!iso) return 'Baru saja';
  try {
    return new Date(iso).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Baru saja';
  }
}

export default function AccountProfileModal({ isOpen, onClose, onNavigateTab }) {
  const {
    user,
    profile,
    authMode,
    isDeveloper,
    isAdmin,
    isAuthenticated,
    syncStatus,
    syncError,
    lastSyncedAt,
    refreshSync,
    exportUserBackup,
    importUserBackup,
    signOut,
  } = useAuth();

  const [snapshot, setSnapshot] = useState(() => collectStatsSnapshot());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [backupMsg, setBackupMsg] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const reload = () => setSnapshot(collectStatsSnapshot());
    reload();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('ranglish_history_changed', reload);
    window.addEventListener('ranglish_practice_changed', reload);
    window.addEventListener(VOCAB_META_EVENT, reload);
    window.addEventListener(CHAT_CHANGED_EVENT, reload);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('ranglish_history_changed', reload);
      window.removeEventListener('ranglish_practice_changed', reload);
      window.removeEventListener(VOCAB_META_EVENT, reload);
      window.removeEventListener(CHAT_CHANGED_EVENT, reload);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !isAuthenticated || typeof document === 'undefined') return null;

  const displayName =
    profile?.display_name || user?.email?.split('@')[0] || 'Pelajar Ranglish';
  const initial = displayName.charAt(0).toUpperCase();
  const recentWords = snapshot.history.slice(0, 5);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refreshSync();
      setSnapshot(collectStatsSnapshot());
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    onClose?.();
  };

  const handleExportBackup = () => {
    try {
      const bundle = exportUserBackup();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = (profile?.display_name || user?.email?.split('@')[0] || 'pelajar')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-');
      a.href = url;
      a.download = `ranglish-jejak-${safeName}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupMsg({ ok: true, text: 'Backup jejak belajar berhasil diunduh (.json).' });
    } catch {
      setBackupMsg({ ok: false, text: 'Gagal mengekspor file backup.' });
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      await importUserBackup(text);
      setSnapshot(collectStatsSnapshot());
      setBackupMsg({ ok: true, text: 'Jejak belajar dari backup berhasil digabungkan ke akunmu!' });
    } catch (err) {
      setBackupMsg({ ok: false, text: err?.message || 'File backup tidak valid.' });
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Profil Akun dan Jejak Belajar"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto theme-bg-card border theme-border rounded-[24px] shadow-2xl animate-page-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-4 border-b theme-border-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#5842f5] to-[#f59e0b] text-white text-base font-black flex items-center justify-center shadow-sm shrink-0">
              {initial}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-extrabold text-base sm:text-lg theme-text-main truncate">
                  {displayName}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    isDeveloper
                      ? 'bg-gradient-to-r from-cyan-500 to-[#5842f5] text-white'
                      : isAdmin
                      ? 'bg-[#5842f5] text-white'
                      : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                  }`}
                >
                  {isDeveloper ? 'Developer' : isAdmin ? 'Admin' : 'Pelajar'}
                </span>
              </div>
              <p className="text-xs theme-text-muted truncate">{user?.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela profil"
            className="p-2 rounded-xl theme-bg-subtle border theme-border theme-text-muted hover:theme-text-main transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Cloud / Device Sync Banner */}
          {authMode === 'local' ? (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold theme-text-main">
                    Tersimpan Terpisah per Akun
                  </p>
                  <p className="text-[11px] theme-text-muted">
                    Semua kosakata, favorit, latihan & chat aman tersimpan untuk akun ini.
                  </p>
                </div>
              </div>
            </div>
          ) : syncStatus === 'syncing' || isRefreshing ? (
            <div className="p-3.5 rounded-2xl bg-[#5842f5]/10 border border-[#5842f5]/30 flex items-center gap-2.5">
              <Loader2 className="w-4 h-4 text-[#5842f5] animate-spin shrink-0" />
              <p className="text-xs font-bold theme-text-main">
                Menyinkronkan riwayat belajar dengan cloud...
              </p>
            </div>
          ) : syncStatus === 'error' && isAdmin ? (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-2">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-extrabold theme-text-main">
                    {syncError === 'SCHEMA_MISSING'
                      ? 'Skema Cloud Akun Belum Diaktifkan di Supabase'
                      : 'Sinkronisasi Cloud Tertunda'}
                  </p>
                  <p className="text-[11.5px] theme-text-muted leading-relaxed">
                    {syncError === 'SCHEMA_MISSING'
                      ? 'Tabel user_vocab_history, user_practice_progress, atau user_learning_state belum terpasang di Supabase (404). Jalankan file supabase/schema_auth_roles.sql sekali di Supabase SQL Editor agar progresmu tersimpan lintas perangkat.'
                      : 'Koneksi ke server akun terganggu sementara. Datamu tetap aman tersimpan di browser ini dan bisa disinkron ulang kapan saja.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Coba Sinkron Ulang</span>
              </button>
            </div>
          ) : syncStatus === 'error' ? (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold theme-text-main">
                    Riwayat Tersimpan Aman di Perangkat
                  </p>
                  <p className="text-[11px] theme-text-muted">
                    Akun aktif terisolasi rapi · backup JSON tersedia kapan saja
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                title="Sinkronkan ulang"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl theme-bg-card border theme-border text-[11px] font-bold theme-text-main hover:border-[#5842f5]/40 transition cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Sync</span>
              </button>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold theme-text-main">
                    Riwayat & Progres Tersinkron Aman
                  </p>
                  <p className="text-[11px] theme-text-muted flex items-center gap-1">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>Terakhir sinkron: {formatSyncTime(lastSyncedAt)}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                title="Sinkronkan sekarang"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl theme-bg-card border theme-border text-[11px] font-bold theme-text-main hover:border-[#5842f5]/40 transition cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Sync</span>
              </button>
            </div>
          )}

          {/* Learning Track History Grid */}
          <div>
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider theme-text-faint mb-2.5">
              Jejak Belajar Akun Ini
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold theme-text-muted">
                  <BookOpen className="w-3.5 h-3.5 text-[#5842f5]" />
                  <span>Kosakata</span>
                </div>
                <p className="text-lg font-black theme-text-main leading-tight">
                  {snapshot.totalWords}
                </p>
                <p className="text-[10.5px] theme-text-faint flex items-center gap-1">
                  <Star className="w-3 h-3 text-amber-500" />
                  <span>{snapshot.favoriteCount} favorit</span>
                </p>
              </div>

              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold theme-text-muted">
                  <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Dikuasai (SRS)</span>
                </div>
                <p className="text-lg font-black theme-text-main leading-tight">
                  {snapshot.masteredCount}
                  <span className="text-xs font-bold theme-text-faint">
                    /{snapshot.totalWords}
                  </span>
                </p>
                <p className="text-[10.5px] theme-text-faint">
                  {snapshot.masteryPercent}% mantap
                </p>
              </div>

              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold theme-text-muted">
                  <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Latihan Level</span>
                </div>
                <p className="text-lg font-black theme-text-main leading-tight">
                  {snapshot.clearedLevels}
                  <span className="text-xs font-bold theme-text-faint">
                    /{TOTAL_PRACTICE_LEVELS}
                  </span>
                </p>
                <p className="text-[10.5px] theme-text-faint">stage lulus</p>
              </div>

              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold theme-text-muted">
                  <Mic className="w-3.5 h-3.5 text-rose-500" />
                  <span>Speaking</span>
                </div>
                <p className="text-lg font-black theme-text-main leading-tight">
                  {snapshot.prepDone + snapshot.critDone}
                </p>
                <p className="text-[10.5px] theme-text-faint">
                  {snapshot.prepDone} PREP · {snapshot.critDone}/10 Kritik
                </p>
              </div>

              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold theme-text-muted">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  <span>Streak Aktif</span>
                </div>
                <p className="text-lg font-black theme-text-main leading-tight">
                  {snapshot.streak}{' '}
                  <span className="text-xs font-bold theme-text-faint">hari</span>
                </p>
                <p className="text-[10.5px] theme-text-faint truncate">
                  {snapshot.lastActiveDate || 'Belum aktif hari ini'}
                </p>
              </div>

              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold theme-text-muted">
                  <MessageSquare className="w-3.5 h-3.5 text-cyan-500" />
                  <span>Chat Kak Maya</span>
                </div>
                <p className="text-lg font-black theme-text-main leading-tight">
                  {snapshot.totalChatMessages}
                </p>
                <p className="text-[10.5px] theme-text-faint">pesan tersimpan</p>
              </div>
            </div>
          </div>

          {/* Recent Vocab Preview */}
          <div className="rounded-2xl theme-bg-subtle border theme-border p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold theme-text-main">
                Riwayat Kosakata Terakhir
              </h4>
              <button
                type="button"
                onClick={() => {
                  onNavigateTab?.('riwayat');
                  onClose?.();
                }}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#5842f5] hover:underline cursor-pointer"
              >
                <span>Buka Riwayat</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {recentWords.length === 0 ? (
              <p className="text-xs theme-text-faint py-2">
                Belum ada kosakata tersimpan untuk akun ini. Yuk mulai cari kata di tab Vocab!
              </p>
            ) : (
              <ul className="divide-y theme-border-subtle">
                {recentWords.map((item, idx) => (
                  <li
                    key={`${item.teks_asli || item.word || idx}-${idx}`}
                    className="py-1.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="font-bold theme-text-main truncate">
                      {item.teks_asli || item.word}
                    </span>
                    <span className="theme-text-muted truncate max-w-[55%] text-right">
                      {item.arti}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Backup Export / Import */}
          <div className="rounded-2xl theme-bg-subtle border theme-border p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-extrabold theme-text-main">
                  Cadangan Jejak Belajar (.json)
                </p>
                <p className="text-[11px] theme-text-muted">
                  Pindahkan seluruh riwayat ke HP/laptop lain dengan 1 klik
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl theme-bg-card border theme-border hover:border-[#5842f5]/40 text-[11px] font-bold theme-text-main transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#5842f5]" />
                  <span>Unduh</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl theme-bg-card border theme-border hover:border-[#5842f5]/40 text-[11px] font-bold theme-text-main transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Pulihkan</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </div>
            </div>
            {backupMsg && (
              <p
                className={`text-[11px] font-bold ${
                  backupMsg.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                }`}
              >
                {backupMsg.text}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  onNavigateTab?.('admin');
                  onClose?.();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5842f5]/15 text-[#5842f5] dark:text-[#a5b4fc] text-xs font-extrabold cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{isDeveloper ? 'Dev Console' : 'Dashboard Admin'}</span>
              </button>
            ) : (
              <span className="text-[11px] theme-text-faint">
                Data dipisah aman per akun
              </span>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-extrabold transition cursor-pointer ml-auto"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Akun</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
