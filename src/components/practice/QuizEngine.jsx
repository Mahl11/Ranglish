import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  X,
  Lightbulb,
  Volume2,
  Square,
} from 'lucide-react';
import { speakText, stopSpeech } from '../../services/speech';
import { playSfx } from '../../services/soundEngine';
import {
  getActiveQuizSession,
  saveActiveQuizSession,
  clearActiveQuizSession,
} from '../../services/practiceStorage';
import { triggerConfetti } from '../PointerEffects';

function loadSavedForLevel(levelObj) {
  const saved = getActiveQuizSession();
  if (!saved || saved.levelId !== levelObj?.id) return null;
  const qLen = levelObj?.questions?.length || 0;
  if (qLen <= 0) return null;
  const maxIdx = Math.max(0, qLen - 1);
  const safeAnswers = Array.isArray(saved.answers)
    ? saved.answers.slice(0, qLen)
    : [];
  const safeIndex = Math.min(Math.max(0, Number(saved.currentIndex) || 0), maxIdx);
  return {
    currentIndex: safeIndex,
    selectedKey: saved.selectedKey ?? null,
    answers: safeAnswers,
  };
}

export default function QuizEngine({ level, onBackToLesson, onCompleteQuiz }) {
  const initialSessionRef = useRef(undefined);
  if (initialSessionRef.current === undefined) {
    initialSessionRef.current = loadSavedForLevel(level);
  }
  const [currentIndex, setCurrentIndex] = useState(
    () => initialSessionRef.current?.currentIndex ?? 0
  );
  const [selectedKey, setSelectedKey] = useState(
    () => initialSessionRef.current?.selectedKey ?? null
  );
  const [answers, setAnswers] = useState(
    () => initialSessionRef.current?.answers ?? []
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const prevLevelIdRef = useRef(level?.id);
  const completedRef = useRef(false);

  const questions = level.questions;
  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const isAnswered = selectedKey !== null;
  const isCorrect = isAnswered && selectedKey === currentQuestion.correctKey;

  const correctSoFar = answers.filter((a) => a.isCorrect).length;
  const progressPercent = Math.round(
    ((currentIndex + (isAnswered ? 1 : 0)) / totalQuestions) * 100
  );

  useEffect(() => {
    if (prevLevelIdRef.current !== level?.id) {
      prevLevelIdRef.current = level?.id;
      completedRef.current = false;
      const restored = loadSavedForLevel(level);
      setCurrentIndex(restored?.currentIndex ?? 0);
      setSelectedKey(restored?.selectedKey ?? null);
      setAnswers(restored?.answers ?? []);
      setIsSpeaking(false);
    }
    stopSpeech();
    return () => stopSpeech();
  }, [level?.id]);

  useEffect(() => {
    if (completedRef.current || !level?.id || prevLevelIdRef.current !== level.id) return;
    saveActiveQuizSession({
      levelId: level.id,
      stageView: 'quiz',
      currentIndex,
      selectedKey,
      answers,
      mobileShowCard: true,
    });
  }, [level?.id, currentIndex, selectedKey, answers]);

  const handleSelectOption = (optionKey, event) => {
    if (isAnswered) return;
    setSelectedKey(optionKey);

    const correct = optionKey === currentQuestion.correctKey;
    playSfx(correct ? 'correct' : 'wrong');
    if (correct) {
      let cx = event?.clientX;
      let cy = event?.clientY;
      if ((!cx && !cy) && event?.currentTarget) {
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
        skill: currentQuestion.skill,
        prompt: currentQuestion.prompt,
        selectedKey: optionKey,
        correctKey: currentQuestion.correctKey,
        correctText:
          currentQuestion.options.find((o) => o.key === currentQuestion.correctKey)?.text || '',
        selectedText:
          currentQuestion.options.find((o) => o.key === optionKey)?.text || '',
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
      completedRef.current = true;
      clearActiveQuizSession();
      onCompleteQuiz(answers);
    }
  };

  const handleSpeakPrompt = () => {
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakText(currentQuestion.prompt.replace(/___/g, 'blank'), {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  return (
    <div className="theme-bg-card border theme-border rounded-3xl theme-card-shadow overflow-hidden animate-fade-in">
      {/* Header Kuis */}
      <div className="px-5 pt-5 pb-3 border-b theme-border-subtle">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                clearActiveQuizSession();
                onBackToLesson();
              }}
              aria-label="Kembali ke materi bacaan"
              className="w-9 h-9 rounded-full theme-bg-subtle border theme-border flex items-center justify-center theme-text-main hover:border-[#5842f5] transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <p className="text-[10.5px] font-extrabold tracking-wider uppercase theme-text-faint truncate">
                {level.levelLabel}
              </p>
              <h2 className="text-base sm:text-lg font-extrabold theme-text-main truncate">
                Soal {currentIndex + 1} dari {totalQuestions}
              </h2>
            </div>
          </div>

          <span
            key={correctSoFar}
            className="animate-pop-in px-2.5 py-1 rounded-full text-[11px] font-extrabold theme-bg-subtle theme-text-main border theme-border shrink-0"
          >
            {correctSoFar} benar
          </span>
        </div>

        {/* Linear Amber Progress Bar */}
        <div className="w-full h-1.5 rounded-full theme-bg-subtle mt-3.5 overflow-hidden">
          <div
            className="h-full rounded-full bg-amber-400 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Fact Check Metadata */}
        <p className="text-[11px] theme-text-faint font-medium mt-2.5">
          Fact check · {level.factCheck}
        </p>
      </div>

      {/* Question Card Body */}
      <div key={currentQuestion.id} className="p-5 space-y-4 animate-question-in">
        {/* Skill Badge + 5 Step Dots */}
        <div className="flex items-center justify-between gap-3">
          <span className="px-2.5 py-1 rounded-full text-[10.5px] font-extrabold tracking-wider uppercase theme-bg-subtle theme-text-muted border theme-border">
            {currentQuestion.skill}
          </span>

          <div className="flex items-center gap-1.5" aria-label="Progres soal">
            {questions.map((q, idx) => {
              const pastAnswer = answers[idx];
              const isCurrent = idx === currentIndex;

              let dotStyle = 'w-3 h-1.5 theme-bg-subtle border theme-border';
              if (pastAnswer) {
                dotStyle = pastAnswer.isCorrect
                  ? 'w-4 h-1.5 bg-emerald-500'
                  : 'w-4 h-1.5 bg-rose-500';
              } else if (isCurrent) {
                dotStyle = 'w-5 h-1.5 bg-[#5842f5]';
              }

              return <span key={q.id} className={`rounded-full transition-all ${dotStyle}`} />;
            })}
          </div>
        </div>

        {/* Question Prompt */}
        <div className="flex items-start justify-between gap-2.5">
          <h3 className="text-[15.5px] sm:text-[16.5px] font-extrabold theme-text-main leading-snug">
            {currentQuestion.prompt}
          </h3>
          <button
            type="button"
            onClick={handleSpeakPrompt}
            aria-label="Dengarkan pertanyaan"
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border transition ${
              isSpeaking
                ? 'bg-[#5842f5] text-white border-[#5842f5]'
                : 'theme-bg-subtle theme-border text-[#5842f5] hover:border-[#5842f5]'
            }`}
          >
            {isSpeaking ? (
              <Square className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Multiple Choice Options A-D */}
        <div className="space-y-2.5">
          {currentQuestion.options.map((opt) => {
            const isThisSelected = selectedKey === opt.key;
            const isThisCorrect = opt.key === currentQuestion.correctKey;

            let cardClass =
              'theme-bg-card theme-border theme-text-main hover:border-[#5842f5] btn-tactile';
            let badgeClass = 'theme-bg-subtle theme-text-muted';
            let iconNode = <span className="text-xs font-extrabold">{opt.key}</span>;

            if (isAnswered) {
              if (isThisCorrect) {
                cardClass = `practice-success-box font-bold ${isThisSelected ? 'animate-correct-pop' : ''}`;
                badgeClass = 'bg-emerald-500 text-white';
                iconNode = <Check className="w-4 h-4 stroke-[3]" />;
              } else if (isThisSelected && !isThisCorrect) {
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

        {/* Instant Feedback & Explanation */}
        {isAnswered && (
          <div className="space-y-2.5 pt-1 animate-pop-in">
            {!isCorrect ? (
              <div className="practice-error-box rounded-2xl px-4 py-3 flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
                  <X className="w-4 h-4 stroke-[3]" />
                </span>
                <div>
                  <p className="text-[13px] font-extrabold">Belum tepat 👇</p>
                  <p className="text-[12px] font-medium opacity-90">
                    Cek pembahasannya di bawah ini.
                  </p>
                </div>
              </div>
            ) : (
              <div className="practice-success-box rounded-2xl px-4 py-3 flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 stroke-[3]" />
                </span>
                <div>
                  <p className="text-[13px] font-extrabold">Mantap! Jawaban kamu tepat.</p>
                </div>
              </div>
            )}

            <div className="practice-idiom-box rounded-2xl px-4 py-3 flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="text-[12.5px] sm:text-[13px] font-medium leading-relaxed">
                {currentQuestion.explanation}
              </p>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="w-full py-3.5 px-5 rounded-full font-extrabold text-[14.5px] bg-[#111827] hover:bg-[#1f2937] text-white shadow-md flex items-center justify-center gap-2 btn-tactile btn-shimmer"
            >
              <span>
                {currentIndex < totalQuestions - 1 ? 'Soal Berikutnya' : 'Lihat Hasil Level'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
