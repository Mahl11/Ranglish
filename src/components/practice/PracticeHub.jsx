import React, { useState, useEffect } from 'react';
import { PRACTICE_STAGES, PRACTICE_LEVELS } from '../../data/practiceLevels';
import {
  getPracticeProgress,
  getNextUnlockedLevelId,
  recordLevelAttempt,
} from '../../services/practiceStorage';
import { stopSpeech } from '../../services/speech';
import LearningLadder from './LearningLadder';
import LessonCard from './LessonCard';
import QuizEngine from './QuizEngine';
import LevelResult from './LevelResult';

export default function PracticeHub() {
  const [progress, setProgress] = useState(() => getPracticeProgress());
  const [selectedLevelId, setSelectedLevelId] = useState(() =>
    getNextUnlockedLevelId(getPracticeProgress(), PRACTICE_LEVELS.length)
  );
  // Desktop starts with active lesson open alongside ladder; mobile starts on 'ladder'
  const [mobileShowCard, setMobileShowCard] = useState(false);
  const [stageView, setStageView] = useState('lesson'); // 'lesson' | 'quiz' | 'result'
  const [quizAnswers, setQuizAnswers] = useState([]);

  useEffect(() => {
    const syncProgress = () => {
      setProgress(getPracticeProgress());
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
    setSelectedLevelId(levelId);
    setStageView('lesson');
    setQuizAnswers([]);
    setMobileShowCard(true);
  };

  const handleBackToLadder = () => {
    stopSpeech();
    setStageView('lesson');
    setMobileShowCard(false);
  };

  const handleStartQuiz = () => {
    stopSpeech();
    setQuizAnswers([]);
    setStageView('quiz');
  };

  const handleCompleteQuiz = (answers) => {
    stopSpeech();
    const score = answers.filter((a) => a.isCorrect).length;
    const updated = recordLevelAttempt(currentLevel.id, score, currentLevel.questions.length);
    setProgress(updated);
    setQuizAnswers(answers);
    setStageView('result');
  };

  const handleTryAgain = () => {
    stopSpeech();
    setQuizAnswers([]);
    setStageView('lesson');
  };

  const handleGoNextLevel = () => {
    if (!nextLevel) return;
    handleSelectLevel(nextLevel.id);
  };

  const activeLevelProgress = progress?.levels?.[String(currentLevel.id)];

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold theme-text-main tracking-tight">
          Program Latihan
        </h1>
        <p className="text-xs sm:text-sm theme-text-muted font-medium mt-0.5">
          Baca materi singkat, taklukkan 5 soal multi-skill, dan latih speaking 40 detik setiap hari.
        </p>
      </div>

      {/* Responsive Split Layout for Jalur Level */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
        {/* Left: Gamified Learning Ladder */}
        <div className={mobileShowCard ? 'hidden lg:block' : 'block'}>
          <LearningLadder
            stages={PRACTICE_STAGES}
            levels={PRACTICE_LEVELS}
            progress={progress}
            selectedLevelId={currentLevel.id}
            onSelectLevel={handleSelectLevel}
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
              onBackToLesson={() => setStageView('lesson')}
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
    </div>
  );
}
