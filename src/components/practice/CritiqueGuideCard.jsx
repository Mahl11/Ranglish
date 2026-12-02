import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Volume2,
  Square,
  Sparkles,
  ArrowRight,
  MessageSquareHeart,
} from 'lucide-react';
import { CPCS_GUIDE } from '../../data/critiqueCases';
import { speakText, stopSpeech } from '../../services/speech';

export default function CritiqueGuideCard({ onStartPractice }) {
  const [playingKey, setPlayingKey] = useState(null);

  useEffect(() => {
    return () => stopSpeech();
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

  const cleanExampleSpeech = CPCS_GUIDE.sampleContrast.english.replace(/\[[CPCS]\]\s*/g, '');

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Intro Banner */}
      <div className="theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#5842f5]/15 text-[#5842f5]">
          <BookOpen className="w-3.5 h-3.5" />
          <span>Critical Review · Metode C-P-C-S</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-extrabold theme-text-main tracking-tight">
          Cara Mengkritik Film, Kebijakan, &amp; Produk Tanpa Terdengar Kasar
        </h2>
        <p className="text-[13.5px] theme-text-muted leading-relaxed">
          {CPCS_GUIDE.tagline}
        </p>
      </div>

      {/* 4 C-P-C-S Step Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {CPCS_GUIDE.steps.map((step, index) => {
          const speechKey = `cpcs-step-${index}`;
          const isPlaying = playingKey === speechKey;

          return (
            <div
              key={`${step.title}-${index}`}
              className="theme-bg-card border theme-border rounded-3xl p-5 theme-card-shadow flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <span
                    className={`w-10 h-10 rounded-2xl border flex items-center justify-center font-black text-lg shrink-0 ${step.badgeClass}`}
                  >
                    {step.code}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[16px] font-extrabold theme-text-main leading-tight">
                      {step.title}
                    </h3>
                    <p className="text-[12px] font-bold theme-text-muted">
                      {step.indoTitle}
                    </p>
                  </div>
                </div>

                <p className="text-[13px] theme-text-muted leading-relaxed">
                  {step.desc}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleToggleSpeak(speechKey, step.starter.replace(/\.\.\./g, ''))}
                className={`inline-flex items-center justify-between gap-2 px-3 py-2 rounded-2xl text-[12px] font-bold border text-left transition cursor-pointer ${
                  isPlaying
                    ? 'bg-[#5842f5] text-white border-[#5842f5]'
                    : 'theme-bg-subtle theme-border theme-text-main hover:border-[#5842f5]'
                }`}
              >
                <span className="truncate">“{step.starter}”</span>
                {isPlaying ? (
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#5842f5] shrink-0" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Diplomatic Softeners Bank */}
      <div className="theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-3.5">
        <div className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-wider text-[#5842f5]">
          <MessageSquareHeart className="w-4 h-4" />
          <span>Diplomatic Softeners (Klik untuk dengar pelafalan)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CPCS_GUIDE.softeners.map((item, idx) => {
            const key = `softener-${idx}`;
            const isPlaying = playingKey === key;
            return (
              <button
                key={item.phrase}
                type="button"
                onClick={() => handleToggleSpeak(key, item.phrase.replace(/\.\.\./g, ''))}
                className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-start justify-between gap-2 ${
                  isPlaying
                    ? 'bg-[#5842f5] text-white border-[#5842f5]'
                    : 'theme-bg-subtle/70 theme-border hover:border-[#5842f5]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[12.5px] font-extrabold leading-snug">
                    {item.phrase}
                  </p>
                  <p
                    className={`text-[11px] font-medium mt-0.5 ${
                      isPlaying ? 'text-white/85' : 'theme-text-muted'
                    }`}
                  >
                    {item.meaning}
                  </p>
                </div>
                {isPlaying ? (
                  <Square className="w-3.5 h-3.5 fill-current shrink-0 mt-0.5" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#5842f5] shrink-0 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Contrasting ID vs EN Sample + CTA */}
      <div className="theme-bg-card border theme-border rounded-3xl p-5 sm:p-6 theme-card-shadow space-y-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5842f5]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Contoh Lengkap C-P-C-S (Indonesia vs English)</span>
          </div>
          <p className="text-[14.5px] font-extrabold theme-text-main">
            Kasus: {CPCS_GUIDE.sampleContrast.topic}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl theme-bg-subtle border theme-border space-y-1.5">
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider theme-text-faint">
              Alur Pikiran (Bahasa Indonesia)
            </span>
            <p className="text-[12.5px] theme-text-main leading-relaxed font-medium">
              {CPCS_GUIDE.sampleContrast.indo}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#5842f5]/8 border border-[#5842f5]/25 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                Versi Natural English
              </span>
              <button
                type="button"
                onClick={() => handleToggleSpeak('cpcs-full-ex', cleanExampleSpeech)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer ${
                  playingKey === 'cpcs-full-ex'
                    ? 'bg-[#5842f5] text-white border-[#5842f5]'
                    : 'theme-bg-card theme-border text-[#5842f5]'
                }`}
              >
                {playingKey === 'cpcs-full-ex' ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Dengarkan Contoh</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-[12.5px] theme-text-main leading-relaxed font-semibold">
              {CPCS_GUIDE.sampleContrast.english}
            </p>
          </div>
        </div>

        {onStartPractice && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onStartPractice();
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full font-extrabold text-[13.5px] bg-[#111827] hover:bg-[#1f2937] text-white shadow-md transition cursor-pointer btn-tactile"
            >
              <span>Mulai Latihan Critical Review</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
