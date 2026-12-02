import React, { useState, useEffect } from 'react';
import { Mic, MessageSquare, Scale } from 'lucide-react';
import { getPracticeProgress } from '../../services/practiceStorage';
import { stopSpeech } from '../../services/speech';
import { playSfx } from '../../services/soundEngine';
import PrepStatementPractice from './PrepStatementPractice';
import CritiquePractice from './CritiquePractice';

export default function SpeakingHub() {
  const [progress, setProgress] = useState(() => getPracticeProgress());
  const [speakingMode, setSpeakingMode] = useState('prep'); // 'prep' | 'cpcs'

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

  const handleSwitchMode = (nextMode) => {
    if (nextMode === speakingMode) return;
    stopSpeech();
    playSfx('click');
    setSpeakingMode(nextMode);
  };

  const isCritique = speakingMode === 'cpcs';

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Page Header + Method Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
            <Mic className="w-3.5 h-3.5" />
            <span>{isCritique ? 'Speaking · C-P-C-S Method' : 'Speaking · PREP Method'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold theme-text-main tracking-tight">
            {isCritique ? 'Critical Review Practice' : 'Statement Response Practice'}
          </h1>
          <p className="text-xs sm:text-sm theme-text-muted font-medium mt-0.5">
            {isCritique
              ? 'Latih mengkritik film, kebijakan, atau produk secara diplomatis pakai C-P-C-S (Context · Praise · Critique · Suggest).'
              : 'Latih menjawab statement Agree / Disagree pakai rumus PREP (Point · Reason · Example · Point).'}
          </p>
        </div>

        {/* Mode Switcher: PREP Formula vs Critical Review (C-P-C-S) */}
        <div className="inline-flex items-center p-1 rounded-full theme-bg-subtle border theme-border self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => handleSwitchMode('prep')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
              !isCritique
                ? 'bg-[#5842f5] text-white shadow-xs'
                : 'theme-text-muted hover:theme-text-main'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>PREP Formula</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchMode('cpcs')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
              isCritique
                ? 'bg-[#5842f5] text-white shadow-xs'
                : 'theme-text-muted hover:theme-text-main'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Critical Review (C-P-C-S)</span>
          </button>
        </div>
      </div>

      {isCritique ? (
        <CritiquePractice
          progress={progress}
          onProgressUpdated={(updated) => setProgress(updated)}
        />
      ) : (
        <PrepStatementPractice
          progress={progress}
          onProgressUpdated={(updated) => setProgress(updated)}
        />
      )}
    </div>
  );
}
