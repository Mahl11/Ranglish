import React, { useState, useEffect } from 'react';
import { Lock, Check, Star, Flame, Play, Sparkles, ChevronDown } from 'lucide-react';
import { isLevelUnlocked, getClearedCount, getEffectiveStreak } from '../../services/practiceStorage';

export default function LearningLadder({
  stages,
  levels,
  progress,
  selectedLevelId,
  onSelectLevel,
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
    <div className="practice-map-surface rounded-3xl p-4 sm:p-5 relative overflow-hidden transition-colors">
      {/* Top Stage & Progress Summary Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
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
      <div className="w-full h-2 rounded-full theme-bg-card border theme-border-subtle overflow-hidden mb-3">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#5842f5] to-[#f59e0b] transition-all duration-500"
          style={{ width: `${Math.round((clearedCount / totalLevels) * 100)}%` }}
        />
      </div>

      {/* Stage Count + Expand/Collapse All Bar */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className="text-[11px] font-extrabold theme-text-muted">
          {stages.length} Stage · {totalLevels} Level
        </span>
        <button
          type="button"
          onClick={handleToggleAllStages}
          className="text-[11px] font-extrabold text-[#5842f5] hover:underline cursor-pointer"
        >
          {allExpanded ? 'Ringkas Stage' : 'Buka Semua Stage'}
        </button>
      </div>

      {/* Locked Hint Toast */}
      {lockedHint && (
        <div className="mb-4 px-3.5 py-2.5 rounded-2xl practice-error-box text-xs font-semibold flex items-center justify-between gap-2 animate-fade-in">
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

      {/* Stage Sections & Winding Level Nodes */}
      <div className="space-y-3.5">
        {stages.map((stage) => {
          const stageLevels = levels.filter((lvl) => lvl.stageId === stage.id);
          const clearedInStage = stageLevels.filter(
            (lvl) => progress?.levels?.[String(lvl.id)]?.passed
          ).length;
          const anyUnlocked = stageLevels.some((lvl) => isLevelUnlocked(lvl.id, progress));
          const isOpen = Boolean(expandedStages[stage.id]);

          return (
            <div key={stage.id} className="space-y-2">
              {/* Clickable Collapsible Stage Header */}
              <button
                type="button"
                onClick={() => toggleStage(stage.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border transition cursor-pointer ${
                  isOpen
                    ? 'theme-bg-card border-[#5842f5]/35 shadow-2xs'
                    : 'theme-bg-card/75 theme-border hover:border-[#5842f5]/35'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wider uppercase truncate ${
                      anyUnlocked
                        ? 'bg-[#5842f5]/12 text-[#5842f5]'
                        : 'theme-bg-subtle theme-text-faint'
                    }`}
                  >
                    {stage.badge}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {anyUnlocked ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold theme-bg-subtle theme-text-muted border theme-border">
                      {clearedInStage}/{stageLevels.length}
                    </span>
                  ) : (
                    <Lock className="w-3.5 h-3.5 theme-text-faint" />
                  )}
                  <ChevronDown
                    className={`w-4 h-4 theme-text-muted transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#5842f5]' : ''
                    }`}
                  />
                </div>
              </button>

              {/* Winding Vertical Path */}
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
            </div>
          );
        })}
      </div>
    </div>
  );
}
