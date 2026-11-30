import React, { useState, useEffect } from 'react';
import { Mic } from 'lucide-react';
import { getPracticeProgress } from '../../services/practiceStorage';
import { stopSpeech } from '../../services/speech';
import PrepStatementPractice from './PrepStatementPractice';

export default function SpeakingHub() {
  const [progress, setProgress] = useState(() => getPracticeProgress());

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

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
            <Mic className="w-3.5 h-3.5" />
            <span>Speaking · PREP Method</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold theme-text-main tracking-tight">
            Statement Response Practice
          </h1>
          <p className="text-xs sm:text-sm theme-text-muted font-medium mt-0.5">
            Latih menjawab statement Agree / Disagree pakai rumus PREP (Point · Reason · Example · Point).
          </p>
        </div>
      </div>

      <PrepStatementPractice
        progress={progress}
        onProgressUpdated={(updated) => setProgress(updated)}
      />
    </div>
  );
}
