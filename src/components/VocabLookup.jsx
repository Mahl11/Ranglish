import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  Volume2,
  VolumeX,
  Sparkles,
  BookOpen,
  Check,
  Copy,
  Bookmark,
  Lightbulb,
  RefreshCw,
  X,
  FileText,
  Zap,
  Hourglass,
  Database,
  Shuffle,
  Gauge,
  ArrowRight,
  Share2,
  Star,
  Flame,
  GraduationCap,
  Layers,
} from "lucide-react";
import {
  lookupVocabulary,
  lookupWordBreakdown,
  regenerateSingleExample,
} from "../services/openrouter";
import { generateWordBreakdownFallback } from "../services/freeTranslator";
import { speakText, stopSpeech } from "../services/speech";
import {
  saveVocabItem,
  getVocabHistory,
  toggleFavoriteWord,
  getVocabProgressStats,
  normalizeVocabKey,
  VOCAB_META_EVENT,
} from "../services/storage";
import { getEffectiveStreak } from "../services/practiceStorage";
import { playSfx } from "../services/soundEngine";
import WordBreakdownDrawer from "./WordBreakdownDrawer";
import MayaCompanionDrawer from "./MayaCompanionDrawer";
import VocabVaultPanel from "./vocab/VocabVaultPanel";
import VocabFlashcardModal from "./vocab/VocabFlashcardModal";
import FormattedText from "./FormattedText";
import CategoryIcon from "./CategoryIcon";
import {
  DICTIONARY,
  registerNewLearnedWord,
  getVocabBankStats,
  syncLearnedVocabBank,
  getInstantAnalysis,
} from "../services/instantEngine";
import {
  classifyText,
  sanitizeResultPayload,
  detectInvalidInputType,
  sanitizeEnglishSentence,
} from "../utils/textClassifier";

const RANDOM_VOCAB_SAMPLES = [
  "serendipity",
  "burnout",
  "boundaries",
  "overwhelmed",
  "piece of cake",
  "under the weather",
  "break a leg",
  "call it a day",
  "blessing in disguise",
  "touch base",
  "in case",
  "worth it",
  "figure out",
  "catch up",
  "look forward to",
  "bittersweet",
  "resilient",
  "vulnerable",
  "perspective",
  "genuine",
];

const STORAGE_KEY = "ranglish_last_search";

export default function VocabLookup({ onHistoryUpdated, onNavigateTab }) {
  const [inputText, setInputText] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.inputText === "string") return parsed.inputText;
      }
    } catch (e) {
      console.warn("Error reading inputText from localStorage:", e);
    }
    return "hug me";
  });

  const [searchedWord, setSearchedWord] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.searchedWord === "string") return parsed.searchedWord;
      }
    } catch (e) {
      console.warn("Error reading searchedWord from localStorage:", e);
    }
    return "";
  });

  const [result, setResult] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.result) {
          const res = parsed.result;
          const isStale =
            (res.catatan &&
              (res.catatan.includes("Bikin obrolan dua arah") ||
                res.catatan.includes("luwes banget dipake pas lagi nongkrong") ||
                res.catatan.includes("obrolan dua arah jadi lebih hidup") ||
                res.catatan.includes("Kosakata ringkas yang fungsional banget") ||
                res.catatan.toLowerCase().includes("kosakata otentik bahasa inggris") ||
                res.catatan.includes("I Bet on Losing Dogs") ||
                (res.detectedSong?.title === "I Bet on Losing Dogs"))) ||
            (Array.isArray(res.penggunaan) &&
              res.penggunaan.some((ex) => {
                const exText = typeof ex === "string" ? ex : `${ex?.en || ""} ${ex?.id || ""}`;
                return (
                  /coffee catchup/i.test(exText) ||
                  /Looking back at what happened/i.test(exText) ||
                  /perspective on the (?:were|was|are|is|am|been|being)/i.test(exText) ||
                  /soal adalah itu/i.test(exText) ||
                  /The conversation shifted when someone mentioned/i.test(exText) ||
                  /Contoh pemakaian kata .* dalam kalimat nyata/i.test(exText)
                );
              })) ||
            (typeof res.arti === "string" &&
              /^(?:the (?:act|state|process|quality|condition|action|fact|practice) of)\b/i.test(
                res.arti.trim()
              )) ||
            (res.arti && /sulit dikalahkan/i.test(res.arti) && /hard to beat/i.test(parsed.inputText || parsed.searchedWord || "")) ||
            (res.arti && res.arti.trim() === 'adalah' && /^(were|was|are|is)$/i.test(parsed.inputText || parsed.searchedWord || "")) ||
            (res.arti &&
              parsed.inputText &&
              res.arti.toLowerCase().trim() === parsed.inputText.toLowerCase().trim()) ||
            (res.arti &&
              res.word &&
              res.arti.toLowerCase().trim() === res.word.toLowerCase().trim()) ||
            (res.arti &&
              parsed.searchedWord &&
              res.arti.toLowerCase().trim() === parsed.searchedWord.toLowerCase().trim());

          // Discard any stored result where AI hallucinated a song on a general sentence
          if (res.detectedSong) {
            const songTitle = (res.detectedSong.title || "").toLowerCase();
            const songArtist = (res.detectedSong.artist || "").toLowerCase();
            const textLower = (parsed.inputText || parsed.searchedWord || "").toLowerCase();
            const containsAnchor =
              (songTitle.length >= 3 && textLower.includes(songTitle)) ||
              (songArtist.length >= 3 && textLower.includes(songArtist));
            if (!containsAnchor && textLower.split(/\s+/).length > 3) {
              localStorage.removeItem(STORAGE_KEY);
              return null;
            }
          }

          const savedWord = parsed.searchedWord || parsed.inputText || "";
          if (detectInvalidInputType(savedWord).isInvalid) {
            localStorage.removeItem(STORAGE_KEY);
            return null;
          }

          if (isStale) {
            localStorage.removeItem(STORAGE_KEY);
            return null;
          }
          return res;
        }
      }
    } catch (e) {
      console.warn("Error reading result from localStorage:", e);
    }
    return null;
  });

  const [invalidInputWarning, setInvalidInputWarning] = useState(null);
  const [audioSpeed, setAudioSpeed] = useState("normal");
  const [isLoading, setIsLoading] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [playingExampleIndex, setPlayingExampleIndex] = useState(null);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [copiedFullCard, setCopiedFullCard] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [justLearned, setJustLearned] = useState(false);
  const [bankStats, setBankStats] = useState({ totalCount: 1250 });
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [wordBreakdown, setWordBreakdown] = useState([]);
  const [isLoadingBreakdown, setIsLoadingBreakdown] = useState(false);
  const [hasGeneratedBreakdown, setHasGeneratedBreakdown] = useState(false);
  const [isBreakdownDrawerOpen, setIsBreakdownDrawerOpen] = useState(false);
  const [isMayaDrawerOpen, setIsMayaDrawerOpen] = useState(false);
  const [mayaInitialPrompt, setMayaInitialPrompt] = useState("");
  const [isEnrichingExamples, setIsEnrichingExamples] = useState(false);

  const handleOpenMayaDrawer = (prompt = "") => {
    setMayaInitialPrompt(prompt);
    setIsMayaDrawerOpen(true);
  };
  const [vaultItems, setVaultItems] = useState(() => getVocabHistory());
  const [vocabStats, setVocabStats] = useState(() => getVocabProgressStats());
  const [streak, setStreak] = useState(() => getEffectiveStreak());
  const [showVault, setShowVault] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isRegeneratingExample, setIsRegeneratingExample] = useState(false);

  const refreshVaultMeta = () => {
    const items = getVocabHistory();
    setVaultItems(items);
    setVocabStats(getVocabProgressStats(items));
    setStreak(getEffectiveStreak());
  };
  const searchContainerRef = useRef(null);
  const wordBreakdownRef = useRef(null);
  const lookupSeqRef = useRef(0);
  const [loadingProgressMessage, setLoadingProgressMessage] = useState(
    "Lagi menghubungkan ke AI tutor...",
  );

  useEffect(() => {
    if (!isLoading) return;
    setLoadingProgressMessage("Lagi menghubungkan ke AI tutor...");
    const timer1 = setTimeout(() => {
      setLoadingProgressMessage(
        "Lagi mikir jawaban terbaik & konteks gaulnya buat lu...",
      );
    }, 1800);
    const timer2 = setTimeout(() => {
      setLoadingProgressMessage(
        "Hampir selesai, lagi merapikan nuansa obrolannya...",
      );
    }, 4200);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [isLoading]);

  useEffect(() => {
    setBankStats(getVocabBankStats());
    refreshVaultMeta();
    if (!result && inputText) {
      handleLookup(inputText);
    }

    const syncVault = () => refreshVaultMeta();
    const handleSelectVocab = (e) => {
      const selected = e.detail?.item;
      const targetWord = e.detail?.targetWord || selected?.teks_asli || selected?.word || selected?.focusPhrase || "";
      if (!targetWord) return;
      stopSpeech();
      setIsAudioPlaying(false);
      setPlayingExampleIndex(null);
      setWordBreakdown([]);
      setHasGeneratedBreakdown(false);
      setInputText(targetWord);
      setSearchedWord(targetWord);
      if (selected && (selected.arti || selected.fullTranslation)) {
        setResult(sanitizeResultPayload(selected) || selected);
      } else {
        handleLookup(targetWord);
      }
    };
    window.addEventListener("ranglish_history_changed", syncVault);
    window.addEventListener(VOCAB_META_EVENT, syncVault);
    window.addEventListener("ranglish_practice_changed", syncVault);
    window.addEventListener("ranglish_select_vocab", handleSelectVocab);
    return () => {
      window.removeEventListener("ranglish_history_changed", syncVault);
      window.removeEventListener(VOCAB_META_EVENT, syncVault);
      window.removeEventListener("ranglish_practice_changed", syncVault);
      window.removeEventListener("ranglish_select_vocab", handleSelectVocab);
    };
  }, []);

  // Langkah 2c: Persist last search to localStorage
  useEffect(() => {
    if (!result) return;
    try {
      let resultToSave = result;
      if (result.isSongLyric === true) {
        resultToSave = {
          ...result,
          isSongLyric: true,
          focusPhrase: result.focusPhrase,
        };
      }
      const dataToStore = {
        inputText,
        searchedWord,
        result: resultToSave,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToStore));
    } catch (err) {
      console.warn("Failed to save search to localStorage:", err);
    }
  }, [result]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleInputChange = (val) => {
    setInputText(val);
    if (invalidInputWarning) {
      setInvalidInputWarning(null);
    }
    const clean = val.trim().toLowerCase();
    if (clean.length >= 2) {
      const allKeys = Object.keys(DICTIONARY);
      const startsWith = [];
      const includes = [];
      const byMeaning = [];
      for (const k of allKeys) {
        if (k.toLowerCase() === clean) continue;
        const entry = DICTIONARY[k];
        if (!entry || !entry.arti || entry.arti.startsWith("Makna &")) continue;

        const lowerKey = k.toLowerCase();
        const lowerArti = entry.arti.toLowerCase();

        if (lowerKey.startsWith(clean)) {
          startsWith.push({
            word: k,
            arti: entry.arti,
            cara_baca: entry.cara_baca,
            classification: classifyText(k),
          });
        } else if (lowerKey.includes(clean)) {
          includes.push({
            word: k,
            arti: entry.arti,
            cara_baca: entry.cara_baca,
            classification: classifyText(k),
          });
        } else if (lowerArti.includes(clean) && byMeaning.length < 4) {
          byMeaning.push({
            word: k,
            arti: entry.arti,
            cara_baca: entry.cara_baca,
            classification: classifyText(k),
          });
        }
        if (startsWith.length >= 6) break;
      }
      const combined = [...startsWith, ...includes, ...byMeaning].slice(0, 6);
      setSuggestions(combined);
      setShowSuggestions(combined.length > 0);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleLookup = async (overrideWord = null, options = {}) => {
    const target = overrideWord || inputText;
    if (!target.trim()) return;

    // 🛡️ Input Guard: Detect URLs, emails, file paths, pure numbers/symbols
    const invalidCheck = detectInvalidInputType(target.trim());
    if (invalidCheck.isInvalid) {
      setShowSuggestions(false);
      setIsLoading(false);
      setSearchedWord(target.trim());
      setInvalidInputWarning(invalidCheck);
      setResult(null);
      return;
    }

    setInvalidInputWarning(null);
    setShowSuggestions(false);
    setIsLoading(true);
    setSearchedWord(target.trim());
    setSavedSuccess(false);
    setJustLearned(false);
    setWordBreakdown([]);
    setHasGeneratedBreakdown(false);
    stopSpeech();
    setIsAudioPlaying(false);
    setPlayingExampleIndex(null);

    const reqId = ++lookupSeqRef.current;

    const safeBuildNullFallback = (term) => ({
      word: term,
      teks_asli: term,
      arti: `Belum ditemukan terjemahan pasti untuk "${term}". Coba cek ejaan atau tanyakan langsung ke Kak Maya.`,
      cara_baca: generateSentencePhonetics(term),
      penggunaan: [],
      catatan: `Pastikan kata "${term}" adalah kata bahasa Inggris/Indonesia yang valid.`,
      classification: classifyText(term),
    });

    try {
      const cleanTarget = target.trim();
      const raw = await lookupVocabulary(cleanTarget, options);
      if (reqId !== lookupSeqRef.current) return;
      const unwrap = raw?.data || raw;
      const data = sanitizeResultPayload(unwrap);

      let didSave = false;
      if (data && data.displayContent && data.savedContent) {
        // 🎵 Dual-payload for song lyrics:
        const canonicalSong = String(
          data.savedContent.teks_asli || data.savedContent.word || cleanTarget
        ).trim();
        didSave = Boolean(saveVocabItem(data.savedContent, canonicalSong));
        setResult(data.displayContent);
      } else if (!data || !data.arti) {
        const rawFallback = sanitizeResultPayload(getInstantAnalysis(cleanTarget, options));
        const fallback = rawFallback && rawFallback.arti ? rawFallback : safeBuildNullFallback(cleanTarget);
        const canonicalFallback = String(
          fallback.englishTerm ||
            fallback.correctedWord ||
            fallback.kata_terkoreksi ||
            fallback.teks_asli ||
            cleanTarget
        ).trim();
        const itemToSave = { ...fallback, teks_asli: canonicalFallback };
        didSave = Boolean(saveVocabItem(itemToSave, canonicalFallback));
        setResult(itemToSave);
      } else {
        const canonicalTerm = String(
          data.englishTerm ||
            data.correctedWord ||
            data.kata_terkoreksi ||
            data.teks_asli ||
            data.word ||
            cleanTarget
        ).trim();
        const itemToSave = { ...data, teks_asli: canonicalTerm };
        didSave = Boolean(saveVocabItem(itemToSave, canonicalTerm));
        if (data.isNewlyLearned) {
          registerNewLearnedWord(canonicalTerm, itemToSave);
          setJustLearned(true);
          setBankStats(getVocabBankStats());
        }
        setResult(itemToSave);
      }

      if (onHistoryUpdated) onHistoryUpdated();
      setSavedSuccess(didSave);
    } catch (err) {
      if (reqId !== lookupSeqRef.current) return;
      console.error("Lookup error:", err);
      const cleanTarget = target.trim();
      const rawFallback = sanitizeResultPayload(getInstantAnalysis(cleanTarget, options));
      const fallback = rawFallback && rawFallback.arti ? rawFallback : safeBuildNullFallback(cleanTarget);
      const canonicalFallback = String(
        fallback.englishTerm ||
          fallback.correctedWord ||
          fallback.kata_terkoreksi ||
          fallback.teks_asli ||
          cleanTarget
      ).trim();
      const itemToSave = { ...fallback, teks_asli: canonicalFallback };
      saveVocabItem(itemToSave, canonicalFallback);
      setResult(itemToSave);
      if (onHistoryUpdated) onHistoryUpdated();
    } finally {
      if (reqId === lookupSeqRef.current) {
        setIsLoading(false);
      }
    }
  };

  const handleSpeech = () => {
    if (isAudioPlaying) {
      stopSpeech();
      setIsAudioPlaying(false);
      return;
    }

    const activeText =
      result?.englishTerm ||
      result?.correctedWord ||
      result?.kata_terkoreksi ||
      result?.word ||
      result?.focusPhrase ||
      result?.teks_asli ||
      searchedWord ||
      inputText.trim();

    if (!activeText) return;

    const rate = audioSpeed === "slow" ? 0.75 : 1.0;

    setIsAudioPlaying(true);

    speakText(activeText, {
      rate,
      onStart: () => setIsAudioPlaying(true),
      onEnd: () => setIsAudioPlaying(false),
      onError: () => setIsAudioPlaying(false),
    });
  };

  const handleSpeedChange = (newSpeed) => {
    setAudioSpeed(newSpeed);
    if (isAudioPlaying) {
      const activeText =
        result?.englishTerm ||
        result?.correctedWord ||
        result?.kata_terkoreksi ||
        result?.word ||
        result?.focusPhrase ||
        result?.teks_asli ||
        searchedWord ||
        inputText.trim();
      if (activeText) {
        stopSpeech();
        const rate = newSpeed === "slow" ? 0.75 : 1.0;
        setIsAudioPlaying(true);
        speakText(activeText, {
          rate,
          onStart: () => setIsAudioPlaying(true),
          onEnd: () => setIsAudioPlaying(false),
          onError: () => setIsAudioPlaying(false),
        });
      }
    }
  };

  const handleSpeakExample = (sentenceText, idx) => {
    if (playingExampleIndex === idx) {
      stopSpeech();
      setPlayingExampleIndex(null);
      return;
    }

    stopSpeech();
    setIsAudioPlaying(false);
    setPlayingExampleIndex(idx);

    // Only speak the pure English portion (exclude Indonesian translation inside parentheses)
    const pureEnText = sentenceText.replace(/\s*\([^)]*\).*$/, "").trim();

    const rate = audioSpeed === "slow" ? 0.75 : 1.0;

    speakText(pureEnText || sentenceText, {
      rate,
      onStart: () => setPlayingExampleIndex(idx),
      onEnd: () => setPlayingExampleIndex(null),
      onError: () => setPlayingExampleIndex(null),
    });
  };

  const handleCopy = (text, idx) => {
    navigator.clipboard?.writeText?.(text)?.catch?.(() => {});
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 1500);
  };

  const handleCopyFullCard = () => {
    if (!result) return;
    const word =
      result.correctedWord ||
      result.kata_terkoreksi ||
      searchedWord ||
      result.teks_asli;
    const textToCopy = `📖 *${word}* ${result.cara_baca ? `(${result.cara_baca})` : ""}\n\n*Arti:* ${result.arti}\n\n*Contoh Situasi Penggunaan:*\n${
      result.penggunaan
        ? result.penggunaan
            .map((ex) => {
              const p = parseExample(ex);
              const header = p.situasi ? `• *${p.situasi}:*\n  ` : `• `;
              const enLine = p.en.startsWith('"') ? p.en : `"${p.en}"`;
              const idLine = p.id ? `\n  ${p.id.startsWith('(') ? p.id : `(${p.id})`}` : "";
              return `${header}${enLine}${idLine}`;
            })
            .join("\n\n")
        : ""
    }\n\n*Catatan Nuansa:* ${result.catatan || "-"}\n\n— Dipelajari di Ranglish (Anak Rantau Edition)`;

    navigator.clipboard?.writeText?.(textToCopy)?.catch?.(() => {});
    setCopiedFullCard(true);
    setTimeout(() => setCopiedFullCard(false), 2000);
  };

  const handleGenerateBreakdown = async () => {
    const activeText =
      result?.correctedWord ||
      result?.kata_terkoreksi ||
      searchedWord ||
      inputText.trim();

    if (!activeText) return;

    setIsLoadingBreakdown(true);
    try {
      let breakdownData = await lookupWordBreakdown(activeText);
      if (!breakdownData || breakdownData.length === 0) {
        breakdownData = await generateWordBreakdownFallback(activeText);
      }
      setWordBreakdown(breakdownData && breakdownData.length > 0 ? breakdownData : []);
      setHasGeneratedBreakdown(true);
    } catch (err) {
      console.error("Error generating breakdown, trying fallback:", err);
      try {
        const fallback = await generateWordBreakdownFallback(activeText);
        setWordBreakdown(fallback && fallback.length > 0 ? fallback : []);
      } catch (fbErr) {
        console.error("Fallback breakdown error:", fbErr);
        setWordBreakdown([]);
      }
      setHasGeneratedBreakdown(true);
    } finally {
      setIsLoadingBreakdown(false);
    }
  };

  const handleOpenBreakdownDrawer = () => {
    setIsBreakdownDrawerOpen(true);
    if (!hasGeneratedBreakdown && !isLoadingBreakdown) {
      handleGenerateBreakdown();
    }
  };

  const handleRandomExplore = () => {
    const candidates = RANDOM_VOCAB_SAMPLES.filter((w) => w !== searchedWord);
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setInputText(pick);
    handleLookup(pick, {});
  };

  const handleRegenerateExample = () => {
    if (!result || isRegeneratingExample) return;
    setIsRegeneratingExample(true);
    try {
      const activeText =
        result.correctedWord ||
        result.kata_terkoreksi ||
        searchedWord ||
        inputText.trim();
      const classification = classifyText(activeText);
      const newEx = regenerateSingleExample(activeText, result, classification.type);
      if (newEx) {
        setResult((prev) => {
          if (!prev) return prev;
          const rest = Array.isArray(prev.penggunaan) ? prev.penggunaan.slice(1) : [];
          const updated = {
            ...prev,
            penggunaan: [newEx, ...rest],
          };
          saveVocabItem(updated, activeText);
          return updated;
        });
      }
    } catch (err) {
      console.warn("Failed to regenerate example:", err);
    } finally {
      setTimeout(() => {
        setIsRegeneratingExample(false);
      }, 350);
    }
  };

  // Lazy-enrich empty contoh penggunaan from AI when cloud/quick entry has no examples
  const handleLazyEnrichExamples = async () => {
    if (!result || isEnrichingExamples) return;
    const activeText = String(
      result.englishTerm ||
        result.correctedWord ||
        result.kata_terkoreksi ||
        result.teks_asli ||
        searchedWord ||
        inputText.trim()
    ).trim();
    if (!activeText) return;

    setIsEnrichingExamples(true);
    try {
      const raw = await lookupVocabulary(activeText, {
        skipLocalDict: true,
        bypassCloud: true,
      });
      const unwrap = raw?.data || raw;
      const aiData = sanitizeResultPayload(unwrap);
      if (aiData && Array.isArray(aiData.penggunaan) && aiData.penggunaan.length > 0) {
        const merged = {
          ...result,
          arti: aiData.arti || result.arti,
          cara_baca: aiData.cara_baca || result.cara_baca,
          penggunaan: aiData.penggunaan,
          catatan: aiData.catatan || result.catatan,
          teks_asli: activeText,
        };
        saveVocabItem(merged, activeText);
        setResult(merged);
        onHistoryUpdated?.();
      } else {
        const classification = classifyText(activeText);
        const generated = regenerateSingleExample(activeText, result, classification.type);
        if (generated) {
          const merged = { ...result, penggunaan: [generated], teks_asli: activeText };
          saveVocabItem(merged, activeText);
          setResult(merged);
          onHistoryUpdated?.();
        }
      }
    } catch (err) {
      console.warn("Lazy enrich examples failed:", err);
    } finally {
      setIsEnrichingExamples(false);
    }
  };

  // Helper to parse English and Indonesian lines in examples (supports situational contexts)
  const parseExample = (exampleStr) => {
    if (!exampleStr) return { situasi: "", en: "", id: "" };

    // 1. If object format: { situasi, en, id }
    if (typeof exampleStr === "object") {
      let rawEn = String(exampleStr.en || exampleStr.sentence || exampleStr.text || "").trim();
      let rawId = String(exampleStr.id || exampleStr.arti || exampleStr.translation || "").trim();
      let rawSituasi = String(exampleStr.situasi || exampleStr.context || exampleStr.setting || "").trim();

      // Clean wrapping quotes from en
      if (rawEn.startsWith('"') && rawEn.endsWith('"') && rawEn.length > 2) {
        rawEn = rawEn.slice(1, -1).trim();
      }

      // Sanitize English sentence to remove any Indonesian code-switching leaks
      const origTarget = result?.teks_asli || result?.word || result?.focusPhrase || searchedWord || "";
      rawEn = sanitizeEnglishSentence(rawEn, origTarget, rawSituasi, rawId);

      // Ensure id has parentheses without double wrapping if already parenthesized
      let id = rawId;
      if (id && !id.startsWith("(")) {
        id = `(${id})`;
      }

      // Capitalize first character of English sentence
      if (rawEn.length > 0) {
        rawEn = rawEn.charAt(0).toUpperCase() + rawEn.slice(1);
      }

      return {
        situasi: rawSituasi,
        en: rawEn,
        id
      };
    }

    if (typeof exampleStr !== "string") return { situasi: "", en: String(exampleStr), id: "" };

    let str = exampleStr.trim();
    let situasi = "";
    let en = "";
    let id = "";

    // 2. Check if string has situation prefix like: "Saat nongkrong atau pesta: '...'" or "Di kantor / kampus: ..."
    const colonMatch = str.match(/^([A-Za-z0-9\s/(),\-—]+?):\s*(.*)$/s);
    if (colonMatch && colonMatch[1].length < 65 && !colonMatch[1].toLowerCase().includes("http")) {
      const candidateLabel = colonMatch[1].trim();
      if (/^(saat|di|dalam|ketika|konteks|situasi|lingkungan|obrolan|pada)\b/i.test(candidateLabel) || candidateLabel.length <= 40) {
        situasi = candidateLabel;
        str = colonMatch[2].trim();
      }
    }

    const parts = str.split(/\((.*?)\)/);
    if (parts.length >= 2) {
      en = parts[0].trim();
      id = parts[1] ? `(${parts[1].trim()})` : "";
    } else {
      const dashParts = str.split(" - ");
      if (dashParts.length >= 2) {
        en = dashParts[0].trim();
        id = dashParts.slice(1).join(" - ").trim();
      } else {
        en = str;
      }
    }

    // Clean English line if Indonesian prefix or code-switching is detected
    const indoWordRegex = /\b(bro|tadi|kita|nonton|konser|kembang|apinya|gede|banget|nggak|ngga|beneran|kalo|kalau|udah|sudah|bisa|ini|itu|ada|yang|dari|pada|sama|dan|atau|cuma|hanya|aja|saja|lu|gw|gue|kamu|aku)\b/i;
    if (en.includes("—") || en.includes(" - ")) {
      const segments = en.split(/—|\s-\s/);
      if (indoWordRegex.test(segments[0]) && segments.length >= 2) {
        en = segments.slice(1).join(" — ").trim();
      }
    }

    const origTarget = result?.teks_asli || result?.word || result?.focusPhrase || searchedWord || "";
    en = sanitizeEnglishSentence(en, origTarget, situasi, id);

    // Clean wrapping quotes from en
    if (en.startsWith('"') && en.endsWith('"') && en.length > 2) {
      en = en.slice(1, -1).trim();
    }

    // Capitalize first character of English sentence
    if (en.length > 0) {
      en = en.charAt(0).toUpperCase() + en.slice(1);
    }

    return { situasi, en, id };
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Section */}
      <div className="space-y-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-extrabold theme-text-main tracking-tight font-sans">
            Cari Kata, Frasa, atau Lirik
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-2xs">
              <Zap className="w-3 h-3 text-emerald-500 fill-emerald-500" />
              <span>Instan 0ms ⚡</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#5842f5]/10 text-[#5842f5] border border-[#5842f5]/25 shadow-2xs">
              <Database className="w-3 h-3 text-[#5842f5]" />
              <span>{bankStats.totalCount > 100 ? `${bankStats.totalCount.toLocaleString('id-ID')}+` : '1.250+'} Bank Kosakata AI</span>
            </span>
          </div>
        </div>
        <p className="text-xs sm:text-[13.5px] theme-text-muted leading-relaxed max-w-2xl font-medium">
          Setiap kata baru otomatis dipelajari &amp; disimpan permanen ke Bank AI lokal — makin sering dipakai, makin cerdas &amp; instan!
        </p>
      </div>

      {/* Search Input Box */}
      <div className="relative" ref={searchContainerRef}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setShowSuggestions(false);
            handleLookup();
          }}
          className="w-full theme-bg-card border-2 theme-border rounded-[22px] p-2.5 sm:p-2.5 sm:pl-6 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 theme-card-shadow focus-within:border-[#5842f5] focus-within:ring-4 focus-within:ring-[#5842f5]/15 transition-all shadow-md hover:shadow-lg"
        >
          {/* Input & Icons Group */}
          <div className="flex items-center gap-3 flex-1 w-full pl-2 sm:pl-0">
            <Search className="w-5 h-5 text-[#5842f5] shrink-0" />

            <input
              type="text"
              value={inputText}
              onChange={(e) => handleInputChange(e.target.value)}
              onFocus={() => {
                if (inputText.trim().length >= 2 && suggestions.length > 0) {
                  setShowSuggestions(true);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setShowSuggestions(false);
                }
              }}
              placeholder="Paste kata, frasa, atau lirik yang mau dipelajari..."
              className="flex-1 bg-transparent border-none outline-none theme-text-main text-sm sm:text-base placeholder:theme-text-faint font-semibold py-1.5 min-w-0"
            />

            {inputText && (
              <button
                type="button"
                onClick={() => {
                  setInputText("");
                  setSuggestions([]);
                  setShowSuggestions(false);
                }}
                className="theme-text-faint hover:theme-text-main p-2 rounded-xl transition shrink-0"
                title="Hapus teks"
                aria-label="Hapus teks pencarian"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Submit Action Button */}
          <button
            type="submit"
            disabled={isLoading || !inputText.trim()}
            className={`w-full sm:w-auto sm:shrink-0 px-5 sm:px-8 py-3 sm:py-3.5 rounded-[16px] text-xs sm:text-[14px] font-extrabold text-white transition-all duration-150 flex items-center justify-center gap-2 shadow-md whitespace-nowrap ${
              isLoading || !inputText.trim()
                ? "opacity-60 cursor-not-allowed bg-gradient-to-r from-[#5842f5] to-[#f59e0b]"
                : "bg-gradient-to-r from-[#5842f5] to-[#f59e0b] hover:opacity-95 active:scale-[0.98] hover:shadow-lg hover:shadow-indigo-500/25"
            }`}
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                <span>Menganalisis...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-white" />
                <span>
                  {inputText.trim().split(/\s+/).filter(Boolean).length > 1
                    ? "Pelajari Kalimat Ini"
                    : "Pelajari Kata Ini"}
                </span>
              </>
            )}
          </button>
        </form>

        <p className="text-[12px] theme-text-muted mt-2 ml-2 font-medium">
          Setiap kata baru otomatis dipelajari &amp; disimpan ke riwayat lu.
        </p>

        {/* Autocomplete Suggestions Dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-2 theme-bg-card border theme-border rounded-2xl shadow-2xl overflow-hidden z-50 animate-slide-up divide-y theme-border-subtle">
            <div className="px-4 py-2 theme-bg-subtle flex items-center justify-between text-[11px] font-bold theme-text-muted">
              <span className="flex items-center gap-1.5 text-[#5842f5]">
                <Zap className="w-3 h-3 text-amber-500" /> SARAN INSTAN DARI BANK KOSAKATA (0ms)
              </span>
              <span className="text-[10px] theme-text-faint">
                Klik untuk pilih
              </span>
            </div>
            {suggestions.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setInputText(item.word);
                  setShowSuggestions(false);
                  handleLookup(item.word);
                }}
                className="w-full text-left px-4 py-3 hover:theme-bg-subtle flex items-center justify-between transition group"
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-0 pr-3">
                  <span
                    className={`text-[9.5px] font-extrabold px-2 py-0.5 rounded-md border ${item.classification.color} shrink-0 flex items-center gap-1`}
                  >
                    <CategoryIcon type={item.classification.type} className="w-2.5 h-2.5 shrink-0" />
                    <span>{item.classification.label}</span>
                  </span>
                  <span className="font-bold text-sm theme-text-main group-hover:text-[#5842f5] transition truncate">
                    {item.word}
                  </span>
                  {item.cara_baca && (
                    <span className="text-[11px] theme-text-faint hidden sm:inline-flex items-center gap-1 truncate">
                      <Volume2 className="w-3 h-3 text-[#5842f5] shrink-0" />
                      <span>{item.cara_baca}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs theme-text-muted max-w-[200px] sm:max-w-[300px] truncate">
                    {item.arti}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 theme-text-faint group-hover:text-[#5842f5] group-hover:translate-x-0.5 transition" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Compact Action Strip + Collapsible Koleksi & Progress */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2.5 flex-wrap pt-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleRandomExplore}
              className="group text-xs sm:text-[12.5px] font-extrabold px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-500/15 to-violet-500/15 hover:from-amber-500/25 hover:to-violet-500/25 border border-amber-500/40 text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5 shadow-2xs btn-tactile cursor-pointer"
              title="Cari kata atau idiom acak untuk dipelajari"
            >
              <Shuffle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 group-hover:rotate-180 transition-transform duration-300" />
              <span>Acak Kata</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playSfx("click");
                setShowVault((prev) => !prev);
              }}
              className={`text-xs sm:text-[12.5px] font-extrabold px-3.5 py-1.5 rounded-full border inline-flex items-center gap-2 shadow-2xs transition cursor-pointer ${
                showVault
                  ? "bg-[#5842f5] text-white border-[#5842f5]"
                  : "theme-bg-card theme-border theme-text-main hover:border-[#5842f5]/50"
              }`}
              title="Buka Koleksi Kata, Favorit, & Progress Jujur"
            >
              <Layers className={`w-3.5 h-3.5 ${showVault ? "text-white" : "text-[#5842f5]"}`} />
              <span>Koleksi &amp; Progress</span>
              <span
                className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5 ${
                  showVault
                    ? "bg-white/20 text-white"
                    : "theme-bg-subtle theme-text-muted"
                }`}
              >
                <span className="inline-flex items-center gap-0.5">
                  <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />
                  {vocabStats.favoriteCount}
                </span>
                <span>·</span>
                <span>{vocabStats.masteryPercent}%</span>
                <span>·</span>
                <span className="inline-flex items-center gap-0.5">
                  <Flame className="w-2.5 h-2.5 text-amber-500" />
                  {streak}h
                </span>
              </span>
            </button>
          </div>

          {vocabStats.totalWords > 0 && (
            <button
              type="button"
              onClick={() => {
                playSfx("click");
                setIsReviewOpen(true);
              }}
              className="text-xs sm:text-[12.5px] font-extrabold px-3.5 py-1.5 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              title="Uji ingatan 5 kata cepat (1 menit)"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-500" />
              <span>Review 1 Menit</span>
              {vocabStats.dueReviewItems.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white">
                  {vocabStats.dueReviewItems.length}
                </span>
              )}
            </button>
          )}
        </div>

        {showVault && (
          <VocabVaultPanel
            historyItems={vaultItems}
            stats={vocabStats}
            streak={streak}
            onClose={() => setShowVault(false)}
            onToggleFavorite={(word) => {
              playSfx("click");
              toggleFavoriteWord(word);
              refreshVaultMeta();
            }}
            onStartReview={() => {
              playSfx("click");
              setIsReviewOpen(true);
            }}
            onSelectItem={(item) => {
              const label = item?.teks_asli || item?.word || item?.focusPhrase || "";
              if (!label) return;
              stopSpeech();
              setIsAudioPlaying(false);
              setPlayingExampleIndex(null);
              setWordBreakdown([]);
              setHasGeneratedBreakdown(false);
              setShowVault(false);
              setInputText(label);
              setSearchedWord(label);
              if (item.arti && Array.isArray(item.penggunaan) && item.penggunaan.length > 0) {
                setResult(sanitizeResultPayload(item) || item);
              } else {
                handleLookup(label);
              }
            }}
          />
        )}
      </div>

      {/* Skeleton Loading State with Progressive Status */}
      {isLoading && (
        <div className="p-6 sm:p-8 rounded-[22px] theme-bg-card border theme-border space-y-5 theme-card-shadow">
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl theme-bg-subtle border theme-border w-fit">
            <div className="w-3.5 h-3.5 rounded-full border-2 border-[#5842f5] border-t-transparent animate-spin shrink-0"></div>
            <span className="text-xs sm:text-[13px] font-bold text-[#5842f5] dark:text-[#c7d2fe]">
              {loadingProgressMessage}
            </span>
          </div>
          <div className="animate-pulse space-y-4 pt-1">
            <div className="flex items-center gap-3">
              <div className="h-8 w-36 theme-bg-subtle rounded-lg"></div>
              <div className="h-6 w-20 theme-bg-subtle rounded-full"></div>
            </div>
            <div className="h-5 w-32 theme-bg-subtle rounded"></div>
            <div className="h-14 w-full theme-bg-subtle rounded-xl"></div>
            <div className="space-y-3 pt-2">
              <div className="h-16 w-full theme-bg-subtle rounded-xl"></div>
              <div className="h-16 w-full theme-bg-subtle rounded-xl"></div>
            </div>
          </div>
        </div>
      )}

      {/* 🛡️ Invalid Input Guard Card (URL, Email, File Path, Pure Symbols) */}
      {!isLoading && invalidInputWarning && (
        <div className="theme-bg-card border-2 border-amber-500/40 rounded-[22px] p-6 sm:p-8 space-y-4 shadow-md animate-slide-up relative overflow-hidden">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30 text-2xl">
              {invalidInputWarning.reason === "url"
                ? "🌐"
                : invalidInputWarning.reason === "email"
                ? "📧"
                : invalidInputWarning.reason === "path"
                ? "📁"
                : "🔢"}
            </div>
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-extrabold px-3 py-1 rounded-full border bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 uppercase tracking-wide">
                  Input Ditolak Otomatis
                </span>
                <span className="text-xs theme-text-muted">
                  Bukan kosakata bahasa Inggris
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-black theme-text-main">
                {invalidInputWarning.title}
              </h3>
              <p className="text-sm sm:text-base leading-relaxed theme-text-main font-medium">
                {invalidInputWarning.message}
              </p>
              <p className="text-xs sm:text-sm theme-text-muted font-normal pt-1">
                💡 {invalidInputWarning.suggestion}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t theme-border-subtle flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs theme-text-muted font-medium">
              🛡️ URL / link tidak akan disimpan ke Riwayat ataupun Bank Kosakata lu.
            </span>
            <button
              type="button"
              onClick={() => {
                setInputText("");
                setInvalidInputWarning(null);
              }}
              className="text-xs font-bold px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-800 dark:text-amber-200 transition shadow-2xs hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              Hapus &amp; Cari Kata Lain
            </button>
          </div>
        </div>
      )}

      {/* Result Grid — 2 Columns on Desktop */}
      {!isLoading &&
        result &&
        (() => {
          const activeText =
            result.englishTerm ||
            result.correctedWord ||
            result.kata_terkoreksi ||
            searchedWord ||
            inputText.trim() ||
            "Kosakata";
          const classification = classifyText(activeText);

          return (
            <div key={activeText} className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-7 items-stretch animate-page-enter">
              {/* Main Column (Left) */}
              <div className="col-main flex flex-col h-full space-y-6">
                <div className="theme-bg-card border theme-border rounded-[22px] p-6 sm:p-8 space-y-6 theme-card-shadow relative flex-1 flex flex-col">
                  {/* Header Row: Classification Type Badge & Status */}
                  <div className="flex items-center justify-between gap-2.5 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-extrabold px-3 py-1 rounded-full border ${classification.color} flex items-center gap-1.5 shadow-2xs`}
                      >
                        <CategoryIcon type={classification.type} className="w-3.5 h-3.5 shrink-0" />
                        <span>{classification.label}</span>
                      </span>
                      <span className="text-xs theme-text-muted font-bold">
                        {classification.badgeText}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {activeText.trim().split(/\s+/).filter(Boolean).length > 1 && (
                        <button
                          type="button"
                          onClick={handleOpenBreakdownDrawer}
                          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#5842f5]/15 hover:bg-[#5842f5]/25 border border-[#5842f5]/30 text-[#5842f5] dark:text-[#c7d2fe] transition flex items-center gap-2 shadow-2xs hover:scale-[1.02] active:scale-95 group cursor-pointer"
                          title="Buka panel bedah kata per unit makna di samping"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#5842f5] group-hover:rotate-12 transition-transform" />
                          <span>Bedah Kata</span>
                          <span className="bg-[#5842f5]/25 text-[#5842f5] dark:text-[#c7d2fe] p-1 rounded-md flex items-center justify-center group-hover:bg-[#5842f5]/40 transition-colors shadow-2xs border border-[#5842f5]/35">
                            <ArrowRight className="w-3.5 h-3.5 stroke-[3] group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          playSfx("click");
                          toggleFavoriteWord(activeText);
                          refreshVaultMeta();
                        }}
                        className={`text-xs font-extrabold px-3 py-1.5 rounded-xl border transition flex items-center gap-1.5 shadow-2xs active:scale-95 cursor-pointer ${
                          vocabStats.favoritesSet?.has(normalizeVocabKey(activeText))
                            ? "bg-amber-500/15 border-amber-500/45 text-amber-600 dark:text-amber-300"
                            : "theme-bg-subtle theme-border theme-text-muted hover:border-amber-500/45 hover:text-amber-600"
                        }`}
                        title="Simpan ke daftar kata favorit untuk direview"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            vocabStats.favoritesSet?.has(normalizeVocabKey(activeText))
                              ? "fill-amber-500 text-amber-500"
                              : ""
                          }`}
                        />
                        <span>
                          {vocabStats.favoritesSet?.has(normalizeVocabKey(activeText))
                            ? "Favorit"
                            : "Simpan ⭐"}
                        </span>
                      </button>

                      {/* Tanya Kak Maya Button */}
                      <button
                        type="button"
                        onClick={() => handleOpenMayaDrawer()}
                        className="text-xs font-extrabold px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-500/20 via-purple-500/20 to-sky-500/20 hover:from-indigo-500/30 hover:via-purple-500/30 hover:to-sky-500/30 border border-indigo-500/35 text-indigo-700 dark:text-indigo-300 transition flex items-center gap-2 shadow-2xs hover:shadow-xs hover:scale-[1.03] active:scale-95 group cursor-pointer"
                        title="Tanya Kak Maya tentang konteks, nuansa, atau contoh pemakaian sehari-hari"
                      >
                        <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-sky-600 text-white flex items-center justify-center text-[10px] font-black shrink-0 shadow-2xs">
                          M
                        </div>
                        <span>Tanya Maya</span>
                        <Sparkles className="w-3.5 h-3.5 text-indigo-500 group-hover:rotate-12 transition-transform" />
                      </button>

                      <button
                        onClick={handleCopyFullCard}
                        className="text-xs font-bold px-3 py-1.5 rounded-xl theme-bg-subtle hover:theme-bg-card border theme-border hover:border-[#5842f5] text-[#5842f5] transition flex items-center gap-1.5 shadow-2xs active:scale-95"
                        title="Salin seluruh info kata, cara baca, arti, dan contoh ke clipboard"
                      >
                        {copiedFullCard ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-700 font-extrabold">
                              Tersalin Lengkap!
                            </span>
                          </>
                        ) : (
                          <>
                            <Share2 className="w-3.5 h-3.5 text-[#5842f5]" />
                            <span>Salin Rangkuman</span>
                          </>
                        )}
                      </button>

                      {justLearned && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#5842f5] bg-[#5842f5]/15 border border-[#5842f5]/30 px-2.5 py-0.5 rounded-full animate-bounce">
                          ✨ Baru Masuk Bank AI!
                        </span>
                      )}

                      {savedSuccess && !justLearned && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                          <Bookmark className="w-3 h-3" /> Tersimpan ke Riwayat
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Typo Correction Banner if applicable */}
                  {(result.isTypoCorrected || result.kata_terkoreksi) && (
                    <div className="flex items-center gap-2 px-3.5 py-2 rounded-[12px] bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs sm:text-[13px] font-bold">
                      <span>💡</span>
                      <span>
                        Typo dikit nih pas ngetik "
                        {result.originalQuery || searchedWord}"! Maksud lu:{" "}
                        <strong className="theme-text-main font-extrabold underline">
                          {result.correctedWord || result.kata_terkoreksi}
                        </strong>
                      </span>
                    </div>
                  )}

                  {/* Word & Pronunciation */}
                  <div className="space-y-2">
                    {result.direction === "id-en" && (
                      <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#5842f5] bg-[#5842f5]/10 border border-[#5842f5]/25 px-3 py-1 rounded-full">
                        <span>🇮🇩 ID → 🇬🇧 EN</span>
                        {result.sourceIndonesian && (
                          <span className="font-semibold theme-text-muted">
                            · Dari: "{result.sourceIndonesian}"
                          </span>
                        )}
                      </div>
                    )}

                    {result.detectedSong && (result.detectedSong.title || result.detectedSong.artist) && (
                      <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#5842f5] bg-[#5842f5]/10 border border-[#5842f5]/25 px-3 py-1 rounded-full">
                        <span>🎵 Lagu:</span>
                        <span>
                          {result.detectedSong.title || "Lirik Lagu"}{" "}
                          {result.detectedSong.artist ? `— ${result.detectedSong.artist}` : ""}
                        </span>
                      </div>
                    )}

                    <h2 className="text-2xl sm:text-[32px] font-extrabold theme-text-main tracking-tight leading-tight whitespace-pre-line">
                      {activeText}
                    </h2>

                    {result.cara_baca && (
                      <div className="inline-block">
                        <span className="text-xs sm:text-[13px] text-[#4338ca] dark:text-[#c9c2ff] bg-[#5842f5]/10 border border-[#5842f5]/25 px-3 py-1 rounded-full font-medium inline-flex items-center gap-1.5">
                          <Volume2 className="w-3.5 h-3.5 text-[#5842f5] shrink-0" />
                          <span>{result.cara_baca}</span>
                        </span>
                      </div>
                    )}

                    {result.focusPhrase && (
                      <div className="text-xs bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 px-3.5 py-2 rounded-xl flex items-center gap-2 font-medium">
                        <Bookmark className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          <strong>Disimpan ke Riwayat:</strong> Frasa kunci{" "}
                          <span className="font-bold underline">"{result.focusPhrase}"</span> (maks. 5 kata) agar mudah dihafal.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* STRICT SECTION 1: ARTI BAHASA INDONESIA */}
                  <div className="space-y-2 pt-1 border-t theme-border-subtle">
                    <div className="text-[11px] font-extrabold tracking-wider theme-text-muted uppercase flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-[#5842f5]" />
                      <span>ARTI BAHASA INDONESIA</span>
                    </div>
                    <p className="text-sm sm:text-base leading-[1.7] theme-text-main font-medium whitespace-pre-line">
                      <FormattedText text={result.fullTranslation || result.arti} />
                    </p>
                  </div>

                  {/* STRICT SECTION 2: CONTOH PENGGUNAAN (CONTEXT) */}
                  {result.penggunaan && result.penggunaan.length > 0 ? (
                    <div className="space-y-3 pt-2 border-t theme-border-subtle">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="text-[11px] font-extrabold tracking-wider theme-text-muted uppercase flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-amber-500" />
                          <span>CONTOH SITUASI PENGGUNAAN</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleRegenerateExample}
                          disabled={isRegeneratingExample}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg theme-bg-subtle hover:theme-bg-card border theme-border hover:border-amber-500/50 text-amber-700 dark:text-amber-300 transition-all flex items-center gap-1.5 shadow-2xs hover:scale-[1.02] active:scale-95 disabled:opacity-50"
                          title="Generate variasi contoh situasi penggunaan lain yang tetap nempel ke konteks"
                        >
                          <RefreshCw
                            className={`w-3 h-3 text-amber-500 ${
                              isRegeneratingExample ? "animate-spin" : ""
                            }`}
                          />
                          <span>Kurang Pas? Coba Lagi</span>
                        </button>
                      </div>

                      <div className="flex flex-col gap-3">
                        {result.penggunaan.map((ex, i) => {
                          const parsed = parseExample(ex);
                          const isCopied = copiedIndex === i;
                          const isSpeakingThis = playingExampleIndex === i;
                          const enClean = parsed.en.replace(/^["']+|["']+$/g, "").trim();

                          return (
                            <div
                              key={i}
                              style={{ '--stagger': Math.min(i, 4) }}
                              className="stagger-item card-interactive flex items-start gap-3.5 theme-bg-subtle border theme-border hover:border-[#5842f5]/40 rounded-[16px] p-4 group shadow-2xs"
                            >
                              <div className="w-6 h-6 rounded-lg bg-[#5842f5]/15 text-[#5842f5] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 border border-[#5842f5]/25">
                                {i + 1}
                              </div>

                              <div className="flex-1 text-[14px] leading-relaxed">
                                {parsed.situasi && (
                                  <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#5842f5]/10 text-[#5842f5] dark:text-[#8c7cf0] border border-[#5842f5]/20">
                                      <span className="w-1.5 h-1.5 rounded-full bg-[#5842f5]" />
                                      {parsed.situasi}
                                    </span>
                                  </div>
                                )}

                                <div className="theme-text-main font-bold">
                                  <FormattedText text={`"${enClean}"`} />
                                </div>
                                {parsed.id && (
                                  <div className="theme-text-muted text-xs sm:text-[13px] mt-1 font-normal">
                                    <FormattedText text={parsed.id.startsWith("(") ? parsed.id : `(${parsed.id})`} />
                                  </div>
                                )}
                              </div>

                              {/* Action Buttons: 44px touch target */}
                              <div className="flex items-center gap-1.5 shrink-0">
                                {/* Speak Sentence Button */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSpeakExample(enClean, i)
                                  }
                                  className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border transition flex items-center justify-center shadow-2xs ${
                                    isSpeakingThis
                                      ? "bg-amber-500 text-white border-amber-500 font-bold shadow-md"
                                      : "border theme-border theme-bg-card theme-text-muted hover:theme-text-main hover:border-[#5842f5]"
                                  }`}
                                  title="Dengarkan pelafalan kalimat ini (Shadowing)"
                                  aria-label="Dengarkan pelafalan contoh kalimat"
                                >
                                  {isSpeakingThis ? (
                                    <VolumeX className="w-4 h-4 animate-bounce" />
                                  ) : (
                                    <Volume2 className="w-4 h-4 text-[#5842f5]" />
                                  )}
                                </button>

                                {/* Copy Sentence Button */}
                                <button
                                  type="button"
                                  onClick={() => handleCopy(enClean, i)}
                                  className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border theme-border theme-bg-card theme-text-muted hover:theme-text-main hover:border-[#5842f5] flex items-center justify-center transition shadow-2xs"
                                  title="Salin kalimat bahasa Inggris"
                                  aria-label="Salin kalimat bahasa Inggris"
                                >
                                  {isCopied ? (
                                    <Check className="w-4 h-4 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t theme-border-subtle">
                      <div className="flex items-center justify-between gap-3 flex-wrap p-3.5 rounded-2xl theme-bg-subtle border theme-border">
                        <div className="space-y-0.5">
                          <div className="text-[11px] font-extrabold tracking-wider theme-text-muted uppercase flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-amber-500" />
                            <span>CONTOH SITUASI PENGGUNAAN</span>
                          </div>
                          <p className="text-xs theme-text-muted">
                            Kata ini dari kamus cepat. Klik untuk buatkan contoh kalimat natural pakai AI.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleLazyEnrichExamples}
                          disabled={isEnrichingExamples}
                          className="px-3.5 py-2 rounded-xl bg-[#5842f5] hover:bg-[#4338ca] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition active:scale-95 disabled:opacity-60 cursor-pointer"
                        >
                          <Sparkles
                            className={`w-3.5 h-3.5 ${isEnrichingExamples ? "animate-spin" : ""}`}
                          />
                          <span>
                            {isEnrichingExamples ? "Membuat Contoh..." : "Buatkan Contoh AI"}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Sidebar Column (Right) */}
              <div className="col-side flex flex-col gap-4 h-full">
                {/* Audio Pronunciation Card - Minimalist & Slim */}
                <div className="theme-bg-card border theme-border rounded-[18px] p-3.5 theme-card-shadow space-y-2.5 shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Volume2 className="w-4 h-4 text-[#5842f5] shrink-0" />
                      <span className="text-xs font-extrabold theme-text-main truncate">
                        Pelafalan Native US
                      </span>
                    </div>

                    {/* Speed Selector (Minimalist Pill) */}
                    <div className="flex items-center p-0.5 rounded-lg border theme-border theme-bg-subtle shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSpeedChange("normal")}
                        title="Kecepatan normal 1.0x"
                        aria-label="Kecepatan 1.0x Normal"
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition ${
                          audioSpeed === "normal"
                            ? "bg-[#5842f5] text-white shadow-2xs font-extrabold"
                            : "theme-text-muted hover:theme-text-main"
                        }`}
                      >
                        <Zap className="w-3 h-3" />
                        <span>1.0x</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSpeedChange("slow")}
                        title="Kecepatan lambat 0.75x"
                        aria-label="Kecepatan 0.75x Slow"
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition ${
                          audioSpeed === "slow"
                            ? "bg-amber-500 text-white shadow-2xs font-extrabold"
                            : "theme-text-muted hover:theme-text-main"
                        }`}
                      >
                        <Hourglass className="w-3 h-3" />
                        <span>0.75x</span>
                      </button>
                    </div>
                  </div>

                  {/* Slim Action Play Button */}
                  <button
                    type="button"
                    onClick={handleSpeech}
                    className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-extrabold transition duration-150 shadow-2xs active:scale-[0.98] ${
                      isAudioPlaying
                        ? "bg-amber-500 text-white shadow-amber-500/20"
                        : "bg-[#5842f5] hover:bg-[#4338ca] text-white shadow-indigo-500/15"
                    }`}
                    title="Dengarkan pengucapan kata/lirik utama"
                  >
                    {isAudioPlaying ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 animate-bounce" />
                        <span>Sedang Memutar...</span>
                        <div className="flex items-end gap-0.5 h-3 ml-1">
                          <span
                            className="w-0.5 bg-white rounded-full animate-sound-wave"
                            style={{ animationDelay: "0ms" }}
                          ></span>
                          <span
                            className="w-0.5 bg-white rounded-full animate-sound-wave"
                            style={{ animationDelay: "150ms" }}
                          ></span>
                          <span
                            className="w-0.5 bg-white rounded-full animate-sound-wave"
                            style={{ animationDelay: "300ms" }}
                          ></span>
                        </div>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Dengarkan Pelafalan</span>
                      </>
                    )}
                  </button>
                </div>

                {/* CLEAN STATIC CARD: Catatan Anak Rantau (+ Makna Filosofis if present) */}
                {(result.catatan || result.maknaFilosofis) && (
                  <div className="tip-box p-5 sm:p-6 space-y-4 rounded-[22px] border theme-border theme-card-shadow">
                    {result.catatan && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-[13px] font-extrabold text-amber-600 dark:text-amber-400">
                          <Lightbulb className="w-4 h-4 shrink-0 text-amber-500" />
                          <span>Catatan Anak Rantau</span>
                        </div>
                        <p className="text-xs sm:text-[13px] leading-[1.8] font-normal theme-text-main whitespace-pre-line">
                          <FormattedText text={result.catatan} />
                        </p>
                      </div>
                    )}

                    {result.maknaFilosofis && (
                      <div className="space-y-2 pt-3 border-t border-amber-500/20">
                        <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#5842f5] dark:text-[#c7d2fe]">
                          <Sparkles className="w-4 h-4 shrink-0 text-[#5842f5] dark:text-[#a5b4fc]" />
                          <span>Makna &amp; Psikologi Rasa</span>
                        </div>
                        <p className="text-xs sm:text-[13px] leading-[1.8] font-normal theme-text-main whitespace-pre-line">
                          <FormattedText text={result.maknaFilosofis} />
                        </p>
                      </div>
                    )}

                    <div className="pt-3 border-t border-amber-500/20">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenMayaDrawer(
                            `Kak Maya, kasih aku 1 pertanyaan santai biar aku bisa langsung latihan pakai kata/frasa "${activeText}" dalam kalimat bahasa Inggris dong!`
                          )
                        }
                        className="w-full py-2 px-3 rounded-xl bg-[#5842f5]/12 hover:bg-[#5842f5]/20 border border-[#5842f5]/30 text-xs font-extrabold text-[#5842f5] dark:text-[#c7d2fe] flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Praktikkan kata ini bareng Kak Maya →</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

      {/* Slide-over Drawer: Arti Per Kata / Frasa */}
      <WordBreakdownDrawer
        isOpen={isBreakdownDrawerOpen}
        onClose={() => setIsBreakdownDrawerOpen(false)}
        sentence={
          result?.correctedWord ||
          result?.kata_terkoreksi ||
          searchedWord ||
          inputText.trim()
        }
        breakdown={wordBreakdown}
        isLoading={isLoadingBreakdown}
        onRegenerate={handleGenerateBreakdown}
      />

      {/* Slide-over Drawer: Tanya Kak Maya Companion */}
      <MayaCompanionDrawer
        isOpen={isMayaDrawerOpen}
        onClose={() => {
          setIsMayaDrawerOpen(false);
          setMayaInitialPrompt("");
        }}
        vocabItem={result}
        initialPrompt={mayaInitialPrompt}
        onNavigateTab={onNavigateTab}
      />

      {/* 1-Minute Honest Recall Flashcard Modal */}
      <VocabFlashcardModal
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        items={vocabStats.dueReviewItems}
        favoritesSet={vocabStats.favoritesSet}
        onReviewComplete={refreshVaultMeta}
      />
    </div>
  );
}
