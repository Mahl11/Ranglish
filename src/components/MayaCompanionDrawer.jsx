import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Send,
  Volume2,
  VolumeX,
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  CheckCheck,
  Flame,
  ArrowRight,
  BookOpen,
  Coffee,
  HelpCircle,
  GraduationCap,
  Compass,
  RefreshCw,
  Lightbulb,
} from "lucide-react";
import {
  sendChatMessage,
  CHAT_CHANGED_EVENT,
  MAYA_VOCAB_CHAT_KEY,
  getAllMayaDrawerChats,
  saveMayaDrawerChatSession,
} from "../services/chatService";
import { speakText, stopSpeech } from "../services/speech";
import {
  sanitizeTextForSpeech as sanitizeSpeechText,
  formatNaturalChatMessage,
  playChatSound as playSound,
} from "../utils/chatHelpers";
import ChatMessageContent from "./ChatMessageContent";
import MayaMascotAvatar from "./MayaMascotAvatar";

const SOUND_KEY = "ranglish_maya_sound_enabled";

// Format timestamp
function formatTime(dateObj = new Date()) {
  const d = typeof dateObj === "string" ? new Date(dateObj) : dateObj;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatPenggunaanContext(penggunaan) {
  if (!penggunaan) return "-";
  if (typeof penggunaan === "string") return penggunaan.trim() || "-";
  if (!Array.isArray(penggunaan) || penggunaan.length === 0) return "-";
  const first = penggunaan[0];
  if (typeof first === "string") return first.trim() || "-";
  if (first && typeof first === "object") {
    const en = String(first.en || first.sentence || first.text || "").trim();
    const id = String(first.id || first.arti || first.translation || "").trim();
    if (en && id) return `${en} (${id})`;
    return en || id || "-";
  }
  return "-";
}

export default function MayaCompanionDrawer({
  isOpen = false,
  onClose,
  vocabItem = null,
  initialPrompt = "",
  onNavigateTab,
}) {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [activeSpeechId, setActiveSpeechId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      const val = localStorage.getItem(SOUND_KEY);
      return val !== null ? JSON.parse(val) : true;
    } catch {
      return true;
    }
  });

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const chatContainerRef = useRef(null);
  const lastInitialPromptRef = useRef("");
  const sessionEpochRef = useRef(0);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const wordKey = (
    vocabItem?.kata_asli ||
    vocabItem?.word ||
    vocabItem?.teks_asli ||
    vocabItem?.focusPhrase ||
    vocabItem?.kata ||
    ""
  ).trim();
  const hasFocusWord = Boolean(wordKey);
  const sessionKey = hasFocusWord ? wordKey.toLowerCase() : "__general__";

  // Close on Escape & prevent background body scroll
  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      setActiveSpeechId(null);
      setIsTyping(false);
      lastInitialPromptRef.current = "";
      sessionEpochRef.current += 1;
      return;
    }

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
      stopSpeech();
    };
  }, [isOpen, onClose]);

  // Build initial greeting message consistently
  const buildDefaultGreeting = () => {
    const artiSnippet = vocabItem?.arti ? ` yang artinya "${vocabItem.arti}"` : "";
    const greetingText = hasFocusWord
      ? `Halo! Kak Maya di sini 🎓. Mau bedah lebih dalam kata "${wordKey}"${artiSnippet}? Mau tahu contoh pemakaiannya di kampus atau obrolan sehari-hari, bedanya sama kata serupa, atau mau tes bikin kalimat bareng? Cus pilih topik cepat di bawah atau langsung ketik pertanyaanmu ya!`
      : `Halo! Kak Maya di sini 🎓. Bingung cara pakai suatu kata, kapan pas diucapin, atau cara ngomongnya biar kedengeran natural? Tanya aja langsung di bawah atau pilih topik cepat ya!`;
    return {
      id: `greet_${Date.now()}`,
      sender: "maya",
      text: greetingText,
      timestamp: new Date().toISOString(),
      status: "read",
    };
  };

  // Load chat session + optional initialPrompt atomically (avoids stale messages race)
  useEffect(() => {
    if (!isOpen) return;

    const loadDrawerMessages = () => {
      let list = [];
      try {
        const allSessions = getAllMayaDrawerChats();
        const savedList = allSessions[sessionKey];
        list =
          Array.isArray(savedList) && savedList.length > 0
            ? savedList.filter((m) => !m?.isFallbackError)
            : [buildDefaultGreeting()];
      } catch (e) {
        console.warn("Error loading Maya vocab chat session:", e);
        list = [buildDefaultGreeting()];
      }
      if (list.length === 0) {
        list = [buildDefaultGreeting()];
      }
      messagesRef.current = list;
      setMessages(list);
      return list;
    };

    const initialList = loadDrawerMessages();

    const cleanPrompt = String(initialPrompt || "").trim();
    if (cleanPrompt && lastInitialPromptRef.current !== cleanPrompt) {
      lastInitialPromptRef.current = cleanPrompt;
      handleSendMessage(cleanPrompt, { baseOverride: initialList });
    }

    const handleCloudDrawerSync = (e) => {
      if (e.detail?.source === "cloud_sync" && e.detail?.drawer) {
        loadDrawerMessages();
      }
    };
    window.addEventListener(CHAT_CHANGED_EVENT, handleCloudDrawerSync);
    return () => window.removeEventListener(CHAT_CHANGED_EVENT, handleCloudDrawerSync);
  }, [isOpen, sessionKey, initialPrompt]);

  // Save clean session when messages change
  const saveCurrentSession = (updated) => {
    saveMayaDrawerChatSession(sessionKey, updated, "local");
  };

  // Scroll to bottom smoothly when new messages arrive or typing starts
  useEffect(() => {
    if (!isOpen) return;
    const rafId = requestAnimationFrame(() => {
      const container = chatContainerRef.current;
      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
      }
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    });
    return () => cancelAnimationFrame(rafId);
  }, [messages, isTyping, isOpen]);

  // Auto focus input when opened
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(SOUND_KEY, JSON.stringify(next));
    } catch (e) {
      console.warn("Error persisting sound setting:", e);
    }
  };

  const handleClearHistory = () => {
    sessionEpochRef.current += 1;
    setIsTyping(false);
    stopSpeech();
    setActiveSpeechId(null);
    const resetText = hasFocusWord
      ? `Obrolan kita soal "${wordKey}" udah di-refresh nih. Mau bahas topik apa lagi bareng Kak Maya?`
      : `Obrolan cepat kita udah di-refresh nih. Mau tanya cara pakai kata atau ngomong apa bareng Kak Maya?`;
    const resetGreeting = {
      id: `greet_${Date.now()}`,
      sender: "maya",
      text: resetText,
      timestamp: new Date().toISOString(),
      status: "read",
    };
    const resetList = [resetGreeting];
    messagesRef.current = resetList;
    setMessages(resetList);
    saveCurrentSession(resetList);
  };

  const handleSpeechToggle = (msgId, text) => {
    if (activeSpeechId === msgId) {
      stopSpeech();
      setActiveSpeechId(null);
      return;
    }

    stopSpeech();
    setActiveSpeechId(msgId);
    const clean = sanitizeSpeechText(text);

    speakText(clean, {
      rate: 0.95,
      onEnd: () => setActiveSpeechId(null),
      onError: () => setActiveSpeechId(null),
    });
  };

  const handleCopyMessage = (msgId, text) => {
    if (!text) return;
    navigator.clipboard?.writeText?.(text)?.catch?.(() => {});
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Send message to Maya via chat service
  const handleSendMessage = async (textToSend, options = {}) => {
    const { baseOverride = null, replaceErrorId = null, skipAddUserMsg = false } = options;
    const cleanText = (textToSend || inputText).trim();
    if (!cleanText || isTyping) return;

    const currentEpoch = sessionEpochRef.current;
    if (!skipAddUserMsg) {
      setInputText("");
    }

    const activeBase = Array.isArray(baseOverride) ? baseOverride : messagesRef.current;
    const cleanBase = replaceErrorId
      ? activeBase.filter((m) => m.id !== replaceErrorId)
      : activeBase.filter((m) => !m.isFallbackError);

    const userMsg = {
      id: `user_${Date.now()}`,
      sender: "user",
      text: cleanText,
      timestamp: new Date().toISOString(),
      status: "sent",
    };

    const nextMessages = skipAddUserMsg ? cleanBase : [...cleanBase, userMsg];
    messagesRef.current = nextMessages;
    setMessages(skipAddUserMsg && replaceErrorId ? activeBase : nextMessages);
    if (!skipAddUserMsg) {
      playSound("send", soundEnabled);
    }
    setIsTyping(true);

    // Prepare context instruction for Maya cleanly without [object Object]
    const formattedContoh = formatPenggunaanContext(vocabItem?.penggunaan);
    const vocabContextInfo = hasFocusWord
      ? `[Konteks Kata: "${wordKey}", Arti: "${vocabItem?.arti || '-'}", Contoh: "${formattedContoh}"]\n${cleanText}`
      : `[Mode Konsultasi Cepat: User bertanya soal tata cara penggunaan kata/frasa dan pelafalan biar natural]\n${cleanText}`;

    try {
      const historyContext = cleanBase.map((m) => ({
        sender: m.sender === "user" ? "user" : "assistant",
        text: m.text,
      }));

      const response = await sendChatMessage("maya", vocabContextInfo, historyContext);
      if (currentEpoch !== sessionEpochRef.current) return;

      const replyText =
        response?.reply ||
        response?.text ||
        "Maaf ya, sinyal Kak Maya di Oxford lagi agak buffering nih. Coba kirim ulang pertanyaannya ya!";
      const isError = Boolean(response?.isFallbackError);

      const mayaMsg = {
        id: `maya_${Date.now()}`,
        sender: "maya",
        text: replyText,
        correction: response?.correction || null,
        replyHints: Array.isArray(response?.reply_hints) ? response.reply_hints : [],
        isFallbackError: isError,
        failedUserText: isError ? cleanText : null,
        timestamp: new Date().toISOString(),
        status: "read",
      };

      const readBase = nextMessages.map((m) =>
        m.sender === "user" ? { ...m, status: "read" } : m
      );
      const finalMessages = [...readBase, mayaMsg];
      messagesRef.current = finalMessages;
      setMessages(finalMessages);
      if (!isError) {
        saveCurrentSession(finalMessages);
      }
      playSound("receive", soundEnabled);
    } catch (err) {
      if (currentEpoch !== sessionEpochRef.current) return;
      console.error("Error sending message to Maya:", err);
      const fallbackMsg = {
        id: `maya_err_${Date.now()}`,
        sender: "maya",
        text: hasFocusWord
          ? `Duh, server lagi padat nih. Tapi inti kata "${wordKey}" ini asik banget kok. Klik Coba Lagi ya!`
          : `Duh, server lagi padat nih. Klik Coba Lagi sebentar lagi ya!`,
        isFallbackError: true,
        failedUserText: cleanText,
        timestamp: new Date().toISOString(),
        status: "read",
      };
      const finalWithErr = [...nextMessages, fallbackMsg];
      messagesRef.current = finalWithErr;
      setMessages(finalWithErr);
    } finally {
      if (currentEpoch === sessionEpochRef.current) {
        setIsTyping(false);
      }
    }
  };

  // Handle Open Main Kak Maya Chat navigation (works even when already on chat tab!)
  const handleOpenMainMayaChat = () => {
    stopSpeech();
    onClose();
    const promptText = hasFocusWord
      ? `Hey Kak Maya! I just learned "${wordKey}". Can we chat and practice using it naturally?`
      : "";
    if (promptText) {
      try {
        localStorage.setItem("ranglish_target_prompt", promptText);
      } catch (e) {
        console.warn("Storage error for Kak Maya chat bridge:", e);
      }
    }
    if (typeof onNavigateTab === "function") {
      onNavigateTab("chat");
    }
    window.dispatchEvent(
      new CustomEvent("ranglish_switch_tab", {
        detail: {
          tab: "chat",
          prompt: promptText,
        },
      })
    );
  };

  if (!isOpen || typeof document === "undefined") return null;

  // Contextual prompt chips adapted to current word (or general helper chips)
  const isPhrase = hasFocusWord && wordKey.includes(" ");
  const isSong = vocabItem?.classification?.type === "song" || !!vocabItem?.detectedSong;

  const quickChips = !hasFocusWord
    ? [
        {
          label: "Beda Formal vs Santai",
          icon: <GraduationCap className="w-3 h-3 text-indigo-500" />,
          prompt: "Kak Maya, kasih tips praktis dong gimana cara milih kata bahasa Inggris biar pas antara suasana santai sama formal di kampus atau kerja!",
        },
        {
          label: "Cara Pengucapan Natural",
          icon: <Volume2 className="w-3 h-3 text-sky-500" />,
          prompt: "Kak Maya, ajarin trik cara ngomong bahasa Inggris biar intonasi dan pelafalannya kedengeran natural, nggak kaku kayak baca buku!",
        },
        {
          label: "Koreksi Kalimat Gue",
          icon: <BookOpen className="w-3 h-3 text-emerald-500" />,
          prompt: "Kak Maya, nanti aku tulis satu kalimat bahasa Inggris ya, tolong cek apakah pemilihan katanya pas dan kasih versi paling naturalnya!",
        },
        {
          label: "Buka Chat Penuh",
          icon: <Flame className="w-3 h-3 text-orange-500" />,
          action: "main_chat",
        },
      ]
    : isSong
    ? [
        {
          label: "Makna Emosi Lirik",
          icon: <Sparkles className="w-3 h-3 text-pink-500" />,
          prompt: `Kak Maya, di lirik "${wordKey}", nuansa emosi dan pesan tersiratnya tuh sebenarnya seperti apa sih?`,
        },
        {
          label: "Bisa Buat Obrolan Harian?",
          icon: <Coffee className="w-3 h-3 text-amber-500" />,
          prompt: `Kak Maya, penggalan lirik "${wordKey}" ini lumrah gak kalau dipake di obrolan sehari-hari, atau kelewat puitis?`,
        },
        {
          label: "Lanjut Chat Kak Maya",
          icon: <Flame className="w-3 h-3 text-orange-500" />,
          action: "main_chat",
        },
      ]
    : isPhrase
    ? [
        {
          label: "Kapan Pas / Tabu Dipake?",
          icon: <HelpCircle className="w-3 h-3 text-amber-500" />,
          prompt: `Kak Maya, frasa "${wordKey}" ini kapan momen yang pas buat dipake, dan kapan situasi yang tabu atau aneh kalau diucapkan?`,
        },
        {
          label: "Contoh di Kampus / Obrolan",
          icon: <GraduationCap className="w-3 h-3 text-indigo-500" />,
          prompt: `Kak Maya, kasih contoh gimana frasa "${wordKey}" ini biasanya dipake di diskusi kampus, presentasi, atau obrolan santai di luar negeri dong!`,
        },
        {
          label: "Beda sama Frasa Serupa",
          icon: <Compass className="w-3 h-3 text-sky-500" />,
          prompt: `Kak Maya, apa bedanya frasa "${wordKey}" ini sama frasa lain yang artinya mirip-mirip?`,
        },
        {
          label: "Tes Bikin Kalimat",
          icon: <BookOpen className="w-3 h-3 text-emerald-500" />,
          prompt: `Kak Maya, coba tes gue dong buat bikin 1 kalimat pake frasa "${wordKey}". Nanti tolong koreksi ya!`,
        },
        {
          label: "Lanjut Chat Kak Maya",
          icon: <Flame className="w-3 h-3 text-orange-500" />,
          action: "main_chat",
        },
      ]
    : [
        {
          label: "Contoh di Kampus / Obrolan",
          icon: <GraduationCap className="w-3 h-3 text-indigo-500" />,
          prompt: `Kak Maya, kalau kata "${wordKey}" ini dipake di diskusi kampus atau obrolan sehari-hari di luar negeri, contoh kalimat dan situasinya kayak gimana?`,
        },
        {
          label: "Kapan Jangan Dipake?",
          icon: <HelpCircle className="w-3 h-3 text-amber-500" />,
          prompt: `Kak Maya, kata "${wordKey}" ini ada situasi di mana kata ini kedengeran kaku, tabu, atau aneh gak kalau diucapin?`,
        },
        {
          label: "Beda sama Sinonim Mirip",
          icon: <Compass className="w-3 h-3 text-sky-500" />,
          prompt: `Kak Maya, kata "${wordKey}" ini bedanya apa sih sama kata-kata sinonimnya yang mirip? Kapan harus milih kata ini?`,
        },
        {
          label: "Tes Bikin Kalimat",
          icon: <BookOpen className="w-3 h-3 text-emerald-500" />,
          prompt: `Kak Maya, coba tes gue dong bikin satu kalimat pake kata "${wordKey}", nanti tolong review ya apakah udah natural!`,
        },
        {
          label: "Lanjut Chat Kak Maya",
          icon: <Flame className="w-3 h-3 text-orange-500" />,
          action: "main_chat",
        },
      ];

  const drawerElement = (
    <div className="fixed inset-0 z-[9999] overflow-hidden" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Drawer Panel */}
      <div className="fixed inset-y-0 right-0 max-w-full flex">
        <div className="w-screen max-w-md sm:max-w-lg md:max-w-xl theme-bg-card border-l theme-border shadow-2xl flex flex-col animate-slide-in-right h-full overflow-hidden">
          {/* Header */}
          <div className="p-4 sm:p-4.5 border-b theme-border-subtle flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-sky-500/10">
            <div className="flex items-center gap-3 min-w-0">
              {/* Maya Avatar with status badge */}
              <MayaMascotAvatar mood={isTyping ? "thinking" : "smile"} size="md" showStatus={true} isTyping={isTyping} />

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm sm:text-base theme-text-main truncate">
                    Kak Maya
                  </h3>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25 shrink-0">
                    Oxford Student
                  </span>
                </div>
                <p className="text-[11.5px] theme-text-muted truncate flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>
                    {hasFocusWord
                      ? "Lagi kuliah di Oxford • Teman Bedah Vocab"
                      : "Lagi kuliah di Oxford • Tata Pakai & Ngomong"}
                  </span>
                </p>
              </div>
            </div>

            {/* Action buttons (Sound toggle, Clear, Close) */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? "Matikan efek suara chat" : "Aktifkan efek suara chat"}
                className={`p-2 rounded-xl border theme-border transition text-xs flex items-center justify-center ${
                  soundEnabled
                    ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30"
                    : "theme-bg-subtle theme-text-muted hover:theme-text-main"
                }`}
                title={soundEnabled ? "Suara Aktif (Klik untuk Matikan)" : "Suara Senyap"}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4 opacity-60" />
                )}
              </button>

              <button
                type="button"
                onClick={handleClearHistory}
                aria-label={hasFocusWord ? "Reset obrolan kata ini" : "Reset obrolan cepat"}
                className="p-2 rounded-xl border theme-border theme-bg-subtle hover:theme-bg-card theme-text-muted hover:text-amber-600 transition"
                title={hasFocusWord ? "Reset obrolan kata ini" : "Reset obrolan cepat"}
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel Kak Maya"
                className="p-2 rounded-xl border theme-border theme-bg-subtle hover:theme-bg-card theme-text-muted hover:theme-text-main transition"
                title="Tutup Panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Context Vocab Badge Bar */}
          <div className="px-4 py-2 border-b theme-border-subtle bg-slate-500/5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 min-w-0 truncate">
              <span className="text-[11px] font-bold theme-text-muted uppercase tracking-wider shrink-0">
                {hasFocusWord ? "Fokus Kata:" : "Mode:"}
              </span>
              <span className="font-extrabold text-[#5842f5] dark:text-[#a5b4fc] truncate bg-[#5842f5]/10 px-2 py-0.5 rounded-md border border-[#5842f5]/20">
                {hasFocusWord ? wordKey : "Cara Pakai & Pelafalan"}
              </span>
              {hasFocusWord && vocabItem?.arti && (
                <span className="theme-text-muted truncate hidden sm:inline text-[11.5px]">
                  — {vocabItem.arti}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenMainMayaChat}
              className="text-[11px] font-extrabold text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1 shrink-0 ml-2"
              title="Lanjut ngobrol bareng Kak Maya di Chat AI"
            >
              <Flame className="w-3 h-3 text-orange-500" />
              <span>Lanjut Chat Kak Maya</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Chat Messages Area */}
          <div
            ref={chatContainerRef}
            className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 theme-bg-app"
          >
            {messages.map((msg) => {
              const isMaya = msg.sender === "maya";
              const formattedText = formatNaturalChatMessage(msg.text);

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMaya ? "items-start" : "items-end"} gap-1`}
                >
                  <div className="flex items-end gap-2 max-w-[88%] sm:max-w-[84%]">
                    {/* Maya Mini Avatar */}
                    {isMaya && (
                      <MayaMascotAvatar mood="smile" size="xs" className="mb-1" />
                    )}

                    <div
                      className={`relative rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs transition-all ${
                        isMaya
                          ? "theme-bg-card border theme-border theme-text-main rounded-bl-sm"
                          : "bg-gradient-to-r from-[#5842f5] to-[#4f46e5] text-white rounded-br-sm shadow-indigo-500/15"
                      }`}
                    >
                      <ChatMessageContent text={formattedText} isUser={!isMaya} />

                      {/* Footer: Timestamp, audio play, copy, ticks */}
                      <div
                        className={`flex items-center justify-end gap-2 mt-2 pt-1 text-[10.5px] ${
                          isMaya ? "theme-text-muted border-t theme-border-subtle" : "text-white/70"
                        }`}
                      >
                        {/* Audio TTS Button for Maya's response */}
                        {isMaya && !msg.isFallbackError && (
                          <button
                            type="button"
                            onClick={() => handleSpeechToggle(msg.id, msg.text)}
                            aria-label={activeSpeechId === msg.id ? "Hentikan suara Kak Maya" : "Dengarkan suara Kak Maya"}
                            className={`p-1 rounded-md transition ${
                              activeSpeechId === msg.id
                                ? "text-indigo-600 dark:text-indigo-300 bg-indigo-500/15"
                                : "hover:text-[#5842f5] dark:hover:text-[#a5b4fc]"
                            }`}
                            title={activeSpeechId === msg.id ? "Hentikan suara" : "Dengarkan suara Maya"}
                          >
                            {activeSpeechId === msg.id ? (
                              <VolumeX className="w-3.5 h-3.5 animate-pulse text-indigo-600 dark:text-indigo-300" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}

                        {/* Copy message button */}
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.text)}
                          aria-label="Salin teks pesan"
                          className="hover:opacity-100 opacity-70 transition p-1"
                          title="Salin teks pesan"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <span className="opacity-80">{formatTime(msg.timestamp)}</span>

                        {!isMaya && (
                          <span
                            className={`ml-0.5 ${msg.status === "sent" ? "text-white/75" : "text-[#53bdeb]"}`}
                          >
                            {msg.status === "sent" ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Retry button when transient fallback error occurs */}
                  {isMaya && msg.isFallbackError && msg.failedUserText && (
                    <button
                      type="button"
                      disabled={isTyping}
                      onClick={() =>
                        handleSendMessage(msg.failedUserText, {
                          replaceErrorId: msg.id,
                          skipAddUserMsg: true,
                        })
                      }
                      className="ml-8 px-3 py-1 rounded-full bg-[#5842f5] hover:bg-[#4338ca] text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-xs transition disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Coba Lagi</span>
                    </button>
                  )}

                  {/* Compact correction micro-card if user tried practicing English */}
                  {isMaya && msg.correction && (msg.correction.betterWay || msg.correction.native_upgrade) && (
                    <div className="ml-8 max-w-[82%] rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11.5px] space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        {msg.correction.wrong_part && (
                          <>
                            <span className="line-through text-rose-500 font-semibold">
                              {msg.correction.wrong_part}
                            </span>
                            <span className="theme-text-faint font-bold">→</span>
                          </>
                        )}
                        <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                          {msg.correction.betterWay || msg.correction.native_upgrade}
                        </span>
                      </div>
                      {(msg.correction.short_tip || msg.correction.explanation_id) && (
                        <p className="theme-text-muted leading-snug">
                          {msg.correction.short_tip || msg.correction.explanation_id}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex items-start gap-2 max-w-[80%]">
                <MayaMascotAvatar mood="thinking" size="xs" className="mt-0.5" />
                <div className="theme-bg-card border theme-border rounded-2xl rounded-bl-sm px-4 py-3 shadow-xs space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                  <p className="text-[11px] theme-text-muted italic">
                    Kak Maya lagi ngetik penjelasan... 🎓
                  </p>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Contextual AI Reply Hints (if returned on latest reply) */}
          {(() => {
            const lastMaya = messages.slice().reverse().find((m) => m.sender === "maya" && !m.isFallbackError);
            const hints = Array.isArray(lastMaya?.replyHints) ? lastMaya.replyHints : [];
            if (hints.length === 0) return null;
            return (
              <div className="px-3 pt-2 pb-1 border-t theme-border-subtle theme-bg-subtle flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] font-extrabold text-[#5842f5] dark:text-[#a5b4fc] uppercase tracking-wider shrink-0">
                  Balas:
                </span>
                {hints.map((hint, idx) => (
                  <button
                    key={`${hint}_${idx}`}
                    type="button"
                    disabled={isTyping}
                    onClick={() => handleSendMessage(hint)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold theme-bg-card border theme-border hover:border-[#5842f5] theme-text-main whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-50"
                  >
                    {hint}
                  </button>
                ))}
              </div>
            );
          })()}

          {/* Quick Prompt Chips Carousel */}
          <div className="p-3 border-t theme-border-subtle bg-slate-500/5 space-y-2">
            <div className="flex items-center justify-between text-[11px] px-1 theme-text-muted">
              <span className="font-extrabold flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#5842f5]" />
                <span>Pertanyaan Cepat 1-Klik:</span>
              </span>
              <span className="text-[10px] opacity-70">Geser untuk opsi lain →</span>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar scroll-smooth">
              {quickChips.map((chip, idx) => {
                if (chip.action === "main_chat") {
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={handleOpenMainMayaChat}
                      className="px-3 py-1.5 rounded-xl border border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/20 text-orange-700 dark:text-orange-300 text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 shadow-2xs hover:scale-[1.02] active:scale-95"
                    >
                      {chip.icon}
                      <span>{chip.label}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  );
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isTyping}
                    onClick={() => handleSendMessage(chip.prompt)}
                    className="px-3 py-1.5 rounded-xl border theme-border theme-bg-card hover:border-[#5842f5] hover:text-[#5842f5] text-xs font-bold theme-text-main whitespace-nowrap transition flex items-center gap-1.5 shrink-0 shadow-2xs hover:scale-[1.02] active:scale-95 disabled:opacity-50"
                  >
                    {chip.icon}
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Input Box Footer */}
          <div className="p-3 sm:p-4 border-t theme-border theme-bg-card">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    hasFocusWord
                      ? `Tanya Kak Maya soal "${wordKey}"...`
                      : "Tanya Kak Maya cara pakai kata atau ngomong..."
                  }
                  disabled={isTyping}
                  className="w-full pl-3.5 pr-3 py-2.5 rounded-xl border theme-border theme-bg-subtle theme-text-main text-xs sm:text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition placeholder:theme-text-muted/60 disabled:opacity-50"
                />
              </div>

              <button
                type="submit"
                disabled={!inputText.trim() || isTyping}
                className="p-2.5 rounded-xl bg-[#5842f5] hover:bg-[#4338ca] text-white font-bold transition duration-150 shadow-md shadow-indigo-500/20 active:scale-95 disabled:opacity-40 disabled:pointer-events-none shrink-0"
                title="Kirim pertanyaan"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(drawerElement, document.body);
}
