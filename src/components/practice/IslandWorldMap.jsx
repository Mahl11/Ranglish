import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Check,
  Flame,
  Lock,
  MapPin,
  Sparkles,
} from 'lucide-react';
import {
  isLevelUnlocked,
  getClearedCount,
  getEffectiveStreak,
} from '../../services/practiceStorage';
import { playSfx } from '../../services/soundEngine';

export default function IslandWorldMap({
  stages,
  levels,
  progress,
  activeStageId,
  onSelectStage,
  onCloseToStudy,
}) {
  const [lockedHint, setLockedHint] = useState(null);

  const clearedCount = getClearedCount(progress);
  const streakCount = getEffectiveStreak(progress);
  const totalLevels = levels.length;
  const percentDone = Math.round((clearedCount / Math.max(1, totalLevels)) * 100);

  const handleIslandClick = (stage, stageNumber, anyUnlocked) => {
    if (!anyUnlocked) {
      const rangeStart = stage?.levelRange?.[0];
      const prevRangeEnd = rangeStart ? Math.max(1, rangeStart - 1) : (stageNumber - 1) * 5;
      setLockedHint(
        `Selesaikan Level ${prevRangeEnd} di Stage ${stageNumber - 1} dulu (min. 3 benar) untuk membuka Pulau Stage ${stageNumber}: ${stage.title}!`
      );
      return;
    }
    setLockedHint(null);
    playSfx('click');
    onSelectStage(stage.id);
  };

  return (
    <div className="practice-island-sky rounded-3xl p-4 sm:p-6 theme-card-shadow relative overflow-hidden space-y-5 animate-fade-in">
      {/* Header World Map */}
      <div className="flex flex-wrap items-center justify-between gap-3 relative z-10">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              playSfx('click');
              onCloseToStudy();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold theme-bg-card theme-text-main border theme-border hover:border-[#5842f5] shadow-2xs btn-tactile cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#5842f5]" />
            <span>Kembali ke Mode Belajar</span>
          </button>

          <div className="min-w-0 hidden sm:block">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#5842f5]">
              <Sparkles className="w-3 h-3" />
              <span>Peta Petualangan 10 Pulau</span>
            </span>
            <p className="text-xs theme-text-muted font-medium truncate">
              Pilih pulau yang sudah terbuka untuk mulai menaklukkan 5 level di dalamnya.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
            title="Daily Streak Latihan"
          >
            <Flame
              className={`w-3.5 h-3.5 text-amber-500 fill-amber-500 ${
                streakCount > 0 ? 'animate-flame-flicker' : ''
              }`}
            />
            <span>{streakCount} hari</span>
          </span>

          <span className="px-3 py-1 rounded-full text-[11px] font-extrabold theme-bg-card theme-text-main border theme-border shadow-2xs">
            {clearedCount}/{totalLevels} selesai ({percentDone}%)
          </span>
        </div>
      </div>

      {/* Overall Sky Progress Bar */}
      <div className="w-full h-2.5 rounded-full theme-bg-card/85 border theme-border-subtle overflow-hidden relative z-10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#5842f5] via-violet-500 to-[#f59e0b] transition-all duration-500"
          style={{ width: `${percentDone}%` }}
        />
      </div>

      {/* Locked Hint Toast */}
      {lockedHint && (
        <div className="sticky top-2 z-20 px-4 py-2.5 rounded-2xl practice-error-box shadow-md text-xs font-semibold flex items-center justify-between gap-2 animate-fade-in">
          <span>{lockedHint}</span>
          <button
            type="button"
            onClick={() => setLockedHint(null)}
            className="text-[11px] font-extrabold underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 10 Floating Islands World Grid (2 rows x 5 cols on desktop) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5 relative z-10 pt-1">
        {stages.map((stage, idx) => {
          const stageNumber = idx + 1;
          const stageLevels = levels.filter((lvl) => lvl.stageId === stage.id);
          const clearedInStage = stageLevels.filter(
            (lvl) => progress?.levels?.[String(lvl.id)]?.passed
          ).length;
          const anyUnlocked = stageLevels.some((lvl) => isLevelUnlocked(lvl.id, progress));
          const isCompleted = stageLevels.length > 0 && clearedInStage === stageLevels.length;
          const isActive = stage.id === activeStageId;

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => handleIslandClick(stage, stageNumber, anyUnlocked)}
              className={`group relative flex flex-col items-center text-center rounded-3xl p-2.5 pt-3 transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#5842f5]/12 ring-2 ring-[#5842f5]/50 shadow-lg'
                  : anyUnlocked
                  ? 'hover:bg-white/35 dark:hover:bg-white/5 hover:-translate-y-1'
                  : 'opacity-85 hover:opacity-100'
              }`}
            >
              {/* Status Pin / Completion Badge */}
              <div className="h-5 flex items-center justify-center mb-0.5">
                {isActive ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold bg-[#5842f5] text-white shadow-sm animate-bounce">
                    <MapPin className="w-2.5 h-2.5" />
                    <span>Aktif</span>
                  </span>
                ) : isCompleted ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold bg-emerald-500 text-white shadow-sm">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                    <span>Tuntas</span>
                  </span>
                ) : null}
              </div>

              {/* Floating Island Artwork */}
              <div
                style={{ animationDelay: `${(idx % 5) * 0.45}s` }}
                className={`relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center ${
                  anyUnlocked ? 'animate-island-float' : ''
                }`}
              >
                <img
                  src={`/islands/${stage.id}.webp`}
                  alt={`Pulau Stage ${stageNumber}: ${stage.title}`}
                  loading="lazy"
                  className={`w-full h-full object-contain select-none transition-transform duration-300 ${
                    anyUnlocked
                      ? 'drop-shadow-[0_10px_18px_rgba(88,66,245,0.28)] group-hover:scale-105'
                      : 'grayscale-[0.35] opacity-75 drop-shadow-[0_6px_12px_rgba(15,23,42,0.18)]'
                  }`}
                />
              </div>

              {/* Overlapping Reference-Style Stage Badge + Title Pill */}
              <div className="-mt-3 relative z-10 w-full flex flex-col items-center">
                <span
                  className={`px-3 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide text-white shadow-xs ${
                    isCompleted
                      ? 'bg-emerald-500'
                      : anyUnlocked
                      ? 'bg-gradient-to-r from-[#5842f5] to-violet-500'
                      : 'bg-slate-400/90 dark:bg-slate-600'
                  }`}
                >
                  Stage {stageNumber}
                </span>

                <div
                  className={`-mt-1.5 pt-2.5 pb-1.5 px-2.5 w-full rounded-2xl border shadow-xs flex items-center justify-between gap-1.5 transition-colors ${
                    isActive
                      ? 'theme-bg-card border-[#5842f5]/50'
                      : 'theme-bg-card/95 theme-border group-hover:border-[#5842f5]/45'
                  }`}
                >
                  <span className="text-[11.5px] font-extrabold theme-text-main truncate text-left">
                    {stage.title}
                  </span>

                  {anyUnlocked ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#5842f5]/12 text-[#5842f5] shrink-0">
                      <span>
                        {clearedInStage}/{stageLevels.length}
                      </span>
                      <ChevronRight className="w-3 h-3" />
                    </span>
                  ) : (
                    <span
                      className="w-5 h-5 rounded-full theme-bg-subtle theme-text-faint flex items-center justify-center shrink-0"
                      title="Terkunci"
                    >
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
