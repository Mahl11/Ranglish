import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Star,
  Check,
  X,
  RotateCcw,
  ArrowRight,
  Award,
} from 'lucide-react';
import SpeakingRecorder from './SpeakingRecorder';
import ConfettiBurst from './ConfettiBurst';
import ManaCrystal3D from '../three/ManaCrystal3D';
import { playSfx } from '../../services/soundEngine';

export default function LevelResult({
  level,
  answers,
  hasNextLevel,
  nextLevelId,
  speakingRating,
  onTryAgain,
  onBackToLadder,
  onGoNextLevel,
}) {
  const totalQuestions = level.questions.length;
  const score = answers.filter((a) => a.isCorrect).length;
  const passed = score >= 3;

  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    setDisplayScore(0);
    if (score >= 3) {
      playSfx('levelUp');
    }
    if (score === 0) return;

    let current = 0;
    const stepMs = Math.max(65, Math.floor(420 / score));
    const timer = setInterval(() => {
      current += 1;
      setDisplayScore(current);
      if (current >= score) {
        clearInterval(timer);
      }
    }, stepMs);

    return () => clearInterval(timer);
  }, [score, level?.id]);

  return (
    <div className="theme-bg-card border theme-border rounded-3xl theme-card-shadow overflow-hidden animate-fade-in">
      {/* Header */}
      <div className="px-5 pt-5 pb-4 border-b theme-border-subtle">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToLadder}
              aria-label="Kembali ke peta level"
              className="w-9 h-9 rounded-full theme-bg-subtle border theme-border flex items-center justify-center theme-text-main hover:border-[#5842f5] btn-tactile shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <p className="text-[10.5px] font-extrabold tracking-wider uppercase theme-text-faint truncate">
                {level.levelLabel}
              </p>
              <h2 className="text-lg font-extrabold theme-text-main truncate">
                Hasil Level · {level.topic}
              </h2>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold theme-bg-subtle theme-text-muted border theme-border shrink-0">
            {totalQuestions} soal
          </span>
        </div>

        {/* Full Amber Completion Bar */}
        <div className="w-full h-1.5 rounded-full bg-amber-400 mt-4" />
      </div>

      {/* Body */}
      <div className="p-5 space-y-5">
        {/* Dark Score Summary Card with Confetti Celebration */}
        <div className="practice-score-card relative overflow-hidden rounded-3xl px-5 pt-6 pb-6 text-center space-y-3.5 shadow-lg animate-pop-in">
          <ConfettiBurst active={passed} />

          {/* Interactive 3D Mana Crystal Trophy */}
          <ManaCrystal3D score={score} passed={passed} />

          {passed && (
            <div className="relative z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 animate-pop-in">
              <Award className="w-3.5 h-3.5" />
              <span>Level Selesai!</span>
            </div>
          )}

          {/* Animated Count-up Score Display */}
          <div className="relative z-20 flex items-baseline justify-center gap-1 leading-none">
            <span className="text-5xl font-black tracking-tight text-white tabular-nums">
              {displayScore}
            </span>
            <span className="text-xl font-bold text-zinc-400">
              /{totalQuestions}
            </span>
          </div>

          {/* 5 Sequential Popping Stars */}
          <div className="relative z-20 flex items-center justify-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => {
              const earned = n <= score;
              return (
                <Star
                  key={n}
                  style={earned ? { animationDelay: `${n * 110}ms` } : undefined}
                  className={`w-5 h-5 ${
                    earned
                      ? 'text-amber-400 fill-amber-400 animate-star-pop'
                      : 'text-zinc-600'
                  }`}
                />
              );
            })}
          </div>

          {/* Dynamic Pass / Retry Message */}
          <p className="relative z-20 text-[13px] text-zinc-300 font-medium leading-relaxed max-w-sm mx-auto">
            {passed
              ? hasNextLevel
                ? `Keren! Kamu berhasil lolos Level ${level.id}. Level ${nextLevelId} sekarang sudah terbuka!`
                : 'Luar biasa! Kamu sudah menuntaskan semua level yang tersedia di program latihan ini!'
              : 'Butuh minimal 3 jawaban benar untuk naik level. Baca lagi materinya sebentar lalu coba lagi ya!'}
          </p>

          {/* Action Buttons */}
          <div className="relative z-20 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            {passed && hasNextLevel ? (
              <button
                type="button"
                onClick={onGoNextLevel}
                className="flex-1 py-3 px-4 rounded-full font-extrabold text-[13.5px] bg-amber-400 hover:bg-amber-300 text-zinc-950 flex items-center justify-center gap-1.5 btn-tactile btn-shimmer"
              >
                <span>Lanjut Level {nextLevelId}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onTryAgain}
                className="flex-1 py-3 px-4 rounded-full font-extrabold text-[13.5px] bg-amber-400 hover:bg-amber-300 text-zinc-950 flex items-center justify-center gap-1.5 btn-tactile btn-shimmer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Coba Lagi</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToLadder}
              className="flex-1 py-3 px-4 rounded-full font-extrabold text-[13.5px] bg-zinc-800 hover:bg-zinc-700 text-white border border-zinc-700 btn-tactile"
            >
              Kembali ke Peta
            </button>
          </div>

          {passed && hasNextLevel && (
            <button
              type="button"
              onClick={onTryAgain}
              className="relative z-20 inline-flex items-center gap-1 text-[12px] font-bold text-zinc-400 hover:text-white transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Ulangi level ini untuk skor 5/5</span>
            </button>
          )}
        </div>

        {/* Review Answers Section */}
        <div className="rounded-2xl border theme-border theme-bg-subtle/40 p-4 space-y-3">
          <h3 className="text-[11px] font-extrabold tracking-wider uppercase theme-text-faint">
            REVIEW JAWABAN
          </h3>

          <div className="space-y-2.5">
            {answers.map((ans, idx) => {
              const matchedQ = level?.questions?.find((q) => q.id === ans.questionId);
              const explanation = ans.explanation || matchedQ?.explanation;
              return (
                <div
                  key={ans.questionId}
                  style={{ '--stagger': idx }}
                  className="stagger-item rounded-2xl border theme-border theme-bg-card p-3.5 flex items-start gap-3 card-interactive"
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-white ${
                      ans.isCorrect ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  >
                    {ans.isCorrect ? (
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    ) : (
                      <X className="w-3.5 h-3.5 stroke-[3]" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[10.5px] font-extrabold uppercase tracking-wider theme-text-faint">
                      {ans.skill}
                    </p>
                    <p className="text-[13.5px] font-bold theme-text-main leading-snug">
                      {ans.prompt}
                    </p>
                    {!ans.isCorrect && (
                      <p className="text-[12px] text-rose-500 font-semibold">
                        Jawabanmu: {ans.selectedText}
                      </p>
                    )}
                    <p className="text-[12.5px] font-extrabold text-emerald-600 dark:text-emerald-400">
                      Kunci: {ans.correctText}
                    </p>
                    {explanation && (
                      <p className="text-[12px] theme-text-muted leading-relaxed pt-0.5">
                        💡 {explanation}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Optional 40s Speaking Recorder */}
        <SpeakingRecorder level={level} initialRating={speakingRating} />
      </div>
    </div>
  );
}
