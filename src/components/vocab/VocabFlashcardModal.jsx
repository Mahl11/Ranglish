import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Volume2,
  VolumeX,
  Star,
  Check,
  RotateCcw,
  GraduationCap,
  Flame,
  Eye,
} from 'lucide-react';
import { speakText, stopSpeech } from '../../services/speech';
import {
  normalizeVocabKey,
  recordVocabReviewResult,
  getVocabProgressStats,
} from '../../services/storage';
import { touchLearningStreak, getEffectiveStreak } from '../../services/practiceStorage';
import { playSfx } from '../../services/soundEngine';
import { generateSentencePhonetics } from '../../utils/sentenceTranslator';

function extractReviewExample(penggunaan) {
  if (!Array.isArray(penggunaan) || penggunaan.length === 0) return null;
  const first = penggunaan[0];
  if (!first) return null;
  if (typeof first === 'object') {
    return {
      en: String(first.en || first.sentence || '').trim(),
      id: String(first.id || first.arti || '').trim(),
    };
  }
  let str = String(first).trim();
  const sitMatch = str.match(/^(?:Situasi|Saat|Konteks)[^:]*:\s*(.*)$/is);
  if (sitMatch && sitMatch[1]) {
    str = sitMatch[1].trim();
  }
  const paren = str.match(/^(.*?)\(([^)]+)\)\s*$/);
  if (paren) {
    return { en: paren[1].replace(/^["']+|["']+$/g, '').trim(), id: paren[2].trim() };
  }
  return { en: str.replace(/^["']+|["']+$/g, '').trim(), id: '' };
}

function getReadablePhonetic(word, raw) {
  const clean = String(raw || '').replace(/^\/+|\/+$/g, '').trim();
  if (clean && !/[əɔɪʊɛæʌɑʃʒθðŋːˈˌ]/.test(clean)) return clean;
  return generateSentencePhonetics(word || '');
}

export default function VocabFlashcardModal({
  isOpen,
  onClose,
  items = [],
  favoritesSet = new Set(),
  onReviewComplete,
}) {
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [rememberedCount, setRememberedCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const gradingRef = React.useRef(false);

  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      setIsSpeaking(false);
      gradingRef.current = false;
      return undefined;
    }

    const sessionItems = Array.isArray(items) ? items.slice(0, 5) : [];
    setQueue(sessionItems);
    setIndex(0);
    setRevealed(false);
    setRememberedCount(0);
    setFinished(sessionItems.length === 0);
    gradingRef.current = false;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        stopSpeech();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      stopSpeech();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const currentItem = queue[index] || null;
  const wordLabel = String(currentItem?.teks_asli || currentItem?.word || '').trim();
  const wordKey = normalizeVocabKey(wordLabel);
  const isFav = favoritesSet.has(wordKey);
  const phonetic = getReadablePhonetic(wordLabel, currentItem?.cara_baca);
  const example = extractReviewExample(currentItem?.penggunaan);

  const handleSpeak = () => {
    if (!wordLabel) return;
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakText(wordLabel, {
      rate: 1.0,
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleGrade = (remembered) => {
    if (!wordLabel || gradingRef.current) return;
    gradingRef.current = true;
    stopSpeech();
    setIsSpeaking(false);
    recordVocabReviewResult(wordLabel, remembered);

    let nextRemembered = rememberedCount;
    if (remembered) {
      touchLearningStreak();
      playSfx('correct');
      nextRemembered = rememberedCount + 1;
      setRememberedCount(nextRemembered);
    } else {
      playSfx('click');
    }

    if (index + 1 >= queue.length) {
      setFinished(true);
      playSfx('levelUp');
      onReviewComplete?.();
    } else {
      setIndex((i) => i + 1);
      setRevealed(false);
    }
    setTimeout(() => {
      gradingRef.current = false;
    }, 180);
  };

  const updatedStats = finished ? getVocabProgressStats() : null;
  const currentStreak = finished ? getEffectiveStreak() : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Review Flashcard 1 Menit"
      onClick={() => {
        stopSpeech();
        onClose?.();
      }}
    >
      <div
        className="w-full max-w-md theme-bg-card border theme-border rounded-[26px] shadow-2xl overflow-hidden animate-page-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b theme-border-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#5842f5]/15 text-[#5842f5] border border-[#5842f5]/25 flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold theme-text-main">Review 1 Menit</h3>
              <p className="text-[11px] theme-text-muted">
                {finished
                  ? 'Sesi recall selesai'
                  : `Kartu ${index + 1} dari ${queue.length}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onClose?.();
            }}
            aria-label="Tutup Review"
            className="p-2 rounded-xl theme-bg-subtle border theme-border theme-text-muted hover:theme-text-main transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5">
          {!finished && currentItem ? (
            <>
              {/* Progress Bar */}
              <div className="w-full h-1.5 rounded-full theme-bg-subtle overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#5842f5] to-indigo-500 transition-all duration-300"
                  style={{ width: `${Math.round(((index + 1) / queue.length) * 100)}%` }}
                />
              </div>

              {/* Card Front */}
              <div className="p-5 rounded-2xl theme-bg-subtle border theme-border text-center space-y-3">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {isFav && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      <span>Favorit</span>
                    </span>
                  )}
                </div>

                <h4 className="text-2xl sm:text-[28px] font-black theme-text-main tracking-tight break-words">
                  {wordLabel}
                </h4>

                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {phonetic && (
                    <span className="text-xs font-mono font-bold text-[#5842f5] bg-[#5842f5]/10 border border-[#5842f5]/25 px-2.5 py-1 rounded-full">
                      /{phonetic}/
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleSpeak}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                      isSpeaking
                        ? 'bg-[#5842f5] text-white border-[#5842f5]'
                        : 'theme-bg-card theme-border text-[#5842f5] hover:border-[#5842f5]'
                    }`}
                  >
                    {isSpeaking ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isSpeaking ? 'Stop' : 'Dengar'}</span>
                  </button>
                </div>
              </div>

              {/* Card Back */}
              {!revealed ? (
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    setRevealed(true);
                  }}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#5842f5] hover:bg-[#4338ca] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 transition active:scale-[0.98] cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span>Lihat Arti &amp; Contoh</span>
                </button>
              ) : (
                <div className="space-y-4 animate-fade-in">
                  <div className="p-4 rounded-2xl theme-bg-card border theme-border space-y-2">
                    <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5842f5]">
                      Arti Bahasa Indonesia
                    </p>
                    <p className="text-sm sm:text-base font-bold theme-text-main leading-relaxed">
                      {currentItem.arti}
                    </p>

                    {example?.en && (
                      <div className="pt-2 border-t theme-border-subtle space-y-0.5">
                        <p className="text-xs font-bold theme-text-main">"{example.en}"</p>
                        {example.id && (
                          <p className="text-[11.5px] theme-text-muted">{example.id}</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleGrade(false)}
                      className="py-3 px-4 rounded-2xl theme-bg-subtle border theme-border hover:border-amber-500/50 text-xs font-extrabold theme-text-main flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
                      <span>Masih Ragu</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleGrade(true)}
                      className="py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 transition cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Ingat!</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center space-y-4 py-2 animate-fade-in">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center">
                <Check className="w-7 h-7" />
              </div>

              <div className="space-y-1">
                <h4 className="text-lg font-black theme-text-main">
                  {queue.length > 0
                    ? `${rememberedCount}/${queue.length} kata berhasil diingat!`
                    : 'Belum ada kata untuk direview'}
                </h4>
                <p className="text-xs theme-text-muted">
                  Status penguasaan dan streak belajar kamu sudah diperbarui secara jujur.
                </p>
              </div>

              {updatedStats && (
                <div className="grid grid-cols-2 gap-2.5 text-left">
                  <div className="p-3 rounded-2xl theme-bg-subtle border theme-border">
                    <p className="text-[10.5px] font-bold theme-text-muted">Kosakata Dikuasai</p>
                    <p className="text-base font-black text-[#5842f5]">
                      {updatedStats.masteryPercent}%
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl theme-bg-subtle border theme-border">
                    <p className="text-[10.5px] font-bold theme-text-muted">Streak Belajar</p>
                    <p className="text-base font-black theme-text-main flex items-center gap-1">
                      <Flame className="w-4 h-4 text-amber-500" />
                      <span>{currentStreak} hari</span>
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => onClose?.()}
                className="w-full py-3 rounded-2xl bg-[#5842f5] hover:bg-[#4338ca] text-white text-xs font-extrabold transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
