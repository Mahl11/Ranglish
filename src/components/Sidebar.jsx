import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Clock, 
  MessageSquare, 
  GraduationCap,
  Mic,
  Flame,
  Sun, 
  Moon, 
  Coffee,
  Settings,
  ShieldCheck,
  LogIn,
  LogOut,
  Cloud,
} from 'lucide-react';
import { getAppTheme, setAppTheme } from '../services/storage';
import { TOTAL_PRACTICE_LEVELS } from '../services/practiceStorage';
import { useAuth } from '../context/AuthContext';
import {
  POINTER_EFFECTS_EVENT,
  POINTER_EFFECT_ITEMS,
  getPointerEffectsSettings,
  getPrefersReducedMotion,
} from './PointerEffects/settings';

const THEME_LABELS = {
  standar: 'Standar',
  malam: 'Malam',
  kalem: 'Kalem',
};

function getActiveEffectCount(pointerSettings) {
  if (getPrefersReducedMotion() || !pointerSettings?.enabled) return 0;
  return POINTER_EFFECT_ITEMS.filter((item) => pointerSettings[item.id]).length;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  historyCount,
  streakCount = 0,
  practiceClearedCount = 0,
  prepDoneCount = 0,
  onOpenSettings,
  onOpenAuth,
}) {
  const { user, profile, isAdmin, isAuthenticated, syncStatus, signOut } = useAuth();
  const [currentTheme, setCurrentTheme] = useState('standar');
  const [activeEffectCount, setActiveEffectCount] = useState(0);

  useEffect(() => {
    setCurrentTheme(getAppTheme());
    setActiveEffectCount(getActiveEffectCount(getPointerEffectsSettings()));

    const handleThemeChange = (e) => {
      if (e.detail) {
        setCurrentTheme(e.detail);
      }
    };
    const handlePointerEffectsChange = (e) => {
      setActiveEffectCount(getActiveEffectCount(e.detail || getPointerEffectsSettings()));
    };

    window.addEventListener('ranglish_theme_changed', handleThemeChange);
    window.addEventListener(POINTER_EFFECTS_EVENT, handlePointerEffectsChange);
    return () => {
      window.removeEventListener('ranglish_theme_changed', handleThemeChange);
      window.removeEventListener(POINTER_EFFECTS_EVENT, handlePointerEffectsChange);
    };
  }, []);

  const handleSelectTheme = (theme) => {
    setCurrentTheme(theme);
    setAppTheme(theme);
  };

  const navItems = [
    {
      id: 'vocab',
      label: 'Vocab',
      icon: BookOpen,
      count: null,
      disabled: false,
      badge: null
    },
    {
      id: 'latihan',
      label: 'Latihan',
      icon: GraduationCap,
      count: null,
      disabled: false,
      badge: practiceClearedCount > 0 ? `${practiceClearedCount}/${TOTAL_PRACTICE_LEVELS}` : 'Baru'
    },
    {
      id: 'speaking',
      label: 'Speaking',
      icon: Mic,
      count: null,
      disabled: false,
      badge: prepDoneCount > 0 ? `${prepDoneCount}/12` : 'PREP'
    },
    {
      id: 'chat',
      label: 'Kak Maya',
      icon: MessageSquare,
      count: null,
      disabled: false,
      badge: '95% EN'
    },
    {
      id: 'riwayat',
      label: 'Riwayat',
      icon: Clock,
      count: historyCount > 0 ? historyCount : null,
      disabled: false,
      badge: null
    },
    ...(isAdmin
      ? [
          {
            id: 'admin',
            label: 'Admin',
            icon: ShieldCheck,
            count: null,
            disabled: false,
            badge: 'Panel',
          },
        ]
      : []),
  ];

  // Sliding indicator offset: 0 for standar, 100% for malam, 200% for kalem
  const indicatorIndex = currentTheme === 'malam' ? 1 : currentTheme === 'kalem' ? 2 : 0;

  return (
    <aside className="hidden lg:flex flex-col w-[240px] h-screen sticky top-0 theme-bg-sidebar border-r theme-border p-5 shrink-0 select-none z-30 transition-colors">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-1 pb-5 mb-2 border-b theme-border-subtle">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#5842f5] to-[#f59e0b] flex items-center justify-center font-extrabold text-lg text-white shrink-0 shadow-md shadow-indigo-500/20 hover:rotate-6 transition-transform duration-200">
          R
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-base theme-text-main tracking-tight">Ranglish</span>
            <span className="text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-full bg-[#5842f5]/15 text-[#5842f5] border border-[#5842f5]/30">
              MVP
            </span>
          </div>
          <p className="text-[11px] theme-text-muted mt-0.5 font-medium">
            Anak Rantau Edition
          </p>
        </div>
      </div>

      {/* Navigation Menu */}
      <div className="flex items-center justify-between px-2.5 mb-2">
        <span className="text-[10.5px] font-bold tracking-wider theme-text-faint uppercase">
          Menu Utama
        </span>
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-extrabold bg-amber-500/15 text-amber-600 border border-amber-500/30"
          title="Daily Streak Latihan"
        >
          <Flame className={`w-3 h-3 text-amber-500 fill-amber-500 ${streakCount > 0 ? 'animate-flame-flicker' : ''}`} />
          <span>{streakCount} hari</span>
        </span>
      </div>
      
      <nav className="flex flex-col gap-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-[13.5px] transition-all relative text-left group ${
                isActive
                  ? 'bg-[#5842f5] text-white shadow-sm'
                  : 'theme-text-muted hover:theme-text-main hover:bg-[var(--border-subtle)]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                isActive ? 'text-white' : 'theme-text-muted group-hover:theme-text-main'
              }`} />

              <span className="flex-1">{item.label}</span>

              {/* History Count Badge */}
              {item.count !== null && (
                <span className={`text-[10.5px] font-extrabold min-w-[20px] h-[20px] px-1.5 rounded-full flex items-center justify-center transition-colors ${
                  isActive
                    ? 'bg-white text-[#5842f5]'
                    : 'bg-amber-500 text-white'
                }`}>
                  {item.count}
                </span>
              )}

              {/* Soon / New Tag */}
              {item.badge && (
                <span className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-md border ${
                  isActive
                    ? 'bg-white/20 border-white/30 text-white'
                    : item.badge === 'Baru'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'theme-bg-subtle theme-border theme-text-faint'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer / Account, Settings & Theme Quick Toggle */}
      <div className="mt-auto pt-4 border-t theme-border-subtle space-y-2.5">
        {/* Account / Guest Status */}
        {isAuthenticated ? (
          <div className="px-3 py-2 rounded-2xl theme-bg-subtle border theme-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#5842f5] to-[#f59e0b] text-white text-xs font-black flex items-center justify-center shrink-0">
                {(profile?.display_name || user?.email || 'P').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[11.5px] font-extrabold theme-text-main truncate max-w-[82px]">
                    {profile?.display_name || user?.email?.split('@')[0] || 'Pelajar'}
                  </p>
                  <span
                    className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold shrink-0 ${
                      isAdmin
                        ? 'bg-[#5842f5] text-white'
                        : 'bg-emerald-500/15 text-emerald-600'
                    }`}
                  >
                    {isAdmin ? 'Admin' : 'Pelajar'}
                  </span>
                </div>
                <p className="text-[10px] theme-text-muted flex items-center gap-1">
                  <Cloud className="w-2.5 h-2.5 text-[#5842f5]" />
                  <span>
                    {syncStatus === 'syncing'
                      ? 'Sinkron...'
                      : syncStatus === 'error'
                      ? 'Offline'
                      : 'Tersinkron'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={signOut}
              title="Keluar dari akun"
              aria-label="Keluar dari akun"
              className="p-1.5 rounded-xl theme-bg-card border theme-border theme-text-muted hover:text-rose-500 hover:border-rose-500/30 transition cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onOpenAuth?.()}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl theme-bg-subtle hover:theme-bg-card border theme-border hover:border-[#5842f5]/40 transition text-xs font-bold theme-text-main cursor-pointer group"
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <LogIn className="w-4 h-4 text-[#5842f5] shrink-0" />
              <span>Masuk</span>
            </span>
            <span className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold bg-amber-500/15 text-amber-600 border border-amber-500/25 whitespace-nowrap shrink-0">
              Mode Tamu
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenSettings?.()}
          className="w-full flex items-center justify-between px-3 py-2 rounded-2xl theme-bg-subtle hover:theme-bg-card border theme-border hover:border-[#5842f5]/40 transition text-xs font-bold theme-text-main cursor-pointer group"
        >
          <span className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#5842f5] group-hover:rotate-45 transition-transform duration-300" />
            <span>Pengaturan</span>
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#5842f5]/12 text-[#5842f5] border border-[#5842f5]/25">
            {activeEffectCount > 0
              ? `${THEME_LABELS[currentTheme] || 'Standar'} · ${activeEffectCount}✨`
              : THEME_LABELS[currentTheme] || 'Standar'}
          </span>
        </button>

        {/* Quick Theme Toggle with Smooth Sliding Indicator */}
        <div className="relative flex items-center p-1 rounded-full border theme-border theme-bg-subtle">
          {/* Sliding Pill Indicator */}
          <div 
            className="absolute top-1 bottom-1 rounded-full theme-bg-card theme-card-shadow transition-transform duration-300 ease-out border theme-border"
            style={{ 
              left: '4px',
              width: 'calc((100% - 8px) / 3)',
              transform: `translateX(${indicatorIndex * 100}%)` 
            }}
          />

          {/* Mode Standar Button */}
          <button
            type="button"
            onClick={() => handleSelectTheme('standar')}
            aria-label="Mode standar"
            title="Mode Standar (Terang)"
            className={`relative z-10 flex-1 min-h-[32px] flex items-center justify-center rounded-full transition-colors ${
              currentTheme === 'standar' ? 'text-[#5842f5]' : 'theme-text-faint hover:theme-text-main'
            }`}
          >
            <Sun className="w-4 h-4" />
          </button>

          {/* Mode Malam Button */}
          <button
            type="button"
            onClick={() => handleSelectTheme('malam')}
            aria-label="Mode malam"
            title="Mode Malam (Dark)"
            className={`relative z-10 flex-1 min-h-[32px] flex items-center justify-center rounded-full transition-colors ${
              currentTheme === 'malam' ? 'text-[#7c6cf0]' : 'theme-text-faint hover:theme-text-main'
            }`}
          >
            <Moon className="w-4 h-4" />
          </button>

          {/* Mode Kalem Button */}
          <button
            type="button"
            onClick={() => handleSelectTheme('kalem')}
            aria-label="Mode kalem"
            title="Mode Kalem (Sepia / Reading)"
            className={`relative z-10 flex-1 min-h-[32px] flex items-center justify-center rounded-full transition-colors ${
              currentTheme === 'kalem' ? 'text-[#5842f5]' : 'theme-text-faint hover:theme-text-main'
            }`}
          >
            <Coffee className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
