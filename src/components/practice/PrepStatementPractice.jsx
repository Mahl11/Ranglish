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
import { speakText, stopSpeech } from '../../services/speech';
import PrepGuideCard from './PrepGuideCard';
import SpeakingRecorder from './SpeakingRecorder';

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

          {/* Statement Hero Card */}
          <div
            key={activeStatement.id}
            className={`theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-4 transition-all ${
              isRolling
                ? 'ring-2 ring-amber-400/60 scale-[0.985] opacity-85'
                : 'animate-card-shuffle'
            }`}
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
          </div>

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
                    onClick={() => setStance(opt.id)}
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

          {/* Step 2: Langsung Jawab Secara Lisan (45s Speaking Recorder) */}
          <SpeakingRecorder
            resetKey={`prep-${activeStatement.id}`}
            title="2. Langsung Jawab Secara Lisan (45 Detik)"
            initialRating={savedEntry?.speakingRating}
            onSaveRating={handleSavePrepSpeaking}
            speakingConfig={{
              durationSeconds: 45,
              prompt: `Jawab statement "${activeStatement.statement}" secara spontan pakai urutan P → R → E → P.`,
              targetHint: 'Coba selipkan kosakata bantuan ini saat bicara:',
              targetWords: activeStatement.usefulVocab.map((v) => v.word),
            }}
          />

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
