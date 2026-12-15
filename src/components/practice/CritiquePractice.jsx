import React, { useState, useEffect, useRef } from 'react';
import {
  Dices,
  Volume2,
  Square,
  Check,
  Lightbulb,
  BookOpen,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Sparkles,
  PenLine,
  Mic,
  Send,
  Loader2,
  Copy,
  ArrowRightCircle,
  Wand2,
} from 'lucide-react';
import {
  CRITIQUE_CATEGORIES,
  CRITIQUE_TONES,
  CPCS_GUIDE,
  CRITIQUE_CASES,
} from '../../data/critiqueCases';
import {
  getCritiqueCompletedCount,
  recordCritiquePractice,
} from '../../services/practiceStorage';
import { sendChatMessage } from '../../services/chatService';
import { speakText, stopSpeech } from '../../services/speech';
import { playSfx } from '../../services/soundEngine';
import CritiqueGuideCard from './CritiqueGuideCard';
import SpeakingRecorder from './SpeakingRecorder';
import GrimoireCard3D from '../three/GrimoireCard3D';
import MayaMascotAvatar from '../MayaMascotAvatar';

function pickRandomCaseId(category, currentId, progress) {
  const pool =
    category === 'Semua'
      ? CRITIQUE_CASES
      : CRITIQUE_CASES.filter((c) => c.category === category);

  const safePool = pool.length > 0 ? pool : CRITIQUE_CASES;
  const withoutCurrent = safePool.filter((c) => c.id !== currentId);
  const candidates = withoutCurrent.length > 0 ? withoutCurrent : safePool;

  const unpracticed = candidates.filter(
    (c) => !progress?.prep?.[`crit:${c.id}`]?.completed
  );
  const targetPool = unpracticed.length > 0 ? unpracticed : candidates;
  return targetPool[Math.floor(Math.random() * targetPool.length)].id;
}

export default function CritiquePractice({ progress, onProgressUpdated }) {
  const [subTab, setSubTab] = useState('practice'); // 'practice' | 'guide'
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [selectedId, setSelectedId] = useState(() =>
    pickRandomCaseId('Semua', null, progress)
  );
  const [isRolling, setIsRolling] = useState(false);

  // Custom Topic Mode
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('Film & Serial');
  const [customNote, setCustomNote] = useState('');

  const activeCase =
    CRITIQUE_CASES.find((c) => c.id === selectedId) || CRITIQUE_CASES[0];
  const customSlug = customTitle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'untitled';
  const progressKeyId = isCustomMode ? `custom:${customSlug}` : activeCase.id;
  const savedEntry = progress?.prep?.[`crit:${progressKeyId}`];

  const [tone, setTone] = useState(() => savedEntry?.tone || 'balanced');
  const [answerMode, setAnswerMode] = useState('write'); // 'write' | 'speak'
  const [typedAnswer, setTypedAnswer] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [mayaReview, setMayaReview] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [copiedUpgrade, setCopiedUpgrade] = useState(false);
  const [showModelAnswer, setShowModelAnswer] = useState(false);
  const [playingKey, setPlayingKey] = useState(null);

  const rollIntervalRef = useRef(null);
  const rollTimeoutRef = useRef(null);

  const doneCount = getCritiqueCompletedCount(progress);

  const clearRollTimers = () => {
    if (rollIntervalRef.current) {
      clearInterval(rollIntervalRef.current);
      rollIntervalRef.current = null;
    }
    if (rollTimeoutRef.current) {
      clearTimeout(rollTimeoutRef.current);
      rollTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    stopSpeech();
    setPlayingKey(null);
    const entry = progress?.prep?.[`crit:${progressKeyId}`];
    setTone(entry?.tone || 'balanced');
    setTypedAnswer('');
    setMayaReview(null);
    setReviewError('');
    setShowModelAnswer(false);
  }, [progressKeyId]);

  useEffect(() => {
    return () => {
      clearRollTimers();
      stopSpeech();
    };
  }, []);

  const handleToggleSpeak = (key, text) => {
    if (!text) return;
    if (playingKey === key) {
      stopSpeech();
      setPlayingKey(null);
      return;
    }
    setPlayingKey(key);
    speakText(text, {
      onEnd: () => setPlayingKey(null),
      onError: () => setPlayingKey(null),
    });
  };

  const handleShuffleCase = (targetCategory = selectedCategory) => {
    if (isRolling) return;
    stopSpeech();
    setPlayingKey(null);
    setIsCustomMode(false);
    playSfx('shuffle');

    const pool =
      targetCategory === 'Semua'
        ? CRITIQUE_CASES
        : CRITIQUE_CASES.filter((c) => c.category === targetCategory);
    const safePool = pool.length > 0 ? pool : CRITIQUE_CASES;

    setIsRolling(true);
    clearRollTimers();

    rollIntervalRef.current = setInterval(() => {
      const randomFrame = safePool[Math.floor(Math.random() * safePool.length)];
      setSelectedId(randomFrame.id);
    }, 85);

    rollTimeoutRef.current = setTimeout(() => {
      clearRollTimers();
      const finalId = pickRandomCaseId(targetCategory, selectedId, progress);
      setSelectedId(finalId);
      setIsRolling(false);
    }, 450);
  };

  const handleSelectCategory = (cat) => {
    clearRollTimers();
    setIsRolling(false);
    setIsCustomMode(false);
    setSelectedCategory(cat);
    const pool =
      cat === 'Semua'
        ? CRITIQUE_CASES
        : CRITIQUE_CASES.filter((c) => c.category === cat);
    if (!pool.some((c) => c.id === selectedId)) {
      const nextId = pickRandomCaseId(cat, selectedId, progress);
      setSelectedId(nextId);
    }
  };

  const handleSaveSpeaking = (ratingId) => {
    const updated = recordCritiquePractice(progressKeyId, {
      tone,
      speakingRating: ratingId,
    });
    if (onProgressUpdated) onProgressUpdated(updated);
  };

  const handleAppendSnippet = (snippet) => {
    const clean = String(snippet || '').trim();
    if (!clean) return;
    setTypedAnswer((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return `${clean} `;
      return `${trimmed} ${clean} `;
    });
  };

  const activeToneObj =
    CRITIQUE_TONES.find((t) => t.id === tone) || CRITIQUE_TONES[1];

  const effectiveTitle = isCustomMode
    ? customTitle.trim() || 'Topik Bebas Pilihanmu'
    : activeCase.title;

  const effectiveScenario = isCustomMode
    ? customNote.trim() ||
      `Share a constructive C-P-C-S review about "${effectiveTitle}" (${customCategory}) in English.`
    : activeCase.scenario;

  const effectiveVocab = isCustomMode
    ? CPCS_GUIDE.softeners.slice(0, 4).map((s) => ({
        word: s.phrase.replace(/\s*\.\.\.\s*/g, ' ').trim(),
        meaning: s.meaning,
      }))
    : activeCase.usefulVocab;

  const handleRequestMayaReview = async (e) => {
    e?.preventDefault();
    const cleanText = typedAnswer.trim();
    if (cleanText.length < 10) {
      setReviewError('Tulis minimal 1–2 kalimat kritik dalam bahasa Inggris dulu ya (min. 10 karakter).');
      return;
    }
    if (isCustomMode && !customTitle.trim()) {
      setReviewError('Isi dulu judul film, kebijakan, atau produk yang ingin kamu kritik.');
      return;
    }

    setReviewError('');
    setIsReviewing(true);
    try {
      const critiquePrompt = `[LATIHAN CRITICAL REVIEW · METODE C-P-C-S]
Topik/Kasus: "${effectiveTitle}" — ${effectiveScenario}
Nada Kritik dipilih user: ${activeToneObj.label} (${activeToneObj.sub})
Jawaban ketikan user (English): "${cleanText}"

Tolong evaluasi kritik user di atas dari sisi:
1. Kelengkapan alur C-P-C-S (Context · Praise · Critique · Suggest)
2. Tingkat diplomasi & kesesuaian nada (${activeToneObj.label})
3. Kealamian bahasa Inggrisnya (gaya Kak Maya 95% EN · 5% ID, hangat & ringkas).
Jika ada bagian yang kurang diplomatis, terjemahan kaku, atau salah grammar, wajib isi correction.native_upgrade dengan versi lengkap yang natural & sopan beserta short_tip Bahasa Indonesia.`;

      const res = await sendChatMessage('maya', critiquePrompt, []);
      if (res?.isFallbackError) {
        setReviewError(
          res?.reply || 'Kak Maya lagi sibuk sebentar — klik Minta Review Kak Maya lagi ya!'
        );
        return;
      }

      const replyText =
        res?.reply ||
        'Solid critique ya! Your balance of praise and constructive suggestion already sounds thoughtful and clear.';

      setMayaReview({
        reply: replyText,
        correction: res?.correction || null,
      });

      const updated = recordCritiquePractice(progressKeyId, { tone });
      if (onProgressUpdated) onProgressUpdated(updated);
    } catch (err) {
      setReviewError(
        err?.message || 'Kak Maya lagi sulit dihubungi sebentar. Coba kirim ulang ya!'
      );
    } finally {
      setIsReviewing(false);
    }
  };

  const handleCopyUpgrade = (text) => {
    if (!text) return;
    navigator.clipboard?.writeText?.(text)?.catch?.(() => {});
    setCopiedUpgrade(true);
    setTimeout(() => setCopiedUpgrade(false), 1800);
  };

  const cpcsCueRows = [
    {
      key: 'c1',
      code: 'C',
      label: 'Context',
      accent: 'bg-sky-500 text-white',
      phrase: activeToneObj.starters.context,
      hint: 'Perkenalkan objek/kasusnya',
    },
    {
      key: 'p',
      code: 'P',
      label: 'Praise',
      accent: 'bg-emerald-500 text-white',
      phrase: activeToneObj.starters.praise,
      hint: 'Apresiasi kelebihan dulu',
    },
    {
      key: 'c2',
      code: 'C',
      label: 'Critique',
      accent: 'bg-amber-500 text-white',
      phrase: activeToneObj.starters.critique,
      hint: 'Sampaikan celahnya secara spesifik',
    },
    {
      key: 's',
      code: 'S',
      label: 'Suggest',
      accent: 'bg-[#5842f5] text-white',
      phrase: activeToneObj.starters.suggest,
      hint: 'Tutup dengan solusi konkret',
    },
  ];

  const fullModelText = [
    activeCase.modelAnswer.context,
    activeCase.modelAnswer.praise,
    activeCase.modelAnswer.critique,
    activeCase.modelAnswer.suggest,
  ].join(' ');

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Sub-navigation: Latihan C-P-C-S vs Materi C-P-C-S */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-full theme-bg-card border theme-border shadow-2xs">
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setSubTab('practice');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-[13px] font-extrabold transition cursor-pointer ${
              subTab === 'practice'
                ? 'bg-[#5842f5] text-white shadow-sm'
                : 'theme-text-muted hover:theme-text-main'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Kocok Kasus</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              setSubTab('guide');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-[13px] font-extrabold transition cursor-pointer ${
              subTab === 'guide'
                ? 'bg-[#5842f5] text-white shadow-sm'
                : 'theme-text-muted hover:theme-text-main'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Materi C-P-C-S</span>
          </button>
        </div>

        <span className="px-3 py-1 rounded-full text-[11.5px] font-extrabold theme-bg-card theme-text-main border theme-border">
          {doneCount}/{CRITIQUE_CASES.length} kasus dicoba
        </span>
      </div>

      {subTab === 'guide' ? (
        <CritiqueGuideCard onStartPractice={() => setSubTab('practice')} />
      ) : (
        <div className="space-y-4">
          {/* Deck Control Bar: Categories + Custom Topic + Shuffle */}
          <div className="theme-bg-card border theme-border rounded-3xl p-4 theme-card-shadow space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {CRITIQUE_CATEGORIES.map((cat) => {
                const isCatActive = !isCustomMode && selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleSelectCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold border transition cursor-pointer ${
                      isCatActive
                        ? 'bg-[#5842f5] text-white border-[#5842f5] shadow-2xs'
                        : 'theme-bg-subtle theme-border theme-text-muted hover:theme-text-main'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  playSfx('click');
                  setIsCustomMode((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11.5px] font-extrabold border transition cursor-pointer ${
                  isCustomMode
                    ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-2xs'
                    : 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                }`}
              >
                <Wand2 className="w-3 h-3" />
                <span>Topik Bebas</span>
              </button>
            </div>

            {isCustomMode ? (
              <div className="p-3.5 rounded-2xl theme-bg-subtle border theme-border space-y-2.5 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-2.5">
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="Contoh: Film Interstellar / Kebijakan WFH / Aplikasi Gojek..."
                    className="px-3.5 py-2 rounded-xl theme-bg-card border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-[13px] font-semibold theme-text-main"
                  />
                  <select
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    aria-label="Kategori topik bebas"
                    className="px-3 py-2 rounded-xl theme-bg-card border theme-border focus:border-[#5842f5] focus:outline-none text-xs font-bold theme-text-main cursor-pointer"
                  >
                    {CRITIQUE_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Konteks singkat (opsional): misal 'Visualnya keren, tapi alurnya agak lambat di tengah'"
                  className="w-full px-3.5 py-2 rounded-xl theme-bg-card border theme-border focus:border-[#5842f5] focus:outline-none text-xs font-medium theme-text-main"
                />
              </div>
            ) : (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleShuffleCase()}
                  disabled={isRolling}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-extrabold text-[13px] bg-gradient-to-r from-[#5842f5] to-[#f59e0b] text-white shadow-md hover:opacity-95 disabled:opacity-75 shrink-0 cursor-pointer btn-tactile btn-shimmer"
                >
                  <Dices className={`w-4 h-4 ${isRolling ? 'animate-spin' : ''}`} />
                  <span>{isRolling ? 'Mengocok Kasus...' : 'Kocok Kasus Kritik'}</span>
                </button>
              </div>
            )}
          </div>

          {/* 3D Grimoire Case Card */}
          <GrimoireCard3D
            cardKey={progressKeyId}
            isRolling={isRolling}
            className="theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{isCustomMode ? '✍️' : activeCase.emoji}</span>
                <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-[#5842f5]/15 text-[#5842f5]">
                  {isCustomMode ? customCategory : activeCase.category}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold theme-bg-subtle theme-text-muted border theme-border">
                  {isCustomMode ? 'Custom' : activeCase.level}
                </span>
              </div>

              {savedEntry?.completed ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold practice-success-box">
                  <Check className="w-3 h-3 stroke-[3]" />
                  <span>Sudah dicoba</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-500/15 text-amber-600 border border-amber-500/30">
                  <Sparkles className="w-3 h-3" />
                  <span>Kasus Baru</span>
                </span>
              )}
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-extrabold tracking-wider uppercase theme-text-faint">
                  HOW WOULD YOU CRITIQUE THIS CONSTRUCTIVELY?
                </p>
                <h3 className="text-lg sm:text-xl font-extrabold theme-text-main leading-snug">
                  {effectiveTitle}
                </h3>
                <p className="text-[13.5px] sm:text-[14.5px] font-semibold theme-text-main leading-relaxed">
                  “{effectiveScenario}”
                </p>
                {!isCustomMode && (
                  <p className="text-[12.5px] theme-text-muted font-medium">
                    {activeCase.indoContext}
                  </p>
                )}
              </div>

              {!isCustomMode && (
                <button
                  type="button"
                  onClick={() => handleToggleSpeak('crit-hero', activeCase.scenario)}
                  aria-label="Dengarkan skenario kasus"
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border transition cursor-pointer ${
                    playingKey === 'crit-hero'
                      ? 'bg-[#5842f5] text-white border-[#5842f5]'
                      : 'theme-bg-subtle theme-border text-[#5842f5] hover:border-[#5842f5]'
                  }`}
                >
                  {playingKey === 'crit-hero' ? (
                    <Square className="w-4 h-4 fill-current" />
                  ) : (
                    <Volume2 className="w-5 h-5" />
                  )}
                </button>
              )}
            </div>

            {/* Useful Vocab / Softener Chips */}
            <div className="pt-2 border-t theme-border-subtle space-y-1.5">
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider theme-text-faint">
                {isCustomMode
                  ? 'Frasa Diplomatis Andalan (Klik untuk dengar)'
                  : 'Kosakata Kritik Tajam (Klik untuk dengar)'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {effectiveVocab.map((v) => {
                  const key = `crit-vocab-${progressKeyId}-${v.word}`;
                  const isPlaying = playingKey === key;
                  return (
                    <button
                      key={v.word}
                      type="button"
                      onClick={() => handleToggleSpeak(key, v.word)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[12px] border transition cursor-pointer ${
                        isPlaying
                          ? 'bg-[#5842f5] text-white border-[#5842f5]'
                          : 'theme-bg-subtle theme-border theme-text-main hover:border-[#5842f5]'
                      }`}
                    >
                      <Volume2 className="w-3 h-3 opacity-80" />
                      <span className="font-extrabold">{v.word}</span>
                      <span className="opacity-75">— {v.meaning}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </GrimoireCard3D>

          {/* Step 1: Pilih Nada Kritik & Alur C-P-C-S */}
          <div className="theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h4 className="text-[15px] font-extrabold theme-text-main">
                1. Pilih Nada Kritik &amp; Ikuti Alur C-P-C-S
              </h4>
              <span className="text-[11px] font-bold theme-text-faint">
                {activeToneObj.badge}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {CRITIQUE_TONES.map((opt) => {
                const isActive = tone === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (tone !== opt.id) playSfx('stance');
                      setTone(opt.id);
                    }}
                    className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-3 rounded-2xl border text-center cursor-pointer btn-tactile ${
                      isActive
                        ? `${opt.accentClass} animate-pop-in`
                        : 'theme-bg-subtle theme-border theme-text-main hover:border-[#5842f5]'
                    }`}
                  >
                    <span className="text-[13px] font-extrabold">{opt.label}</span>
                    <span className="text-[10.5px] opacity-85 font-medium">{opt.sub}</span>
                  </button>
                );
              })}
            </div>

            {!isCustomMode && (
              <div className="rounded-2xl border theme-border theme-bg-subtle/60 p-3.5 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-600">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Ide Poin Kritik Kasus Ini</span>
                </div>
                <ul className="space-y-1 text-[12px] theme-text-muted font-medium">
                  <li>
                    <strong className="text-emerald-600">• Apresiasi:</strong>{' '}
                    {activeCase.ideaHints.praise[0]}
                  </li>
                  <li>
                    <strong className="text-amber-600">• Kritik:</strong>{' '}
                    {activeCase.ideaHints.critique[0]}
                  </li>
                  <li>
                    <strong className="text-[#5842f5]">• Saran:</strong>{' '}
                    {activeCase.ideaHints.suggest[0]}
                  </li>
                </ul>
              </div>
            )}

            {/* 4 C-P-C-S Cue Cards */}
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-extrabold tracking-wider uppercase theme-text-faint">
                Contekan Alur C-P-C-S (Klik frasa untuk dengar)
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {cpcsCueRows.map((cue) => {
                  const cueSpeechKey = `crit-cue-${cue.key}-${tone}`;
                  const isPlaying = playingKey === cueSpeechKey;
                  return (
                    <button
                      key={cue.key}
                      type="button"
                      onClick={() =>
                        handleToggleSpeak(cueSpeechKey, cue.phrase.replace(/\.\.\./g, ''))
                      }
                      className={`p-3 rounded-2xl border text-left flex items-start gap-2.5 cursor-pointer card-interactive ${
                        isPlaying
                          ? 'border-[#5842f5] theme-bg-subtle ring-2 ring-[#5842f5]/20'
                          : 'theme-bg-subtle/50 theme-border hover:border-[#5842f5]'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 mt-0.5 ${cue.accent}`}
                      >
                        {cue.code}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10.5px] font-extrabold uppercase tracking-wider theme-text-faint">
                            {cue.label} · {cue.hint}
                          </span>
                          {isPlaying ? (
                            <Square className="w-3 h-3 text-[#5842f5] fill-current shrink-0" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5 text-[#5842f5] shrink-0" />
                          )}
                        </div>
                        <p className="text-[12.5px] font-bold theme-text-main mt-0.5">
                          “{cue.phrase}”
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step 2: Ketik & Kak Maya ATAU Speaking 60 Detik */}
          <div className="theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-[15px] font-extrabold theme-text-main">
                  2. Latih Kritikmu (Ketik &amp; Cek Diplomasi atau Speaking 60d)
                </h4>
                <p className="text-[11.5px] theme-text-muted font-medium mt-0.5">
                  Rangkai kritik pakai urutan C → P → C → S lalu minta evaluasi Kak Maya atau langsung rekam suara.
                </p>
              </div>

              <div className="inline-flex p-1 rounded-2xl theme-bg-subtle border theme-border self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setAnswerMode('write')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    answerMode === 'write'
                      ? 'bg-[#5842f5] text-white shadow-xs'
                      : 'theme-text-muted hover:theme-text-main'
                  }`}
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>Ketik &amp; Kak Maya</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnswerMode('speak')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    answerMode === 'speak'
                      ? 'bg-[#5842f5] text-white shadow-xs'
                      : 'theme-text-muted hover:theme-text-main'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>Speaking (60d)</span>
                </button>
              </div>
            </div>

            <div className={answerMode === 'write' ? 'space-y-3.5' : 'hidden'}>
                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider theme-text-faint">
                    Klik untuk sisipkan pembuka C-P-C-S &amp; kosakata bantuan:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {cpcsCueRows.map((cue) => (
                      <button
                        key={cue.key}
                        type="button"
                        onClick={() => handleAppendSnippet(cue.phrase.replace(/\s*\.\.\.\s*/g, ' '))}
                        className="px-2.5 py-1 rounded-full text-[11px] font-bold theme-bg-subtle hover:bg-[#5842f5]/12 border theme-border hover:border-[#5842f5]/40 theme-text-main transition cursor-pointer"
                      >
                        + [{cue.code}] {cue.phrase}
                      </button>
                    ))}
                    {effectiveVocab.slice(0, 3).map((v) => (
                      <button
                        key={v.word}
                        type="button"
                        onClick={() => handleAppendSnippet(v.word)}
                        className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 transition cursor-pointer"
                      >
                        + {v.word}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleRequestMayaReview} className="space-y-2.5">
                  <textarea
                    rows={4}
                    value={typedAnswer}
                    onChange={(e) => {
                      setTypedAnswer(e.target.value);
                      if (reviewError) setReviewError('');
                    }}
                    placeholder="Tulis kritik konstruktifmu dalam Bahasa Inggris: Context → Praise → Critique → Suggest..."
                    className="w-full p-3.5 rounded-2xl theme-bg-subtle border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-sm theme-text-main leading-relaxed resize-y"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold theme-text-faint">
                      {typedAnswer.trim() ? typedAnswer.trim().split(/\s+/).length : 0} kata
                    </span>

                    <button
                      type="submit"
                      disabled={isReviewing}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-[#5842f5] to-indigo-600 text-white text-xs font-extrabold shadow-md shadow-indigo-500/20 hover:opacity-95 active:scale-95 transition disabled:opacity-55 cursor-pointer"
                    >
                      {isReviewing ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Kak Maya lagi evaluasi...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Minta Review Kak Maya</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {reviewError && (
                  <p className="px-3 py-2 rounded-xl practice-error-box text-xs font-bold">
                    {reviewError}
                  </p>
                )}

                {mayaReview && (
                  <div className="p-4 rounded-2xl theme-bg-subtle border border-[#5842f5]/30 space-y-3 animate-fade-in">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <MayaMascotAvatar
                          mood={mayaReview.correction ? 'surprised' : 'happy'}
                          size="sm"
                        />
                        <div>
                          <p className="text-xs font-extrabold theme-text-main">
                            Kak Maya · Evaluasi C-P-C-S ({activeToneObj.label})
                          </p>
                          <p className="text-[10.5px] theme-text-muted font-medium">
                            Diplomasi, Struktur Kritik, &amp; Native Polish
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleSpeak('crit-maya-fb', mayaReview.reply)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                          playingKey === 'crit-maya-fb'
                            ? 'bg-[#5842f5] text-white border-[#5842f5]'
                            : 'theme-bg-card theme-border text-[#5842f5]'
                        }`}
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{playingKey === 'crit-maya-fb' ? 'Stop' : 'Dengar'}</span>
                      </button>
                    </div>

                    <p className="text-xs sm:text-[13.5px] theme-text-main font-medium leading-relaxed">
                      {mayaReview.reply}
                    </p>

                    {mayaReview.correction?.native_upgrade && (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                            ✨ Diplomatic Native Upgrade
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleSpeak(
                                  'crit-maya-up',
                                  mayaReview.correction.native_upgrade
                                )
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-extrabold theme-bg-card border theme-border text-[#5842f5] cursor-pointer"
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>{playingKey === 'crit-maya-up' ? 'Stop' : 'Dengar'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyUpgrade(mayaReview.correction.native_upgrade)
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-bold theme-bg-card border theme-border theme-text-muted cursor-pointer"
                            >
                              {copiedUpgrade ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span className="text-emerald-600">Disalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Salin</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {mayaReview.correction.wrong_part && (
                          <p className="text-[11.5px] text-rose-600 line-through font-medium">
                            {mayaReview.correction.wrong_part}
                          </p>
                        )}
                        <p className="text-xs sm:text-[13px] font-extrabold text-emerald-700 dark:text-emerald-300 leading-snug">
                          → {mayaReview.correction.native_upgrade}
                        </p>
                        {(mayaReview.correction.short_tip ||
                          mayaReview.correction.explanation_id) && (
                          <p className="text-[11px] theme-text-muted leading-relaxed">
                            {mayaReview.correction.short_tip ||
                              mayaReview.correction.explanation_id}
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setAnswerMode('speak')}
                      className="w-full py-2.5 px-4 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <span>Lanjut Speaking 60 Detik Pakai Kritikku</span>
                      <ArrowRightCircle className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              <div className={answerMode === 'speak' ? 'space-y-3' : 'hidden'}>
                {(mayaReview?.correction?.native_upgrade || typedAnswer.trim()) && (
                  <div className="p-3.5 rounded-2xl theme-bg-subtle border border-[#5842f5]/30 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                        Contekan Kritikku (Siap Dibaca Lisan)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleSpeak(
                            'crit-cue-speak',
                            mayaReview?.correction?.native_upgrade || typedAnswer.trim()
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold theme-bg-card border theme-border text-[#5842f5] cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>
                          {playingKey === 'crit-cue-speak' ? 'Stop' : 'Dengar Dulu'}
                        </span>
                      </button>
                    </div>
                    <p className="text-xs sm:text-[13px] theme-text-main font-semibold leading-relaxed">
                      {mayaReview?.correction?.native_upgrade || typedAnswer.trim()}
                    </p>
                  </div>
                )}

                <SpeakingRecorder
                  resetKey={`crit-${progressKeyId}`}
                  title="Rekam Critical Review (60 Detik)"
                  initialRating={savedEntry?.speakingRating}
                  onSaveRating={handleSaveSpeaking}
                  speakingConfig={{
                    durationSeconds: 60,
                    prompt: `Berikan kritik konstruktif atas "${effectiveTitle}" dengan nada ${activeToneObj.label} mengikuti urutan C → P → C → S.`,
                    targetHint: 'Coba selipkan frasa / kosakata ini saat bicara:',
                    targetWords: effectiveVocab.slice(0, 4).map((v) => v.word),
                  }}
                />
              </div>
          </div>

          {/* Collapsible Model Answer (C-P-C-S) + Next Shuffle Button */}
          {!isCustomMode && (
            <div className="theme-bg-card border theme-border rounded-3xl p-4 sm:p-5 theme-card-shadow space-y-3">
              <button
                type="button"
                onClick={() => setShowModelAnswer((v) => !v)}
                className="w-full flex items-center justify-between text-[13px] font-extrabold text-[#5842f5] hover:opacity-85 transition cursor-pointer"
              >
                <span>Lihat Contoh Model Answer C-P-C-S</span>
                {showModelAnswer ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showModelAnswer && (
                <div className="rounded-2xl border theme-border theme-bg-subtle/60 p-4 space-y-3 animate-fade-in">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleToggleSpeak('crit-model-ans', fullModelText)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-extrabold border transition cursor-pointer ${
                        playingKey === 'crit-model-ans'
                          ? 'bg-[#5842f5] text-white border-[#5842f5]'
                          : 'theme-bg-card theme-border theme-text-main'
                      }`}
                    >
                      {playingKey === 'crit-model-ans' ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-[#5842f5]" />
                          <span>Dengarkan</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-2 text-[13px] theme-text-main leading-relaxed">
                    <p>
                      <strong className="text-sky-600">[C]</strong> {activeCase.modelAnswer.context}
                    </p>
                    <p>
                      <strong className="text-emerald-600">[P]</strong> {activeCase.modelAnswer.praise}
                    </p>
                    <p>
                      <strong className="text-amber-600">[C]</strong> {activeCase.modelAnswer.critique}
                    </p>
                    <p>
                      <strong className="text-[#5842f5]">[S]</strong> {activeCase.modelAnswer.suggest}
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleShuffleCase()}
                disabled={isRolling}
                className="w-full py-3 px-5 rounded-full font-extrabold text-[13.5px] bg-[#111827] hover:bg-[#1f2937] text-white shadow-sm flex items-center justify-center gap-2 cursor-pointer btn-tactile btn-shimmer"
              >
                <span>Kocok Kasus Kritik Berikutnya</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
