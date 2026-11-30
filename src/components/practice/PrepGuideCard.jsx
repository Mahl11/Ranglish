import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Volume2,
  Square,
  Lightbulb,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { PREP_GUIDE } from '../../data/prepStatements';
import { speakText, stopSpeech } from '../../services/speech';

const ACCENT_BADGE = {
  indigo: 'bg-[#5842f5] text-white',
  amber: 'bg-amber-500 text-white',
  emerald: 'bg-emerald-500 text-white',
  rose: 'bg-rose-500 text-white',
};

const STANCE_TAG_STYLE = {
  agree: 'practice-success-box',
  disagree: 'practice-error-box',
  depends: 'practice-idiom-box',
};

export default function PrepGuideCard({ onStartPractice }) {
  const [playingKey, setPlayingKey] = useState(null);
  const [exampleSide, setExampleSide] = useState('agree');

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const handleToggleSpeak = (key, text) => {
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

  const activeExample = PREP_GUIDE.fullExample[exampleSide];
  const fullExampleText = [
    activeExample.point,
    activeExample.reason,
    activeExample.example,
    activeExample.wrapUp,
  ].join(' ');

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Intro Banner */}
      <div className="theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#5842f5]/15 text-[#5842f5]">
          <BookOpen className="w-3.5 h-3.5" />
          <span>Materi Inti Speaking & Opini</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-extrabold theme-text-main tracking-tight">
          {PREP_GUIDE.title}
        </h2>
        <p className="text-[13.5px] font-bold text-[#5842f5]">
          {PREP_GUIDE.subtitle}
        </p>
        <p className="text-[13.5px] sm:text-[14px] theme-text-muted leading-relaxed">
          {PREP_GUIDE.intro}
        </p>
      </div>

      {/* 4 PREP Step Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PREP_GUIDE.steps.map((step, index) => {
          const badgeClass = ACCENT_BADGE[step.accent] || ACCENT_BADGE.indigo;

          return (
            <div
              key={`${step.code}-${index}`}
              className="theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <span
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-lg shrink-0 shadow-sm ${badgeClass}`}
                  >
                    {step.code}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[16px] font-extrabold theme-text-main leading-tight">
                      {step.label}
                    </h3>
                    <p className="text-[12px] font-bold theme-text-muted">
                      {step.roleIndo}
                    </p>
                  </div>
                </div>

                <p className="text-[13px] theme-text-muted leading-relaxed">
                  {step.explanation}
                </p>
              </div>

              {/* Clickable Starter Phrases with TTS */}
              <div className="space-y-2">
                <p className="text-[10.5px] font-extrabold tracking-wider uppercase theme-text-faint">
                  Frasa Siap Pakai (Klik untuk dengar)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {step.phrases.map((phrase) => {
                    const key = `guide-${index}-${phrase.text}`;
                    const isPlaying = playingKey === key;

                    return (
                      <button
                        key={phrase.text}
                        type="button"
                        onClick={() => handleToggleSpeak(key, phrase.text.replace(/\.\.\./g, ''))}
                        title={phrase.note}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-bold border text-left transition ${
                          isPlaying
                            ? 'bg-[#5842f5] text-white border-[#5842f5]'
                            : phrase.stance && STANCE_TAG_STYLE[phrase.stance]
                            ? `${STANCE_TAG_STYLE[phrase.stance]} hover:opacity-90`
                            : 'theme-bg-subtle theme-border theme-text-main hover:border-[#5842f5]'
                        }`}
                      >
                        {isPlaying ? (
                          <Square className="w-3 h-3 fill-current shrink-0" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
                        )}
                        <span>{phrase.text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Full Example Card */}
      <div className="theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Contoh Lengkap Penerapan PREP</span>
            </div>
            <p className="text-[15px] sm:text-[16px] font-extrabold theme-text-main mt-1">
              “{PREP_GUIDE.fullExample.statement}”
            </p>
          </div>

          {/* Agree / Disagree Switcher */}
          <div className="inline-flex p-1 rounded-full theme-bg-subtle border theme-border self-start shrink-0">
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                setPlayingKey(null);
                setExampleSide('agree');
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition ${
                exampleSide === 'agree'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'theme-text-muted hover:theme-text-main'
              }`}
            >
              Versi Agree
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                setPlayingKey(null);
                setExampleSide('disagree');
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition ${
                exampleSide === 'disagree'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'theme-text-muted hover:theme-text-main'
              }`}
            >
              Versi Disagree
            </button>
          </div>
        </div>

        {/* Tagged Breakdown Rows */}
        <div className="space-y-2.5">
          {[
            { tag: 'P', title: 'Point', text: activeExample.point, accent: 'indigo' },
            { tag: 'R', title: 'Reason', text: activeExample.reason, accent: 'amber' },
            { tag: 'E', title: 'Example', text: activeExample.example, accent: 'emerald' },
            { tag: 'P', title: 'Wrap-up', text: activeExample.wrapUp, accent: 'rose' },
          ].map((row, idx) => (
            <div
              key={`${row.tag}-${idx}`}
              className="flex items-start gap-3 p-3 rounded-2xl border theme-border theme-bg-subtle/50"
            >
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 mt-0.5 ${ACCENT_BADGE[row.accent]}`}
              >
                {row.tag}
              </span>
              <div className="min-w-0">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider theme-text-faint">
                  {row.title}
                </p>
                <p className="text-[13.5px] sm:text-[14px] theme-text-main font-medium leading-relaxed">
                  {row.text}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => handleToggleSpeak('full-example', fullExampleText)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-[13px] font-extrabold border transition ${
              playingKey === 'full-example'
                ? 'bg-[#5842f5] text-white border-[#5842f5]'
                : 'theme-bg-subtle theme-border theme-text-main hover:border-[#5842f5]'
            }`}
          >
            {playingKey === 'full-example' ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Audio</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-[#5842f5]" />
                <span>Dengarkan Contoh Lengkap</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Tips Anti-Blank + CTA */}
      <div className="practice-idiom-box rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-[14px]">
          <Lightbulb className="w-4 h-4 shrink-0" />
          <span>Tips Anti-Blank Saat Jawab Statement</span>
        </div>

        <ul className="space-y-2">
          {PREP_GUIDE.antiBlankTips.map((tip, i) => (
            <li key={i} className="flex items-start gap-2 text-[13px] font-medium leading-relaxed">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 opacity-85" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>

        {onStartPractice && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onStartPractice();
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full font-extrabold text-[13.5px] bg-[#111827] hover:bg-[#1f2937] text-white shadow-md transition"
            >
              <span>Mulai Latihan Statement</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
