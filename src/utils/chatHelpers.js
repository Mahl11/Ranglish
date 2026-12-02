/**
 * Shared chat formatting, speech sanitization, and UI sound helpers
 * for Kak Maya (ChatPractice & MayaCompanionDrawer).
 */
import { playSfx } from '../services/soundEngine.js';

/**
 * Strip markdown/emoji characters before passing chat text to TTS engines.
 */
export function sanitizeTextForSpeech(text) {
  if (!text) return '';
  return String(text)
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

/**
 * Clean escaped punctuation, duplicate quotes, and bullet characters in AI chat messages.
 */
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

/**
 * Play subtle synthesized feedback sound via unified soundEngine (respects local mute toggle & global SFX settings).
 */
export function playChatSound(type = 'send', enabled = true) {
  if (!enabled) return;
  playSfx(type);
}
