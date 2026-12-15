import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  X,
  Volume2,
  Square,
  Lightbulb,
  BookOpen,
  RotateCcw,
  RefreshCw,
  Award,
} from 'lucide-react';
import { speakText, stopSpeech } from '../../services/speech';
import { playSfx } from '../../services/soundEngine';
import { triggerConfetti } from '../PointerEffects';

export default function ArticleQuizRunner({
  articleTitle,
  quiz,
  isRegenerating = false,
  onBackToStudy,
  onCompleteQuiz,
  onRegenerateQuiz,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedKey, setSelectedKey] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [showResult, setShowResult] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const questions = Array.isArray(quiz?.questions) ? quiz.questions : [];
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex];
  const isAnswered = selectedKey !== null;
  const isCorrect = isAnswered && selectedKey === currentQuestion?.correctKey;
  const correctSoFar = answers.filter((a) => a.isCorrect).length;

  useEffect(() => {
    setCurrentIndex(0);
    setSelectedKey(null);
    setAnswers([]);
    setShowResult(false);
    stopSpeech();
    return () => stopSpeech();
  }, [quiz]);

  if (!totalQuestions || !currentQuestion) {
    return (
      <div className="theme-bg-card border theme-border rounded-3xl p-6 text-center space-y-3">
        <p className="text-sm font-bold theme-text-main">Soal kuis untuk artikel ini belum tersedia.</p>
        <button
          type="button"
          onClick={onBackToStudy}
          className="px-4 py-2 rounded-xl bg-[#5842f5] text-white text-xs font-extrabold cursor-pointer"
        >
          Kembali ke Bedah Artikel
        </button>
      </div>
    );
  }

  const handleSelectOption = (optKey, event) => {
    if (isAnswered) return;
    setSelectedKey(optKey);

    const correct = optKey === currentQuestion.correctKey;
    playSfx(correct ? 'correct' : 'wrong');
    if (correct) {
      let cx = event?.clientX;
      let cy = event?.clientY;
      if (!cx && !cy && event?.currentTarget) {
        const rect = event.currentTarget.getBoundingClientRect();
        cx = rect.left + rect.width / 2;
        cy = rect.top + rect.height / 2;
      }
      triggerConfetti(cx, cy);
    }

    setAnswers((prev) => [
      ...prev,
      {
        questionId: currentQuestion.id,
        typeLabel: currentQuestion.typeLabel,
        sectionRef: currentQuestion.sectionRef,
        prompt: currentQuestion.prompt,
        selectedKey: optKey,
        correctKey: currentQuestion.correctKey,
        selectedText:
          currentQuestion.options.find((o) => o.key === optKey)?.text || '',
        correctText:
          currentQuestion.options.find((o) => o.key === currentQuestion.correctKey)?.text || '',
        explanation: currentQuestion.explanation,
        isCorrect: correct,
      },
    ]);
  };

  const handleNext = () => {
    stopSpeech();
    setIsSpeaking(false);
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedKey(null);
    } else {
      setShowResult(true);
      onCompleteQuiz?.(correctSoFar, totalQuestions);
    }
  };

  const handleSpeakPrompt = () => {
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakText(currentQuestion.prompt, {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleRetrySameQuiz = () => {
    stopSpeech();
    setCurrentIndex(0);
    setSelectedKey(null);
    setAnswers([]);
    setShowResult(false);
  };

  if (showResult) {
    const percent = Math.round((correctSoFar / totalQuestions) * 100);
    const passed = correctSoFar >= Math.ceil(totalQuestions * 0.5);

    return (
      <div className="theme-bg-card border theme-border rounded-3xl theme-card-shadow overflow-hidden animate-fade-in">
        <div className="p-6 text-center border-b theme-border-subtle space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#5842f5]/12 text-[#5842f5] flex items-center justify-center">
            <Award className="w-7 h-7" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
              {passed ? 'Pemahaman Naskah Teruji!' : 'Terus Latih Pemahaman Artikel'}
            </p>
            <h2 className="text-xl sm:text-2xl font-black theme-text-main mt-1">
              Skor Kuis Artikel: {correctSoFar}/{totalQuestions} ({percent}%)
            </h2>
            <p className="text-xs theme-text-muted mt-1 line-clamp-2 max-w-xl mx-auto">
              {articleTitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleRetrySameQuiz}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl theme-bg-subtle border theme-border text-xs font-extrabold theme-text-main hover:border-[#5842f5] transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ulangi Soal Ini
            </button>
            <button
              type="button"
              disabled={isRegenerating}
              onClick={onRegenerateQuiz}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#5842f5] text-white text-xs font-extrabold hover:bg-[#4934e0] transition disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
              {isRegenerating ? 'Membuat Soal Baru...' : 'Buat Variasi Soal Baru'}
            </button>
            <button
              type="button"
              onClick={onBackToStudy}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl theme-bg-subtle border theme-border text-xs font-extrabold theme-text-main hover:border-[#5842f5] transition cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Kembali Bedah Artikel
            </button>
          </div>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs font-extrabold uppercase tracking-wider theme-text-faint">
            Rekap Jawaban & Bagian Rujukan
          </p>
          {answers.map((ans, idx) => (
            <div
              key={`${ans.questionId}-${idx}`}
              className={`rounded-2xl border p-3.5 space-y-1.5 ${
                ans.isCorrect ? 'practice-success-box' : 'practice-error-box'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-90">
                  #{idx + 1} · {ans.typeLabel} · {ans.sectionRef}
                </span>
                <span className="text-xs font-extrabold">
                  {ans.isCorrect ? 'Benar' : 'Kurang Tepat'}
                </span>
              </div>
              <p className="text-[13px] font-bold leading-snug">{ans.prompt}</p>
              {!ans.isCorrect && (
                <p className="text-xs opacity-95">
                  Jawaban tepat: <strong>{ans.correctKey}. {ans.correctText}</strong>
                </p>
              )}
              <p className="text-xs opacity-90">{ans.explanation}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const progressPercent = Math.round(
    ((currentIndex + (isAnswered ? 1 : 0)) / totalQuestions) * 100
  );

  return (
    <div className="theme-bg-card border theme-border rounded-3xl theme-card-shadow overflow-hidden animate-fade-in">
      <div className="px-5 pt-5 pb-3 border-b theme-border-subtle">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onBackToStudy();
              }}
              aria-label="Kembali ke bedah artikel"
              className="w-9 h-9 rounded-full theme-bg-subtle border theme-border flex items-center justify-center theme-text-main hover:border-[#5842f5] transition shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10.5px] font-extrabold tracking-wider uppercase theme-text-faint truncate">
                Kuis Artikel · {quiz?.sourceMode === 'ai' ? 'AI Kontekstual' : 'Struktur Lokal'}
              </p>
              <h2 className="text-base sm:text-lg font-extrabold theme-text-main truncate">
                Soal {currentIndex + 1} dari {totalQuestions}
              </h2>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold theme-bg-subtle theme-text-main border theme-border shrink-0">
            {correctSoFar} benar
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full theme-bg-subtle mt-3.5 overflow-hidden">
          <div
            className="h-full rounded-full bg-amber-400 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div key={currentQuestion.id} className="p-5 space-y-4 animate-question-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-1 rounded-full text-[10.5px] font-extrabold tracking-wider uppercase bg-[#5842f5]/10 text-[#5842f5] border border-[#5842f5]/20">
              {currentQuestion.typeLabel}
            </span>
            {currentQuestion.sectionRef && (
              <span className="px-2.5 py-1 rounded-full text-[10.5px] font-bold theme-bg-subtle theme-text-muted border theme-border">
                Bagian: {currentQuestion.sectionRef}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {questions.map((q, idx) => {
              const past = answers[idx];
              let dot = 'w-3 h-1.5 theme-bg-subtle border theme-border';
              if (past) {
                dot = past.isCorrect ? 'w-4 h-1.5 bg-emerald-500' : 'w-4 h-1.5 bg-rose-500';
              } else if (idx === currentIndex) {
                dot = 'w-5 h-1.5 bg-[#5842f5]';
              }
              return <span key={q.id} className={`rounded-full transition-all ${dot}`} />;
            })}
          </div>
        </div>

        {currentQuestion.passageSnippet && (
          <div className="rounded-2xl theme-bg-subtle border theme-border px-4 py-3 text-xs theme-text-muted italic leading-relaxed">
            "{currentQuestion.passageSnippet}"
          </div>
        )}

        <div className="flex items-start justify-between gap-2.5">
          <h3 className="text-[15.5px] sm:text-[16.5px] font-extrabold theme-text-main leading-snug">
            {currentQuestion.prompt}
          </h3>
          <button
            type="button"
            onClick={handleSpeakPrompt}
            aria-label="Dengarkan pertanyaan"
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border transition cursor-pointer ${
              isSpeaking
                ? 'bg-[#5842f5] text-white border-[#5842f5]'
                : 'theme-bg-subtle theme-border text-[#5842f5] hover:border-[#5842f5]'
            }`}
          >
            {isSpeaking ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        <div className="space-y-2.5">
          {currentQuestion.options.map((opt) => {
            const isSelected = selectedKey === opt.key;
            const isOptCorrect = opt.key === currentQuestion.correctKey;

            let cardClass = 'theme-bg-card theme-border theme-text-main hover:border-[#5842f5] btn-tactile cursor-pointer';
            let badgeClass = 'theme-bg-subtle theme-text-muted';
            let iconNode = <span className="text-xs font-extrabold">{opt.key}</span>;

            if (isAnswered) {
              if (isOptCorrect) {
                cardClass = `practice-success-box font-bold ${isSelected ? 'animate-correct-pop' : ''}`;
                badgeClass = 'bg-emerald-500 text-white';
                iconNode = <Check className="w-4 h-4 stroke-[3]" />;
              } else if (isSelected && !isOptCorrect) {
                cardClass = 'practice-error-box font-bold animate-shake';
                badgeClass = 'bg-rose-500 text-white';
                iconNode = <X className="w-4 h-4 stroke-[3]" />;
              } else {
                cardClass = 'theme-bg-card theme-border theme-text-muted opacity-60';
              }
            }

            return (
              <button
                key={opt.key}
                type="button"
                disabled={isAnswered}
                onClick={(e) => handleSelectOption(opt.key, e)}
                className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl border text-left transition-all ${cardClass}`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${badgeClass}`}
                >
                  {iconNode}
                </span>
                <span className="text-[14px] leading-snug">{opt.text}</span>
              </button>
            );
          })}
        </div>

        {isAnswered && (
          <div className="space-y-3 pt-1 animate-pop-in">
            <div className="rounded-2xl theme-bg-subtle border theme-border px-4 py-3 flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div className="text-xs theme-text-main leading-relaxed">
                <p className="font-extrabold mb-0.5">
                  {isCorrect ? 'Tepat! Pembahasan:' : 'Pembahasan:'}
                </p>
                <p className="theme-text-muted">{currentQuestion.explanation}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="w-full py-3 rounded-2xl bg-[#5842f5] hover:bg-[#4934e0] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>{currentIndex < totalQuestions - 1 ? 'Soal Berikutnya' : 'Lihat Skor Akhir'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
