/**
 * Ranglish AI Character Registry (All-in Kak Maya)
 */

import { maya } from './maya.js';

export { maya };

export const CHARACTERS = [maya];

export const CHARACTER_MAP = {
  maya
};

/**
 * Selalu mengembalikan Kak Maya sebagai satu-satunya mentor AI
 */
export function getCharacterById() {
  return maya;
}

/**
 * Natural in-character busy excuses (80% EN · 20% ID) when AI is temporarily unavailable.
 */
export const REALISTIC_BUSY_RESPONSES = [
  "Hold on a sec ya, something quick just popped up — I'll text you right back! 🙏",
  'Give me a quick minute ya, stepping into a short call. Catch you in a bit! ☕',
  'Wait a sec, my signal just blinked — try sending that again in a moment ya! 🙌'
];

export function getRealisticBusyMessage() {
  return REALISTIC_BUSY_RESPONSES[Math.floor(Math.random() * REALISTIC_BUSY_RESPONSES.length)];
}

export default CHARACTERS;
