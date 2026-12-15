import React, { useState, useEffect } from 'react';
import {
  Lock,
  Check,
  Star,
  Flame,
  Play,
  Sparkles,
  ChevronDown,
  MapPin,
  Map as MapIcon,
} from 'lucide-react';
import { isLevelUnlocked, getClearedCount, getEffectiveStreak } from '../../services/practiceStorage';
import { playSfx } from '../../services/soundEngine';

export default function LearningLadder({
  stages,
  levels,
  progress,
  selectedLevelId,
  onSelectLevel,
  onOpenWorldMap,
}) {
  const [lockedHint, setLockedHint] = useState(null);

  const clearedCount = getClearedCount(progress);
  const streakCount = getEffectiveStreak(progress);
  const totalLevels = levels.length;

  // Determine current active stage (first stage with an unfinished unlocked level, or last stage)
  const activeLevel =
    levels.find((lvl) => isLevelUnlocked(lvl.id, progress) && !progress?.levels?.[String(lvl.id)]?.passed) ||
    levels[levels.length - 1];

  const [expandedStages, setExpandedStages] = useState(() => {
    const activeStageIdx = stages.findIndex((s) => s.id === activeLevel?.stageId);
    const initial = {};
    if (activeStageIdx >= 0) {
      initial[stages[activeStageIdx].id] = true;
      if (stages[activeStageIdx + 1]) {
        initial[stages[activeStageIdx + 1].id] = true;
      }
    } else if (stages[0]) {
      initial[stages[0].id] = true;
    }
    return initial;
  });

  useEffect(() => {
    const selected = levels.find((lvl) => lvl.id === selectedLevelId);
    if (selected?.stageId) {
      setExpandedStages((prev) =>
        prev[selected.stageId] ? prev : { ...prev, [selected.stageId]: true }
      );
    }
  }, [selectedLevelId, levels]);

  const toggleStage = (stageId) => {
    setExpandedStages((prev) => ({
      ...prev,
      [stageId]: !prev[stageId],
    }));
  };

  const allExpanded = stages.every((s) => Boolean(expandedStages[s.id]));
  const handleToggleAllStages = () => {
    if (allExpanded) {
      const next = {};
      if (activeLevel?.stageId) next[activeLevel.stageId] = true;
      setExpandedStages(next);
    } else {
      const next = {};
      stages.forEach((s) => {
        next[s.id] = true;
      });
      setExpandedStages(next);
    }
  };

  const handleNodeClick = (level, unlocked) => {
    if (!unlocked) {
      setLockedHint(`Selesaikan Level ${level.id - 1} dulu (min. 3 benar) untuk membuka Level ${level.id}.`);
      return;
    }
    setLockedHint(null);
    onSelectLevel(level.id);
  };

  return (
    <div className="practice-island-sky rounded-3xl p-4 sm:p-5 relative overflow-hidden transition-colors">
      {/* Top Stage & Progress Summary Header */}
      <div className="flex items-start justify-between gap-3 mb-3.5 relative z-10">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider uppercase text-[#5842f5]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{activeLevel?.stageBadge}</span>
          </div>
          <p className="text-xs sm:text-[13px] theme-text-muted font-medium mt-0.5">
            {activeLevel?.stageSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-500/15 text-amber-700 border border-amber-500/30"
            title="Daily Streak Latihan"
          >
            <Flame className={`w-3.5 h-3.5 text-amber-500 fill-amber-500 ${streakCount > 0 ? 'animate-flame-flicker' : ''}`} />
            <span>{streakCount}</span>
          </div>

          <div className="px-2.5 py-1 rounded-full text-[11px] font-extrabold theme-bg-card theme-text-main border theme-border shadow-2xs">
            {clearedCount}/{totalLevels} beres
          </div>
        </div>
      </div>

      {/* Overall Progress Bar */}
      <div className="w-full h-2 rounded-full theme-bg-card/85 border theme-border-subtle overflow-hidden mb-3 relative z-10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#5842f5] to-[#f59e0b] transition-all duration-500"
          style={{ width: `${Math.round((clearedCount / totalLevels) * 100)}%` }}
        />
      </div>

      {/* Stage Count + Expand/Collapse + World Map Quick Action */}
      <div className="flex items-center justify-between gap-2 mb-4 relative z-10 flex-wrap">
        <span className="text-[11px] font-extrabold theme-text-muted">
          {stages.length} Pulau · {totalLevels} Level
        </span>

        <div className="flex items-center gap-2.5">
          {onOpenWorldMap && (
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                onOpenWorldMap();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold bg-[#5842f5]/12 text-[#5842f5] border border-[#5842f5]/30 hover:bg-[#5842f5] hover:text-white transition cursor-pointer"
            >
              <MapIcon className="w-3 h-3" />
              <span>Peta Lengkap</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleAllStages}
            className="text-[11px] font-extrabold text-[#5842f5] hover:underline cursor-pointer"
          >
            {allExpanded ? 'Ringkas' : 'Buka Semua'}
          </button>
        </div>
      </div>

      {/* Locked Hint Toast */}
      {lockedHint && (
        <div className="mb-4 px-3.5 py-2.5 rounded-2xl practice-error-box text-xs font-semibold flex items-center justify-between gap-2 animate-fade-in relative z-10">
          <span>{lockedHint}</span>
          <button
            type="button"
            onClick={() => setLockedHint(null)}
            className="text-[11px] font-extrabold underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Floating Island Trail & Collapsible Level Nodes */}
      <div className="space-y-2.5 relative z-10">
        {stages.map((stage, stageIdx) => {
          const stageNumber = stageIdx + 1;
          const stageLevels = levels.filter((lvl) => lvl.stageId === stage.id);
          const clearedInStage = stageLevels.filter(
            (lvl) => progress?.levels?.[String(lvl.id)]?.passed
          ).length;
          const anyUnlocked = stageLevels.some((lvl) => isLevelUnlocked(lvl.id, progress));
          const isCompleted = stageLevels.length > 0 && clearedInStage === stageLevels.length;
          const isCurrentStage = activeLevel?.stageId === stage.id;
          const isOpen = Boolean(expandedStages[stage.id]);
          const isLastStage = stageIdx === stages.length - 1;

          return (
            <div key={stage.id} className="space-y-2 relative">
              {/* Clickable Floating Island Stage Card */}
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                  playSfx('click');
                  toggleStage(stage.id);
                }}
                className={`group w-full flex items-center gap-3 p-2.5 rounded-3xl border text-left transition-all cursor-pointer relative ${
                  isOpen
                    ? 'theme-bg-card/95 border-[#5842f5]/45 shadow-md'
                    : isCurrentStage
                    ? 'theme-bg-card/90 border-amber-400/60 shadow-sm hover:border-[#5842f5]'
                    : 'theme-bg-card/80 theme-border hover:border-[#5842f5]/40'
                }`}
              >
                {/* Floating Island Thumbnail */}
                <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                  {isCurrentStage && (
                    <span
                      className="absolute -top-1 left-1/2 -translate-x-1/2 z-20 inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#5842f5] text-white shadow-sm animate-bounce"
                      title="Pulau Aktif"
                    >
                      <MapPin className="w-3 h-3" />
                    </span>
                  )}
                  <img
                    src={`/islands/${stage.id}.webp`}
                    alt={`Pulau Stage ${stageNumber}: ${stage.title}`}
                    loading="lazy"
                    style={{ animationDelay: `${(stageIdx % 5) * 0.4}s` }}
                    className={`w-full h-full object-contain select-none transition-transform duration-300 ${
                      anyUnlocked
                        ? 'animate-island-float drop-shadow-[0_6px_12px_rgba(88,66,245,0.28)] group-hover:scale-105'
                        : 'grayscale-[0.35] opacity-70 drop-shadow-[0_4px_8px_rgba(15,23,42,0.18)]'
                    }`}
                  />
                </div>

                {/* Stage Meta & Progress Pill */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wider uppercase ${
                        isCompleted
                          ? 'bg-emerald-500 text-white'
                          : anyUnlocked
                          ? 'bg-[#5842f5] text-white'
                          : 'theme-bg-subtle theme-text-faint border theme-border'
                      }`}
                    >
                      Stage {stageNumber}
                    </span>

                    {isCompleted && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-600">
                        <Check className="w-3 h-3 stroke-[3]" />
                        Tuntas
                      </span>
                    )}
                  </div>

                  <p className="text-[13.5px] font-extrabold theme-text-main truncate">
                    {stage.title}
                  </p>
                  <p className="text-[11px] theme-text-muted font-medium truncate">
                    {stage.subtitle}
                  </p>
                </div>

                {/* Right Counter / Lock + Expand Arrow */}
                <div className="flex items-center gap-1.5 shrink-0 pr-1">
                  {anyUnlocked ? (
                    <span className="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold bg-[#5842f5]/12 text-[#5842f5] border border-[#5842f5]/25">
                      {clearedInStage}/{stageLevels.length}
                    </span>
                  ) : (
                    <span className="w-6 h-6 rounded-full theme-bg-subtle theme-text-faint flex items-center justify-center border theme-border">
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 theme-text-muted transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#5842f5]' : ''
                    }`}
                  />
                </div>
              </button>

              {/* Winding Vertical Path (when Island expanded) */}
              {isOpen && (
                <div className="relative flex flex-col items-center gap-4 py-2">
                {stageLevels.map((level, idx) => {
                  const unlocked = isLevelUnlocked(level.id, progress);
                  const entry = progress?.levels?.[String(level.id)];
                  const passed = Boolean(entry?.passed);
                  const stars = entry?.stars || 0;
                  const isCurrentTarget = unlocked && !passed;
                  const isSelected = selectedLevelId === level.id;

                  // Gentle zigzag horizontal offset for gamified trail feel
                  const offsetClass =
                    idx % 3 === 1
                      ? 'translate-x-5 sm:translate-x-7'
                      : idx % 3 === 2
                      ? '-translate-x-5 sm:-translate-x-7'
                      : 'translate-x-0';

                  return (
                    <div
                      key={level.id}
                      style={{ '--stagger': idx }}
                      className={`stagger-item relative flex flex-col items-center w-full max-w-[240px] ${offsetClass}`}
                    >
                      {/* Connector line to next node */}
                      {idx < stageLevels.length - 1 && (
                        <div
                          className="absolute top-[64px] w-0.5 h-8 bg-[var(--practice-map-line)] -z-0"
                          aria-hidden="true"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => handleNodeClick(level, unlocked)}
                        className={`group relative z-10 flex items-center gap-3 w-full p-2.5 rounded-2xl border text-left card-interactive ${
                          !unlocked
                            ? 'theme-bg-subtle theme-border opacity-75 cursor-not-allowed'
                            : isSelected
                            ? 'theme-bg-card border-[#5842f5] ring-2 ring-[#5842f5]/30 shadow-md'
                            : isCurrentTarget
                            ? 'theme-bg-card border-amber-400/80 shadow-md hover:border-[#5842f5]'
                            : 'theme-bg-card theme-border hover:border-[#5842f5] shadow-2xs'
                        }`}
                      >
                        {/* Circular Node Icon */}
                        <div className="relative shrink-0">
                          {isCurrentTarget && (
                            <span
                              className="absolute inset-0 rounded-2xl bg-amber-400/40 animate-node-beacon"
                              aria-hidden="true"
                            />
                          )}
                          <div
                            className={`relative w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-lg transition-transform group-hover:scale-105 ${
                              !unlocked
                                ? 'theme-bg-subtle theme-text-faint border theme-border'
                                : passed
                                ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                                : 'bg-gradient-to-tr from-[#5842f5] to-[#f59e0b] text-white shadow-md shadow-indigo-500/25'
                            }`}
                          >
                            {!unlocked ? (
                              <Lock className="w-5 h-5" />
                            ) : (
                              <span
                                className={`text-xl ${isCurrentTarget ? 'animate-float-gentle' : ''}`}
                                role="img"
                                aria-label={level.topic}
                              >
                                {level.emoji}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Node Label & Status */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider theme-text-faint">
                              Level {level.id}
                            </span>
                            {passed && (
                              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-600">
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}
                            {isCurrentTarget && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/20 text-amber-700">
                                <Play className="w-2.5 h-2.5 fill-current" />
                                Aktif
                              </span>
                            )}
                          </div>

                          <p className="text-[13px] font-extrabold theme-text-main truncate">
                            {level.topic}
                          </p>

                          {/* Star Row */}
                          {unlocked ? (
                            <div className="flex items-center gap-0.5 mt-1">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  className={`w-3 h-3 ${
                                    n <= stars
                                      ? 'text-amber-400 fill-amber-400'
                                      : 'theme-text-faint opacity-35'
                                  }`}
                                />
                              ))}
                              {entry?.bestScore !== undefined && (
                                <span className="text-[10px] font-bold theme-text-muted ml-1">
                                  {entry.bestScore}/5
                                </span>
                              )}
                            </div>
                          ) : (
                            <p className="text-[10.5px] theme-text-faint font-semibold mt-0.5">
                              Terkunci
                            </p>
                          )}
                        </div>
                      </button>
                    </div>
                  );
                })}
                </div>
              )}

              {/* Glowing sky dotted trail connector between islands */}
              {!isLastStage && (
                <div className="flex justify-center py-0.5" aria-hidden="true">
                  <div className="h-4 border-l-2 border-dashed border-[#5842f5]/35" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {onOpenWorldMap && (
        <div className="pt-4 mt-2 flex justify-center relative z-10">
          <button
            type="button"
            onClick={() => {
              playSfx('click');
              onOpenWorldMap();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold theme-bg-card theme-text-main border theme-border hover:border-[#5842f5] hover:text-[#5842f5] shadow-2xs btn-tactile cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5 text-[#5842f5]" />
            <span>Lihat Peta 10 Pulau Lengkap</span>
          </button>
        </div>
      )}
    </div>
  );
}
