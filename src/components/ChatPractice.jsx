import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  maya,
  getChatSession,
  saveChatSession,
  clearChatSession,
  sendChatMessage,
  getRealisticBusyMessage,
  CHAT_CHANGED_EVENT
} from '../services/chatService';
import { speakText, stopSpeech } from '../services/speech';
import { saveLearnedVocabToBank, saveVocabItem } from '../services/storage';
import { saveWordToCloud } from '../services/supabase';
import { lookupWordBreakdown } from '../services/openrouter';
import { generateWordBreakdownFallback, fetchLiveTranslation } from '../services/freeTranslator';
import { playSfx, setMicRecordingPause } from '../services/soundEngine';
import WordBreakdownDrawer from './WordBreakdownDrawer';
import ChatMessageContent from './ChatMessageContent';
import MayaMascotAvatar from './MayaMascotAvatar';
import { useAuth } from '../context/AuthContext';
import {
  sanitizeTextForSpeech,
  formatNaturalChatMessage,
  playChatSound,
} from '../utils/chatHelpers';
import {
  Send,
  Volume2,
  VolumeX,
  Trash2,
  User,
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
  Pin,
  Mic,
  MicOff,
  Languages,
  RefreshCw
} from 'lucide-react';

const AUTO_TTS_STORAGE_KEY = 'ranglish_chat_autotts_enabled';
const MAYA_SESSION_KEY = 'maya';

const QUICK_FALLBACK_HINTS = [
  'Can you help me with grammar?',
  "What's a good study tip?",
  'Tell me a fun fact!',
];

const ROLEPLAY_MODES = [
  { id: 'casual', label: 'Santai', hint: 'Ngobrol santai atau curhat — bebas campur Indo & English' },
  { id: 'interview', label: 'Interview', hint: 'Latihan wawancara kerja bersama Kak Maya (HR friendly)' },
  { id: 'cafe', label: 'Kafe Oxford', hint: 'Roleplay ngobrol & pesan kopi di kafe sekitar kampus Oxford' },
  { id: 'debate', label: 'Debat Ringan', hint: 'Adu opini santai tentang topik keseharian dalam English' },
];

function getLocalDateKey(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateBadge(dateKey) {
  if (!dateKey) return null;
  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);

  if (dateKey === todayKey) return 'Hari Ini';
  if (dateKey === yesterdayKey) return 'Kemarin';

  const parsed = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function MessageStatusTicks({ status = 'read' }) {
  if (status === 'sent') {
    return (
      <span className="inline-flex items-center theme-text-faint ml-0.5 shrink-0" title="Terkirim">
        <Check className="w-3.5 h-3.5" />
      </span>
    );
  }
  if (status === 'delivered') {
    return (
      <span className="inline-flex items-center theme-text-faint ml-0.5 shrink-0" title="Tersampaikan">
        <CheckCheck className="w-3.5 h-3.5" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center text-[#5842f5] ml-0.5 shrink-0" title="Dibaca">
      <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
    </span>
  );
}

export default function ChatPractice() {
  const { isDeveloper, devModelOverride } = useAuth();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isCharacterTyping, setIsCharacterTyping] = useState(false);
  const [retryNotice, setRetryNotice] = useState('');
  const [playingMessageId, setPlayingMessageId] = useState(null);
  const [isAutoTtsEnabled, setIsAutoTtsEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(AUTO_TTS_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [chatMode, setChatMode] = useState('casual');
  const [translationsById, setTranslationsById] = useState({});
  const [upgradingMsgId, setUpgradingMsgId] = useState(null);
  const [isMicListening, setIsMicListening] = useState(false);
  const [micError, setMicError] = useState('');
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
  const recognitionRef = useRef(null);
  const micBaseTextRef = useRef('');
  const micStoppedManuallyRef = useRef(false);
  const pendingTimeoutsRef = useRef([]);
  const autoTtsRef = useRef(isAutoTtsEnabled);
  const forceScrollRef = useRef(false);

  useEffect(() => {
    autoTtsRef.current = isAutoTtsEnabled;
  }, [isAutoTtsEnabled]);

  const micSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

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

  // Cleanup timeouts, TTS, and Mic recognition on unmount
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

    const scrollTimer = setTimeout(() => scrollToBottom(false), 50);

    const handleChatCloudSync = (e) => {
      if (e.detail?.source !== 'cloud_sync' || e.detail?.drawer) return;
      const refreshed = getChatSession(MAYA_SESSION_KEY);
      setMessages(refreshed);
      const latestBot = refreshed.slice().reverse().find((m) => m.sender === 'bot');
      if (latestBot && latestBot.correction) {
        const userIdx = refreshed.findIndex((m) => m.id === latestBot.id) - 1;
        setActiveCorrection({
          ...latestBot.correction,
          userText: userIdx >= 0 && refreshed[userIdx] ? refreshed[userIdx].text : ''
        });
      } else {
        setActiveCorrection(null);
      }
      if (refreshed.length > 0) {
        setTimeout(() => scrollToBottom(false), 60);
      }
    };

    window.addEventListener(CHAT_CHANGED_EVENT, handleChatCloudSync);
    return () => {
      window.removeEventListener(CHAT_CHANGED_EVENT, handleChatCloudSync);
      clearTimeout(scrollTimer);
      pendingTimeoutsRef.current.forEach((id) => clearTimeout(id));
      pendingTimeoutsRef.current = [];
      stopSpeech();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }
      setMicRecordingPause(false);
    };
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

  const toggleAutoTts = () => {
    playSfx('click');
    setIsAutoTtsEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTO_TTS_STORAGE_KEY, String(next));
      } catch {}
      if (!next) {
        stopSpeech();
        setPlayingMessageId(null);
      }
      return next;
    });
  };

  const stopMicCapture = (playStopTone = true) => {
    micStoppedManuallyRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsMicListening(false);
    setMicRecordingPause(false);
    if (playStopTone) {
      playSfx('micStop');
    }
  };

  const handleToggleMic = () => {
    setMicError('');
    if (isMicListening) {
      stopMicCapture(true);
      return;
    }
    if (!micSupported) {
      setMicError('Browser ini belum mendukung dikte suara. Gunakan Chrome/Edge terbaru ya.');
      return;
    }

    stopSpeech();
    setPlayingMessageId(null);

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;

      micBaseTextRef.current = inputText.trim();
      micStoppedManuallyRef.current = false;

      recognition.onstart = () => {
        setIsMicListening(true);
        setMicRecordingPause(true);
        playSfx('micStart');
      };

      recognition.onresult = (event) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i += 1) {
          spoken += `${event.results[i][0]?.transcript || ''} `;
        }
        const combined = [micBaseTextRef.current, spoken.trim()].filter(Boolean).join(' ');
        setInputText(combined);
        if (inputRef.current) {
          inputRef.current.style.height = 'auto';
          inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 120)}px`;
        }
      };

      recognition.onerror = (event) => {
        if (event?.error === 'not-allowed') {
          setMicError('Izin mikrofon ditolak browser. Aktifkan izin mic untuk mendikte.');
        } else if (event?.error && event.error !== 'aborted' && event.error !== 'no-speech') {
          setMicError('Dikte suara terhenti sementara. Coba klik mic lagi.');
        }
        micStoppedManuallyRef.current = true;
        setIsMicListening(false);
        setMicRecordingPause(false);
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsMicListening(false);
        setMicRecordingPause(false);
        if (!micStoppedManuallyRef.current) {
          playSfx('micStop');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setMicError('Gagal menyalakan mikrofon. Pastikan izin mic aktif.');
      setIsMicListening(false);
      setMicRecordingPause(false);
    }
  };

  const handleToggleTranslation = async (msg) => {
    if (!msg?.id || !msg?.text) return;
    const existing = translationsById[msg.id];
    if (existing?.loading) return;
    if (existing?.text) {
      setTranslationsById((prev) => ({
        ...prev,
        [msg.id]: { ...prev[msg.id], visible: !prev[msg.id].visible },
      }));
      return;
    }

    setTranslationsById((prev) => ({
      ...prev,
      [msg.id]: { text: '', visible: true, loading: true },
    }));

    try {
      const cleanEnglish = sanitizeTextForSpeech(formatNaturalChatMessage(msg.text));
      const translated = await fetchLiveTranslation(cleanEnglish);
      setTranslationsById((prev) => ({
        ...prev,
        [msg.id]: {
          text: translated || 'Terjemahan belum tersedia saat ini.',
          visible: true,
          loading: false,
        },
      }));
    } catch {
      setTranslationsById((prev) => ({
        ...prev,
        [msg.id]: {
          text: 'Gagal memuat terjemahan. Coba lagi sebentar ya.',
          visible: true,
          loading: false,
        },
      }));
    }
  };

  const handleManualUpgrade = async (msg) => {
    if (!msg?.text || upgradingMsgId) return;
    setUpgradingMsgId(msg.id);
    playSfx('click');
    try {
      const probePrompt = `Please check grammar and natural English phrasing for this sentence and give a native upgrade if needed: "${msg.text}"`;
      const responseData = await sendChatMessage('maya', probePrompt, [], { mode: 'casual' });
      const corr = responseData?.correction;
      if (corr) {
        setActiveCorrection({
          ...corr,
          userText: msg.text,
        });
      } else {
        setActiveCorrection({
          verdict: 'Aman & Luwes',
          issue_type: 'None',
          betterWay: msg.text,
          native_upgrade: msg.text,
          explanation_id:
            responseData?.reply ||
            'Kalimatmu sudah cukup natural dan mudah dipahami dalam percakapan santai.',
          roast:
            responseData?.reply ||
            'Kalimatmu sudah cukup natural dan mudah dipahami dalam percakapan santai.',
          userText: msg.text,
        });
      }
      setShowCorrectionModal(true);
    } catch {
      setActiveCorrection({
        verdict: 'Aman & Luwes',
        issue_type: 'None',
        betterWay: msg.text,
        explanation_id: 'Koneksi sedang sibuk untuk memeriksa kalimat ini. Coba beberapa saat lagi ya.',
        userText: msg.text,
      });
      setShowCorrectionModal(true);
    } finally {
      setUpgradingMsgId(null);
    }
  };

  const handleInsertReplyHint = (hint) => {
    if (!hint) return;
    playSfx('click');
    setInputText((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed} ${hint} ` : `${hint} `;
    });
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.style.height = 'auto';
        inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 120)}px`;
      }
    }, 20);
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
    const cleanWord = betterWay.trim().toLowerCase();
    const vocabPayload = {
      teks_asli: cleanWord,
      word: cleanWord,
      arti: roast || 'Versi natural ala native speaker',
      cara_baca: '',
      penggunaan: context?.dialogueExample ? [context.dialogueExample] : [`"${cleanWord}"`],
      catatan: `Coach Ranglish: Kalimat "${userText || ''}" di-upgrade jadi "${cleanWord}". Review: ${roast || ''}`,
      category_type: 'phrase',
      source: 'chat_coach_ranglish'
    };

    try {
      saveLearnedVocabToBank(cleanWord, vocabPayload);
      saveVocabItem(vocabPayload, cleanWord);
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

  // Auto-scroll smoothly when user sends or Kak Maya replies
  useEffect(() => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;

    if (forceScrollRef.current || distanceFromBottom < 200) {
      forceScrollRef.current = false;
      requestAnimationFrame(() => scrollToBottom(true));
    } else {
      setHasNewUnreadBelow(true);
    }
  }, [messages, isLoading, isCharacterTyping]);

  const handleSendMessage = async (customText = null, options = {}) => {
    const { replaceErrorId = null, skipAddUserMsg = false } = options;
    const textToSend = (customText || inputText).trim();
    if (!textToSend || isLoading) return;

    if (isMicListening) {
      stopMicCapture(false);
    }
    setMicError('');
    if (!skipAddUserMsg) {
      setInputText('');
    }

    const nowDate = new Date();
    const dateKey = getLocalDateKey(nowDate);
    const userMessageId = `user_${Date.now()}`;
    const userMsg = {
      id: userMessageId,
      sender: 'user',
      text: textToSend,
      status: skipAddUserMsg ? 'read' : 'sent',
      dateKey,
      timestamp: nowDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const errorIdx = replaceErrorId
      ? messages.findIndex((m) => m.id === replaceErrorId)
      : -1;
    const baseMessages = replaceErrorId
      ? messages.filter((m) => m.id !== replaceErrorId)
      : messages;

    const updatedMessages = skipAddUserMsg ? baseMessages : [...baseMessages, userMsg];

    if (!skipAddUserMsg) {
      playChatSound('send', true);
    }

    forceScrollRef.current = true;
    setMessages(skipAddUserMsg && errorIdx >= 0 ? messages : updatedMessages);
    saveChatSession(MAYA_SESSION_KEY, updatedMessages);
    setIsLoading(true);
    setIsCharacterTyping(false);
    setRetryNotice('');

    if (!skipAddUserMsg) {
      const t1 = setTimeout(() => {
        setMessages((prev) =>
          prev.map((m) => (m.id === userMessageId ? { ...m, status: 'delivered' } : m))
        );
      }, 200);

      const t2 = setTimeout(() => {
        setMessages((prev) =>
          prev.map((m) => (m.id === userMessageId ? { ...m, status: 'read' } : m))
        );
        playChatSound('read', true);
      }, 450);

      pendingTimeoutsRef.current.push(t1, t2);
    }

    const t3 = setTimeout(() => {
      forceScrollRef.current = true;
      setIsCharacterTyping(true);
    }, skipAddUserMsg ? 120 : 500);

    pendingTimeoutsRef.current.push(t3);

    const naturalTypingDelayPromise = new Promise((resolve) =>
      setTimeout(resolve, skipAddUserMsg ? 250 : 700)
    );

    try {
      const chatOpts = { mode: chatMode, model: isDeveloper ? devModelOverride : 'auto' };
      let [responseData] = await Promise.all([
        sendChatMessage('maya', textToSend, baseMessages, chatOpts),
        naturalTypingDelayPromise
      ]);

      // Automatic 1x silent retry if server returned transient fallback error
      if (
        responseData?.isFallbackError &&
        responseData?.errorReason !== 'missing_api_key' &&
        responseData?.errorReason !== 'auth_error'
      ) {
        forceScrollRef.current = true;
        setIsCharacterTyping(true);
        setRetryNotice('Menyambung ulang ke Kak Maya...');
        await new Promise((resolve) => setTimeout(resolve, 1200));
        const retryData = await sendChatMessage('maya', textToSend, baseMessages, chatOpts);
        if (retryData && typeof retryData.reply === 'string') {
          responseData = retryData;
        }
      }

      const rawReply = responseData.reply || getRealisticBusyMessage();
      const cleanReply = formatNaturalChatMessage(rawReply);
      const correctionPayload = responseData.correction || null;
      const replyHints = Array.isArray(responseData.reply_hints) ? responseData.reply_hints : [];

      const botNow = new Date();
      const botMessageId = `bot_${Date.now()}`;
      const botMsg = {
        id: botMessageId,
        sender: 'bot',
        text: cleanReply,
        correction: correctionPayload,
        replyHints,
        meta: responseData._meta || null,
        isFallbackError: !!responseData.isFallbackError,
        errorReason: responseData.isFallbackError ? responseData.errorReason || 'provider_busy' : null,
        failedUserText: responseData.isFallbackError ? textToSend : null,
        dateKey: getLocalDateKey(botNow),
        timestamp: botNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      playChatSound('receive', true);

      if (correctionPayload) {
        setActiveCorrection({
          ...correctionPayload,
          userText: textToSend
        });
      } else {
        setActiveCorrection(null);
      }

      forceScrollRef.current = true;
      setMessages((prev) => {
        let finalMessages;
        if (replaceErrorId && prev.some((m) => m.id === replaceErrorId)) {
          finalMessages = prev.map((m) => (m.id === replaceErrorId ? botMsg : m));
        } else {
          const cleaned = replaceErrorId ? prev.filter((m) => m.id !== replaceErrorId) : prev;
          const withRead = skipAddUserMsg
            ? cleaned
            : cleaned.map((m) => (m.id === userMessageId ? { ...m, status: 'read' } : m));
          finalMessages = [...withRead, botMsg];
        }
        saveChatSession(MAYA_SESSION_KEY, finalMessages);
        return finalMessages;
      });

      if (autoTtsRef.current && !responseData.isFallbackError) {
        handleAudioPlay(botMessageId, cleanReply);
      }
    } catch (err) {
      console.error('Chat error:', err);
      const errNow = new Date();
      const errorMsg = {
        id: `err_${Date.now()}`,
        sender: 'bot',
        text: 'Koneksi ke AI lagi sibuk sebentar — klik tombol Coba Lagi biar Kak Maya langsung bales ya! 🙏',
        correction: null,
        replyHints: [],
        isFallbackError: true,
        errorReason: 'network_error',
        failedUserText: textToSend,
        dateKey: getLocalDateKey(errNow),
        timestamp: errNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      forceScrollRef.current = true;
      setMessages((prev) => {
        let finalMessages;
        if (replaceErrorId && prev.some((m) => m.id === replaceErrorId)) {
          finalMessages = prev.map((m) => (m.id === replaceErrorId ? errorMsg : m));
        } else {
          const cleaned = replaceErrorId ? prev.filter((m) => m.id !== replaceErrorId) : prev;
          finalMessages = [...cleaned, errorMsg];
        }
        saveChatSession(MAYA_SESSION_KEY, finalMessages);
        return finalMessages;
      });
    } finally {
      setIsLoading(false);
      setIsCharacterTyping(false);
      setRetryNotice('');
      if (inputRef.current && !skipAddUserMsg) {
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
    setTranslationsById({});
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
    <div className="max-w-4xl mx-auto w-full h-[calc(100dvh-160px)] lg:h-[calc(100dvh-56px)] flex flex-col theme-bg-card border theme-border rounded-[28px] theme-card-shadow overflow-hidden relative transition-all">
      {/* 1. OXFORD STUDY ROOM BANNER HEADER + QUICK ROLEPLAY PILLS */}
      <div className="maya-study-banner border-b theme-border shrink-0 relative overflow-hidden">
        <div className="p-3.5 sm:px-5 pb-3 flex flex-wrap items-center justify-between gap-3 relative z-10">
          <div className="flex items-center gap-3.5 min-w-0">
            <MayaMascotAvatar
              mood={isCharacterTyping ? 'thinking' : 'smile'}
              size="xl"
              showStatus={true}
              isTyping={isCharacterTyping}
              className="w-14 h-14 sm:w-[70px] sm:h-[70px]"
            />
            <div className="min-w-0 space-y-1.5">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-extrabold text-[16px] sm:text-lg theme-text-main leading-tight truncate">
                    {maya.displayName}
                  </h2>
                  {isCharacterTyping ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                      mengetik...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Online
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] sm:text-[12px] theme-text-muted font-medium truncate">
                  {maya.tag} ✨
                </p>
              </div>

              {/* Quick Roleplay Mode Pills integrated inside Banner */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] font-extrabold uppercase tracking-wider theme-text-faint shrink-0 mr-0.5">
                  Mode:
                </span>
                {ROLEPLAY_MODES.map((m) => {
                  const active = chatMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        if (chatMode !== m.id) {
                          playSfx('click');
                          setChatMode(m.id);
                        }
                      }}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-all shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#5842f5] text-white border-[#5842f5] shadow-2xs'
                          : 'theme-bg-card/85 theme-border theme-text-muted hover:theme-text-main hover:border-[#5842f5]/45'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Frosted Controls: 95/5 Pill + Auto-TTS + Reset */}
          <div className="flex items-center gap-2 self-start sm:self-center">
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold theme-bg-card/85 backdrop-blur-xs text-[#5842f5] border border-[#5842f5]/25 shadow-2xs">
              <Sparkles className="w-3 h-3" />
              <span>95% EN · 5% ID</span>
            </span>

            <button
              type="button"
              onClick={toggleAutoTts}
              title={
                isAutoTtsEnabled
                  ? 'Auto-Baca TTS aktif: balasan Kak Maya otomatis dibacakan'
                  : 'Auto-Baca TTS mati (klik untuk bacakan balasan otomatis)'
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-extrabold backdrop-blur-xs transition-colors cursor-pointer shadow-2xs ${
                isAutoTtsEnabled
                  ? 'bg-[#5842f5] text-white border-[#5842f5]'
                  : 'theme-bg-card/85 theme-border theme-text-main hover:border-[#5842f5]/45 hover:text-[#5842f5]'
              }`}
            >
              {isAutoTtsEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span>Auto-TTS</span>
            </button>

            <button
              type="button"
              onClick={() => setShowConfirmReset(true)}
              aria-label="Reset riwayat chat Kak Maya"
              title="Reset riwayat chat Kak Maya"
              className="p-2 rounded-full theme-bg-card/85 backdrop-blur-xs border theme-border theme-text-muted hover:text-rose-500 hover:border-rose-500/35 transition-colors cursor-pointer shadow-2xs"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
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
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-extrabold theme-bg-card border theme-border theme-text-main shadow-2xs">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Kak Maya · 95% English</span>
              <Sparkles className="w-3 h-3 text-amber-500" />
            </span>
          </div>
        )}

        {/* Empty State / Welcome with Full-Body Kak Maya Mascot */}
        {messages.length === 0 && (
          <div className="py-5 sm:py-8 px-4 max-w-xl mx-auto animate-fade-in">
            <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
              <div className="relative shrink-0">
                <img
                  src="/mascot/maya-full.webp"
                  alt="Maskot Kak Maya — Oxford Mentor"
                  className="hidden sm:block h-44 w-auto object-contain drop-shadow-[0_12px_20px_rgba(88,66,245,0.22)] animate-float-gentle select-none"
                />
                <MayaMascotAvatar
                  mood="happy"
                  size="xl"
                  showStatus={true}
                  className="sm:hidden mx-auto animate-float-gentle"
                />
              </div>

              <div className="space-y-3 flex-1">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#5842f5]/12 text-[#5842f5]">
                    <Sparkles className="w-3 h-3" />
                    <span>Oxford Study Partner</span>
                  </span>
                  <h3 className="font-extrabold text-base sm:text-lg theme-text-main">
                    Ngobrol &amp; Belajar bareng Kak Maya
                  </h3>
                  <p className="text-xs sm:text-[13px] theme-text-muted leading-relaxed">
                    Kak Maya bakal balas pakai 95% bahasa Inggris natural biar kamu makin terbiasa baca
                    &amp; mikir dalam English — tapi kamu tetap bebas tanya pakai bahasa Indonesia kapan saja!
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="text-[10.5px] uppercase tracking-wider font-extrabold theme-text-faint block">
                    💡 Coba Mulai dengan Ini:
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {maya.starterSuggestions.map((suggestion, idx) => (
                      <button
                        key={idx}
                        type="button"
                        style={{ '--stagger': idx }}
                        onClick={() => handleSendMessage(suggestion)}
                        className="stagger-item card-interactive py-2 px-3.5 rounded-xl text-left text-xs font-semibold theme-bg-subtle border theme-border theme-text-main hover:border-[#5842f5] hover:text-[#5842f5] shadow-2xs cursor-pointer"
                      >
                        “{suggestion}”
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Message List */}
        {messages.map((msg, idx) => {
          const isUser = msg.sender === 'user';
          const isPinned = pinnedMessageId === msg.id;
          const prevDateKey = idx > 0 ? messages[idx - 1]?.dateKey : null;
          const showDateSeparator = Boolean(msg.dateKey && msg.dateKey !== prevDateKey);
          const dateLabel = showDateSeparator ? formatDateBadge(msg.dateKey) : null;
          const msgTranslation = translationsById[msg.id];
          const cleanBotText = !isUser ? formatNaturalChatMessage(msg.text) : '';

          if (isUser) {
            return (
              <React.Fragment key={msg.id}>
                {dateLabel && (
                  <div className="flex justify-center my-1.5 select-none">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold theme-bg-subtle border theme-border theme-text-faint">
                      {dateLabel}
                    </span>
                  </div>
                )}
                <div
                  id={`msg-${msg.id}`}
                  className="flex items-start justify-end gap-2 max-w-[88%] sm:max-w-[78%] ml-auto animate-msg-in-right group"
                >
                  <div className="flex flex-col items-end space-y-1 min-w-0">
                    <div
                      className={`w-fit max-w-full bg-gradient-to-br from-[#5842f5] to-[#6366f1] text-white rounded-2xl rounded-tr-xs px-4 py-2.5 text-[13.5px] leading-relaxed shadow-sm shadow-[#5842f5]/15 font-medium relative transition-all ${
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

                    {/* Subtle always-accessible user micro-actions */}
                    <div className="flex items-center gap-2 text-[10.5px] theme-text-faint pr-0.5 justify-end font-medium flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleManualUpgrade(msg)}
                        disabled={upgradingMsgId === msg.id}
                        title="Cek grammar & upgrade ke versi natural"
                        className="px-1.5 py-0.5 rounded-full transition-colors cursor-pointer inline-flex items-center gap-1 text-[10px] font-semibold theme-text-faint hover:text-[#5842f5] hover:bg-[#5842f5]/8 disabled:opacity-50"
                      >
                        <Sparkles className={`w-3 h-3 ${upgradingMsgId === msg.id ? 'animate-spin' : ''}`} />
                        <span>{upgradingMsgId === msg.id ? 'Mengecek...' : 'Upgrade'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => togglePinMessage(msg.id)}
                        title={isPinned ? 'Lepas sematan pesan ini' : 'Sematkan pesan ini'}
                        className={`px-1.5 py-0.5 rounded-full transition-colors cursor-pointer inline-flex items-center gap-1 text-[10px] font-semibold ${
                          isPinned
                            ? 'text-amber-600 font-bold bg-amber-500/12'
                            : 'theme-text-faint hover:text-amber-600 hover:bg-amber-500/8'
                        }`}
                      >
                        <Pin className={`w-3 h-3 ${isPinned ? 'fill-amber-500' : ''}`} />
                        <span>{isPinned ? 'Disematkan' : 'Sematkan'}</span>
                      </button>

                      <span>{msg.timestamp}</span>
                      <MessageStatusTicks status={msg.status || 'read'} />
                    </div>
                  </div>

                  {/* User Avatar Icon */}
                  <div
                    className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#5842f5] to-violet-500 text-white flex items-center justify-center shrink-0 shadow-xs ring-2 ring-white/80 dark:ring-[#7c6cf0]/40 mt-0.5"
                    aria-hidden="true"
                  >
                    <User className="w-4 h-4" />
                  </div>
                </div>
              </React.Fragment>
            );
          }

          return (
            <React.Fragment key={msg.id}>
              {dateLabel && (
                <div className="flex justify-center my-1.5 select-none">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold theme-bg-subtle border theme-border theme-text-faint">
                    {dateLabel}
                  </span>
                </div>
              )}
              <div
                id={`msg-${msg.id}`}
                className="flex items-start gap-2.5 max-w-[90%] sm:max-w-[80%] animate-msg-in-left"
              >
                <MayaMascotAvatar
                  mood={msg.correction ? 'surprised' : 'smile'}
                  size="sm"
                  className="mt-1"
                />
                <div className="space-y-1 min-w-0 flex flex-col items-start">
                  <div className="flex items-center gap-2 text-[11px] font-bold theme-text-faint pl-0.5 flex-wrap">
                    <span className="theme-text-main font-semibold">{maya.displayName}</span>
                    <span>{msg.timestamp}</span>
                    {isDeveloper && msg.meta && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-cyan-500/12 text-cyan-600 dark:text-cyan-400 border border-cyan-500/25 text-[9.5px] font-mono font-bold">
                        {msg.meta.scopeBlocked
                          ? `0-token Guard · ${msg.meta.latencyMs ?? 0}ms`
                          : `${msg.meta.model || msg.meta.provider}${
                              msg.meta.latencyMs ? ` · ${msg.meta.latencyMs}ms` : ''
                            }`}
                      </span>
                    )}
                    {isPinned && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 text-[9.5px] font-black uppercase tracking-wider">
                        <Pin className="w-2.5 h-2.5 fill-amber-500" />
                        Disematkan
                      </span>
                    )}
                  </div>

                  {/* Bubble memeluk isi kalimat (w-fit max-w-full) tanpa action bar penuh di dalam */}
                  <div
                    className={`w-fit max-w-full theme-bg-subtle border theme-border theme-text-main rounded-2xl rounded-tl-xs px-4 py-3 text-[13.5px] leading-relaxed shadow-2xs relative transition-all ${
                      isPinned ? 'ring-2 ring-amber-500/40 border-amber-500/40' : ''
                    }`}
                  >
                    <ChatMessageContent text={cleanBotText} isUser={false} />
                  </div>

                  {/* Inline 1-Click Translation */}
                  {msgTranslation?.visible && (
                    <div className="w-fit max-w-full rounded-xl bg-[#5842f5]/8 border border-[#5842f5]/20 px-3 py-2 text-[12px] theme-text-main leading-relaxed animate-fade-in">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5842f5] block mb-0.5">
                        Terjemahan ID
                      </span>
                      {msgTranslation.loading ? (
                        <span className="theme-text-muted italic">Menerjemahkan...</span>
                      ) : (
                        <span>{msgTranslation.text}</span>
                      )}
                    </div>
                  )}

                  {/* Pill-style Micro-Action Row di bawah bubble ala Referensi 1 */}
                  {msg.isFallbackError ? (
                    (() => {
                      const prevUserText =
                        msg.failedUserText ||
                        messages
                          .slice(0, idx)
                          .reverse()
                          .find((m) => m.sender === 'user')?.text ||
                        '';
                      return (
                        <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                          {prevUserText && (
                            <button
                              type="button"
                              disabled={isLoading}
                              onClick={() =>
                                handleSendMessage(prevUserText, {
                                  replaceErrorId: msg.id,
                                  skipAddUserMsg: true
                                })
                              }
                              className="px-3 py-1 rounded-full bg-[#5842f5] hover:bg-[#4338ca] text-white text-[11px] font-extrabold shadow-xs transition-all cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                              <span>Coba Lagi</span>
                            </button>
                          )}
                          <span className="text-[10.5px] font-semibold text-amber-500">
                            {msg.errorReason === 'quota_exceeded'
                              ? 'Kuota AI server penuh sementara'
                              : 'AI sempat terputus — ketuk Coba Lagi'}
                          </span>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="flex items-center gap-1.5 pt-0.5 text-[10.5px] theme-text-faint flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleAudioPlay(msg.id, msg.text)}
                        title="Dengarkan pelafalan"
                        className="px-2.5 py-1 rounded-full theme-bg-subtle border theme-border hover:border-[#5842f5]/45 transition-colors cursor-pointer inline-flex items-center gap-1 font-bold text-[#5842f5]"
                      >
                        {playingMessageId === msg.id ? (
                          <VolumeX className="w-3 h-3 text-rose-500 animate-pulse" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                        <span>{playingMessageId === msg.id ? 'Stop' : 'Dengar'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleTranslation(msg)}
                        title="Terjemahkan pesan ini ke Bahasa Indonesia"
                        className={`px-2.5 py-1 rounded-full border transition-colors cursor-pointer inline-flex items-center gap-1 font-bold ${
                          msgTranslation?.visible
                            ? 'bg-[#5842f5] text-white border-[#5842f5]'
                            : 'theme-bg-subtle theme-border theme-text-muted hover:border-[#5842f5]/45 hover:text-[#5842f5]'
                        }`}
                      >
                        <Languages className="w-3 h-3" />
                        <span>ID</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTriggerBreakdown(cleanBotText)}
                        title="Bedah arti kata per kata"
                        className="px-2.5 py-1 rounded-full bg-amber-500/12 border border-amber-500/30 hover:bg-amber-500/20 transition-colors cursor-pointer inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>Bedah</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyText(cleanBotText, msg.id)}
                        title="Salin pesan ini"
                        className="px-2.5 py-1 rounded-full theme-bg-subtle border theme-border hover:border-[#5842f5]/40 transition-colors cursor-pointer inline-flex items-center gap-1 font-bold theme-text-muted hover:theme-text-main"
                      >
                        {copiedId === msg.id ? (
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

                      <button
                        type="button"
                        onClick={() => togglePinMessage(msg.id)}
                        title={isPinned ? 'Lepas sematan pesan ini' : 'Sematkan pesan ini'}
                        className={`px-2.5 py-1 rounded-full border transition-colors cursor-pointer inline-flex items-center gap-1 font-bold ${
                          isPinned
                            ? 'text-amber-700 bg-amber-500/15 border-amber-500/35'
                            : 'theme-bg-subtle theme-border theme-text-muted hover:theme-text-main hover:border-[#5842f5]/40'
                        }`}
                      >
                        <Pin className={`w-3 h-3 ${isPinned ? 'fill-amber-500 text-amber-500' : ''}`} />
                        <span>{isPinned ? 'Disematkan' : 'Pin'}</span>
                      </button>
                    </div>
                  )}

                  {msg.correction && (
                    <div className="mt-1 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 space-y-1.5 shadow-2xs animate-pop-in w-full">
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
                              aria-label="Dengarkan versi natural"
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
            </React.Fragment>
          );
        })}

        {/* Typing Indicator */}
        {isCharacterTyping && (
          <div className="flex items-start gap-2.5 animate-fade-in pl-1">
            <MayaMascotAvatar mood="thinking" size="sm" className="mt-1" />
            <div className="space-y-1">
              <span className="text-[11px] font-bold theme-text-faint pl-0.5">
                {retryNotice || 'Kak Maya is typing...'}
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
      <div className="p-3.5 sm:p-4 border-t theme-border theme-bg-card shrink-0 space-y-2">
        {showScrollBottom && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-28 z-20 animate-fade-in">
            <button
              type="button"
              onClick={() => scrollToBottom(true)}
              aria-label="Gulir ke pesan terbaru"
              title="Gulir ke pesan terbaru"
              className="relative w-10 h-10 rounded-full theme-bg-card border theme-border shadow-lg flex items-center justify-center theme-text-main hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer group"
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

        {/* Contextual Reply Hints / Quick Asks */}
        {(() => {
          const lastBot = messages.slice().reverse().find((m) => m.sender === 'bot');
          const botHints = Array.isArray(lastBot?.replyHints) ? lastBot.replyHints : [];
          const displayHints =
            botHints.length > 0
              ? botHints
              : messages.length > 0 && messages.length <= 2
              ? QUICK_FALLBACK_HINTS
              : [];

          if (displayHints.length === 0) return null;
          return (
            <div className="flex flex-col items-center gap-1.5 pb-0.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold theme-bg-subtle border theme-border theme-text-muted">
                <Sparkles className="w-2.5 h-2.5 text-amber-500" />
                <span>{botHints.length > 0 ? 'Ide balasan:' : 'Coba tanyakan ini:'}</span>
              </span>
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {displayHints.map((hint, idx) => (
                  <button
                    key={`${hint}_${idx}`}
                    type="button"
                    onClick={() => handleInsertReplyHint(hint)}
                    className="px-3 py-1 rounded-full text-[11px] font-semibold theme-bg-subtle theme-text-main border theme-border hover:border-[#5842f5] hover:text-[#5842f5] transition-colors cursor-pointer"
                  >
                    {hint}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {micError && (
          <p className="text-[11px] font-semibold text-rose-500 px-1">{micError}</p>
        )}

        <div className="flex items-end gap-2 rounded-2xl theme-bg-subtle border theme-border px-3.5 py-2 transition-all focus-within:border-[#5842f5] focus-within:ring-2 focus-within:ring-[#5842f5]/20 shadow-2xs">
          <Sparkles className="w-4 h-4 text-[#5842f5] shrink-0 mb-2 hidden sm:block opacity-80" />

          <textarea
            ref={inputRef}
            rows={1}
            value={inputText}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder={
              isMicListening
                ? 'Mendengarkan suara English kamu...'
                : 'Chat dengan Kak Maya (Indo / English / campur bebas)...'
            }
            disabled={isLoading}
            className="flex-1 bg-transparent border-0 outline-none focus:outline-none focus:ring-0 py-1 px-1 text-[13.5px] theme-text-main placeholder:theme-text-faint font-medium resize-none max-h-32 min-h-[28px] leading-relaxed"
          />

          <button
            type="button"
            onClick={handleToggleMic}
            disabled={isLoading}
            title={
              !micSupported
                ? 'Browser belum mendukung voice input'
                : isMicListening
                ? 'Hentikan dikte suara'
                : 'Dikte suara English (Mic)'
            }
            aria-label={isMicListening ? 'Hentikan dikte suara' : 'Dikte suara English'}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer disabled:opacity-40 ${
              isMicListening
                ? 'bg-rose-500 text-white animate-pulse shadow-sm shadow-rose-500/30'
                : 'theme-bg-card border theme-border theme-text-muted hover:text-[#5842f5] hover:border-[#5842f5]/40'
            }`}
          >
            {isMicListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => handleSendMessage()}
            disabled={!inputText.trim() || isLoading}
            aria-label="Kirim pesan"
            className={`w-10 h-9 rounded-full bg-gradient-to-r from-[#5842f5] to-indigo-500 text-white flex items-center justify-center hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shrink-0 cursor-pointer btn-tactile ${
              inputText.trim() ? 'ring-2 ring-[#5842f5]/25' : ''
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] theme-text-faint font-medium px-1 gap-2">
          <span className="theme-text-muted">
            {ROLEPLAY_MODES.find((m) => m.id === chatMode)?.hint}
          </span>
          <span className="hidden sm:inline shrink-0">Enter untuk kirim • Shift+Enter baris baru</span>
        </div>
      </div>

      {/* COACH RANGLISH REALITY CHECK MODAL (Portaled above page container) */}
      {showCorrectionModal && activeCorrection && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Coach Ranglish Reality Check"
          onClick={() => setShowCorrectionModal(false)}
          className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="theme-bg-card border theme-border rounded-[28px] p-5 sm:p-7 max-w-lg w-full space-y-4 theme-card-shadow border-l-6 border-l-[#5842f5] animate-scale-up max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b theme-border pb-3.5 flex-wrap gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <MayaMascotAvatar mood="surprised" size="md" />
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
                  aria-label="Tutup Reality Check"
                  title="Tutup Reality Check"
                  className="w-8 h-8 rounded-full theme-bg-subtle border theme-border theme-text-muted hover:theme-text-main transition-colors flex items-center justify-center text-sm font-bold cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {(activeCorrection.explanation_id || activeCorrection.roast) && (
              <div className="space-y-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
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
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <span className="text-sm">✨</span> NATIVE UPGRADE:
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleTriggerBreakdown(activeCorrection.betterWay)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 transition-colors cursor-pointer shrink-0"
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
                          activeCorrection.explanation_id || activeCorrection.roast,
                          activeCorrection.situationalContext
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#5842f5]/10 text-[#5842f5] dark:text-[#c9c2ff] border border-[#5842f5]/25 hover:bg-[#5842f5]/20 transition-colors cursor-pointer shrink-0"
                    >
                      {savedToBankId === activeCorrection.betterWay.trim().toLowerCase() ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">Tersimpan!</span>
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
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">Tersalin!</span>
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
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-sm sm:text-[14.5px] font-bold">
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
        </div>,
        document.body
      )}

      {/* RESET CONFIRMATION MODAL (Portaled above page container) */}
      {showConfirmReset && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi hapus riwayat chat"
          onClick={() => setShowConfirmReset(false)}
          className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="theme-bg-card border theme-border rounded-3xl p-6 max-w-sm w-full space-y-4 theme-card-shadow text-center"
          >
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
        </div>,
        document.body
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
