import React, { useState, useEffect, useRef } from 'react';
import { Sun, Moon, Coffee, Flame, Settings, LogIn, LogOut, ShieldCheck, Music, User, Code2 } from 'lucide-react';
import { getAppTheme, setAppTheme } from '../services/storage';
import { useAuth } from '../context/AuthContext';
import {
  AUDIO_SETTINGS_EVENT,
  getAudioRuntimeState,
  toggleBgm,
} from '../services/soundEngine';

export default function Header({ streakCount = 0, onOpenSettings, onOpenAuth, onOpenProfile, onSelectTab }) {
  const { user, profile, authMode, isDeveloper, isAdmin, isAuthenticated, syncStatus, syncError, signOut } = useAuth();
  const [currentTheme, setCurrentTheme] = useState('standar');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isBgmPlaying, setIsBgmPlaying] = useState(() => getAudioRuntimeState().isBgmPlaying);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    if (!showProfileMenu) return undefined;
    const handleOutside = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setShowProfileMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showProfileMenu]);

  useEffect(() => {
    setCurrentTheme(getAppTheme());
    setIsBgmPlaying(getAudioRuntimeState().isBgmPlaying);

    const handleThemeChange = (e) => {
      if (e.detail) {
        setCurrentTheme(e.detail);
      }
    };
    const handleAudioChange = () => {
      setIsBgmPlaying(getAudioRuntimeState().isBgmPlaying);
    };

    window.addEventListener('ranglish_theme_changed', handleThemeChange);
    window.addEventListener(AUDIO_SETTINGS_EVENT, handleAudioChange);
    return () => {
      window.removeEventListener('ranglish_theme_changed', handleThemeChange);
      window.removeEventListener(AUDIO_SETTINGS_EVENT, handleAudioChange);
    };
  }, []);

  const cycleTheme = () => {
    const next = currentTheme === 'standar' ? 'malam' : currentTheme === 'malam' ? 'kalem' : 'standar';
    setCurrentTheme(next);
    setAppTheme(next);
  };

  const initial = (profile?.display_name || user?.email || 'P').charAt(0).toUpperCase();

  return (
    <header className="lg:hidden sticky top-0 z-40 w-full theme-bg-sidebar px-4 py-3 border-b theme-border shadow-sm transition-colors">
      <div className="max-w-md mx-auto flex items-center justify-between relative">
        {/* Brand Logo & Tagline */}
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#5842f5] to-[#f59e0b] flex items-center justify-center font-extrabold text-white text-base shadow-sm shrink-0">
            R
          </div>

          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <h1 className="font-extrabold text-lg tracking-tight theme-text-main font-sans truncate">
                Ranglish
              </h1>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold bg-[#5842f5]/15 text-[#5842f5] dark:text-[#a5b4fc] border border-[#5842f5]/30 shrink-0">
                MVP
              </span>
            </div>
            <p className="text-[11px] theme-text-muted font-medium truncate">
              Anak Rantau Edition
            </p>
          </div>
        </div>

        {/* Action Controls: Daily Streak, Theme Toggle, Settings & Account */}
        <div className="flex items-center space-x-1.5 shrink-0">
          <div
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 text-xs font-extrabold"
            title="Daily Streak Latihan"
          >
            <Flame className={`w-3.5 h-3.5 text-amber-500 fill-amber-500 ${streakCount > 0 ? 'animate-flame-flicker' : ''}`} />
            <span>{streakCount}</span>
          </div>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Ganti mode tampilan"
            title={`Mode saat ini: ${currentTheme}. Klik untuk ganti.`}
            className="p-2 rounded-xl theme-bg-subtle hover:theme-bg-card theme-text-main border theme-border transition active:scale-90 flex items-center justify-center"
          >
            {currentTheme === 'standar' && <Sun className="w-4 h-4 text-[#5842f5]" />}
            {currentTheme === 'malam' && <Moon className="w-4 h-4 text-[#7c6cf0]" />}
            {currentTheme === 'kalem' && <Coffee className="w-4 h-4 text-[#5842f5]" />}
          </button>

          <button
            type="button"
            onClick={() => toggleBgm()}
            aria-pressed={isBgmPlaying}
            aria-label={isBgmPlaying ? 'Jeda musik belajar' : 'Putar musik belajar'}
            title={isBgmPlaying ? 'Musik belajar aktif (klik untuk jeda)' : 'Putar musik belajar'}
            className={`p-2 rounded-xl border transition active:scale-90 flex items-center justify-center ${
              isBgmPlaying
                ? 'bg-[#5842f5] text-white border-[#5842f5] shadow-xs'
                : 'theme-bg-subtle hover:theme-bg-card theme-text-main theme-border'
            }`}
          >
            <Music className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowProfileMenu(false);
              onOpenSettings?.();
            }}
            aria-label="Buka pengaturan"
            title="Pengaturan tampilan & efek pointer"
            className="p-2 rounded-xl theme-bg-subtle hover:theme-bg-card theme-text-main border theme-border transition active:scale-90 flex items-center justify-center"
          >
            <Settings className="w-4 h-4 text-[#5842f5]" />
          </button>

          {isAuthenticated ? (
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setShowProfileMenu((v) => !v)}
                aria-expanded={showProfileMenu}
                aria-haspopup="menu"
                aria-label="Menu akun"
                title={`${profile?.display_name || user?.email} (${isDeveloper ? 'Developer' : isAdmin ? 'Admin' : 'Pelajar'})`}
                className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#5842f5] to-[#f59e0b] text-white font-black text-xs flex items-center justify-center shadow-xs cursor-pointer"
              >
                {initial}
              </button>

              {showProfileMenu && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-56 rounded-2xl theme-bg-card border theme-border shadow-xl p-3 space-y-2 z-50"
                >
                  <div className="pb-2 border-b theme-border-subtle">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-extrabold theme-text-main truncate">
                        {profile?.display_name || 'Pelajar'}
                      </p>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold ${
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
                    <p className="text-[10.5px] theme-text-muted truncate">{user?.email}</p>
                    <p className="text-[10px] theme-text-faint mt-0.5">
                      Penyimpanan:{' '}
                      <span
                        className={
                          syncStatus === 'error' && isAdmin && syncError === 'SCHEMA_MISSING'
                            ? 'text-amber-500 font-bold'
                            : 'text-emerald-500 font-bold'
                        }
                      >
                        {authMode === 'local'
                          ? 'Akun Perangkat'
                          : syncStatus === 'syncing'
                          ? 'Sinkron...'
                          : syncStatus === 'error'
                          ? isAdmin && syncError === 'SCHEMA_MISSING'
                            ? 'Setup DB'
                            : 'Tersimpan'
                          : 'Tersinkron'}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenProfile?.();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl theme-bg-subtle hover:border-[#5842f5]/40 theme-text-main text-xs font-bold cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-[#5842f5]" />
                    <span>Profil & Jejak Belajar</span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onSelectTab?.('admin');
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[#5842f5]/15 text-[#5842f5] dark:text-[#a5b4fc] text-xs font-extrabold cursor-pointer"
                    >
                      {isDeveloper ? <Code2 className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                      <span>{isDeveloper ? 'Buka Dev Console' : 'Buka Dashboard Admin'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowProfileMenu(false);
                      signOut();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl theme-bg-subtle text-rose-600 dark:text-rose-400 text-xs font-bold cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth?.()}
              aria-label="Masuk atau Daftar"
              title="Masuk untuk sinkronisasi cloud"
              className="p-2 rounded-xl bg-[#5842f5]/15 text-[#5842f5] dark:text-[#a5b4fc] border border-[#5842f5]/30 transition active:scale-90 flex items-center justify-center cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
