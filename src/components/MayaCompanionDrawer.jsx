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
  MessageSquare,
  Flame,
  ArrowRight,
  ExternalLink,
  BookOpen,
  Coffee,
  HelpCircle,
  GraduationCap,
  Compass,
  ArrowDown,
} from "lucide-react";
import { sendChatMessage } from "../services/chatService";
import { speakText, stopSpeech } from "../services/speech";
import {
  sanitizeTextForSpeech as sanitizeSpeechText,
  formatNaturalChatMessage,
  playChatSound as playSound,
} from "../utils/chatHelpers";
import ChatMessageContent from "./ChatMessageContent";
import MayaMascotAvatar from "./MayaMascotAvatar";

const MAYA_VOCAB_CHAT_KEY = "ranglish_maya_vocab_chat_sessions";
const SOUND_KEY = "ranglish_maya_sound_enabled";

// Format timestamp
function formatTime(dateObj = new Date()) {
  const d = typeof dateObj === "string" ? new Date(dateObj) : dateObj;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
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

  const wordKey = (
    vocabItem?.kata_asli ||
    vocabItem?.word ||
    vocabItem?.teks_asli ||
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
      lastInitialPromptRef.current = "";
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

  // Load chat session for current word key (or __general__ when no focus word)
  useEffect(() => {
    if (!isOpen) return;

    try {
      const rawSessions = localStorage.getItem(MAYA_VOCAB_CHAT_KEY);
      const allSessions = rawSessions ? JSON.parse(rawSessions) : {};
      const savedList = allSessions[sessionKey];

      if (Array.isArray(savedList) && savedList.length > 0) {
        setMessages(savedList);
      } else {
        const artiSnippet = vocabItem?.arti ? ` yang artinya "${vocabItem.arti}"` : "";
        const greetingText = hasFocusWord
          ? `Halo! Kak Maya di sini 🎓. Mau bedah lebih dalam kata "${wordKey}"${artiSnippet}? Mau tahu contoh pemakaiannya di kampus atau obrolan sehari-hari, bedanya sama kata serupa, atau mau tes bikin kalimat bareng? Cus pilih topik cepat di bawah atau langsung ketik pertanyaanmu ya!`
          : `Halo! Kak Maya di sini 🎓. Bingung cara pakai suatu kata, kapan pas diucapin, atau cara ngomongnya biar kedengeran natural? Tanya aja langsung di bawah atau pilih topik cepat ya!`;
        const defaultGreeting = {
          id: `greet_${Date.now()}`,
          sender: "maya",
          text: greetingText,
          timestamp: new Date().toISOString(),
          status: "read",
        };
        setMessages([defaultGreeting]);
      }
    } catch (e) {
      console.warn("Error loading Maya vocab chat session:", e);
    }
  }, [isOpen, sessionKey]);

  // Save session when messages change
  const saveCurrentSession = (updated) => {
    try {
      const rawSessions = localStorage.getItem(MAYA_VOCAB_CHAT_KEY);
      const allSessions = rawSessions ? JSON.parse(rawSessions) : {};
      allSessions[sessionKey] = updated;
      localStorage.setItem(MAYA_VOCAB_CHAT_KEY, JSON.stringify(allSessions));
    } catch (e) {
      console.warn("Error saving Maya vocab chat session:", e);
    }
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

  // Handle external initial prompt if provided when drawer opens
  useEffect(() => {
    const cleanPrompt = String(initialPrompt || "").trim();
    if (isOpen && cleanPrompt && lastInitialPromptRef.current !== cleanPrompt) {
      lastInitialPromptRef.current = cleanPrompt;
      handleSendMessage(cleanPrompt);
    }
  }, [isOpen, initialPrompt]);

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
    navigator.clipboard.writeText(text);
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Send message to Maya via chat service
  const handleSendMessage = async (textToSend) => {
    const cleanText = (textToSend || inputText).trim();
    if (!cleanText || isTyping) return;

    setInputText("");

    const userMsg = {
      id: `user_${Date.now()}`,
      sender: "user",
      text: cleanText,
      timestamp: new Date().toISOString(),
      status: "sent",
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    playSound("send", soundEnabled);
    setIsTyping(true);

    // Prepare context instruction for Maya so she knows the current vocab item (or general usage consultation mode)
    const vocabContextInfo = hasFocusWord
      ? `[Konteks Kata: "${wordKey}", Arti: "${vocabItem?.arti || '-'}", Contoh: "${vocabItem?.penggunaan || '-'}"]\n${cleanText}`
      : `[Mode Konsultasi Cepat: User bertanya soal tata cara penggunaan kata/frasa dan pelafalan biar natural]\n${cleanText}`;

    try {
      // Use previous messages for conversation history
      const historyContext = messages.map((m) => ({
        sender: m.sender === "user" ? "user" : "assistant",
        text: m.text,
      }));

      const response = await sendChatMessage("maya", vocabContextInfo, historyContext);

      const replyText =
        response?.reply ||
        response?.text ||
        "Maaf ya, sinyal Kak Maya di Oxford lagi agak buffering nih. Coba kirim ulang pertanyaannya ya!";

      const mayaMsg = {
        id: `maya_${Date.now()}`,
        sender: "maya",
        text: replyText,
        timestamp: new Date().toISOString(),
        status: "read",
      };

      const finalMessages = [...nextMessages, mayaMsg];
      setMessages(finalMessages);
      saveCurrentSession(finalMessages);
      playSound("receive", soundEnabled);
    } catch (err) {
      console.error("Error sending message to Maya:", err);
      const fallbackMsg = {
        id: `maya_err_${Date.now()}`,
        sender: "maya",
        text: hasFocusWord
          ? `Duh, server lagi padat nih. Tapi inti kata "${wordKey}" ini asik banget kok. Coba tanyakan lagi ya!`
          : `Duh, server lagi padat nih. Coba kirim ulang pertanyaanmu sebentar lagi ya!`,
        timestamp: new Date().toISOString(),
        status: "read",
      };
      const finalWithErr = [...nextMessages, fallbackMsg];
      setMessages(finalWithErr);
      saveCurrentSession(finalWithErr);
    } finally {
      setIsTyping(false);
    }
  };

  // Handle Open Main Kak Maya Chat navigation
  const handleOpenMainMayaChat = () => {
    stopSpeech();
    onClose();
    const promptText = hasFocusWord
      ? `Hey Kak Maya! I just learned "${wordKey}". Can we chat and practice using it naturally?`
      : "";
    if (typeof onNavigateTab === "function") {
      if (promptText) {
        try {
          localStorage.setItem("ranglish_target_prompt", promptText);
        } catch (e) {
          console.warn("Storage error for Kak Maya chat bridge:", e);
        }
      }
      onNavigateTab("chat");
    } else {
      window.dispatchEvent(
        new CustomEvent("ranglish_switch_tab", {
          detail: {
            tab: "chat",
            prompt: promptText,
          },
        })
      );
    }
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
                className="p-2 rounded-xl border theme-border theme-bg-subtle hover:theme-bg-card theme-text-muted hover:text-amber-600 transition"
                title={hasFocusWord ? "Reset obrolan kata ini" : "Reset obrolan cepat"}
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onClose}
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
                        {isMaya && (
                          <button
                            type="button"
                            onClick={() => handleSpeechToggle(msg.id, msg.text)}
                            className={`p-1 rounded-md transition ${
                              activeSpeechId === msg.id
                                ? "text-indigo-600 dark:text-indigo-300 bg-indigo-500/15"
                                : "hover:text-[#5842f5]"
                            }`}
                            title={activeSpeechId === msg.id ? "Hentikan suara" : "Dengarkan suara Maya"}
                          >
                            {activeSpeechId === msg.id ? (
                              <VolumeX className="w-3.5 h-3.5 animate-pulse text-indigo-600" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}

                        {/* Copy message button */}
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.text)}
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
                          <span className="text-[#53bdeb] ml-0.5">
                            <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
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
