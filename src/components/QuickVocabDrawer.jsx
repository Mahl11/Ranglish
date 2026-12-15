import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  X,
  Volume2,
  VolumeX,
  BookOpen,
  Check,
  Copy,
  Lightbulb,
  FileText,
  Sparkles,
  ExternalLink,
  Clock,
  Gauge,
  AlertTriangle,
  GripVertical,
} from "lucide-react";
import { lookupVocabulary } from "../services/openrouter";
import {
  DICTIONARY,
  getInstantAnalysis,
  registerNewLearnedWord,
} from "../services/instantEngine";
import { speakText, stopSpeech } from "../services/speech";
import { saveVocabItem, getVocabHistory } from "../services/storage";
import { generateSentencePhonetics } from "../utils/sentenceTranslator";
import { classifyText, sanitizeResultPayload, detectInvalidInputType } from "../utils/textClassifier";
import { clampFloatingBox, computeAnchoredWindowPos } from "../utils/floatingPosition";
import FormattedText from "./FormattedText";
import MayaCompanionDrawer from "./MayaCompanionDrawer";
import MayaMascotAvatar from "./MayaMascotAvatar";

const QUICK_SAMPLE_WORDS = ["worth it", "overwhelmed", "figure out", "catch up"];
const FAB_POS_KEY = "ranglish_quick_vocab_fab_pos";
const LEGACY_WIN_POS_KEY = "ranglish_quick_vocab_win_pos";

function hasRawIpaSymbols(str) {
  return /[əɔɪʊɛæʌɑʃʒθðŋːˈˌ]/.test(String(str || ""));
}

function normalizeDisplayWord(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.length >= 2 && /^[A-Z\s'-]+$/.test(s)) {
    return s.toLowerCase();
  }
  return s;
}

function clampFabPos(x, y, width = 236, height = 48) {
  if (typeof window === "undefined") return { x, y };
  return clampFloatingBox(x, y, width, height, window.innerWidth, window.innerHeight, 12);
}

function clampWindowPos(x, y, width = 340, height = 420) {
  if (typeof window === "undefined") return { x, y };
  return clampFloatingBox(x, y, width, height, window.innerWidth, window.innerHeight, 12);
}

function parseQuickExample(ex) {
  if (!ex) return { situasi: "", en: "", id: "" };

  if (typeof ex === "object" && ex !== null) {
    const situasi = (ex.situasi || ex.context || "").trim();
    const enRaw = (ex.en || ex.english || ex.kalimat || "").trim();
    const idRaw = (ex.id || ex.arti || ex.indo || "").trim();
    return {
      situasi,
      en: enRaw.replace(/^["']+|["']+$/g, "").trim(),
      id: idRaw,
    };
  }

  let str = String(ex).trim();
  let situasi = "";
  let en = "";
  let id = "";

  const colonMatch = str.match(/^([A-Za-z0-9\s/(),\-—]+?):\s*(.*)$/s);
  if (
    colonMatch &&
    colonMatch[1].length < 65 &&
    !colonMatch[1].toLowerCase().includes("http")
  ) {
    const candidate = colonMatch[1].trim();
    if (
      /^(saat|di|dalam|ketika|konteks|situasi|lingkungan|obrolan|pada)\b/i.test(
        candidate
      ) ||
      candidate.length <= 40
    ) {
      situasi = candidate;
      str = colonMatch[2].trim();
    }
  }

  const parenMatch = str.match(/^(.*?)\(([^)]+)\)\s*$/s);
  if (parenMatch) {
    en = parenMatch[1].trim();
    id = `(${parenMatch[2].trim()})`;
  } else {
    const dashParts = str.split(" - ");
    if (dashParts.length >= 2) {
      en = dashParts[0].trim();
      id = dashParts.slice(1).join(" - ").trim();
    } else {
      en = str;
    }
  }

  return {
    situasi,
    en: en.replace(/^["']+|["']+$/g, "").trim(),
    id,
  };
}

export default function QuickVocabDrawer({
  activeTab,
  onHistoryUpdated,
  onOpenFullVocab,
  onNavigateTab,
}) {
  const showCariVocabFab = activeTab !== "vocab" && activeTab !== "admin";
  const showKakMayaFab = activeTab !== "chat" && activeTab !== "admin";
  const isShortcutTab = showCariVocabFab || showKakMayaFab;

  const [isOpen, setIsOpen] = useState(false);
  const [isMayaOpen, setIsMayaOpen] = useState(false);
  const [mayaVocabContext, setMayaVocabContext] = useState(null);
  const [isEnrichingExamples, setIsEnrichingExamples] = useState(false);
  const [inputText, setInputText] = useState("");
  const [searchedWord, setSearchedWord] = useState("");
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [invalidWarning, setInvalidWarning] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [audioSpeed, setAudioSpeed] = useState("normal");
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [playingExIdx, setPlayingExIdx] = useState(null);
  const [copiedWord, setCopiedWord] = useState(false);
  const [showMoreExamples, setShowMoreExamples] = useState(false);
  const [recentItems, setRecentItems] = useState([]);
  const [fabPos, setFabPos] = useState(() => {
    try {
      const saved = localStorage.getItem(FAB_POS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
          return clampFabPos(parsed.x, parsed.y);
        }
      }
    } catch {
      // ignore invalid saved coordinates
    }
    return null;
  });
  const [isDragging, setIsDragging] = useState(false);
  const [winPos, setWinPos] = useState(null);
  const [winTransformOrigin, setWinTransformOrigin] = useState("bottom right");
  const [isWinDragging, setIsWinDragging] = useState(false);

  const inputRef = useRef(null);
  const fabRef = useRef(null);
  const cariVocabBtnRef = useRef(null);
  const winRef = useRef(null);
  const anchorRectRef = useRef(null);
  const userMovedWindowRef = useRef(false);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    width: 136,
    height: 48,
    moved: false,
  });
  const winDragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    width: 340,
    height: 420,
  });
  const suppressClickUntilRef = useRef(0);
  const handleLookupRef = useRef(null);
  const quickLookupSeqRef = useRef(0);
  const searchAreaRef = useRef(null);

  // Bersihkan koordinat jendela usang agar jendela selalu muncul dari posisi tombol Cari Vocab
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_WIN_POS_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Re-clamp floating dock & anchored window positions on viewport resize OR when tab changes
  useEffect(() => {
    const syncBounds = () => {
      if (fabPos && fabRef.current) {
        const rect = fabRef.current.getBoundingClientRect();
        setFabPos((prev) =>
          prev ? clampFabPos(prev.x, prev.y, rect.width || 236, rect.height || 48) : null
        );
      }
      if (isOpen && winRef.current) {
        const ww = winRef.current.offsetWidth || 350;
        const wh = winRef.current.offsetHeight || 360;
        if (!userMovedWindowRef.current && anchorRectRef.current) {
          const anchored = computeAnchoredWindowPos(
            anchorRectRef.current,
            ww,
            wh,
            window.innerWidth,
            window.innerHeight
          );
          setWinPos({ x: anchored.x, y: anchored.y });
          setWinTransformOrigin(anchored.transformOrigin);
        } else {
          setWinPos((prev) => (prev ? clampWindowPos(prev.x, prev.y, ww, wh) : null));
        }
      }
    };

    const rafId = requestAnimationFrame(syncBounds);
    window.addEventListener("resize", syncBounds);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncBounds);
    };
  }, [activeTab, isOpen, Boolean(fabPos)]);

  // Keep bottom/corner glued cleanly to the trigger button even as content expands after search
  useLayoutEffect(() => {
    if (!isOpen || !winRef.current) return undefined;
    const el = winRef.current;

    const updateAnchored = () => {
      if (userMovedWindowRef.current || !anchorRectRef.current) return;
      const ww = el.offsetWidth || 350;
      const wh = el.offsetHeight || 360;
      const anchored = computeAnchoredWindowPos(
        anchorRectRef.current,
        ww,
        wh,
        window.innerWidth,
        window.innerHeight
      );
      setWinPos({ x: anchored.x, y: anchored.y });
      setWinTransformOrigin(anchored.transformOrigin);
    };

    updateAnchored();

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(updateAnchored);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [isOpen, result, isLoading, showMoreExamples]);

  // Dismiss autocomplete suggestions on click outside
  useEffect(() => {
    if (!showSuggestions) return undefined;
    const handleOutside = (e) => {
      if (searchAreaRef.current && !searchAreaRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showSuggestions]);

  const measureAnchorRect = (explicitRect = null) => {
    if (explicitRect) {
      return {
        left: explicitRect.left,
        top: explicitRect.top,
        right: explicitRect.right,
        bottom: explicitRect.bottom,
      };
    }
    const targetEl = cariVocabBtnRef.current || fabRef.current;
    if (targetEl) {
      const r = targetEl.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
    if (fabPos && typeof window !== "undefined") {
      return {
        left: fabPos.x,
        top: fabPos.y,
        right: fabPos.x + 128,
        bottom: fabPos.y + 44,
      };
    }
    if (typeof window !== "undefined") {
      const bottomOffset = activeTab === "chat" ? (window.innerWidth >= 1024 ? 96 : 152) : (window.innerWidth >= 1024 ? 28 : 96);
      const rightOffset = window.innerWidth >= 1024 ? 28 : 16;
      return {
        left: Math.max(12, window.innerWidth - rightOffset - 132),
        top: Math.max(12, window.innerHeight - bottomOffset - 46),
        right: Math.max(120, window.innerWidth - rightOffset),
        bottom: Math.max(56, window.innerHeight - bottomOffset),
      };
    }
    return null;
  };

  const openDrawerFromAnchor = (explicitRect = null) => {
    const rect = measureAnchorRect(explicitRect);
    anchorRectRef.current = rect;
    userMovedWindowRef.current = false;
    if (typeof window !== "undefined") {
      const estW = Math.min(window.innerWidth - 24, window.innerWidth >= 640 ? 360 : 340);
      const estH = 340;
      const anchored = computeAnchoredWindowPos(
        rect,
        estW,
        estH,
        window.innerWidth,
        window.innerHeight
      );
      setWinPos({ x: anchored.x, y: anchored.y });
      setWinTransformOrigin(anchored.transformOrigin);
    }
    setIsOpen(true);
  };

  const closeDrawer = () => {
    stopSpeech();
    setIsAudioPlaying(false);
    setPlayingExIdx(null);
    setShowSuggestions(false);
    userMovedWindowRef.current = false;
    setIsOpen(false);
  };

  // Close drawer cleanly when entering Vocab tab
  useEffect(() => {
    if (activeTab === "vocab" && isOpen) {
      closeDrawer();
    }
  }, [activeTab]);

  // Global keyboard shortcuts: Ctrl/Cmd+K (only on tabs where Cari Vocab dock is available) & Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        if (!showCariVocabFab) return;
        e.preventDefault();
        if (isOpen) {
          closeDrawer();
        } else {
          openDrawerFromAnchor();
        }
        return;
      }

      if (e.key === "Escape" && isOpen) {
        closeDrawer();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showCariVocabFab, isOpen, fabPos, activeTab]);

  // Refresh recent history and auto-focus search input when opening
  useEffect(() => {
    if (!isOpen) return;

    try {
      const history = getVocabHistory();
      setRecentItems(Array.isArray(history) ? history.slice(0, 6) : []);
    } catch {
      setRecentItems([]);
    }

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 150);

    return () => clearTimeout(timer);
  }, [isOpen]);

  // Stop speech on unmount
  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const handleInputChange = (val) => {
    setInputText(val);
    const clean = val.trim().toLowerCase();

    if (clean.length >= 2) {
      const startsWith = [];
      const includes = [];
      for (const [k, entry] of Object.entries(DICTIONARY)) {
        const lower = k.toLowerCase();
        const artiLower = String(entry?.arti || "").toLowerCase();
        if (!entry || !entry.arti || entry.arti.startsWith("Makna &")) continue;
        if (lower.startsWith(clean)) {
          startsWith.push({
            word: k,
            arti: entry.arti,
            cara_baca: entry.cara_baca,
          });
        } else if (lower.includes(clean) || artiLower.includes(clean)) {
          includes.push({
            word: k,
            arti: entry.arti,
            cara_baca: entry.cara_baca,
          });
        }
        if (startsWith.length >= 5) break;
      }
      const combined = [...startsWith, ...includes].slice(0, 5);
      setSuggestions(combined);
      setShowSuggestions(combined.length > 0);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const handleLookup = async (overrideWord = null) => {
    const clean = (overrideWord ?? inputText).trim();
    if (!clean) return;

    if (overrideWord !== null) {
      setInputText(clean);
    }

    const invalidCheck = detectInvalidInputType(clean);
    if (invalidCheck.isInvalid) {
      setShowSuggestions(false);
      setIsLoading(false);
      setSearchedWord(clean);
      setInvalidWarning(invalidCheck);
      setResult(null);
      return;
    }

    setInvalidWarning(null);
    setShowSuggestions(false);
    setShowMoreExamples(false);
    setIsLoading(true);
    setSearchedWord(clean);
    stopSpeech();
    setIsAudioPlaying(false);
    setPlayingExIdx(null);

    const reqId = ++quickLookupSeqRef.current;

    const safeNullFallback = (term) => ({
      word: term,
      teks_asli: term,
      arti: `Belum ditemukan terjemahan pasti untuk "${term}". Coba cek ejaan atau tanyakan Kak Maya.`,
      cara_baca: generateSentencePhonetics(term),
      penggunaan: [],
      catatan: `Pastikan "${term}" adalah kata bahasa Inggris atau Indonesia yang valid.`,
      classification: classifyText(term),
    });

    try {
      const raw = await lookupVocabulary(clean);
      if (reqId !== quickLookupSeqRef.current) return;
      const unwrap = raw?.data || raw;
      const data = sanitizeResultPayload(unwrap);

      if (data && data.displayContent && data.savedContent) {
        const canonicalSong = String(
          data.savedContent.teks_asli || data.savedContent.word || clean
        ).trim();
        saveVocabItem(data.savedContent, canonicalSong);
        setResult(data.displayContent);
      } else if (!data || !data.arti) {
        const rawFallback = sanitizeResultPayload(getInstantAnalysis(clean));
        const fallback = rawFallback && rawFallback.arti ? rawFallback : safeNullFallback(clean);
        const canonicalFallback = String(
          fallback.englishTerm ||
            fallback.correctedWord ||
            fallback.kata_terkoreksi ||
            fallback.teks_asli ||
            clean
        ).trim();
        const itemToSave = {
          ...fallback,
          teks_asli: canonicalFallback,
        };
        saveVocabItem(itemToSave, canonicalFallback);
        setResult(itemToSave);
      } else {
        const canonicalTerm = String(
          data.englishTerm ||
            data.correctedWord ||
            data.kata_terkoreksi ||
            data.teks_asli ||
            data.word ||
            clean
        ).trim();
        const itemToSave = { ...data, teks_asli: canonicalTerm };
        saveVocabItem(itemToSave, canonicalTerm);
        if (data.isNewlyLearned) {
          registerNewLearnedWord(canonicalTerm, itemToSave);
        }
        setResult(itemToSave);
      }

      onHistoryUpdated?.();
      try {
        setRecentItems(getVocabHistory().slice(0, 6));
      } catch {
        // ignore storage refresh error
      }
    } catch (err) {
      if (reqId !== quickLookupSeqRef.current) return;
      console.error("QuickVocab lookup error:", err);
      const rawFallback = sanitizeResultPayload(getInstantAnalysis(clean));
      const fallback = rawFallback && rawFallback.arti ? rawFallback : safeNullFallback(clean);
      const canonicalFallback = String(
        fallback.englishTerm ||
          fallback.correctedWord ||
          fallback.kata_terkoreksi ||
          fallback.teks_asli ||
          clean
      ).trim();
      const itemToSave = {
        ...fallback,
        teks_asli: canonicalFallback,
      };
      saveVocabItem(itemToSave, canonicalFallback);
      setResult(itemToSave);
      onHistoryUpdated?.();
      try {
        setRecentItems(getVocabHistory().slice(0, 6));
      } catch {}
    } finally {
      if (reqId === quickLookupSeqRef.current) {
        setIsLoading(false);
      }
    }
  };

  const activeWordText = normalizeDisplayWord(
    result?.englishTerm ||
      result?.correctedWord ||
      result?.kata_terkoreksi ||
      result?.word ||
      result?.focusPhrase ||
      result?.teks_asli ||
      searchedWord ||
      inputText.trim()
  );

  const rawCaraBaca = String(result?.cara_baca || "").trim();
  const displayPhonetic = activeWordText
    ? rawCaraBaca && !hasRawIpaSymbols(rawCaraBaca)
      ? rawCaraBaca.replace(/^\/+|\/+$/g, "")
      : generateSentencePhonetics(activeWordText)
    : "";

  handleLookupRef.current = handleLookup;

  useEffect(() => {
    const onQuickLookup = (e) => {
      const targetWord = String(e.detail?.word || "").trim().toLowerCase();
      if (!targetWord) return;
      openDrawerFromAnchor(e.detail?.anchorRect || null);
      handleLookupRef.current?.(targetWord);
    };
    window.addEventListener("ranglish_quick_vocab_lookup", onQuickLookup);
    return () =>
      window.removeEventListener("ranglish_quick_vocab_lookup", onQuickLookup);
  }, []);

  const handleMainSpeech = () => {
    if (isAudioPlaying) {
      stopSpeech();
      setIsAudioPlaying(false);
      return;
    }
    if (!activeWordText) return;

    const rate = audioSpeed === "slow" ? 0.75 : 1.0;
    setPlayingExIdx(null);
    setIsAudioPlaying(true);

    speakText(activeWordText, {
      rate,
      onStart: () => setIsAudioPlaying(true),
      onEnd: () => setIsAudioPlaying(false),
      onError: () => setIsAudioPlaying(false),
    });
  };

  const handleToggleSpeed = () => {
    const nextSpeed = audioSpeed === "normal" ? "slow" : "normal";
    setAudioSpeed(nextSpeed);
    if (isAudioPlaying && activeWordText) {
      stopSpeech();
      setIsAudioPlaying(true);
      speakText(activeWordText, {
        rate: nextSpeed === "slow" ? 0.75 : 1.0,
        onStart: () => setIsAudioPlaying(true),
        onEnd: () => setIsAudioPlaying(false),
        onError: () => setIsAudioPlaying(false),
      });
    }
  };

  const handleExampleSpeech = (enText, idx) => {
    if (!enText) return;
    if (playingExIdx === idx) {
      stopSpeech();
      setPlayingExIdx(null);
      return;
    }

    stopSpeech();
    setIsAudioPlaying(false);
    setPlayingExIdx(idx);

    speakText(enText, {
      rate: 0.95,
      onStart: () => setPlayingExIdx(idx),
      onEnd: () => setPlayingExIdx(null),
      onError: () => setPlayingExIdx(null),
    });
  };

  const handleCopyWord = () => {
    if (!activeWordText) return;
    navigator.clipboard?.writeText?.(activeWordText)?.catch?.(() => {});
    setCopiedWord(true);
    setTimeout(() => setCopiedWord(false), 1800);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    handleLookup();
  };

  const handleFabPointerDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (!fabRef.current) return;
    const rect = fabRef.current.getBoundingClientRect();
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
  };

  const handleFabPointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (!dragRef.current.moved && Math.hypot(dx, dy) > 6) {
      dragRef.current.moved = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture?.(dragRef.current.pointerId);
      } catch {
        // ignore pointer capture fallback
      }
    }
    if (dragRef.current.moved) {
      const next = clampFabPos(
        dragRef.current.originX + dx,
        dragRef.current.originY + dy,
        dragRef.current.width,
        dragRef.current.height
      );
      setFabPos(next);
    }
  };

  const handleFabPointerUp = (e) => {
    if (!dragRef.current.active) return;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore pointer release fallback
    }
    if (dragRef.current.moved) {
      suppressClickUntilRef.current = Date.now() + 260;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const finalPos = clampFabPos(
        dragRef.current.originX + dx,
        dragRef.current.originY + dy,
        dragRef.current.width,
        dragRef.current.height
      );
      setFabPos(finalPos);
      try {
        localStorage.setItem(FAB_POS_KEY, JSON.stringify(finalPos));
      } catch {
        // ignore storage quota errors
      }
      setIsDragging(false);
    }
    dragRef.current.active = false;
  };

  const handleLazyEnrichExamples = async () => {
    if (!result || isEnrichingExamples || !activeWordText) return;
    setIsEnrichingExamples(true);
    try {
      const raw = await lookupVocabulary(activeWordText, {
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
          teks_asli: activeWordText,
        };
        saveVocabItem(merged, activeWordText);
        setResult(merged);
        onHistoryUpdated?.();
      }
    } catch (err) {
      console.warn("QuickVocab lazy enrich failed:", err);
    } finally {
      setIsEnrichingExamples(false);
    }
  };

  const handleFabClick = (onSelectAction) => {
    if (Date.now() < suppressClickUntilRef.current) {
      suppressClickUntilRef.current = 0;
      return;
    }
    onSelectAction?.();
  };

  const handleWinPointerDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest("button")) return;
    if (!winRef.current) return;
    const rect = winRef.current.getBoundingClientRect();
    userMovedWindowRef.current = true;
    winDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
    };
    setIsWinDragging(true);
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore pointer capture fallback
    }
  };

  const handleWinPointerMove = (e) => {
    if (!winDragRef.current.active) return;
    const dx = e.clientX - winDragRef.current.startX;
    const dy = e.clientY - winDragRef.current.startY;
    const next = clampWindowPos(
      winDragRef.current.originX + dx,
      winDragRef.current.originY + dy,
      winDragRef.current.width,
      winDragRef.current.height
    );
    setWinPos(next);
  };

  const handleWinPointerUp = (e) => {
    if (!winDragRef.current.active) return;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore pointer release fallback
    }
    const dx = e.clientX - winDragRef.current.startX;
    const dy = e.clientY - winDragRef.current.startY;
    const finalPos = clampWindowPos(
      winDragRef.current.originX + dx,
      winDragRef.current.originY + dy,
      winDragRef.current.width,
      winDragRef.current.height
    );
    setWinPos(finalPos);
    winDragRef.current.active = false;
    setIsWinDragging(false);
  };

  if (!isShortcutTab) return null;

  const fabPositionClass =
    activeTab === "chat"
      ? "fixed z-40 bottom-[152px] right-4 lg:bottom-24 lg:right-7"
      : "fixed z-40 bottom-24 right-4 lg:bottom-7 lg:right-7";

  const effectiveWinPos =
    winPos || computeAnchoredWindowPos(anchorRectRef.current, 350, 340);

  const drawerContent =
    isOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={winRef}
            role="region"
            aria-label="Jendela Cari Vocab"
            style={{
              left: `${effectiveWinPos.x}px`,
              top: `${effectiveWinPos.y}px`,
              transformOrigin: winTransformOrigin,
              isolation: "isolate",
            }}
            className={`fixed z-[9995] w-[calc(100vw-24px)] max-w-[340px] sm:max-w-[360px] max-h-[78vh] theme-bg-card border-2 border-[#5842f5]/35 rounded-3xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)] ring-1 ring-black/10 flex flex-col overflow-hidden ${
              isWinDragging ? "ring-2 ring-[#5842f5]/50" : "animate-pop-in"
            }`}
          >
            {/* Minimalist Draggable Header (100% solid surface) */}
            <div
              onPointerDown={handleWinPointerDown}
              onPointerMove={handleWinPointerMove}
              onPointerUp={handleWinPointerUp}
              onPointerCancel={handleWinPointerUp}
              title="Geser untuk memindahkan jendela"
              className="px-3.5 py-2.5 border-b theme-border theme-bg-subtle flex items-center justify-between gap-2 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-center gap-2 min-w-0">
                <GripVertical className="w-3.5 h-3.5 theme-text-faint shrink-0" />
                <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#5842f5] via-indigo-600 to-sky-500 text-white flex items-center justify-center shadow-xs shrink-0">
                  <BookOpen className="w-3.5 h-3.5" />
                </div>
                <h3 className="font-extrabold text-[13px] theme-text-main truncate">
                  Cari Vocab
                </h3>
                <span className="hidden sm:inline text-[9.5px] font-bold theme-text-faint shrink-0">
                  · Geser
                </span>
              </div>

              <button
                type="button"
                onClick={closeDrawer}
                className="p-1.5 rounded-xl theme-bg-subtle border theme-border theme-text-muted hover:text-rose-500 hover:border-rose-500/30 transition cursor-pointer shrink-0"
                aria-label="Tutup jendela Cari Vocab"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Compact Search Form */}
            <div
              ref={searchAreaRef}
              className="p-3 border-b theme-border-subtle theme-bg-card relative z-20 shrink-0"
            >
              <form onSubmit={handleFormSubmit} className="relative flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 theme-text-faint absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputText}
                    onChange={(e) => handleInputChange(e.target.value)}
                    onFocus={() => {
                      if (suggestions.length > 0) setShowSuggestions(true);
                    }}
                    placeholder="Cari kata / frasa..."
                    className="w-full pl-8 pr-7 py-2 rounded-xl theme-bg-subtle border theme-border focus:border-[#5842f5] focus:outline-none text-xs sm:text-[13px] font-medium theme-text-main placeholder:theme-text-faint transition-colors"
                  />
                  {inputText && (
                    <button
                      type="button"
                      onClick={() => {
                        setInputText("");
                        setSuggestions([]);
                        setShowSuggestions(false);
                        inputRef.current?.focus();
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full theme-text-faint hover:theme-text-main transition cursor-pointer"
                      aria-label="Hapus kata pencarian"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!inputText.trim() || isLoading}
                  className="px-3 py-2 rounded-xl bg-gradient-to-tr from-[#5842f5] to-indigo-600 text-white text-xs font-extrabold shadow-sm hover:opacity-95 active:scale-95 transition disabled:opacity-45 cursor-pointer shrink-0"
                >
                  Cari
                </button>

                {/* Autocomplete Dropdown */}
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 rounded-2xl theme-bg-card border theme-border shadow-xl overflow-hidden z-30">
                    {suggestions.map((item) => (
                      <button
                        key={item.word}
                        type="button"
                        onClick={() => handleLookup(item.word)}
                        className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-[#5842f5]/10 border-b last:border-b-0 theme-border-subtle transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-extrabold theme-text-main">
                            {item.word}
                          </span>
                          {item.cara_baca && (
                            <span className="ml-1.5 text-[10px] font-mono theme-text-faint">
                              {item.cara_baca}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] theme-text-muted truncate max-w-[125px]">
                          {item.arti}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </form>
            </div>

            {/* Compact Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-3.5 pb-4 space-y-3 theme-bg-card">
              {isLoading && (
                <div className="theme-bg-subtle border theme-border rounded-2xl p-4 flex items-center justify-center gap-2.5 text-center">
                  <div className="w-5 h-5 rounded-full border-2 border-[#5842f5] border-t-transparent animate-spin shrink-0" />
                  <p className="text-xs font-bold theme-text-muted">
                    Mencari arti &amp; contoh...
                  </p>
                </div>
              )}

              {!isLoading && invalidWarning && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-extrabold text-amber-600 uppercase tracking-wider">
                      {invalidWarning.title || "Input Kurang Sesuai"}
                    </p>
                    <p className="text-xs theme-text-main font-medium leading-relaxed">
                      {invalidWarning.message ||
                        "Masukkan kata atau frasa bahasa Inggris yang valid."}
                    </p>
                  </div>
                </div>
              )}

              {!isLoading && !invalidWarning && result && (
                <div className="space-y-2.5">
                  {/* Compact Word Header */}
                  <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-lg font-black theme-text-main tracking-tight break-words leading-tight">
                            {activeWordText}
                          </h4>
                          {result.direction === "id-en" && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold bg-[#5842f5]/15 text-[#5842f5] border border-[#5842f5]/25">
                              ID → EN
                            </span>
                          )}
                          <span
                            title="Otomatis tersimpan ke Riwayat Vocab"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold bg-emerald-500/15 text-emerald-600 border border-emerald-500/25"
                          >
                            <Check className="w-2.5 h-2.5" />
                            Riwayat
                          </span>
                        </div>
                        {result.direction === "id-en" && result.sourceIndonesian && (
                          <p className="text-[11px] theme-text-muted font-medium mt-0.5">
                            Dari: "{result.sourceIndonesian}"
                          </p>
                        )}
                        {displayPhonetic && (
                          <p className="text-[11px] font-mono text-[#5842f5] font-bold mt-0.5">
                            /{displayPhonetic}/
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={handleMainSpeech}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer active:scale-95 ${
                          isAudioPlaying
                            ? "bg-[#5842f5] text-white border-[#5842f5]"
                            : "theme-bg-card theme-border text-[#5842f5] hover:border-[#5842f5]"
                        }`}
                      >
                        {isAudioPlaying ? (
                          <VolumeX className="w-3 h-3" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                        <span>{isAudioPlaying ? "Stop" : "Dengar"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleSpeed}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold theme-bg-card border theme-border theme-text-muted hover:text-[#5842f5] transition cursor-pointer"
                        title="Ganti kecepatan suara (Normal / Pelan)"
                      >
                        <Gauge className="w-3 h-3" />
                        <span>{audioSpeed === "slow" ? "0.75x" : "1.0x"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyWord}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold theme-bg-card border theme-border theme-text-muted hover:text-[#5842f5] transition cursor-pointer"
                      >
                        {copiedWord ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" />
                            <span className="text-emerald-600">Disalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Arti Bahasa Indonesia */}
                  <div className="p-3 rounded-2xl theme-bg-card border theme-border space-y-1">
                    <div className="text-[10px] font-extrabold tracking-wider theme-text-muted uppercase flex items-center gap-1">
                      <BookOpen className="w-3 h-3 text-[#5842f5]" />
                      <span>Arti</span>
                    </div>
                    <p className="text-xs sm:text-[13.5px] leading-relaxed theme-text-main font-semibold whitespace-pre-line">
                      <FormattedText text={result.fullTranslation || result.arti} />
                    </p>
                  </div>

                  {/* Contoh Penggunaan (1 contoh utama biar ringkas & cepat dibaca) */}
                  {Array.isArray(result.penggunaan) &&
                    result.penggunaan.length > 0 ? (() => {
                      const validExamples = result.penggunaan
                        .map((ex, idx) => ({ parsed: parseQuickExample(ex), idx }))
                        .filter((item) => Boolean(item.parsed.en));
                      if (validExamples.length === 0) return null;
                      const visibleExamples = showMoreExamples
                        ? validExamples.slice(0, 3)
                        : validExamples.slice(0, 1);

                      return (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-[10px] font-extrabold tracking-wider theme-text-muted uppercase flex items-center gap-1">
                              <FileText className="w-3 h-3 text-amber-500" />
                              <span>Contoh</span>
                            </div>
                            {validExamples.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setShowMoreExamples((v) => !v)}
                                className="text-[10.5px] font-bold text-[#5842f5] hover:underline cursor-pointer"
                              >
                                {showMoreExamples
                                  ? "Ringkas"
                                  : `Lihat +${Math.min(validExamples.length, 3) - 1} contoh`}
                              </button>
                            )}
                          </div>

                          {visibleExamples.map(({ parsed, idx }) => {
                            const isSpeakingEx = playingExIdx === idx;
                            return (
                              <div
                                key={idx}
                                className="p-2.5 rounded-xl theme-bg-subtle border theme-border flex items-start gap-2"
                              >
                                <div className="flex-1 min-w-0 space-y-0.5">
                                  {parsed.situasi && (
                                    <span className="inline-block px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-[#5842f5]/10 text-[#5842f5]">
                                      {parsed.situasi}
                                    </span>
                                  )}
                                  <p className="text-xs font-bold theme-text-main leading-snug">
                                    "{parsed.en}"
                                  </p>
                                  {parsed.id && (
                                    <p className="text-[11px] theme-text-muted leading-snug">
                                      {parsed.id}
                                    </p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleExampleSpeech(parsed.en, idx)}
                                  className={`p-1.5 rounded-lg border transition shrink-0 cursor-pointer ${
                                    isSpeakingEx
                                      ? "bg-[#5842f5] text-white border-[#5842f5]"
                                      : "theme-bg-card theme-border text-[#5842f5] hover:border-[#5842f5]"
                                  }`}
                                  aria-label={`Dengar contoh ${idx + 1}`}
                                >
                                  {isSpeakingEx ? (
                                    <VolumeX className="w-3 h-3" />
                                  ) : (
                                    <Volume2 className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })() : (
                      <div className="p-2.5 rounded-xl theme-bg-subtle border theme-border flex items-center justify-between gap-2">
                        <span className="text-[11px] theme-text-muted leading-snug">
                          Belum ada contoh kalimat.
                        </span>
                        <button
                          type="button"
                          onClick={handleLazyEnrichExamples}
                          disabled={isEnrichingExamples}
                          className="px-2.5 py-1 rounded-lg bg-[#5842f5] text-white text-[10.5px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-60"
                        >
                          <Sparkles
                            className={`w-3 h-3 ${isEnrichingExamples ? "animate-spin" : ""}`}
                          />
                          <span>{isEnrichingExamples ? "Membuat..." : "Contoh AI"}</span>
                        </button>
                      </div>
                    )}

                  {/* Catatan / Nuansa */}
                  {result.catatan && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <div className="text-xs theme-text-main leading-relaxed">
                        <FormattedText text={result.catatan} />
                      </div>
                    </div>
                  )}

                  {/* Action footer: Tanya Kak Maya cara pakai & Buka Tab Vocab */}
                  <div className="space-y-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMayaVocabContext({
                          ...result,
                          kata_asli: activeWordText,
                          teks_asli: activeWordText,
                        });
                        setIsMayaOpen(true);
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500/15 to-orange-500/15 hover:from-amber-500/25 hover:to-orange-500/25 border border-amber-500/35 text-[11.5px] font-extrabold text-amber-700 dark:text-amber-300 flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <MayaMascotAvatar size="xs" mood="smile" />
                      <span>Tanya Kak Maya cara pakai & ngomong</span>
                    </button>

                    {onOpenFullVocab && activeTab !== "vocab" && (
                      <button
                        type="button"
                        onClick={() => {
                          const selected = result
                            ? {
                                ...result,
                                teks_asli: result.teks_asli || activeWordText,
                              }
                            : null;
                          closeDrawer();
                          if (selected) onOpenFullVocab(selected);
                        }}
                        className="w-full py-2 px-3 rounded-xl theme-bg-subtle hover:bg-[#5842f5]/10 border theme-border hover:border-[#5842f5]/40 text-[11.5px] font-extrabold text-[#5842f5] dark:text-[#a5b4fc] flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <span>Buka lengkap di tab Vocab</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Minimalist Empty State */}
              {!isLoading && !invalidWarning && !result && (
                <div className="space-y-3 py-1">
                  <p className="text-xs theme-text-muted leading-relaxed">
                    Ketik kata atau frasa yang belum dipahami sambil tetap ngobrol di sebelah.
                  </p>

                  {recentItems.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-extrabold theme-text-muted uppercase tracking-wider flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#5842f5]" />
                        <span>Riwayat Terakhir</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {recentItems.map((item, idx) => {
                          const label = item.teks_asli || item.word || "";
                          if (!label) return null;
                          return (
                            <button
                              key={`${label}_${idx}`}
                              type="button"
                              onClick={() => handleLookup(label)}
                              className="px-2.5 py-1 rounded-full text-[11px] font-bold theme-bg-subtle hover:bg-[#5842f5]/15 border theme-border hover:border-[#5842f5]/40 theme-text-main transition cursor-pointer"
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-extrabold theme-text-muted uppercase tracking-wider flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        <span>Coba Cari Cepat</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_SAMPLE_WORDS.map((word) => (
                          <button
                            key={word}
                            type="button"
                            onClick={() => handleLookup(word)}
                            className="px-2.5 py-1 rounded-full text-[11px] font-bold theme-bg-subtle hover:bg-[#5842f5]/15 border theme-border hover:border-[#5842f5]/40 theme-text-main transition cursor-pointer"
                          >
                            {word}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {!isOpen && (
        <div
          ref={fabRef}
          onPointerDown={handleFabPointerDown}
          onPointerMove={handleFabPointerMove}
          onPointerUp={handleFabPointerUp}
          onPointerCancel={handleFabPointerUp}
          style={
            fabPos
              ? { left: `${fabPos.x}px`, top: `${fabPos.y}px` }
              : undefined
          }
          className={`${fabPos ? "fixed z-40" : fabPositionClass} flex items-center gap-1.5 p-1 rounded-full theme-bg-card border theme-border shadow-xl touch-none select-none cursor-grab active:cursor-grabbing ${
            isDragging ? "scale-105 ring-4 ring-[#5842f5]/30" : ""
          }`}
        >
          <GripVertical
            className="w-3.5 h-3.5 theme-text-muted shrink-0 ml-1 pointer-events-none"
            aria-hidden="true"
          />

          {showCariVocabFab && (
            <button
              ref={cariVocabBtnRef}
              type="button"
              onClick={(e) => {
                const btnRect = e.currentTarget.getBoundingClientRect();
                handleFabClick(() => openDrawerFromAnchor(btnRect));
              }}
              title="Cari Vocab perkata (Ctrl+K) • Geser dock untuk pindah posisi"
              aria-label="Cari Vocab Cepat"
              className="h-10 sm:h-9 px-3 rounded-full bg-gradient-to-tr from-[#5842f5] via-indigo-600 to-sky-500 text-white shadow-md shadow-indigo-500/30 flex items-center gap-1.5 hover:brightness-110 active:scale-95 transition cursor-pointer"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="text-[11.5px] font-extrabold tracking-tight whitespace-nowrap">
                Cari Vocab
              </span>
            </button>
          )}

          {showKakMayaFab && (
            <button
              type="button"
              onClick={() =>
                handleFabClick(() => {
                  setMayaVocabContext(
                    result
                      ? { ...result, kata_asli: activeWordText, teks_asli: activeWordText }
                      : null
                  );
                  setIsMayaOpen(true);
                })
              }
              title="Tanya Kak Maya tata cara pakai & pelafalan • Geser dock untuk pindah posisi"
              aria-label="Buka Kak Maya Mengambang"
              className="h-10 sm:h-9 px-3 rounded-full bg-gradient-to-tr from-orange-500 via-amber-500 to-rose-500 text-white shadow-md shadow-orange-500/30 flex items-center gap-1.5 hover:brightness-110 active:scale-95 transition cursor-pointer"
            >
              <MayaMascotAvatar size="xs" mood="smile" />
              <span className="text-[11.5px] font-extrabold tracking-tight whitespace-nowrap">
                Kak Maya
              </span>
            </button>
          )}
        </div>
      )}
      {drawerContent}
      <MayaCompanionDrawer
        isOpen={isMayaOpen}
        onClose={() => setIsMayaOpen(false)}
        vocabItem={mayaVocabContext}
        onNavigateTab={onNavigateTab}
      />
    </>
  );
}
