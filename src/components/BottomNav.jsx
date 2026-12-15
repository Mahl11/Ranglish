import React from 'react';
import { BookOpen, Clock, GraduationCap, MessageSquare, Mic } from 'lucide-react';
import { playSfx } from '../services/soundEngine';

export default function BottomNav({ activeTab, setActiveTab, historyCount = 0 }) {
  const handleSelectTab = (tabId) => {
    if (tabId !== activeTab) {
      playSfx('click');
    }
    setActiveTab(tabId);
  };
  const navItems = [
    {
      id: 'vocab',
      label: 'Vocab',
      icon: BookOpen,
      badge: null,
    },
    {
      id: 'latihan',
      label: 'Latihan',
      icon: GraduationCap,
      badge: null,
    },
    {
      id: 'speaking',
      label: 'Speaking',
      icon: Mic,
      isHighlight: true,
      badge: null,
    },
    {
      id: 'chat',
      label: 'Kak Maya',
      icon: MessageSquare,
      badge: null,
    },
    {
      id: 'riwayat',
      label: 'Riwayat',
      icon: Clock,
      badge: historyCount > 0 ? historyCount : null,
    },
  ];

  return (
    <div
      style={{ paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))' }}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-50 theme-bg-sidebar border-t theme-border px-2 pt-1.5 shadow-lg transition-colors"
    >
      <nav className="max-w-md mx-auto flex items-center justify-around gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const displayBadge =
            typeof item.badge === 'number' && item.badge > 99 ? '99+' : item.badge;

          if (item.isHighlight) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className="relative flex-1 min-w-0 flex flex-col items-center justify-end pb-1 pt-0.5 group"
                aria-label={item.label}
              >
                <span
                  className={`-mt-5 relative w-11 h-11 rounded-full bg-gradient-to-tr from-[#5842f5] to-[#f59e0b] text-white flex items-center justify-center shadow-lg transition-transform duration-200 active:scale-90 ${
                    isActive
                      ? 'scale-110 ring-4 ring-[#5842f5]/30'
                      : 'group-hover:scale-105 ring-4 ring-[var(--bg-sidebar)]'
                  }`}
                >
                  {isActive && (
                    <span className="absolute inset-0 rounded-full bg-[#5842f5]/35 animate-node-beacon" aria-hidden="true" />
                  )}
                  <Icon className="w-5 h-5 relative z-10" />
                </span>
                <span
                  className={`text-[10.5px] mt-1 font-sans truncate max-w-full ${
                    isActive ? 'text-[#5842f5] dark:text-[#a5b4fc] font-extrabold' : 'theme-text-muted font-bold'
                  }`}
                >
                  {item.label}
                </span>
                {isActive && (
                  <span className="absolute -bottom-0.5 w-5 h-1 bg-[#5842f5] rounded-full shadow-sm" />
                )}
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 px-1.5 rounded-2xl transition-all duration-200 active:scale-90 ${
                isActive
                  ? 'text-[#5842f5] dark:text-[#a5b4fc] font-extrabold bg-[#5842f5]/10'
                  : 'theme-text-muted hover:theme-text-main font-semibold'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 transition-transform ${
                    isActive ? 'scale-110 text-[#5842f5] dark:text-[#a5b4fc]' : ''
                  }`}
                />
                {displayBadge && (
                  <span className="absolute -top-1.5 -right-3 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-amber-500 text-white leading-tight">
                    {displayBadge}
                  </span>
                )}
              </div>
              <span className="text-[10.5px] mt-1 font-sans truncate max-w-full">
                {item.label}
              </span>
              {isActive && (
                <span className="absolute -bottom-0.5 w-4 h-1 bg-[#5842f5] rounded-full shadow-sm" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
