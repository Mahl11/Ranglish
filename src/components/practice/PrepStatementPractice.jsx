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
  ThumbsUp,
  ThumbsDown,
  Scale,
  ArrowRight,
  Sparkles,
  PenLine,
  Mic,
  Send,
  Loader2,
  Copy,
  ArrowRightCircle,
} from 'lucide-react';
import {
  PREP_GUIDE,
  PREP_CATEGORIES,
  PREP_STATEMENTS,
} from '../../data/prepStatements';
import {
  getPrepCompletedCount,
  recordPrepPractice,
} from '../../services/practiceStorage';
import { sendChatMessage } from '../../services/chatService';
import { speakText, stopSpeech } from '../../services/speech';
import { playSfx } from '../../services/soundEngine';
import PrepGuideCard from './PrepGuideCard';
import SpeakingRecorder from './SpeakingRecorder';
import GrimoireCard3D from '../three/GrimoireCard3D';
import MayaMascotAvatar from '../MayaMascotAvatar';

const STANCE_OPTIONS = [
  {
    id: 'agree',
    label: 'I Agree',
    sub: 'Setuju',
    icon: ThumbsUp,
    activeClass: 'bg-emerald-500 text-white border-emerald-500 shadow-sm',
  },
  {
    id: 'disagree',
    label: 'I Disagree',
    sub: 'Tidak Setuju',
    icon: ThumbsDown,
    activeClass: 'bg-rose-500 text-white border-rose-500 shadow-sm',
  },
  {
    id: 'depends',
    label: 'It Depends',
    sub: 'Tergantung Situasi',
    icon: Scale,
    activeClass: 'bg-amber-500 text-white border-amber-500 shadow-sm',
  },
];

function pickRandomStatementId(category, currentId, progress) {
  const pool =
    category === 'Semua'
      ? PREP_STATEMENTS
      : PREP_STATEMENTS.filter((s) => s.category === category);

  const safePool = pool.length > 0 ? pool : PREP_STATEMENTS;
  const withoutCurrent = safePool.filter((s) => s.id !== currentId);
  const candidates = withoutCurrent.length > 0 ? withoutCurrent : safePool;

  // Prioritize unpracticed statements so each shuffle feels fresh
  const unpracticed = candidates.filter((s) => !progress?.prep?.[s.id]?.completed);
  const targetPool = unpracticed.length > 0 ? unpracticed : candidates;

  return targetPool[Math.floor(Math.random() * targetPool.length)].id;
}

export default function PrepStatementPractice({ progress, onProgressUpdated }) {
  const [subTab, setSubTab] = useState('practice'); // 'practice' | 'guide'
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [selectedId, setSelectedId] = useState(() =>
    pickRandomStatementId('Semua', null, progress)
  );
  const [isRolling, setIsRolling] = useState(false);

  const savedEntry = progress?.prep?.[selectedId];

  const [stance, setStance] = useState(() => savedEntry?.stance || 'agree');
  const [answerMode, setAnswerMode] = useState('write'); // 'write' | 'speak'
  const [typedAnswer, setTypedAnswer] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);
  const [mayaReview, setMayaReview] = useState(null);
  const [reviewError, setReviewError] = useState('');
  const [copiedUpgrade, setCopiedUpgrade] = useState(false);
  const [showModelAnswer, setShowModelAnswer] = useState(false);
  const [modelSide, setModelSide] = useState('agree');
  const [playingKey, setPlayingKey] = useState(null);

  const rollIntervalRef = useRef(null);
  const rollTimeoutRef = useRef(null);

  const activeStatement =
    PREP_STATEMENTS.find((s) => s.id === selectedId) || PREP_STATEMENTS[0];

  const doneCount = getPrepCompletedCount(progress);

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
    const entry = progress?.prep?.[selectedId];
    setStance(entry?.stance || 'agree');
    setTypedAnswer('');
    setMayaReview(null);
    setReviewError('');
    setShowModelAnswer(false);
    setModelSide(entry?.stance === 'disagree' ? 'disagree' : 'agree');
  }, [selectedId]);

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

  const handleShuffleStatement = (targetCategory = selectedCategory) => {
    if (isRolling) return;
    stopSpeech();
    setPlayingKey(null);
    playSfx('shuffle');

    const pool =
      targetCategory === 'Semua'
        ? PREP_STATEMENTS
        : PREP_STATEMENTS.filter((s) => s.category === targetCategory);
    const safePool = pool.length > 0 ? pool : PREP_STATEMENTS;

    setIsRolling(true);
    clearRollTimers();

    // Quick ~450ms shuffle roll effect across 5 frames
    rollIntervalRef.current = setInterval(() => {
      const randomFrame = safePool[Math.floor(Math.random() * safePool.length)];
      setSelectedId(randomFrame.id);
    }, 85);

    rollTimeoutRef.current = setTimeout(() => {
      clearRollTimers();
      const finalId = pickRandomStatementId(targetCategory, selectedId, progress);
      setSelectedId(finalId);
      setIsRolling(false);
    }, 450);
  };

  const handleSelectCategory = (cat) => {
    clearRollTimers();
    setIsRolling(false);
    setSelectedCategory(cat);
    const pool =
      cat === 'Semua' ? PREP_STATEMENTS : PREP_STATEMENTS.filter((s) => s.category === cat);
    if (!pool.some((s) => s.id === selectedId)) {
      const nextId = pickRandomStatementId(cat, selectedId, progress);
      setSelectedId(nextId);
    }
  };

  const handleSavePrepSpeaking = (ratingId) => {
    const updated = recordPrepPractice(activeStatement.id, {
      stance,
      speakingRating: ratingId,
    });
    if (onProgressUpdated) onProgressUpdated(updated);
  };

  const handleAppendStarter = (snippet) => {
    const cleanSnippet = String(snippet || '').trim();
    if (!cleanSnippet) return;
    setTypedAnswer((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return `${cleanSnippet} `;
      return `${trimmed} ${cleanSnippet} `;
    });
  };

  const handleRequestMayaReview = async (e) => {
    e?.preventDefault();
    const cleanText = typedAnswer.trim();
    if (cleanText.length < 8) {
      setReviewError('Tulis minimal 1 kalimat singkat dalam bahasa Inggris dulu ya (min. 8 karakter).');
      return;
    }

    setReviewError('');
    setIsReviewing(true);
    try {
      const stanceLabel =
        stance === 'disagree'
          ? 'I Disagree'
          : stance === 'depends'
          ? 'It Depends'
          : 'I Agree';

      const prepPrompt = `[LATIHAN PREP STATEMENT RESPONSE]
Statement: "${activeStatement.statement}"
Posisi dipilih: ${stanceLabel}
Jawaban ketikan user (English): "${cleanText}"

Tolong evaluasi jawaban ketikan user di atas dari sisi kejelasan alur PREP + kealamian bahasa Inggrisnya (gaya Kak Maya 95% EN · 5% ID, hangat dan singkat, tidak yapping). Jika ada frasa kaku/error grammar, berikan native_upgrade paling natural & short_tip yang jelas.`;

      const res = await sendChatMessage('maya', prepPrompt, []);
      if (res?.isFallbackError) {
        setReviewError(
          res?.reply || 'Kak Maya lagi sibuk sebentar — klik Minta Review Kak Maya lagi ya!'
        );
        return;
      }

      const replyText =
        res?.reply ||
        'Nice try ya! Your point comes through clearly—keep refining the example so it hits even harder.';

      setMayaReview({
        reply: replyText,
        correction: res?.correction || null,
      });

      const updated = recordPrepPractice(activeStatement.id, { stance });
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

  // Dynamic 4-line PREP speaking cues tailored to the chosen stance
  const pointPhrase =
    stance === 'disagree'
      ? PREP_GUIDE.steps[0].phrases.find((p) => p.stance === 'disagree')?.text
      : stance === 'depends'
      ? PREP_GUIDE.steps[0].phrases.find((p) => p.stance === 'depends')?.text
      : PREP_GUIDE.steps[0].phrases.find((p) => p.stance === 'agree')?.text;

  const prepCueRows = [
    {
      key: 'p1',
      code: 'P',
      label: 'Point',
      accent: 'bg-[#5842f5] text-white',
      phrase: pointPhrase || 'I strongly agree that...',
      hint: 'Sebutkan posisimu langsung',
    },
    {
      key: 'r',
      code: 'R',
      label: 'Reason',
      accent: 'bg-amber-500 text-white',
      phrase: 'The main reason is that...',
      hint: 'Berikan 1 alasan terkuat',
    },
    {
      key: 'e',
      code: 'E',
      label: 'Example',
      accent: 'bg-emerald-500 text-white',
      phrase: 'For example, in my own experience...',
      hint: 'Ceritakan 1 contoh nyata',
    },
    {
      key: 'p2',
      code: 'P',
      label: 'Wrap-up',
      accent: 'bg-rose-500 text-white',
      phrase:
        stance === 'disagree'
          ? 'For that reason, I disagree that...'
          : stance === 'depends'
          ? 'All things considered, it really depends on...'
          : "That's why I truly believe...",
      hint: 'Tutup dengan menegaskan ulang',
    },
  ];

  const activeModel = activeStatement.modelAnswers[modelSide];
  const fullModelText = [
    activeModel.point,
    activeModel.reason,
    activeModel.example,
    activeModel.wrapUp,
  ].join(' ');

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Sub-navigation: Latihan Statement vs Materi PREP */}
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
            <span>Kocok Statement</span>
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
            <span>Materi PREP</span>
          </button>
        </div>

        <span className="px-3 py-1 rounded-full text-[11.5px] font-extrabold theme-bg-card theme-text-main border theme-border">
          {doneCount}/{PREP_STATEMENTS.length} statement dicoba
        </span>
      </div>

      {subTab === 'guide' ? (
        <PrepGuideCard onStartPractice={() => setSubTab('practice')} />
      ) : (
        <div className="space-y-4">
          {/* Top Challenge Deck Control Bar */}
          <div className="theme-bg-card border theme-border rounded-3xl p-4 theme-card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {PREP_CATEGORIES.map((cat) => {
                const isCatActive = selectedCategory === cat;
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
            </div>

            <button
              type="button"
              onClick={() => handleShuffleStatement()}
              disabled={isRolling}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-extrabold text-[13px] bg-gradient-to-r from-[#5842f5] to-[#f59e0b] text-white shadow-md hover:opacity-95 disabled:opacity-75 shrink-0 cursor-pointer btn-tactile btn-shimmer"
            >
              <Dices className={`w-4 h-4 ${isRolling ? 'animate-spin' : ''}`} />
              <span>{isRolling ? 'Mengocok...' : 'Kocok Statement'}</span>
            </button>
          </div>

          {/* Statement Hero Card (3D Grimoire Flip & Parallax Tilt) */}
          <GrimoireCard3D
            cardKey={activeStatement.id}
            isRolling={isRolling}
            className="theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{activeStatement.emoji}</span>
                <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-[#5842f5]/15 text-[#5842f5]">
                  {activeStatement.category}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold theme-bg-subtle theme-text-muted border theme-border">
                  {activeStatement.level}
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
                  <span>Tantangan Baru</span>
                </span>
              )}
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-extrabold tracking-wider uppercase theme-text-faint">
                  DO YOU AGREE OR DISAGREE?
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold theme-text-main leading-snug">
                  “{activeStatement.statement}”
                </h3>
                <p className="text-[13px] theme-text-muted font-medium">
                  {activeStatement.indoContext}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleToggleSpeak('stmt-hero', activeStatement.statement)}
                aria-label="Dengarkan statement"
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border transition cursor-pointer ${
                  playingKey === 'stmt-hero'
                    ? 'bg-[#5842f5] text-white border-[#5842f5]'
                    : 'theme-bg-subtle theme-border text-[#5842f5] hover:border-[#5842f5]'
                }`}
              >
                {playingKey === 'stmt-hero' ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
            </div>

            {/* Useful Vocab Chips */}
            <div className="pt-2 border-t theme-border-subtle space-y-1.5">
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider theme-text-faint">
                Kosakata Bantuan (Klik untuk dengar)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeStatement.usefulVocab.map((v) => {
                  const key = `vocab-${activeStatement.id}-${v.word}`;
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

          {/* Step 1: Pilih Posisi + Contekan Alur PREP (Tanpa Ngetik) */}
          <div className="theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[15px] font-extrabold theme-text-main">
                1. Pilih Posisimu & Ikuti Alur PREP
              </h4>
              <span className="text-[11px] font-bold theme-text-faint">
                Bebas pilih sisi mana saja!
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {STANCE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isActive = stance === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (stance !== opt.id) playSfx('stance');
                      setStance(opt.id);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 px-2.5 py-3 rounded-2xl border text-center cursor-pointer btn-tactile ${
                      isActive
                        ? `${opt.activeClass} animate-pop-in`
                        : 'theme-bg-subtle theme-border theme-text-main hover:border-[#5842f5]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[12.5px] sm:text-[13px] font-extrabold">
                      {opt.label}
                    </span>
                    <span className="text-[10.5px] opacity-85 font-medium">{opt.sub}</span>
                  </button>
                );
              })}
            </div>

            {/* Idea Hints matching Stance */}
            <div className="rounded-2xl border theme-border theme-bg-subtle/60 p-3.5 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-600">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>
                  Ide Argumen (
                  {stance === 'disagree' ? 'Disagree' : stance === 'depends' ? 'Dua Sisi' : 'Agree'})
                </span>
              </div>
              <ul className="space-y-1 text-[12.5px] theme-text-muted font-medium">
                {(stance === 'depends'
                  ? [
                      activeStatement.ideaHints.agree[0],
                      activeStatement.ideaHints.disagree[0],
                    ]
                  : activeStatement.ideaHints[stance] || activeStatement.ideaHints.agree
                ).map((hint, idx) => (
                  <li key={idx}>• {hint}</li>
                ))}
              </ul>
            </div>

            {/* Scannable PREP Speaking Cue Card (No Typing Needed!) */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold tracking-wider uppercase theme-text-faint">
                  Contekan Alur PREP (Tanpa Ngetik — Klik Frasa untuk Dengar)
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {prepCueRows.map((cue) => {
                  const cueSpeechKey = `cue-${cue.key}-${stance}`;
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

          {/* Step 2: Jawab Statement (Ketik & Koreksi Kak Maya ATAU Langsung Speaking) */}
          <div className="theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-[15px] font-extrabold theme-text-main">
                  2. Latih Jawabanmu (Ketik Dulu atau Langsung Ngomong)
                </h4>
                <p className="text-[11.5px] theme-text-muted font-medium mt-0.5">
                  Coba rangkai jawaban pakai PREP dan minta feedback Kak Maya, atau langsung rekam suara 45 detik.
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
                  <span>Speaking (45d)</span>
                </button>
              </div>
            </div>

            <div className={answerMode === 'write' ? 'space-y-3.5' : 'hidden'}>
                {/* Starter Phrase & Vocab Chips */}
                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider theme-text-faint">
                    Klik untuk sisipkan pembuka PREP &amp; kosakata bantuan:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {prepCueRows.slice(0, 3).map((cue) => (
                      <button
                        key={cue.key}
                        type="button"
                        onClick={() => handleAppendStarter(cue.phrase.replace(/\s*\.\.\.\s*/g, ' '))}
                        className="px-2.5 py-1 rounded-full text-[11px] font-bold theme-bg-subtle hover:bg-[#5842f5]/12 border theme-border hover:border-[#5842f5]/40 theme-text-main transition cursor-pointer"
                      >
                        + {cue.phrase}
                      </button>
                    ))}
                    {activeStatement.usefulVocab.map((v) => (
                      <button
                        key={v.word}
                        type="button"
                        onClick={() => handleAppendStarter(v.word)}
                        className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 transition cursor-pointer"
                      >
                        + {v.word}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Typing Form */}
                <form onSubmit={handleRequestMayaReview} className="space-y-2.5">
                  <textarea
                    rows={4}
                    value={typedAnswer}
                    onChange={(e) => {
                      setTypedAnswer(e.target.value);
                      if (reviewError) setReviewError('');
                    }}
                    placeholder="Tulis jawabanmu dalam bahasa Inggris pakai alur P → R → E → P..."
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
                          <span>Kak Maya lagi cek...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Minta Koreksi Kak Maya</span>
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

                {/* Kak Maya Review Card */}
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
                            Kak Maya · Lagi Kuliah di Oxford
                          </p>
                          <p className="text-[10.5px] theme-text-muted font-medium">
                            Feedback &amp; Native Polish
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleSpeak('maya-fb', mayaReview.reply)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                          playingKey === 'maya-fb'
                            ? 'bg-[#5842f5] text-white border-[#5842f5]'
                            : 'theme-bg-card theme-border text-[#5842f5]'
                        }`}
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>{playingKey === 'maya-fb' ? 'Stop' : 'Dengar'}</span>
                      </button>
                    </div>

                    <p className="text-xs sm:text-[13.5px] theme-text-main font-medium leading-relaxed">
                      {mayaReview.reply}
                    </p>

                    {mayaReview.correction?.native_upgrade && (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                            ✨ Native Upgrade
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleSpeak(
                                  'maya-upgrade',
                                  mayaReview.correction.native_upgrade
                                )
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-extrabold theme-bg-card border theme-border text-[#5842f5] cursor-pointer"
                            >
                              <Volume2 className="w-3 h-3" />
                              <span>{playingKey === 'maya-upgrade' ? 'Stop' : 'Dengar'}</span>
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
                      <span>Lanjut Latihan Speaking Pakai Jawabanku</span>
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
                        Contekan Jawabanku (Siap Dibaca Lisan)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleSpeak(
                            'prep-cue-speak',
                            mayaReview?.correction?.native_upgrade || typedAnswer.trim()
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold theme-bg-card border theme-border text-[#5842f5] cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>
                          {playingKey === 'prep-cue-speak' ? 'Stop' : 'Dengar Dulu'}
                        </span>
                      </button>
                    </div>
                    <p className="text-xs sm:text-[13px] theme-text-main font-semibold leading-relaxed">
                      {mayaReview?.correction?.native_upgrade || typedAnswer.trim()}
                    </p>
                  </div>
                )}

                <SpeakingRecorder
                  resetKey={`prep-${activeStatement.id}`}
                  title="Rekam Jawaban Lisan (45 Detik)"
                  initialRating={savedEntry?.speakingRating}
                  onSaveRating={handleSavePrepSpeaking}
                  speakingConfig={{
                    durationSeconds: 45,
                    prompt: `Jawab statement "${activeStatement.statement}" secara spontan pakai urutan P → R → E → P.`,
                    targetHint: 'Coba selipkan kosakata bantuan ini saat bicara:',
                    targetWords: activeStatement.usefulVocab.map((v) => v.word),
                  }}
                />
              </div>
          </div>

          {/* Collapsible Model Answer + Next Shuffle Button */}
          <div className="theme-bg-card border theme-border rounded-3xl p-4 sm:p-5 theme-card-shadow space-y-3">
            <button
              type="button"
              onClick={() => setShowModelAnswer((v) => !v)}
              className="w-full flex items-center justify-between text-[13px] font-extrabold text-[#5842f5] hover:opacity-85 transition cursor-pointer"
            >
              <span>Lihat Contoh Model Answer (Agree / Disagree)</span>
              {showModelAnswer ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showModelAnswer && (
              <div className="rounded-2xl border theme-border theme-bg-subtle/60 p-4 space-y-3 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex p-1 rounded-full theme-bg-card border theme-border">
                    <button
                      type="button"
                      onClick={() => setModelSide('agree')}
                      className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                        modelSide === 'agree'
                          ? 'bg-emerald-500 text-white'
                          : 'theme-text-muted'
                      }`}
                    >
                      Model Agree
                    </button>
                    <button
                      type="button"
                      onClick={() => setModelSide('disagree')}
                      className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                        modelSide === 'disagree'
                          ? 'bg-rose-500 text-white'
                          : 'theme-text-muted'
                      }`}
                    >
                      Model Disagree
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleSpeak('model-ans', fullModelText)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-extrabold border transition cursor-pointer ${
                      playingKey === 'model-ans'
                        ? 'bg-[#5842f5] text-white border-[#5842f5]'
                        : 'theme-bg-card theme-border theme-text-main'
                    }`}
                  >
                    {playingKey === 'model-ans' ? (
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
                    <strong className="text-[#5842f5]">[P]</strong> {activeModel.point}
                  </p>
                  <p>
                    <strong className="text-amber-600">[R]</strong> {activeModel.reason}
                  </p>
                  <p>
                    <strong className="text-emerald-600">[E]</strong> {activeModel.example}
                  </p>
                  <p>
                    <strong className="text-rose-600">[P]</strong> {activeModel.wrapUp}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleShuffleStatement()}
              disabled={isRolling}
              className="w-full py-3 px-5 rounded-full font-extrabold text-[13.5px] bg-[#111827] hover:bg-[#1f2937] text-white shadow-sm flex items-center justify-center gap-2 cursor-pointer btn-tactile btn-shimmer"
            >
              <span>Kocok Statement Berikutnya</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
