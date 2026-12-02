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

/**
 * Loads all chat sessions from localStorage
 */
export function getAllChatSessions() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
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
export function saveChatSession(sessionKey = 'maya', messages) {
  if (typeof window === 'undefined') return;
  try {
    const all = getAllChatSessions();
    all[sessionKey] = messages;
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(all));
  } catch (e) {
    console.warn('Error saving chat session to localStorage:', e);
  }
}

/**
 * Clears chat history for a specific session key
 */
export function clearChatSession(sessionKey = 'maya') {
  if (typeof window === 'undefined') return;
  try {
    const all = getAllChatSessions();
    delete all[sessionKey];
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(all));
  } catch (e) {
    console.warn('Error clearing chat session from localStorage:', e);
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
  const timeoutId = setTimeout(() => controller.abort(), 14000);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        characterId: characterId || 'maya',
        message,
        history,
        mode: options?.mode || 'casual'
      })
    });

    clearTimeout(timeoutId);

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      if (data && typeof data.reply === 'string') {
        return {
          ...data,
          isFallbackError: data.isFallbackError ?? true,
          retryable: data.retryable ?? true
        };
      }
      return {
        reply: 'Koneksi ke AI lagi sibuk sebentar — klik tombol Coba Lagi biar Kak Maya langsung bales ya! 🙏',
        correction: null,
        reply_hints: [],
        isFallbackError: true,
        errorReason: response.status === 429 ? 'quota_exceeded' : 'provider_busy',
        retryable: true
      };
    }

    return (
      data || {
        reply: 'Koneksi ke AI lagi sibuk sebentar — klik tombol Coba Lagi biar Kak Maya langsung bales ya! 🙏',
        correction: null,
        reply_hints: [],
        isFallbackError: true,
        errorReason: 'provider_busy',
        retryable: true
      }
    );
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
