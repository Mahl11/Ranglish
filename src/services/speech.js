// Robust Dual-Engine Audio Pronunciation Service for Ranglish
// 1. Tier 1 (Primary): Native Cloud Audio Stream (/api/tts MP3, chunked for any length) - Consistent studio female US English
// 2. Tier 2 (Fallback): Web Speech API (speechSynthesis) with strict natural/female voice priority (avoiding robotic Microsoft David)
import { setSpeechDucking } from './soundEngine.js';

let currentAudio = null;
let currentUtterance = null;
let playbackSessionId = 0;

/**
 * Check if audio speech or synthesis is supported in the current browser
 */
export const isSpeechSupported = () => {
  return typeof window !== 'undefined' && (typeof Audio !== 'undefined' || 'speechSynthesis' in window);
};

/**
 * Split long text into natural <= maxLen character chunks for seamless studio TTS playback
 */
export const splitTextIntoSpeechChunks = (text, maxLen = 165) => {
  if (!text || typeof text !== 'string') return [];
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const sentences = normalized.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks = [];
  let buffer = '';

  const pushWordSplit = (segment) => {
    const words = segment.split(/\s+/).filter(Boolean);
    let line = '';
    for (const word of words) {
      if (word.length > maxLen) {
        if (line) {
          chunks.push(line);
          line = '';
        }
        for (let i = 0; i < word.length; i += maxLen) {
          chunks.push(word.slice(i, i + maxLen));
        }
        continue;
      }
      const next = line ? `${line} ${word}` : word;
      if (next.length <= maxLen) {
        line = next;
      } else {
        if (line) chunks.push(line);
        line = word;
      }
    }
    if (line) chunks.push(line);
  };

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      if (buffer) {
        chunks.push(buffer);
        buffer = '';
      }
      const clauses = sentence.split(/(?<=[,;:])\s+/).filter(Boolean);
      let clauseBuf = '';
      for (const clause of clauses) {
        if (clause.length > maxLen) {
          if (clauseBuf) {
            chunks.push(clauseBuf);
            clauseBuf = '';
          }
          pushWordSplit(clause);
        } else {
          const nextClause = clauseBuf ? `${clauseBuf} ${clause}` : clause;
          if (nextClause.length <= maxLen) {
            clauseBuf = nextClause;
          } else {
            if (clauseBuf) chunks.push(clauseBuf);
            clauseBuf = clause;
          }
        }
      }
      if (clauseBuf) chunks.push(clauseBuf);
      continue;
    }

    const combined = buffer ? `${buffer} ${sentence}` : sentence;
    if (combined.length <= maxLen) {
      buffer = combined;
    } else {
      if (buffer) chunks.push(buffer);
      buffer = sentence;
    }
  }

  if (buffer) chunks.push(buffer);
  return chunks;
};

/**
 * Select best natural/female English voice in strict priority order (never picking Microsoft David first)
 */
function pickBestEnglishVoice(voices = []) {
  if (!Array.isArray(voices) || voices.length === 0) return null;

  const isEnUsOrGb = (v) =>
    v?.lang && (v.lang.toLowerCase().includes('en-us') || v.lang.toLowerCase().includes('en-gb'));
  const isRoboticMale = (v) => /\b(david|mark|george|daniel)\b/i.test(v?.name || '');

  // Priority 1: Natural / Neural voices (e.g., Microsoft Aria/Jenny/Emma Online Natural)
  const naturalVoice = voices.find(
    (v) => isEnUsOrGb(v) && /(natural|neural)/i.test(v.name) && !isRoboticMale(v)
  );
  if (naturalVoice) return naturalVoice;

  // Priority 2: Google US English / Google UK English Female
  const googleFemaleVoice =
    voices.find((v) => /google us english/i.test(v.name)) ||
    voices.find((v) => /google uk english female/i.test(v.name)) ||
    voices.find((v) => isEnUsOrGb(v) && /google/i.test(v.name) && !/male/i.test(v.name));
  if (googleFemaleVoice) return googleFemaleVoice;

  // Priority 3: Standard pleasant female system voices
  const namedFemaleVoice = voices.find(
    (v) => isEnUsOrGb(v) && /\b(samantha|karen|zira|aria|jenny|victoria|ava|allison)\b/i.test(v.name)
  );
  if (namedFemaleVoice) return namedFemaleVoice;

  // Priority 4: Any en-US / en-GB voice that isn't robotic Microsoft David/Mark
  const cleanRegionalVoice = voices.find((v) => isEnUsOrGb(v) && !isRoboticMale(v));
  if (cleanRegionalVoice) return cleanRegionalVoice;

  // Priority 5: Any English voice
  return voices.find((v) => v?.lang?.toLowerCase().startsWith('en')) || null;
}

/**
 * Stop any ongoing audio playback or speech synthesis
 */
export const stopSpeech = () => {
  playbackSessionId += 1;
  setSpeechDucking(false);

  if (currentAudio) {
    try {
      currentAudio.onplay = null;
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {}
    currentAudio = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
    currentUtterance = null;
    if (window._activeUtterance) {
      window._activeUtterance = null;
    }
  }
};

/**
 * Fallback Web Speech API with Chrome/Edge bug workarounds & natural female priority
 */
function speakWithWebSpeech(cleanText, options = {}, sessionId = playbackSessionId) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    console.warn('[Ranglish Speech] Web Speech API is not supported in this browser.');
    if (options.onError) options.onError('Speech API not supported');
    if (options.onEnd) options.onEnd();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();

    setTimeout(() => {
      if (sessionId !== playbackSessionId) return;

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = options.lang || 'en-US';
      utterance.rate = options.rate || 0.95;
      utterance.pitch = options.pitch || 1.0;

      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = pickBestEnglishVoice(voices);
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      utterance.onstart = () => {
        if (sessionId === playbackSessionId) {
          setSpeechDucking(true);
          if (options.onStart) options.onStart();
        }
      };

      utterance.onend = () => {
        currentUtterance = null;
        if (window._activeUtterance) window._activeUtterance = null;
        if (sessionId === playbackSessionId) {
          setSpeechDucking(false);
          if (options.onEnd) options.onEnd();
        }
      };

      utterance.onerror = (e) => {
        console.error('[Ranglish Speech] SpeechSynthesis error:', e);
        currentUtterance = null;
        if (window._activeUtterance) window._activeUtterance = null;
        if (sessionId === playbackSessionId) {
          setSpeechDucking(false);
          if (options.onError) options.onError(e);
          if (options.onEnd) options.onEnd();
        }
      };

      // Guard against Chrome garbage-collection bug
      currentUtterance = utterance;
      if (typeof window !== 'undefined') {
        window._activeUtterance = utterance;
      }

      window.speechSynthesis.speak(utterance);
    }, 15);

    return true;
  } catch (err) {
    console.error('[Ranglish Speech] Failed to speak with Web Speech API:', err);
    if (sessionId === playbackSessionId) {
      if (options.onError) options.onError(err);
      if (options.onEnd) options.onEnd();
    }
    return false;
  }
}

/**
 * Play text pronunciation using unified Cloud Studio Audio (/api/tts) across ALL text lengths
 */
export const speakText = (text, options = {}) => {
  if (!text || typeof text !== 'string') {
    if (options.onEnd) options.onEnd();
    return false;
  }

  // Strip non-pronounceable brackets or noise
  const cleanText = text
    .replace(/[\[\]\(\)\{\}\/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanText) {
    if (options.onEnd) options.onEnd();
    return false;
  }

  // Always cancel previous speech/audio before starting a new session
  stopSpeech();
  const activeSession = playbackSessionId;
  const rate = options.rate || 1.0;

  const chunks = splitTextIntoSpeechChunks(cleanText, 165);
  if (chunks.length === 0) {
    if (options.onEnd) options.onEnd();
    return false;
  }

  let hasNotifiedStart = false;

  const playChunkAt = (index) => {
    if (activeSession !== playbackSessionId) return;

    if (index >= chunks.length) {
      currentAudio = null;
      setSpeechDucking(false);
      if (options.onEnd) options.onEnd();
      return;
    }

    try {
      const audioUrl = `/api/tts?q=${encodeURIComponent(chunks[index])}`;
      const audio = new Audio(audioUrl);
      currentAudio = audio;
      audio.playbackRate = rate;

      audio.onplay = () => {
        if (activeSession !== playbackSessionId) return;
        setSpeechDucking(true);
        if (!hasNotifiedStart) {
          hasNotifiedStart = true;
          if (options.onStart) options.onStart();
        }
      };

      audio.onended = () => {
        if (activeSession !== playbackSessionId) return;
        currentAudio = null;
        playChunkAt(index + 1);
      };

      audio.onerror = (err) => {
        if (activeSession !== playbackSessionId) return;
        console.warn('[Ranglish Speech] Cloud audio stream error, falling back to Web Speech API...', err);
        currentAudio = null;
        const remaining = chunks.slice(index).join(' ');
        speakWithWebSpeech(remaining, options, activeSession);
      };

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (activeSession === playbackSessionId) {
              setSpeechDucking(true);
              if (!hasNotifiedStart) {
                hasNotifiedStart = true;
                if (options.onStart) options.onStart();
              }
            }
          })
          .catch((playErr) => {
            if (activeSession !== playbackSessionId) return;
            console.warn('[Ranglish Speech] audio.play() blocked or failed, falling back to Web Speech API...', playErr);
            currentAudio = null;
            const remaining = chunks.slice(index).join(' ');
            speakWithWebSpeech(remaining, options, activeSession);
          });
      }
    } catch (err) {
      if (activeSession !== playbackSessionId) return;
      console.warn('[Ranglish Speech] Error initializing HTML5 Audio, falling back to Web Speech API...', err);
      currentAudio = null;
      const remaining = chunks.slice(index).join(' ');
      speakWithWebSpeech(remaining, options, activeSession);
    }
  };

  playChunkAt(0);
  return true;
};
