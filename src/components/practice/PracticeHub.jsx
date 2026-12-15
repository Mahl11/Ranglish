import React, { useState, useEffect } from 'react';
import { BookOpen, Map as MapIcon, FileText } from 'lucide-react';
import { PRACTICE_STAGES, PRACTICE_LEVELS } from '../../data/practiceLevels';
import {
  getPracticeProgress,
  getNextUnlockedLevelId,
  recordLevelAttempt,
  isLevelUnlocked,
  getActiveQuizSession,
  saveActiveQuizSession,
  clearActiveQuizSession,
} from '../../services/practiceStorage';
import { stopSpeech } from '../../services/speech';
import { playSfx } from '../../services/soundEngine';
import LearningLadder from './LearningLadder';
import IslandWorldMap from './IslandWorldMap';
import LessonCard from './LessonCard';
import QuizEngine from './QuizEngine';
import LevelResult from './LevelResult';
import ArticleLab from './ArticleLab';

function getValidSavedQuizSession() {
  const saved = getActiveQuizSession();
  if (saved && PRACTICE_LEVELS.some((lvl) => lvl.id === saved.levelId)) {
    return saved;
  }
  return null;
}

export default function PracticeHub() {
  const [progress, setProgress] = useState(() => getPracticeProgress());
  const [selectedLevelId, setSelectedLevelId] = useState(() => {
    const saved = getValidSavedQuizSession();
    if (saved) return saved.levelId;
    return getNextUnlockedLevelId(getPracticeProgress(), PRACTICE_LEVELS.length);
  });
  // 'study' = split island trail + lesson card | 'world' = full 10-island sky overview
  const [viewMode, setViewMode] = useState('study');
  // Desktop starts with active lesson open alongside ladder; mobile starts on 'ladder'
  const [mobileShowCard, setMobileShowCard] = useState(() => Boolean(getValidSavedQuizSession()));
  const [stageView, setStageView] = useState(() =>
    getValidSavedQuizSession() ? 'quiz' : 'lesson'
  ); // 'lesson' | 'quiz' | 'result'
  const [quizAnswers, setQuizAnswers] = useState([]);

  useEffect(() => {
    const syncProgress = () => {
      const nextProgress = getPracticeProgress();
      setProgress(nextProgress);
      setSelectedLevelId((prevId) => {
        if (isLevelUnlocked(prevId, nextProgress)) return prevId;
        clearActiveQuizSession();
        setStageView('lesson');
        setQuizAnswers([]);
        setMobileShowCard(false);
        return getNextUnlockedLevelId(nextProgress, PRACTICE_LEVELS.length);
      });
    };
    window.addEventListener('ranglish_practice_changed', syncProgress);
    return () => {
      window.removeEventListener('ranglish_practice_changed', syncProgress);
      stopSpeech();
    };
  }, []);

  const currentLevel =
    PRACTICE_LEVELS.find((lvl) => lvl.id === selectedLevelId) || PRACTICE_LEVELS[0];
  const nextLevel = PRACTICE_LEVELS.find((lvl) => lvl.id === currentLevel.id + 1);

  const handleSelectLevel = (levelId) => {
    stopSpeech();
    clearActiveQuizSession();
    setSelectedLevelId(levelId);
    setStageView('lesson');
    setQuizAnswers([]);
    setMobileShowCard(true);
  };

  const handleBackToLadder = () => {
    stopSpeech();
    clearActiveQuizSession();
    setStageView('lesson');
    setMobileShowCard(false);
  };

  const handleStartQuiz = () => {
    stopSpeech();
    setQuizAnswers([]);
    saveActiveQuizSession({
      levelId: currentLevel.id,
      stageView: 'quiz',
      currentIndex: 0,
      selectedKey: null,
      answers: [],
      mobileShowCard: true,
    });
    setStageView('quiz');
  };

  const handleCompleteQuiz = (answers) => {
    stopSpeech();
    clearActiveQuizSession();
    const score = answers.filter((a) => a.isCorrect).length;
    const updated = recordLevelAttempt(currentLevel.id, score, currentLevel.questions.length);
    setProgress(updated);
    setQuizAnswers(answers);
    setStageView('result');
  };

  const handleTryAgain = () => {
    stopSpeech();
    clearActiveQuizSession();
    setQuizAnswers([]);
    setStageView('lesson');
  };

  const handleGoNextLevel = () => {
    if (!nextLevel) return;
    handleSelectLevel(nextLevel.id);
  };

  const handleSelectStageFromMap = (stageId) => {
    const stageLevels = PRACTICE_LEVELS.filter((lvl) => lvl.stageId === stageId);
    const targetLevel =
      stageLevels.find(
        (lvl) => isLevelUnlocked(lvl.id, progress) && !progress?.levels?.[String(lvl.id)]?.passed
      ) ||
      stageLevels.find((lvl) => isLevelUnlocked(lvl.id, progress)) ||
      stageLevels[0];

    if (targetLevel) {
      handleSelectLevel(targetLevel.id);
    }
    setViewMode('study');
  };

  const activeLevelProgress = progress?.levels?.[String(currentLevel.id)];

  return (
    <div className="space-y-5">
      {/* Page Title + View Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold theme-text-main tracking-tight">
            Program Latihan
          </h1>
          <p className="text-xs sm:text-sm theme-text-muted font-medium mt-0.5">
            Baca materi singkat, bedah artikel akademik, dan taklukkan kuis multi-skill setiap hari.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center p-1 rounded-2xl sm:rounded-full theme-bg-subtle border theme-border shrink-0 gap-0.5">
          <button
            type="button"
            onClick={() => {
              if (viewMode !== 'study') {
                stopSpeech();
                playSfx('click');
              }
              setViewMode('study');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
              viewMode === 'study'
                ? 'bg-[#5842f5] text-white shadow-xs'
                : 'theme-text-muted hover:theme-text-main'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Mode Belajar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (viewMode !== 'world') {
                stopSpeech();
                playSfx('click');
              }
              setViewMode('world');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
              viewMode === 'world'
                ? 'bg-[#5842f5] text-white shadow-xs'
                : 'theme-text-muted hover:theme-text-main'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Peta 10 Pulau</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (viewMode !== 'article') {
                stopSpeech();
                playSfx('click');
              }
              setViewMode('article');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
              viewMode === 'article'
                ? 'bg-[#5842f5] text-white shadow-xs'
                : 'theme-text-muted hover:theme-text-main'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Bedah Artikel</span>
          </button>
        </div>
      </div>

      {viewMode === 'article' ? (
        <ArticleLab />
      ) : viewMode === 'world' ? (
        <IslandWorldMap
          stages={PRACTICE_STAGES}
          levels={PRACTICE_LEVELS}
          progress={progress}
          activeStageId={currentLevel.stageId}
          onSelectStage={handleSelectStageFromMap}
          onCloseToStudy={() => setViewMode('study')}
        />
      ) : (
        /* Responsive Split Layout for Jalur Pulau & Level */
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
          {/* Left: Gamified Floating Islands Ladder */}
          <div className={mobileShowCard ? 'hidden lg:block' : 'block'}>
            <LearningLadder
              stages={PRACTICE_STAGES}
              levels={PRACTICE_LEVELS}
              progress={progress}
              selectedLevelId={currentLevel.id}
              onSelectLevel={handleSelectLevel}
              onOpenWorldMap={() => setViewMode('world')}
            />
          </div>

          {/* Right: Active Stage Card (Lesson -> Quiz -> Result & Speaking) */}
          <div className={mobileShowCard ? 'block' : 'hidden lg:block'}>
            {stageView === 'lesson' && (
              <LessonCard
                level={currentLevel}
                onBackToLadder={handleBackToLadder}
                onStartQuiz={handleStartQuiz}
              />
            )}

            {stageView === 'quiz' && (
              <QuizEngine
                level={currentLevel}
                onBackToLesson={() => {
                  clearActiveQuizSession();
                  setStageView('lesson');
                }}
                onCompleteQuiz={handleCompleteQuiz}
              />
            )}

            {stageView === 'result' && (
              <LevelResult
                level={currentLevel}
                answers={quizAnswers}
                hasNextLevel={Boolean(nextLevel)}
                nextLevelId={nextLevel?.id}
                speakingRating={activeLevelProgress?.speakingRating}
                onTryAgain={handleTryAgain}
                onBackToLadder={handleBackToLadder}
                onGoNextLevel={handleGoNextLevel}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
