import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Volume2,
  Square,
  Quote,
  Link2,
  ArrowRight,
  Gauge,
} from 'lucide-react';
import { speakText, stopSpeech } from '../../services/speech';

function normalizeLookupToken(token) {
  return String(token || '')
    .replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '')
    .trim()
    .toLowerCase();
}

function triggerQuickVocabLookup(rawToken) {
  const word = normalizeLookupToken(rawToken);
  if (!word || word.length < 2) return;
  window.dispatchEvent(
    new CustomEvent('ranglish_quick_vocab_lookup', {
      detail: { word },
    })
  );
}

function escapeRegexStr(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderInteractivePassage(passage, keyWords = [], linkingWord = null) {
  if (!passage) return null;
  const multiPhrases = [];
  const keyPhraseSet = new Set();
  const keyWordSet = new Set();

  for (const k of keyWords) {
    const raw = String(k?.word || '').trim();
    const norm = raw.toLowerCase();
    if (!norm) continue;
    keyPhraseSet.add(norm);
    keyWordSet.add(normalizeLookupToken(raw));
    if (raw.includes(' ') || raw.includes('-')) {
      multiPhrases.push(raw);
    }
  }

  const linkRaw = String(linkingWord?.word || '').trim();
  const linkNorm = linkRaw.toLowerCase();
  const linkingTarget = normalizeLookupToken(linkRaw);
  if (linkRaw && (linkRaw.includes(' ') || linkRaw.includes('-'))) {
    multiPhrases.push(linkRaw);
  }

  multiPhrases.sort((a, b) => b.length - a.length);
  const phrasePart =
    multiPhrases.length > 0 ? `${multiPhrases.map(escapeRegexStr).join('|')}|` : '';
  const splitRegex = new RegExp(`(${phrasePart}[A-Za-z]+(?:['’-][A-Za-z]+)*)`, 'gi');

  return passage.split(splitRegex).map((part, idx) => {
    if (!part) return null;
    const exactLower = part.trim().toLowerCase();
    const clean = normalizeLookupToken(part);
    if (!clean || clean.length < 2 || !/^[A-Za-z]/.test(part)) {
      return <React.Fragment key={`txt-${idx}`}>{part}</React.Fragment>;
    }

    const isKeyWord = keyPhraseSet.has(exactLower) || keyWordSet.has(clean);
    const isLinking = Boolean(
      (linkNorm && exactLower === linkNorm) || (linkingTarget && clean === linkingTarget)
    );

    let tokenStyle =
      'hover:bg-[#5842f5]/15 hover:text-[#5842f5] rounded px-0.5 transition-colors cursor-pointer';
    if (isKeyWord) {
      tokenStyle =
        'text-[#5842f5] dark:text-[#a59bff] font-bold underline decoration-dotted underline-offset-4 hover:bg-[#5842f5]/15 rounded px-0.5 transition-colors cursor-pointer';
    } else if (isLinking) {
      tokenStyle =
        'text-emerald-600 dark:text-emerald-400 font-bold underline decoration-dotted underline-offset-4 hover:bg-emerald-500/15 rounded px-0.5 transition-colors cursor-pointer';
    }

    const lookupQuery = exactLower.includes(' ') ? exactLower : part;

    return (
      <button
        key={`tok-${idx}`}
        type="button"
        onClick={() => triggerQuickVocabLookup(lookupQuery)}
        title={`Klik untuk arti "${exactLower}"`}
        aria-label={`Cari arti ${part}`}
        className={`inline text-left focus:outline-none focus:ring-1 focus:ring-[#5842f5]/50 ${tokenStyle}`}
      >
        {part}
      </button>
    );
  });
}

export default function LessonCard({
  level,
  onBackToLadder,
  onStartQuiz,
}) {
  const [playingKey, setPlayingKey] = useState(null);
  const [speechRate, setSpeechRate] = useState(1.0);

  useEffect(() => {
    setPlayingKey(null);
    stopSpeech();
    return () => stopSpeech();
  }, [level?.id]);

  const handleToggleSpeak = (key, text) => {
    if (playingKey === key) {
      stopSpeech();
      setPlayingKey(null);
      return;
    }
    setPlayingKey(key);
    speakText(text, {
      rate: speechRate,
      onEnd: () => setPlayingKey(null),
      onError: () => setPlayingKey(null),
    });
  };

  return (
    <div className="theme-bg-card border theme-border rounded-3xl theme-card-shadow overflow-hidden animate-fade-in">
      {/* Header */}
      <div className="px-5 pt-5 pb-4 border-b theme-border-subtle">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onBackToLadder();
              }}
              aria-label="Kembali ke peta level"
              className="w-9 h-9 rounded-full theme-bg-subtle border theme-border flex items-center justify-center theme-text-main hover:border-[#5842f5] transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <p className="text-[10.5px] font-extrabold tracking-wider uppercase theme-text-faint truncate">
                {level.levelLabel}
              </p>
              <h2 className="text-lg font-extrabold theme-text-main truncate flex items-center gap-1.5">
                <span>{level.emoji}</span>
                <span>{level.topic}</span>
              </h2>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold theme-bg-subtle theme-text-muted border theme-border shrink-0">
            5 soal
          </span>
        </div>

        {/* Thin amber accent bar */}
        <div className="w-full h-1 rounded-full theme-bg-subtle mt-4 overflow-hidden">
          <div className="h-full w-1/5 rounded-full bg-amber-400" />
        </div>
      </div>

      {/* Body */}
      <div className="p-5 space-y-5">
        {/* Reading Passage Box */}
        <div className="rounded-2xl border theme-border theme-bg-subtle/60 p-4">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10.5px] font-extrabold tracking-wider uppercase theme-text-faint">
                READING PASSAGE
              </span>
              <span className="text-[10.5px] font-semibold text-[#5842f5] bg-[#5842f5]/10 border border-[#5842f5]/20 px-2 py-0.5 rounded-full">
                Klik kata mana saja untuk arti instan
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const nextRate = speechRate === 1.0 ? 0.75 : 1.0;
                  setSpeechRate(nextRate);
                  if (playingKey === 'passage') {
                    stopSpeech();
                    speakText(level.passage, {
                      rate: nextRate,
                      onEnd: () => setPlayingKey(null),
                      onError: () => setPlayingKey(null),
                    });
                  }
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold theme-bg-card border theme-border theme-text-muted hover:theme-text-main transition"
                title="Ubah kecepatan suara"
              >
                <Gauge className="w-3 h-3 text-[#5842f5]" />
                <span>{speechRate === 1.0 ? '1.0x' : '0.75x'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleSpeak('passage', level.passage)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border btn-tactile ${
                  playingKey === 'passage'
                    ? 'bg-[#5842f5] text-white border-[#5842f5]'
                    : 'theme-bg-card theme-text-main theme-border hover:border-[#5842f5]'
                }`}
              >
                {playingKey === 'passage' ? (
                  <>
                    <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                      <span className="w-0.5 h-full bg-white rounded-full animate-eq-bar" style={{ animationDelay: '0ms' }} />
                      <span className="w-0.5 h-full bg-white rounded-full animate-eq-bar" style={{ animationDelay: '150ms' }} />
                      <span className="w-0.5 h-full bg-white rounded-full animate-eq-bar" style={{ animationDelay: '300ms' }} />
                    </span>
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#5842f5]" />
                    <span>Dengarkan</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <p className="text-[14.5px] sm:text-[15px] leading-relaxed theme-text-main font-medium">
            {renderInteractivePassage(level.passage, level.keyWords, level.linkingWord)}
          </p>
        </div>

        {/* KEY WORDS Section */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-[11px] font-extrabold tracking-wider uppercase theme-text-faint">
              KEY WORDS
            </h3>
            <span className="text-[11px] theme-text-faint font-medium">
              Klik ikon speaker untuk dengar pelafalan
            </span>
          </div>

          <div className="space-y-2">
            {level.keyWords.map((kw, idx) => {
              const speakKey = `kw-${kw.word}`;
              const isPlaying = playingKey === speakKey;

              return (
                <div
                  key={kw.word}
                  style={{ '--stagger': idx }}
                  className="stagger-item card-interactive flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border theme-border theme-bg-card"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleToggleSpeak(speakKey, kw.word)}
                      aria-label={`Dengarkan kata ${kw.word}`}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition ${
                        isPlaying
                          ? 'bg-[#5842f5] text-white'
                          : 'theme-bg-subtle text-[#5842f5] hover:bg-[#5842f5]/15'
                      }`}
                    >
                      {isPlaying ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => triggerQuickVocabLookup(kw.word)}
                      title={`Buka kamus cepat "${kw.word}"`}
                      className="min-w-0 text-left hover:opacity-80 transition cursor-pointer"
                    >
                      <p className="text-[14px] font-extrabold theme-text-main leading-tight hover:text-[#5842f5] transition-colors">
                        {kw.word}
                      </p>
                      {kw.phonetic && (
                        <p className="text-[11px] theme-text-faint font-medium">
                          /{kw.phonetic}/
                        </p>
                      )}
                      {kw.example && (
                        <p className="text-[11.5px] theme-text-muted italic mt-0.5 leading-snug">
                          “{kw.example}”
                        </p>
                      )}
                    </button>
                  </div>

                  <span className="text-[12.5px] sm:text-[13px] theme-text-muted font-medium text-right max-w-[54%]">
                    {kw.meaning}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* IDIOM Card */}
        <div className="practice-idiom-box rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
              <Quote className="w-3.5 h-3.5" />
              <span>IDIOM</span>
            </div>

            <button
              type="button"
              onClick={() =>
                handleToggleSpeak('idiom', `${level.idiom.phrase}. ${level.idiom.example}`)
              }
              aria-label="Dengarkan idiom"
              className="p-1.5 rounded-lg bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 transition"
            >
              {playingKey === 'idiom' ? (
                <Square className="w-3 h-3 fill-current" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <p className="text-[14.5px] font-extrabold">
            {level.idiom.phrase} — <span className="font-semibold">{level.idiom.meaning}</span>
          </p>
          <p className="text-[13px] italic opacity-90">{level.idiom.example}</p>
        </div>

        {/* LINKING WORD Card */}
        <div className="practice-linking-box rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
              <Link2 className="w-3.5 h-3.5" />
              <span>LINKING WORD</span>
            </div>

            <button
              type="button"
              onClick={() =>
                handleToggleSpeak('linking', `${level.linkingWord.word}. ${level.linkingWord.example}`)
              }
              aria-label="Dengarkan linking word"
              className="p-1.5 rounded-lg bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 transition"
            >
              {playingKey === 'linking' ? (
                <Square className="w-3 h-3 fill-current" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <p className="text-[14.5px] font-extrabold">
            {level.linkingWord.word}{' '}
            <span className="text-[12.5px] font-semibold opacity-85">
              ({level.linkingWord.functionLabel})
            </span>
          </p>
          <p className="text-[13px] italic opacity-90">{level.linkingWord.example}</p>
        </div>

        {/* Footer CTA */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onStartQuiz();
            }}
            className="w-full py-3.5 px-5 rounded-full font-extrabold text-[14.5px] bg-[#111827] hover:bg-[#1f2937] text-white shadow-md flex items-center justify-center gap-2 btn-tactile btn-shimmer"
          >
            <span>Mulai 5 Soal Latihan</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <p className="text-center text-[11.5px] theme-text-muted font-medium mt-2">
            Minimal 3 jawaban benar untuk membuka level berikutnya
          </p>
        </div>
      </div>
    </div>
  );
}
