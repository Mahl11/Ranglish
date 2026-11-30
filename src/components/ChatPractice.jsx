import React, { useState, useEffect, useRef } from 'react';
import {
  maya,
  getChatSession,
  saveChatSession,
  clearChatSession,
  sendChatMessage,
  getRealisticBusyMessage
} from '../services/chatService';
import { speakText, stopSpeech } from '../services/speech';
import { saveLearnedVocabToBank } from '../services/storage';
import { saveWordToCloud } from '../services/supabase';
import { lookupWordBreakdown } from '../services/openrouter';
import { generateWordBreakdownFallback } from '../services/freeTranslator';
import WordBreakdownDrawer from './WordBreakdownDrawer';
import ChatMessageContent from './ChatMessageContent';
import {
  Send,
  Volume2,
  VolumeX,
  Trash2,
  Flame,
  MapPin,
  Users,
  Lightbulb,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Check,
  CheckCheck,
  X,
  Copy,
  ArrowDown,
  BookOpen,
  Star,
  Pin
} from 'lucide-react';

const SOUND_STORAGE_KEY = 'ranglish_chat_sound_enabled';
const MAYA_SESSION_KEY = 'maya';

function sanitizeTextForSpeech(text) {
  if (!text) return '';
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/^#+\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    .trim();
}

export function formatNaturalChatMessage(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/^Wah,?\s*dua kali nge-?chat(?:-?nya)?[^.!]*[.!]\s*/i, '')
    .replace(/^dua kali nge-?chat(?:-?nya)?[^.!]*[.!]\s*/i, '')
    .replace(/\\([()[\]{}.,!?"':;*~`\-_])/g, '$1')
    .replace(/\\/g, '')
    .replace(/""([^"]+?)""/g, '"$1"')
    .replace(/''([^']+?)''/g, '"$1"')
    .replace(/^(\s*)[\*\-]\s+/gm, '$1• ')
    .replace(/\s+([,.;!?])/g, '$1')
    .trim();
}

function playChatSound(type = 'send', enabled = true) {
  if (!enabled) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'send') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(840, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } else if (type === 'read') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(950, ctx.currentTime);
      gain.gain.setValueAtTime(0.02, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.start();
      osc.stop(ctx.currentTime + 0.04);
    } else if (type === 'receive') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    }
  } catch {
    // Ignore audio context errors gracefully
  }
}

function MessageStatusTicks({ status = 'read' }) {
  if (status === 'sent') {
    return (
      <span className="inline-flex items-center text-white/60 ml-1 shrink-0" title="Terkirim">
        <Check className="w-3.5 h-3.5" />
      </span>
    );
  }
  if (status === 'delivered') {
    return (
      <span className="inline-flex items-center text-white/60 ml-1 shrink-0" title="Tersampaikan">
        <CheckCheck className="w-3.5 h-3.5" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center text-[#53bdeb] ml-1 shrink-0" title="Dibaca">
      <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
    </span>
  );
}

function MayaAvatar({ size = 'md', showStatus = false, isTyping = false, className = '' }) {
  const sizeMap = {
    sm: 'w-8 h-8 text-xs sm:text-[13px]',
    md: 'w-10 h-10 sm:w-11 sm:h-11 text-base sm:text-lg',
    lg: 'w-16 h-16 text-2xl'
  };

  return (
    <div
      className={`rounded-full flex items-center justify-center font-black select-none shrink-0 shadow-xs relative ring-2 ring-white/20 ${sizeMap[size] || sizeMap.md} ${maya.avatarBg} ${className}`}
    >
      <span className="leading-none drop-shadow-xs tracking-tight">{maya.initial}</span>
      {showStatus && (
        <span
          className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
            isTyping ? 'bg-emerald-500 animate-ping' : 'bg-emerald-500'
          }`}
          title="Online"
        />
      )}
    </div>
  );
}

export default function ChatPractice() {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCharacterTyping, setIsCharacterTyping] = useState(false);
  const [playingMessageId, setPlayingMessageId] = useState(null);
  const [isSoundEnabled, setIsSoundEnabled] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = localStorage.getItem(SOUND_STORAGE_KEY);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [activeCorrection, setActiveCorrection] = useState(null);
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [hasNewUnreadBelow, setHasNewUnreadBelow] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [savedToBankId, setSavedToBankId] = useState(null);

  const [pinnedMessageId, setPinnedMessageId] = useState(() => {
    if (typeof window === 'undefined') return null;
    try {
      return localStorage.getItem(`ranglish_pinned_msg_${MAYA_SESSION_KEY}`) || null;
    } catch {
      return null;
    }
  });

  // Slide-over Word Breakdown Drawer states
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
  const [breakdownSentence, setBreakdownSentence] = useState('');
  const [breakdownList, setBreakdownList] = useState([]);
  const [isLoadingBreakdown, setIsLoadingBreakdown] = useState(false);

  const messagesContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Bridge from MayaCompanionDrawer
  useEffect(() => {
    try {
      const targetPrompt = localStorage.getItem('ranglish_target_prompt');
      if (targetPrompt) {
        setInputText(targetPrompt);
        localStorage.removeItem('ranglish_target_prompt');
      }
      localStorage.removeItem('ranglish_target_mode');
    } catch (e) {
      console.warn('Error reading Kak Maya bridge state:', e);
    }

    const handleSwitchEvent = (e) => {
      if (e.detail?.prompt) {
        setInputText(e.detail.prompt);
      }
    };
    window.addEventListener('ranglish_switch_tab', handleSwitchEvent);
    return () => window.removeEventListener('ranglish_switch_tab', handleSwitchEvent);
  }, []);

  // Load Kak Maya chat session on mount
  useEffect(() => {
    const savedMessages = getChatSession(MAYA_SESSION_KEY);
    setMessages(savedMessages);

    const lastBotMsg = savedMessages.slice().reverse().find((m) => m.sender === 'bot');
    if (lastBotMsg && lastBotMsg.correction) {
      const userIndex = savedMessages.findIndex((m) => m.id === lastBotMsg.id) - 1;
      setActiveCorrection({
        ...lastBotMsg.correction,
        userText: userIndex >= 0 && savedMessages[userIndex] ? savedMessages[userIndex].text : ''
      });
    } else {
      setActiveCorrection(null);
    }

    setTimeout(() => scrollToBottom(false), 50);
    return () => stopSpeech();
  }, []);

  // Escape closes modals
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showCorrectionModal) setShowCorrectionModal(false);
        if (showConfirmReset) setShowConfirmReset(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [showCorrectionModal, showConfirmReset]);

  const toggleSound = () => {
    setIsSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const togglePinMessage = (msgId) => {
    setPinnedMessageId((prev) => {
      const next = prev === msgId ? null : msgId;
      try {
        if (next) {
          localStorage.setItem(`ranglish_pinned_msg_${MAYA_SESSION_KEY}`, next);
        } else {
          localStorage.removeItem(`ranglish_pinned_msg_${MAYA_SESSION_KEY}`);
        }
      } catch {}
      return next;
    });
  };

  const scrollToPinnedMessage = () => {
    if (!pinnedMessageId) return;
    const el = document.getElementById(`msg-${pinnedMessageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-amber-500', 'ring-offset-2', 'transition-all');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-amber-500', 'ring-offset-2');
      }, 2500);
    }
  };

  const handleCopyText = (text, id) => {
    if (!text) return;
    try {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  const handleTriggerBreakdown = async (sentence) => {
    if (!sentence || !sentence.trim()) return;
    const cleanSentence = sentence.trim();
    setBreakdownSentence(cleanSentence);
    setIsBreakdownOpen(true);
    setIsLoadingBreakdown(true);
    try {
      let data = await lookupWordBreakdown(cleanSentence);
      if (!data || data.length === 0) {
        data = await generateWordBreakdownFallback(cleanSentence);
      }
      setBreakdownList(data && data.length > 0 ? data : []);
    } catch (err) {
      console.error('Error generating breakdown:', err);
      try {
        const fallback = await generateWordBreakdownFallback(cleanSentence);
        setBreakdownList(fallback && fallback.length > 0 ? fallback : []);
      } catch {
        setBreakdownList([]);
      }
    } finally {
      setIsLoadingBreakdown(false);
    }
  };

  const handleSaveToBankKata = async (betterWay, userText, roast, context) => {
    if (!betterWay) return;
    const cleanWord = betterWay.trim();
    const vocabPayload = {
      teks_asli: cleanWord,
      word: cleanWord,
      arti: `[Native Upgrade] ${roast || 'Versi luwes ala native speaker'}`,
      cara_baca: '',
      penggunaan: context?.dialogueExample ? [context.dialogueExample] : [`"${cleanWord}"`],
      catatan: `Coach Ranglish: Kalimat "${userText || ''}" di-upgrade jadi "${cleanWord}". Review: ${roast || ''}`,
      category_type: 'phrase',
      source: 'chat_coach_ranglish'
    };

    try {
      saveLearnedVocabToBank(cleanWord, vocabPayload);
      await saveWordToCloud(vocabPayload);
      window.dispatchEvent(new CustomEvent('ranglish_history_changed'));
      setSavedToBankId(cleanWord);
      setTimeout(() => setSavedToBankId(null), 2500);
    } catch (e) {
      console.warn('Error saving to vocab bank:', e);
    }
  };

  const handleScroll = () => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    const isUp = distanceFromBottom > 120;
    setShowScrollBottom(isUp);
    if (!isUp) {
      setHasNewUnreadBelow(false);
    }
  };

  const scrollToBottom = (smooth = true) => {
    if (!messagesContainerRef.current) return;
    messagesContainerRef.current.scrollTo({
      top: messagesContainerRef.current.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto'
    });
    setHasNewUnreadBelow(false);
    setShowScrollBottom(false);
  };

  const handleTextareaChange = (e) => {
    setInputText(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  };

  // Smart auto-scroll
  useEffect(() => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;

    if (distanceFromBottom < 120) {
      scrollToBottom(true);
    } else {
      setHasNewUnreadBelow(true);
    }
  }, [messages, isLoading, isCharacterTyping]);

  const handleSendMessage = async (customText = null) => {
    const textToSend = (customText || inputText).trim();
    if (!textToSend || isLoading) return;

    setInputText('');

    const userMessageId = `user_${Date.now()}`;
    const userMsg = {
      id: userMessageId,
      sender: 'user',
      text: textToSend,
      status: 'sent',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    playChatSound('send', isSoundEnabled);

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    saveChatSession(MAYA_SESSION_KEY, updatedMessages);
    setIsLoading(true);
    setIsCharacterTyping(false);

    setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) => (m.id === userMessageId ? { ...m, status: 'delivered' } : m))
      );
    }, 300);

    setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) => (m.id === userMessageId ? { ...m, status: 'read' } : m))
      );
      playChatSound('read', isSoundEnabled);
    }, 750);

    setTimeout(() => {
      setIsCharacterTyping(true);
    }, 1000);

    const naturalTypingDelayPromise = new Promise((resolve) => setTimeout(resolve, 2000));

    try {
      const [responseData] = await Promise.all([
        sendChatMessage('maya', textToSend, messages),
        naturalTypingDelayPromise
      ]);

      const rawReply = responseData.reply || getRealisticBusyMessage();
      const cleanReply = formatNaturalChatMessage(rawReply);
      const correctionPayload = responseData.correction || null;

      const botMessageId = `bot_${Date.now()}`;
      const botMsg = {
        id: botMessageId,
        sender: 'bot',
        text: cleanReply,
        correction: correctionPayload,
        isFallbackError: !!responseData.isFallbackError,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      playChatSound('receive', isSoundEnabled);

      if (correctionPayload) {
        setActiveCorrection({
          ...correctionPayload,
          userText: textToSend
        });
      } else {
        setActiveCorrection(null);
      }

      setMessages((prev) => {
        const withRead = prev.map((m) => (m.id === userMessageId ? { ...m, status: 'read' } : m));
        const finalMessages = [...withRead, botMsg];
        saveChatSession(MAYA_SESSION_KEY, finalMessages);
        return finalMessages;
      });
    } catch (err) {
      console.error('Chat error:', err);
      const busyText = getRealisticBusyMessage();
      const errorMsg = {
        id: `err_${Date.now()}`,
        sender: 'bot',
        text: busyText,
        correction: null,
        isFallbackError: true,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => {
        const finalMessages = [...prev, errorMsg];
        saveChatSession(MAYA_SESSION_KEY, finalMessages);
        return finalMessages;
      });
    } finally {
      setIsLoading(false);
      setIsCharacterTyping(false);
      if (inputRef.current) {
        inputRef.current.style.height = 'auto';
        setTimeout(() => inputRef.current?.focus(), 100);
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleAudioPlay = (msgId, text) => {
    if (playingMessageId === msgId) {
      stopSpeech();
      setPlayingMessageId(null);
      return;
    }

    stopSpeech();
    setPlayingMessageId(msgId);
    const cleanSpeechText = sanitizeTextForSpeech(text);
    speakText(cleanSpeechText, {
      rate: 1.0,
      onEnd: () => setPlayingMessageId(null),
      onError: () => setPlayingMessageId(null)
    });
  };

  const handleResetChat = () => {
    clearChatSession(MAYA_SESSION_KEY);
    setMessages([]);
    setActiveCorrection(null);
    setShowConfirmReset(false);
    stopSpeech();
    setPlayingMessageId(null);
  };

  const getVerdictBadge = (verdict, issueType) => {
    const key = issueType || verdict;
    switch (key) {
      case 'Grammar Error':
      case 'Fatal Salah':
        return {
          icon: Flame,
          bg: 'bg-rose-500/15 text-rose-700 border-rose-500/30',
          title: 'Grammar Error 🔴'
        };
      case 'Awkward Literal Translation':
      case 'Agak Kaku':
        return {
          icon: AlertTriangle,
          bg: 'bg-amber-500/15 text-amber-700 border-amber-500/30',
          title: 'Awkward Literal Translation 🟡'
        };
      case 'Unnatural Phrasing':
      case 'Cringe / Anomali':
        return {
          icon: AlertCircle,
          bg: 'bg-orange-500/15 text-orange-700 border-orange-500/30',
          title: 'Unnatural Phrasing 🟠'
        };
      case 'None':
      case 'Aman & Luwes':
      default:
        return {
          icon: CheckCircle2,
          bg: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30',
          title: 'Aman & Luwes ✨'
        };
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full h-[calc(100vh-148px)] lg:h-[calc(100vh-56px)] flex flex-col theme-bg-card border theme-border rounded-[28px] theme-card-shadow overflow-hidden relative transition-all">
      {/* 1. HEADER: KAK MAYA UNIFIED 80% EN · 20% ID */}
      <div className="p-3.5 sm:p-4 px-4 sm:px-5 border-b theme-border flex flex-wrap items-center justify-between gap-3 theme-bg-card shrink-0 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <MayaAvatar size="md" showStatus={true} isTyping={isCharacterTyping} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-extrabold text-[15px] sm:text-base theme-text-main leading-tight truncate">
                {maya.displayName}
              </h2>
              {isCharacterTyping ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                  mengetik...
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Online
                </span>
              )}
            </div>
            <p className="text-[11.5px] sm:text-[12px] theme-text-muted font-medium truncate pt-0.5">
              {maya.tag}
            </p>
          </div>
        </div>

        {/* Right Controls: 95/5 Badge + Sound + Reset */}
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-[#5842f5]/10 text-[#5842f5] border border-[#5842f5]/25">
            <Sparkles className="w-3 h-3" />
            <span>95% EN · 5% ID</span>
          </span>

          <button
            type="button"
            onClick={toggleSound}
            title={isSoundEnabled ? 'Suara efek WA aktif (klik untuk bisukan)' : 'Suara efek WA dibisukan'}
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              isSoundEnabled
                ? 'theme-bg-subtle border theme-border theme-text-muted hover:text-[#5842f5]'
                : 'bg-rose-500/10 text-rose-500 border-rose-500/30'
            }`}
          >
            {isSoundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShowConfirmReset(true)}
            title="Reset riwayat chat Kak Maya"
            className="p-2 rounded-xl theme-bg-subtle border theme-border theme-text-muted hover:text-rose-500 hover:border-rose-500/30 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. PINNED MESSAGE BAR */}
      {(() => {
        const pinnedMsg = messages.find((m) => m.id === pinnedMessageId);
        if (!pinnedMsg) return null;
        return (
          <div className="mx-3.5 sm:mx-4 mt-2 p-2.5 sm:px-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2.5 animate-fade-in shrink-0 shadow-2xs">
            <button
              type="button"
              onClick={scrollToPinnedMessage}
              className="flex items-center gap-2.5 min-w-0 text-left flex-1 cursor-pointer group"
              title="Klik untuk loncat ke pesan disematkan"
            >
              <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Pin className="w-3.5 h-3.5 fill-amber-500" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold text-amber-700 uppercase tracking-wider">
                  <span>Pesan Disematkan</span>
                  <span>•</span>
                  <span className="theme-text-muted font-semibold lowercase">
                    {pinnedMsg.sender === 'user' ? 'pesan kamu' : 'Kak Maya'}
                  </span>
                </div>
                <p className="text-[12px] theme-text-main truncate font-medium mt-0.5">
                  {formatNaturalChatMessage(pinnedMsg.text)}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={scrollToPinnedMessage}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 text-[11px] font-bold transition-colors cursor-pointer hidden sm:inline-block"
              >
                Lihat ❯
              </button>
              <button
                type="button"
                onClick={() => togglePinMessage(pinnedMsg.id)}
                title="Lepas sematan pesan"
                className="w-7 h-7 rounded-lg theme-text-muted hover:theme-text-main hover:theme-bg-subtle transition-colors flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* 4. CHAT MESSAGE FEED */}
      <div
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-5 bg-gradient-to-b from-transparent to-black/[0.015]"
      >
        {messages.length > 0 && (
          <div className="flex justify-center my-1 select-none">
            <span className="px-3 py-1 rounded-full text-[10.5px] font-bold theme-bg-subtle border theme-border theme-text-muted shadow-2xs">
              Kak Maya · 95% English
            </span>
          </div>
        )}

        {/* Empty State / Welcome */}
        {messages.length === 0 && (
          <div className="text-center py-8 sm:py-10 px-4 max-w-lg mx-auto space-y-4 animate-fade-in">
            <MayaAvatar size="lg" className="mx-auto shadow-md animate-float-gentle" />
            <div className="space-y-1.5">
              <h3 className="font-extrabold text-base sm:text-lg theme-text-main">
                Ngobrol &amp; Belajar bareng Kak Maya
              </h3>
              <p className="text-xs sm:text-[13px] theme-text-muted leading-relaxed">
                Kak Maya bakal balas pakai 95% bahasa Inggris natural biar kamu makin terbiasa baca
                &amp; mikir dalam English — tapi kamu tetap bebas tanya pakai bahasa Indonesia kapan saja!
              </p>
            </div>

            <div className="pt-2 space-y-2">
              <span className="text-[11px] uppercase tracking-wider font-extrabold theme-text-faint block">
                💡 Coba Mulai dengan Ini:
              </span>
              <div className="flex flex-col gap-2">
                {maya.starterSuggestions.map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    style={{ '--stagger': idx }}
                    onClick={() => handleSendMessage(suggestion)}
                    className="stagger-item card-interactive p-2.5 px-4 rounded-xl text-left text-xs font-semibold theme-bg-subtle border theme-border theme-text-main hover:border-[#5842f5] hover:text-[#5842f5] shadow-2xs cursor-pointer"
                  >
                    "{suggestion}"
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Message List */}
        {messages.map((msg, idx) => {
          const isUser = msg.sender === 'user';
          const isPinned = pinnedMessageId === msg.id;

          if (isUser) {
            return (
              <div
                key={msg.id}
                id={`msg-${msg.id}`}
                className="flex flex-col items-end max-w-[85%] sm:max-w-[75%] ml-auto space-y-1 animate-msg-in-right group"
              >
                <div
                  className={`bg-[#0084ff] text-white rounded-2xl rounded-tr-xs p-3.5 sm:p-4 text-[13.5px] leading-relaxed shadow-sm font-medium relative transition-all ${
                    isPinned ? 'ring-2 ring-amber-400 ring-offset-2' : ''
                  }`}
                >
                  {isPinned && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 text-[10px] font-black uppercase tracking-wider mb-1">
                      <Pin className="w-2.5 h-2.5 fill-amber-300" />
                      <span>Disematkan</span>
                    </div>
                  )}
                  <ChatMessageContent text={formatNaturalChatMessage(msg.text)} isUser={true} />
                </div>
                <div className="flex items-center gap-2 text-[10.5px] theme-text-faint pr-1 justify-end font-medium">
                  <button
                    type="button"
                    onClick={() => togglePinMessage(msg.id)}
                    title={isPinned ? 'Lepas sematan pesan ini' : 'Sematkan pesan ini'}
                    className={`p-1 rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                      isPinned
                        ? 'text-amber-500 font-bold bg-amber-500/10'
                        : 'opacity-0 group-hover:opacity-100 hover:text-amber-500'
                    }`}
                  >
                    <Pin className={`w-3 h-3 ${isPinned ? 'fill-amber-500' : ''}`} />
                    <span className="text-[10px]">{isPinned ? 'Disematkan' : 'Sematkan'}</span>
                  </button>
                  <span>{msg.timestamp}</span>
                  <MessageStatusTicks status={msg.status || 'read'} />
                </div>
              </div>
            );
          }

          return (
            <div
              key={msg.id}
              id={`msg-${msg.id}`}
              className="flex items-start gap-2.5 max-w-[88%] sm:max-w-[80%] animate-msg-in-left"
            >
              <MayaAvatar size="sm" className="mt-1 shrink-0" />
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[11px] font-bold theme-text-faint pl-0.5">
                  <span className="theme-text-main font-semibold">{maya.displayName}</span>
                  <span>{msg.timestamp}</span>
                  {isPinned && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 text-[9.5px] font-black uppercase tracking-wider">
                      <Pin className="w-2.5 h-2.5 fill-amber-500" />
                      Disematkan
                    </span>
                  )}
                </div>

                <div
                  className={`theme-bg-subtle border theme-border theme-text-main rounded-2xl rounded-tl-xs p-3.5 sm:p-4 text-[13.5px] leading-relaxed shadow-2xs relative group transition-all ${
                    isPinned ? 'ring-2 ring-amber-500/40 border-amber-500/40' : ''
                  }`}
                >
                  <ChatMessageContent text={formatNaturalChatMessage(msg.text)} isUser={false} />

                  <div className="flex items-center justify-end gap-1.5 pt-2 text-[10.5px] theme-text-faint border-t theme-border-subtle mt-2">
                    <button
                      type="button"
                      onClick={() => togglePinMessage(msg.id)}
                      title={isPinned ? 'Lepas sematan pesan ini' : 'Sematkan pesan ini'}
                      className={`p-1 rounded-md transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-semibold ${
                        isPinned
                          ? 'text-amber-600 bg-amber-500/15 font-bold'
                          : 'theme-text-faint hover:theme-text-main hover:bg-black/5'
                      }`}
                    >
                      <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-amber-500 text-amber-500' : ''}`} />
                      <span>{isPinned ? 'Disematkan' : 'Sematkan'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTriggerBreakdown(formatNaturalChatMessage(msg.text))}
                      title="Bedah arti kata per kata"
                      className="p-1 rounded-md hover:bg-black/5 transition-colors cursor-pointer flex items-center gap-1 text-[10px] font-semibold text-amber-600"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Bedah</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyText(formatNaturalChatMessage(msg.text), msg.id)}
                      title="Salin pesan ini"
                      className="p-1 rounded-md hover:bg-black/5 transition-colors cursor-pointer"
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 theme-text-faint hover:theme-text-main" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAudioPlay(msg.id, msg.text)}
                      title="Dengarkan pelafalan"
                      className="p-1 rounded-md hover:bg-black/5 transition-colors cursor-pointer"
                    >
                      {playingMessageId === msg.id ? (
                        <VolumeX className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-[#5842f5]" />
                      )}
                    </button>
                  </div>
                </div>

                {msg.correction && (
                  <div className="mt-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 space-y-1.5 shadow-2xs animate-pop-in">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap text-xs min-w-0">
                        <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        {msg.correction.wrong_part && (
                          <>
                            <span className="line-through text-rose-500 font-semibold">
                              {msg.correction.wrong_part}
                            </span>
                            <span className="theme-text-faint font-bold">→</span>
                          </>
                        )}
                        <span className="font-extrabold text-emerald-600">
                          {msg.correction.betterWay || msg.correction.native_upgrade}
                        </span>
                        {(msg.correction.betterWay || msg.correction.native_upgrade) && (
                          <button
                            type="button"
                            onClick={() =>
                              handleAudioPlay(
                                `corr_${msg.id}`,
                                msg.correction.betterWay || msg.correction.native_upgrade
                              )
                            }
                            title="Dengarkan versi natural"
                            className="p-1 rounded-md hover:bg-black/5 transition-colors cursor-pointer"
                          >
                            {playingMessageId === `corr_${msg.id}` ? (
                              <VolumeX className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5 text-[#5842f5]" />
                            )}
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const userIndex = idx - 1;
                          setActiveCorrection({
                            ...msg.correction,
                            userText: userIndex >= 0 && messages[userIndex] ? messages[userIndex].text : ''
                          });
                          setShowCorrectionModal(true);
                        }}
                        className="text-[11px] font-extrabold text-[#5842f5] hover:underline shrink-0 cursor-pointer"
                        title="Lihat penjelasan lengkap & contoh situasi"
                      >
                        Detail ↗
                      </button>
                    </div>

                    {(msg.correction.short_tip || msg.correction.explanation_id || msg.correction.roast) && (
                      <p className="text-[11.5px] theme-text-muted font-medium leading-snug">
                        {msg.correction.short_tip ||
                          (msg.correction.explanation_id || msg.correction.roast).split(/(?<=[.!?])\s+/)[0]}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Typing Indicator */}
        {isCharacterTyping && (
          <div className="flex items-start gap-2.5 animate-fade-in pl-1">
            <MayaAvatar size="sm" className="mt-1 shrink-0" />
            <div className="space-y-1">
              <span className="text-[11px] font-bold theme-text-faint pl-0.5">
                Kak Maya is typing...
              </span>
              <div className="theme-bg-subtle border theme-border py-2.5 px-4 rounded-2xl rounded-tl-xs shadow-2xs flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#5842f5] animate-bounce [animation-delay:-0.3s]" />
                <span className="w-2 h-2 rounded-full bg-[#5842f5] animate-bounce [animation-delay:-0.15s]" />
                <span className="w-2 h-2 rounded-full bg-[#5842f5] animate-bounce" />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 5. CHAT INPUT BAR */}
      <div className="p-3.5 sm:p-4 border-t theme-border theme-bg-card shrink-0 space-y-2.5">
        {showScrollBottom && (
          <div className="absolute right-4 bottom-24 z-20 animate-fade-in">
            <button
              type="button"
              onClick={() => scrollToBottom(true)}
              title="Gulir ke pesan terbaru"
              className="relative w-10 h-10 rounded-full theme-bg-card border theme-border shadow-lg flex items-center justify-center theme-text-main hover:bg-black/5 active:scale-95 transition-all cursor-pointer group"
            >
              <ArrowDown className="w-4 h-4 group-hover:translate-y-0.5 transition-transform" />
              {hasNewUnreadBelow && (
                <>
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white animate-ping" />
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white" />
                </>
              )}
            </button>
          </div>
        )}

        <div className="relative flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={1}
            value={inputText}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder="Chat santai atau tanya apa aja ke Kak Maya (Indo / English / campur bebas)..."
            disabled={isLoading}
            className="flex-1 theme-bg-subtle border theme-border rounded-2xl py-3 px-4 text-[13.5px] theme-text-main focus:outline-hidden focus:border-[#5842f5] focus:ring-1 focus:ring-[#5842f5] placeholder:theme-text-faint font-medium transition-all resize-none max-h-32 min-h-[44px] leading-relaxed"
          />

          <button
            type="button"
            onClick={() => handleSendMessage()}
            disabled={!inputText.trim() || isLoading}
            className={`w-11 h-11 rounded-2xl bg-[#5842f5] text-white flex items-center justify-center hover:bg-[#4732d8] disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shrink-0 mb-0.5 cursor-pointer btn-tactile ${
              inputText.trim() ? 'ring-2 ring-[#5842f5]/25' : ''
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] theme-text-faint font-medium px-1 gap-2">
          <span className="theme-text-muted">
            Ngobrol santai, cek tulisan, atau tanya arti kata — bebas campur Indo &amp; English
          </span>
          <span className="hidden sm:inline shrink-0">Enter untuk kirim • Shift+Enter baris baru</span>
        </div>
      </div>

      {/* COACH RANGLISH REALITY CHECK MODAL */}
      {showCorrectionModal && activeCorrection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="theme-bg-card border theme-border rounded-[28px] p-5 sm:p-7 max-w-lg w-full space-y-4 theme-card-shadow border-l-6 border-l-[#5842f5] animate-scale-up max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b theme-border pb-3.5 flex-wrap gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#5842f5]/15 text-[#5842f5] flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black uppercase tracking-wider theme-text-main">
                    Coach Ranglish Reality Check
                  </h3>
                  {activeCorrection.userText && (
                    <p className="text-xs theme-text-muted truncate">
                      Evaluasi kalimat:{' '}
                      <span className="font-semibold text-rose-500">
                        "{activeCorrection.userText}"
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                {(() => {
                  const verdictInfo = getVerdictBadge(activeCorrection.verdict, activeCorrection.issue_type);
                  const VerdictIcon = verdictInfo.icon;
                  return (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${verdictInfo.bg}`}
                    >
                      <VerdictIcon className="w-3.5 h-3.5" />
                      {verdictInfo.title}
                    </span>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => setShowCorrectionModal(false)}
                  title="Tutup Reality Check"
                  className="w-8 h-8 rounded-full theme-bg-subtle border theme-border theme-text-muted hover:theme-text-main transition-colors flex items-center justify-center text-sm font-bold cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {(activeCorrection.explanation_id || activeCorrection.roast) && (
              <div className="space-y-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-rose-600 flex items-center gap-1.5">
                  <span className="text-sm">💥</span>{' '}
                  {activeCorrection.issue_type === 'Grammar Error'
                    ? 'EVALUASI GRAMMAR:'
                    : activeCorrection.issue_type === 'Awkward Literal Translation'
                    ? 'TERJEMAHAN HARFIAH (LITERAL):'
                    : activeCorrection.issue_type === 'Unnatural Phrasing'
                    ? 'KELUWESAN BAHASA:'
                    : 'REVIEW COACH RANGLISH:'}
                </span>
                <p className="text-[13px] sm:text-[13.5px] theme-text-main leading-relaxed italic bg-rose-500/5 p-3.5 rounded-2xl border border-rose-500/15">
                  "{activeCorrection.explanation_id || activeCorrection.roast}"
                </p>
              </div>
            )}

            {activeCorrection.betterWay && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 flex items-center gap-1.5">
                    <span className="text-sm">✨</span> NATIVE UPGRADE:
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleTriggerBreakdown(activeCorrection.betterWay)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-700 border border-amber-500/25 hover:bg-amber-500/20 transition-colors cursor-pointer shrink-0"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Bedah Kata</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSaveToBankKata(
                          activeCorrection.betterWay,
                          activeCorrection.userText,
                          activeCorrection.roast,
                          activeCorrection.situationalContext
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#5842f5]/10 text-[#5842f5] border border-[#5842f5]/25 hover:bg-[#5842f5]/20 transition-colors cursor-pointer shrink-0"
                    >
                      {savedToBankId === activeCorrection.betterWay ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-600 font-bold">Tersimpan!</span>
                        </>
                      ) : (
                        <>
                          <Star className="w-3.5 h-3.5" />
                          <span>Simpan ke Bank</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyText(activeCorrection.betterWay, 'native_upgrade')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold theme-bg-subtle border theme-border theme-text-muted hover:theme-text-main transition-colors cursor-pointer shrink-0"
                    >
                      {copiedId === 'native_upgrade' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-600 font-bold">Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 text-sm sm:text-[14.5px] font-bold">
                  {activeCorrection.betterWay}
                </div>
              </div>
            )}

            {activeCorrection.situationalContext && (
              <div className="p-3.5 sm:p-4 rounded-2xl theme-bg-subtle border theme-border space-y-2.5 text-xs sm:text-[12.5px]">
                <div className="flex items-center gap-4 flex-wrap font-semibold text-xs theme-text-muted">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#5842f5]" />
                    <b>Setting:</b> {activeCorrection.situationalContext.setting}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#5842f5]" />
                    <b>Speakers:</b> {activeCorrection.situationalContext.speakers}
                  </span>
                </div>
                {activeCorrection.situationalContext.dialogueExample && (
                  <div className="text-[13px] theme-text-main italic border-t theme-border pt-2">
                    "{activeCorrection.situationalContext.dialogueExample}"
                  </div>
                )}
              </div>
            )}

            {activeCorrection.keyTakeaway && (
              <div className="flex items-start gap-2 text-xs sm:text-[12.5px] theme-text-muted">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  <b>Kunci Ingat:</b> {activeCorrection.keyTakeaway}
                </span>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowCorrectionModal(false)}
                className="w-full sm:w-auto py-2.5 px-6 rounded-xl bg-[#5842f5] text-white text-xs font-bold hover:bg-[#4732d8] active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                Oke, Paham! 👍
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET CONFIRMATION MODAL */}
      {showConfirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="theme-bg-card border theme-border rounded-3xl p-6 max-w-sm w-full space-y-4 theme-card-shadow text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-500">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-extrabold text-base theme-text-main">
                Hapus Riwayat Chat?
              </h3>
              <p className="text-xs theme-text-muted leading-relaxed">
                Yakin mau hapus semua riwayat obrolan bareng <b>Kak Maya</b>? Tindakan ini gak bisa
                dibatalin.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmReset(false)}
                className="flex-1 py-2.5 px-4 rounded-xl border theme-border theme-text-main font-semibold text-xs hover:theme-bg-subtle transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleResetChat}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-500 text-white font-bold text-xs hover:bg-rose-600 transition-colors shadow-sm cursor-pointer"
              >
                Ya, Hapus Chat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SLIDE-OVER WORD BREAKDOWN DRAWER */}
      <WordBreakdownDrawer
        isOpen={isBreakdownOpen}
        onClose={() => setIsBreakdownOpen(false)}
        sentence={breakdownSentence}
        breakdown={breakdownList}
        isLoading={isLoadingBreakdown}
        onRegenerate={() => handleTriggerBreakdown(breakdownSentence)}
      />
    </div>
  );
}
