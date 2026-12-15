import React, { useState, useMemo } from 'react';
import {
  Star,
  Volume2,
  VolumeX,
  ArrowRight,
  Flame,
  BookOpen,
  GraduationCap,
  X,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { speakText, stopSpeech } from '../../services/speech';
import { normalizeVocabKey } from '../../services/storage';
import { classifyText } from '../../utils/textClassifier';
import { generateSentencePhonetics } from '../../utils/sentenceTranslator';

const CATEGORY_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'word', label: 'Kata' },
  { id: 'phrase', label: 'Frasa / Idiom' },
  { id: 'sentence', label: 'Kalimat' },
  { id: 'song', label: 'Lagu' },
  { id: 'movie', label: 'Film' },
];

function formatReadablePhonetic(word, rawCaraBaca) {
  const clean = String(rawCaraBaca || '').replace(/^\/+|\/+$/g, '').trim();
  if (clean && !/[əɔɪʊɛæʌɑʃʒθðŋːˈˌ]/.test(clean)) {
    return clean;
  }
  return generateSentencePhonetics(word || '');
}

export default function VocabVaultPanel({
  historyItems = [],
  stats,
  streak = 0,
  onSelectItem,
  onToggleFavorite,
  onStartReview,
  onClose,
}) {
  const [activeSubTab, setActiveSubTab] = useState('collection');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showAllRows, setShowAllRows] = useState(false);
  const [playingWordKey, setPlayingWordKey] = useState(null);

  const favoritesSet = stats?.favoritesSet || new Set();
  const masteryMap = stats?.masteryMap || {};

  const dedupedItems = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const item of historyItems) {
      if (!item || !item.arti) continue;
      const label = String(item.teks_asli || item.word || '').trim();
      const key = normalizeVocabKey(label);
      if (!key || seen.has(key)) continue;
      seen.add(key);

      const cls =
        item.sourceType === 'song'
          ? { type: 'song', label: 'LAGU', color: 'bg-pink-500/15 text-pink-600 dark:text-pink-300 border-pink-500/30' }
          : classifyText(label);

      list.push({
        key,
        label,
        item,
        categoryType: cls.type || 'word',
        categoryLabel: cls.label || 'KATA',
        categoryColor: cls.color || 'bg-[#5842f5]/10 text-[#5842f5] border-[#5842f5]/25',
        isFav: favoritesSet.has(key),
        isMastered: masteryMap[key]?.status === 'mastered',
        phonetic: formatReadablePhonetic(label, item.cara_baca),
      });
    }
    return list;
  }, [historyItems, favoritesSet, masteryMap]);

  const filteredItems = useMemo(() => {
    return dedupedItems.filter((entry) => {
      if (activeSubTab === 'favorites' && !entry.isFav) return false;
      if (categoryFilter === 'all') return true;
      if (categoryFilter === 'phrase') {
        return (
          entry.categoryType === 'phrase' ||
          entry.categoryType === 'idiom' ||
          entry.categoryType === 'slang'
        );
      }
      return entry.categoryType === categoryFilter;
    });
  }, [dedupedItems, activeSubTab, categoryFilter]);

  const visibleItems = showAllRows ? filteredItems : filteredItems.slice(0, 8);

  const handleToggleSpeak = (key, wordText) => {
    if (playingWordKey === key) {
      stopSpeech();
      setPlayingWordKey(null);
      return;
    }
    setPlayingWordKey(key);
    speakText(wordText, {
      rate: 1.0,
      onEnd: () => setPlayingWordKey(null),
      onError: () => setPlayingWordKey(null),
    });
  };

  const percent = stats?.masteryPercent ?? 0;
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5 animate-slide-up">
      {/* Left Column: Koleksi Kamu & Favorit */}
      <div className="theme-bg-card border theme-border rounded-[22px] p-4 sm:p-5 theme-card-shadow space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center p-1 rounded-2xl theme-bg-subtle border theme-border">
            <button
              type="button"
              onClick={() => setActiveSubTab('collection')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                activeSubTab === 'collection'
                  ? 'bg-[#5842f5] text-white shadow-xs'
                  : 'theme-text-muted hover:theme-text-main'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Koleksi Kamu ({stats?.totalWords ?? 0})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('favorites')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                activeSubTab === 'favorites'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'theme-text-muted hover:theme-text-main'
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              <span>Favorit ({stats?.favoriteCount ?? 0})</span>
            </button>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                setPlayingWordKey(null);
                onClose();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold theme-bg-subtle border theme-border theme-text-muted hover:theme-text-main transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Sembunyikan</span>
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORY_FILTERS.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  setShowAllRows(false);
                }}
                className={`px-3 py-1 rounded-full text-[11.5px] font-bold border transition cursor-pointer ${
                  active
                    ? 'bg-[#5842f5]/15 text-[#5842f5] border-[#5842f5]/40'
                    : 'theme-bg-subtle theme-border theme-text-muted hover:theme-text-main'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Word Rows */}
        {visibleItems.length > 0 ? (
          <div className="space-y-2.5">
            {visibleItems.map((entry) => {
              const isPlaying = playingWordKey === entry.key;
              return (
                <div
                  key={entry.key}
                  className="p-3 sm:p-3.5 rounded-2xl theme-bg-subtle/70 border theme-border hover:border-[#5842f5]/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleToggleSpeak(entry.key, entry.label)}
                      aria-label={`Dengarkan pelafalan ${entry.label}`}
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 transition cursor-pointer ${
                        isPlaying
                          ? 'bg-[#5842f5] text-white border-[#5842f5]'
                          : 'theme-bg-card theme-border text-[#5842f5] hover:border-[#5842f5]'
                      }`}
                    >
                      {isPlaying ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-extrabold theme-text-main truncate max-w-[220px]">
                          {entry.label}
                        </span>
                        {entry.phonetic && (
                          <span className="text-[11px] font-mono text-[#5842f5] font-semibold">
                            /{entry.phonetic}/
                          </span>
                        )}
                        <span
                          className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-md border ${entry.categoryColor}`}
                        >
                          {entry.categoryLabel}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-md border ${
                            entry.isMastered
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : 'theme-bg-card theme-text-faint theme-border'
                          }`}
                        >
                          {entry.isMastered && <CheckCircle2 className="w-2.5 h-2.5" />}
                          <span>{entry.isMastered ? 'Dikuasai' : 'Belajar'}</span>
                        </span>
                      </div>

                      <p className="text-xs theme-text-muted line-clamp-2 leading-snug">
                        {entry.item.arti}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite?.(entry.label)}
                      aria-label={
                        entry.isFav
                          ? `Hapus ${entry.label} dari favorit`
                          : `Simpan ${entry.label} ke favorit`
                      }
                      className={`p-2 rounded-xl border transition cursor-pointer ${
                        entry.isFav
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-500'
                          : 'theme-bg-card theme-border theme-text-faint hover:text-amber-500 hover:border-amber-500/40'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${entry.isFav ? 'fill-amber-500' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectItem?.(entry.item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#5842f5] hover:bg-[#4338ca] text-white text-xs font-extrabold transition cursor-pointer shadow-xs"
                    >
                      <span>Lihat Detail</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredItems.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllRows((prev) => !prev)}
                className="w-full py-2 rounded-xl theme-bg-subtle border theme-border text-xs font-extrabold text-[#5842f5] hover:border-[#5842f5]/40 transition cursor-pointer"
              >
                {showAllRows
                  ? 'Tampilkan Lebih Ringkas'
                  : `Tampilkan Semua (${filteredItems.length} kata)`}
              </button>
            )}
          </div>
        ) : (
          <div className="p-6 rounded-2xl theme-bg-subtle border border-dashed theme-border text-center space-y-1.5">
            <p className="text-xs sm:text-[13px] font-bold theme-text-main">
              {activeSubTab === 'favorites'
                ? 'Belum ada kata favorit — klik ikon ⭐ di kata yang mau kamu simpan untuk direview!'
                : 'Belum ada kosakata di kategori ini.'}
            </p>
            <p className="text-[11.5px] theme-text-muted">
              Cari kata di atas atau klik ⭐ pada kartu kata mana saja untuk menyusun koleksi pribadimu.
            </p>
          </div>
        )}
      </div>

      {/* Right Column: Progress Kamu (100% Honest Widget) */}
      <div className="theme-bg-card border theme-border rounded-[22px] p-5 theme-card-shadow flex flex-col justify-between gap-4 h-fit">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold theme-text-main flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-[#5842f5]" />
              <span>Progress Kamu</span>
            </h3>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#5842f5]/10 text-[#5842f5] border border-[#5842f5]/25">
              Jujur · Recall
            </span>
          </div>

          {/* Honest SVG Mastery Ring */}
          <div className="flex flex-col items-center justify-center py-2">
            <div className="relative w-24 h-24 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-slate-200 dark:text-slate-700/60"
                />
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  stroke="#5842f5"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-black theme-text-main leading-none">
                  {percent}%
                </span>
              </div>
            </div>
            <p className="text-xs font-extrabold theme-text-main mt-1">
              Kosakata Dikuasai ({stats?.masteredCount ?? 0}/{stats?.totalWords ?? 0})
            </p>
            <p className="text-[10.5px] theme-text-faint text-center mt-0.5">
              Naik saat kamu lulus Review 1 Menit
            </p>
          </div>

          {/* 3 Clean Stat Rows */}
          <div className="space-y-2 pt-2 border-t theme-border-subtle">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 theme-text-muted font-semibold">
                <BookOpen className="w-3.5 h-3.5 text-[#5842f5]" />
                <span>Total Kata</span>
              </span>
              <span className="font-extrabold theme-text-main">{stats?.totalWords ?? 0}</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 theme-text-muted font-semibold">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>Streak Belajar</span>
              </span>
              <span className="font-extrabold theme-text-main">{streak} hari</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 theme-text-muted font-semibold">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span>Kata Favorit</span>
              </span>
              <span className="font-extrabold theme-text-main">{stats?.favoriteCount ?? 0}</span>
            </div>
          </div>
        </div>

        {/* Review CTA */}
        <button
          type="button"
          onClick={onStartReview}
          disabled={!historyItems || historyItems.length === 0}
          className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-[#5842f5] to-indigo-600 hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md shadow-indigo-500/20 transition active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Mulai Review 1 Menit</span>
          {stats?.dueReviewItems?.length > 0 && (
            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-black">
              {stats.dueReviewItems.length}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
