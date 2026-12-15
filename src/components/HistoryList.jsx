import React, { useState, useEffect } from "react";
import {
  History,
  Trash2,
  Volume2,
  VolumeX,
  Search,
  Calendar,
  BookOpen,
  Sparkles,
  AlertCircle,
  Check,
  Copy,
  Share2,
  Filter,
  Layers,
  Film,
  Music,
  MessageSquare,
  ArrowRight,
  Cloud,
  X,
} from "lucide-react";
import {
  getVocabHistory,
  deleteVocabItem,
  clearVocabHistory,
} from "../services/storage";
import { speakText, stopSpeech } from "../services/speech";
import { classifyText } from "../utils/textClassifier";
import CategoryIcon from "./CategoryIcon";
import VocabDetailModal from "./VocabDetailModal";
import {
  isSupabaseConfigured,
  supabase,
} from "../services/supabase";

export default function HistoryList({ onSelectVocab, onHistoryChanged }) {
  const [history, setHistory] = useState(() => getVocabHistory());
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [playingId, setPlayingId] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [selectedVocab, setSelectedVocab] = useState(null);
  const [cloudCount, setCloudCount] = useState(null);

  const fetchCloudCount = async () => {
    if (isSupabaseConfigured() && supabase) {
      try {
        const { count, error } = await supabase
          .from("vocab_bank")
          .select("*", { count: "exact", head: true });
        if (!error && count !== null && count !== undefined) {
          setCloudCount(count);
        }
      } catch (e) {
        // ignore
      }
    }
  };

  const loadHistory = () => {
    setHistory(getVocabHistory());
  };

  useEffect(() => {
    fetchCloudCount();

    const handleUpdate = () => {
      loadHistory();
    };
    const handleCloudReady = () => {
      fetchCloudCount();
    };

    window.addEventListener("ranglish_history_changed", handleUpdate);
    window.addEventListener("ranglish_supabase_ready", handleCloudReady);
    return () => {
      window.removeEventListener("ranglish_history_changed", handleUpdate);
      window.removeEventListener("ranglish_supabase_ready", handleCloudReady);
      stopSpeech();
    };
  }, []);

  const getItemClassification = (item) => {
    if (item?.sourceType === "song" || item?.isSongLyric) {
      return {
        type: "song",
        label: "LAGU",
        color: "bg-pink-500/15 text-pink-600 dark:text-pink-300 border-pink-500/30",
      };
    }
    return classifyText(item?.teks_asli || item?.word || item?.focusPhrase || "");
  };

  const handleDelete = (e, id) => {
    e.stopPropagation();
    if (playingId === id) {
      stopSpeech();
      setPlayingId(null);
    }
    const updated = deleteVocabItem(id);
    setHistory(updated);
    if (onHistoryChanged) onHistoryChanged();
  };

  const handleClearAll = () => {
    if (window.confirm("Yakin mau menghapus semua riwayat kosakata?")) {
      stopSpeech();
      setPlayingId(null);
      clearVocabHistory();
      setHistory([]);
      if (onHistoryChanged) onHistoryChanged();
    }
  };

  const handleCopyAll = () => {
    if (history.length === 0) return;
    const formatted = history
      .map((item, idx) => {
        const cls = getItemClassification(item);
        return `${idx + 1}. [${cls.label}] ${item.teks_asli} ${item.cara_baca ? `(${item.cara_baca})` : ""} - ${item.arti}`;
      })
      .join("\n");

    navigator.clipboard?.writeText?.(
      `📚 RIWAYAT BELAJAR RANGLISH (${history.length} Kosakata):\n\n${formatted}\n\n— Dipelajari via Ranglish (Anak Rantau Edition)`,
    )?.catch?.(() => {});
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleSpeech = (e, item) => {
    e.stopPropagation();
    if (playingId === item.id) {
      stopSpeech();
      setPlayingId(null);
      return;
    }

    speakText(item.teks_asli, {
      lang: "en-US",
      onStart: () => setPlayingId(item.id),
      onEnd: () => setPlayingId(null),
      onError: () => setPlayingId(null),
    });
  };

  // Compute category statistics
  const categoryCounts = {
    all: history.length,
    word: 0,
    phrase: 0,
    movie: 0,
    song: 0,
    sentence: 0,
  };

  history.forEach((item) => {
    const cls = getItemClassification(item);
    if (categoryCounts[cls.type] !== undefined) {
      categoryCounts[cls.type]++;
    }
  });

  const filteredHistory = history.filter((item) => {
    const cls = getItemClassification(item);
    const matchesCategory =
      selectedCategory === "all" || cls.type === selectedCategory;

    const query = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !query ||
      item.teks_asli.toLowerCase().includes(query) ||
      (item.arti && item.arti.toLowerCase().includes(query)) ||
      (item.catatan && item.catatan.toLowerCase().includes(query));

    return matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header & Controls */}
      <div className="theme-bg-card border theme-border rounded-[22px] p-6 theme-card-shadow space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-[#5842f5]/15 text-[#5842f5] border border-[#5842f5]/30">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base sm:text-lg theme-text-main">Riwayat Pencarian Kosakata</h2>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <p className="text-xs theme-text-muted">
                  Tersimpan lokal di browser kamu ({history.length} entri dipelajari)
                </p>
                {isSupabaseConfigured() && (
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full theme-bg-subtle theme-text-muted border theme-border shadow-2xs">
                    <Cloud className="w-3 h-3 text-[#5842f5]" />
                    <span>Cloud Aktif {cloudCount !== null ? `(${cloudCount} kata)` : ''}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="text-xs font-bold text-[#5842f5] px-3 py-1.5 rounded-xl theme-bg-subtle hover:theme-bg-card border theme-border transition flex items-center gap-1.5 shadow-2xs"
                  title="Salin seluruh daftar riwayat"
                >
                  {copiedAll ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700 font-extrabold">Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#5842f5]" />
                      <span>Salin Semua</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleClearAll}
                  className="text-xs font-bold text-rose-600 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition flex items-center gap-1 shadow-2xs"
                  title="Hapus semua riwayat"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Hapus Semua</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Search Bar inside History */}
        {history.length > 0 && (
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-3 theme-text-faint pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari dalam riwayat kata..."
              className="w-full pl-10 pr-9 py-2 rounded-xl theme-bg-input border theme-border theme-text-main text-xs sm:text-[13px] placeholder:theme-text-faint focus:outline-none focus:border-[#5842f5] transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Hapus kata kunci pencarian"
                className="absolute right-2.5 top-2 p-1 rounded-lg theme-text-faint hover:theme-text-main transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Category Filter Pills */}
        {history.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t theme-border-subtle">
            <span className="text-[10.5px] font-bold theme-text-faint uppercase mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3 text-[#5842f5]" /> Filter:
            </span>

            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`text-xs px-3 py-1.5 rounded-full transition font-extrabold flex items-center gap-1.5 shadow-2xs ${
                selectedCategory === 'all'
                  ? 'bg-[#5842f5] text-white shadow-sm'
                  : 'theme-bg-subtle theme-text-muted hover:theme-text-main'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Semua</span>
              <span className="text-[10px] opacity-80">({categoryCounts.all})</span>
            </button>

            {categoryCounts.word > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategory('word')}
                className={`text-xs px-3 py-1.5 rounded-full transition font-extrabold flex items-center gap-1.5 shadow-2xs ${
                  selectedCategory === 'word'
                    ? 'bg-[#5842f5] text-white shadow-sm'
                    : 'theme-bg-subtle theme-text-muted hover:theme-text-main'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Kata</span>
                <span className="text-[10px] opacity-80">({categoryCounts.word})</span>
              </button>
            )}

            {categoryCounts.phrase > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategory('phrase')}
                className={`text-xs px-3 py-1.5 rounded-full transition font-extrabold flex items-center gap-1.5 shadow-2xs ${
                  selectedCategory === 'phrase'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'theme-bg-subtle theme-text-muted hover:theme-text-main'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Frasa</span>
                <span className="text-[10px] opacity-80">({categoryCounts.phrase})</span>
              </button>
            )}

            {categoryCounts.movie > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategory('movie')}
                className={`text-xs px-3 py-1.5 rounded-full transition font-extrabold flex items-center gap-1.5 shadow-2xs ${
                  selectedCategory === 'movie'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'theme-bg-subtle theme-text-muted hover:theme-text-main'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>Film</span>
                <span className="text-[10px] opacity-80">({categoryCounts.movie})</span>
              </button>
            )}

            {categoryCounts.song > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategory('song')}
                className={`text-xs px-3 py-1.5 rounded-full transition font-extrabold flex items-center gap-1.5 shadow-2xs ${
                  selectedCategory === 'song'
                    ? 'bg-pink-600 text-white shadow-sm'
                    : 'theme-bg-subtle theme-text-muted hover:theme-text-main'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>Lagu</span>
                <span className="text-[10px] opacity-80">({categoryCounts.song})</span>
              </button>
            )}

            {categoryCounts.sentence > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategory('sentence')}
                className={`text-xs px-3 py-1.5 rounded-full transition font-extrabold flex items-center gap-1.5 shadow-2xs ${
                  selectedCategory === 'sentence'
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'theme-bg-subtle theme-text-muted hover:theme-text-main'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Kalimat</span>
                <span className="text-[10px] opacity-80">({categoryCounts.sentence})</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* History Items List */}
      {filteredHistory.length === 0 ? (
        <div className="theme-bg-card border theme-border rounded-[22px] p-10 text-center space-y-3 theme-card-shadow">
          <div className="w-12 h-12 rounded-2xl theme-bg-subtle theme-text-faint mx-auto flex items-center justify-center">
            <BookOpen className="w-6 h-6 text-[#5842f5]" />
          </div>
          <h3 className="font-extrabold text-base theme-text-main">
            {searchTerm ? 'Tidak ada kata yang cocok' : 'Belum Ada Riwayat Kosakata'}
          </h3>
          <p className="text-xs sm:text-[13px] theme-text-muted max-w-xs mx-auto font-medium">
            {searchTerm
              ? 'Coba gunakan kata kunci pencarian yang lain.'
              : 'Kosakata yang kamu cari di tab Vocab akan otomatis tersimpan di sini.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredHistory.map((item, idx) => {
            const classification = getItemClassification(item);
            const openItemModal = () => {
              stopSpeech();
              setPlayingId(null);
              setSelectedVocab(item);
            };

            return (
              <div
                key={item.id}
                style={{ '--stagger': Math.min(idx, 8) }}
                className="stagger-item card-interactive group w-full overflow-hidden theme-bg-card border theme-border hover:border-[#5842f5] hover:shadow-md rounded-[20px] p-5 relative theme-card-shadow"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={openItemModal}
                    className="space-y-1.5 flex-1 min-w-0 text-left cursor-pointer focus:outline-none"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`text-[10.5px] font-extrabold px-2.5 py-1 rounded-full border ${classification.color} flex items-center gap-1.5 shadow-2xs`}>
                        <CategoryIcon type={classification.type} className="w-3 h-3 shrink-0" />
                        <span>{classification.label}</span>
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h4 className="font-extrabold text-base sm:text-lg theme-text-main group-hover:text-[#5842f5] transition">
                        {item.teks_asli}
                      </h4>
                      {item.cara_baca && (
                        <span className="text-[11px] font-medium text-[#5842f5] dark:text-[#a5b4fc] bg-[#5842f5]/10 px-2 py-0.5 rounded-md border border-[#5842f5]/25 flex items-center gap-1">
                          <Volume2 className="w-3 h-3 text-[#5842f5] shrink-0" />
                          <span>{item.cara_baca}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-[13.5px] theme-text-main font-medium">
                      {item.arti}
                    </p>
                  </button>

                  <div className="flex items-center space-x-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleSpeech(e, item)}
                      aria-label={`Dengarkan ${item.teks_asli}`}
                      className={`min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl border transition shadow-2xs flex items-center justify-center ${
                        playingId === item.id
                          ? 'bg-amber-500 text-white border-amber-500 font-bold'
                          : 'theme-bg-subtle theme-border theme-text-muted hover:theme-text-main hover:border-[#5842f5]'
                      }`}
                      title="Dengarkan pengucapan"
                    >
                      {playingId === item.id ? (
                        <VolumeX className="w-4 h-4 animate-bounce" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-[#5842f5]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, item.id)}
                      aria-label={`Hapus ${item.teks_asli}`}
                      className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl theme-text-faint hover:text-rose-600 hover:bg-rose-500/10 transition flex items-center justify-center"
                      title="Hapus kata ini"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Timestamp & Catatan snippet */}
                <button
                  type="button"
                  onClick={openItemModal}
                  className="w-full text-left mt-3 pt-2.5 border-t theme-border-subtle flex items-center justify-between gap-2 text-[11px] theme-text-faint min-w-0 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-medium shrink-0">
                    <Calendar className="w-3.5 h-3.5 theme-text-faint shrink-0" />
                    <span>
                      {new Date(item.timestamp).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </span>
                  {item.catatan ? (
                    <span className="truncate min-w-0 max-w-[55%] sm:max-w-[260px] theme-text-muted italic text-right">
                      "{item.catatan.length > 45 ? `${item.catatan.substring(0, 45)}...` : item.catatan}"
                    </span>
                  ) : (
                    <span className="theme-text-faint opacity-80 group-hover:text-[#5842f5] font-semibold transition flex items-center gap-1 shrink-0">
                      <span>Klik untuk detail lengkap</span>
                      <ArrowRight className="w-3.5 h-3.5 stroke-[2.75] inline-block group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Vocab Detail Modal */}
      <VocabDetailModal
        isOpen={!!selectedVocab}
        vocab={selectedVocab}
        onClose={() => setSelectedVocab(null)}
        onOpenInVocab={(item) => {
          setSelectedVocab(null);
          if (onSelectVocab) onSelectVocab(item);
        }}
      />
    </div>
  );
}
