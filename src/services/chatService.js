// Service & session storage for Ranglish All-in Kak Maya Chatbot AI
export {
  CHARACTERS,
  CHARACTER_MAP,
  getCharacterById,
  getRealisticBusyMessage,
  REALISTIC_BUSY_RESPONSES,
  maya
} from '../characters/index.js';

const CHAT_STORAGE_KEY = 'ranglish_chat_sessions_v1';
export const MAYA_VOCAB_CHAT_KEY = 'ranglish_maya_vocab_chat_sessions';
export const CHAT_CHANGED_EVENT = 'ranglish_chat_changed';

function dispatchChatChanged(detail = {}) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent(CHAT_CHANGED_EVENT, {
        detail,
      })
    );
  }
}

/**
 * Loads all chat sessions from localStorage
 */
export function getAllChatSessions() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    console.warn('Error reading chat sessions from localStorage:', e);
    return {};
  }
}

/**
 * Loads chat messages for a specific session key
 */
export function getChatSession(sessionKey = 'maya') {
  const all = getAllChatSessions();
  const list = Array.isArray(all[sessionKey]) ? all[sessionKey] : [];
  return list.map((m) => (m.sender === 'user' && !m.status ? { ...m, status: 'read' } : m));
}

/**
 * Saves chat messages for a specific session key
 */
export function saveChatSession(sessionKey = 'maya', messages, source = 'local') {
  if (typeof window === 'undefined') return;
  try {
    const all = getAllChatSessions();
    all[sessionKey] = Array.isArray(messages) ? messages : [];
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(all));
    dispatchChatChanged({ sessionKey, source, drawer: false });
  } catch (e) {
    console.warn('Error saving chat session to localStorage:', e);
  }
}

/**
 * Clears chat history for a specific session key
 */
export function clearChatSession(sessionKey = 'maya', source = 'local') {
  if (typeof window === 'undefined') return;
  try {
    const all = getAllChatSessions();
    delete all[sessionKey];
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(all));
    dispatchChatChanged({ sessionKey, action: 'clear', source, drawer: false });
  } catch (e) {
    console.warn('Error clearing chat session from localStorage:', e);
  }
}

/**
 * Replaces all full-page Kak Maya chat sessions cleanly (e.g. cloud sync / sign-out)
 */
export function replaceAllChatSessions(allSessions = {}, source = 'cloud_sync') {
  if (typeof window === 'undefined') return {};
  try {
    const clean = {};
    if (allSessions && typeof allSessions === 'object') {
      for (const [key, list] of Object.entries(allSessions)) {
        if (!Array.isArray(list)) continue;
        clean[key] = list.filter((m) => m && !m.isFallbackError && typeof m.text === 'string').slice(-80);
      }
    }
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(clean));
    dispatchChatChanged({ sessionKey: 'all', source, drawer: false });
    return clean;
  } catch (e) {
    console.warn('Error replacing chat sessions:', e);
    return {};
  }
}

/**
 * Reads all quick vocab Kak Maya drawer sessions
 */
export function getAllMayaDrawerChats() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(MAYA_VOCAB_CHAT_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    console.warn('Error reading Maya drawer chats:', e);
    return {};
  }
}

/**
 * Saves a specific quick vocab Kak Maya drawer session
 */
export function saveMayaDrawerChatSession(sessionKey, messages, source = 'local') {
  if (typeof window === 'undefined' || !sessionKey) return;
  try {
    const all = getAllMayaDrawerChats();
    all[sessionKey] = (Array.isArray(messages) ? messages : [])
      .filter((m) => m && !m.isFallbackError)
      .slice(-60);
    localStorage.setItem(MAYA_VOCAB_CHAT_KEY, JSON.stringify(all));
    dispatchChatChanged({ sessionKey, source, drawer: true });
  } catch (e) {
    console.warn('Error saving Maya drawer chat session:', e);
  }
}

/**
 * Replaces all quick vocab Kak Maya drawer sessions cleanly
 */
export function replaceAllMayaDrawerChats(allSessions = {}, source = 'cloud_sync') {
  if (typeof window === 'undefined') return {};
  try {
    const clean = {};
    if (allSessions && typeof allSessions === 'object') {
      for (const [key, list] of Object.entries(allSessions)) {
        if (!Array.isArray(list)) continue;
        clean[key] = list.filter((m) => m && !m.isFallbackError && typeof m.text === 'string').slice(-60);
      }
    }
    localStorage.setItem(MAYA_VOCAB_CHAT_KEY, JSON.stringify(clean));
    dispatchChatChanged({ sessionKey: 'all', source, drawer: true });
    return clean;
  } catch (e) {
    console.warn('Error replacing Maya drawer chats:', e);
    return {};
  }
}

/**
 * Builds clean chat context excluding fallback error bubbles and trailing duplicate user message
 */
export function buildCleanChatHistory(previousMessages = [], currentMessage = '', maxItems = 8) {
  const cleanMsg = (currentMessage || '').trim();
  const base = Array.isArray(previousMessages)
    ? previousMessages.filter((m) => m && !m.isFallbackError && typeof m.text === 'string' && m.text.trim())
    : [];

  let historyList = [...base];
  if (
    cleanMsg &&
    historyList.length > 0 &&
    historyList[historyList.length - 1]?.sender === 'user' &&
    historyList[historyList.length - 1]?.text?.trim() === cleanMsg
  ) {
    historyList = historyList.slice(0, -1);
  }

  return historyList.slice(-maxItems).map((m) => ({
    role: m.sender === 'user' ? 'user' : 'assistant',
    content: m.text
  }));
}

/**
 * Sends chat message to /api/chat for unified Kak Maya (95% EN · 5% ID)
 */
export async function sendChatMessage(characterId = 'maya', message, previousMessages = [], options = {}) {
  const cleanMsg = (message || '').trim();
  const history = buildCleanChatHistory(previousMessages, cleanMsg, 8);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 22000);
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

  try {
    const payload = {
      characterId: characterId || 'maya',
      message,
      history,
      mode: options?.mode || 'casual',
    };
    if (options?.model && options.model !== 'auto') {
      payload.model = options.model;
    }

    const response = await fetch('/api/chat', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    clearTimeout(timeoutId);
    const latencyMs = Math.round(
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      if (data && typeof data.reply === 'string') {
        return {
          ...data,
          _meta: { ...(data._meta || {}), latencyMs },
          isFallbackError: data.isFallbackError ?? true,
          retryable: data.retryable ?? true
        };
      }
      return {
        reply: 'Koneksi ke AI lagi sibuk sebentar — klik tombol Coba Lagi biar Kak Maya langsung bales ya! 🙏',
        correction: null,
        reply_hints: [],
        _meta: { provider: 'error', model: 'http_' + response.status, latencyMs },
        isFallbackError: true,
        errorReason: response.status === 429 ? 'quota_exceeded' : 'provider_busy',
        retryable: true
      };
    }

    if (data && typeof data === 'object') {
      return {
        ...data,
        _meta: { ...(data._meta || {}), latencyMs },
      };
    }

    return {
      reply: 'Koneksi ke AI lagi sibuk sebentar — klik tombol Coba Lagi biar Kak Maya langsung bales ya! 🙏',
      correction: null,
      reply_hints: [],
      _meta: { provider: 'error', model: 'empty_body', latencyMs },
      isFallbackError: true,
      errorReason: 'provider_busy',
      retryable: true
    };
  } catch (err) {
    clearTimeout(timeoutId);
    return {
      reply: 'Koneksi ke AI sempat terputus sebentar — klik tombol Coba Lagi biar Kak Maya langsung bales ya! 🙏',
      correction: null,
      reply_hints: [],
      isFallbackError: true,
      errorReason: err?.name === 'AbortError' ? 'timeout' : 'network_error',
      retryable: true
    };
  }
}
