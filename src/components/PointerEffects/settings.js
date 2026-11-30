/**
 * Penyimpanan & state helper untuk modul PointerEffects (localStorage-backed, SSR-safe).
 * Default semuanya MATI agar tampilan & performa awal tetap persis standar.
 */
export const POINTER_EFFECTS_STORAGE_KEY = 'ranglish_pointer_effects';
export const POINTER_EFFECTS_EVENT = 'ranglish_pointer_effects_changed';

export const DEFAULT_POINTER_EFFECTS = {
  enabled: false,
  loveTrail: false,
  starTrail: false,
  contextualRing: false,
  confetti: false,
  soundRipple: false,
  bubbles: false,
};

export const POINTER_EFFECT_ITEMS = [
  {
    id: 'loveTrail',
    label: 'Hati Melayang',
    description: 'Hati pink melayang lembut mengikuti pointer.',
  },
  {
    id: 'starTrail',
    label: 'Jejak Bintang',
    description: 'Bintang kecil jatuh berputar di belakang pointer.',
  },
  {
    id: 'contextualRing',
    label: 'Kursor Kontekstual',
    description: 'Cincin kursor berubah warna dan ikon sesuai elemen.',
  },
  {
    id: 'confetti',
    label: 'Konfeti',
    description: 'Percikan konfeti saat pilih posisi atau jawaban benar.',
  },
  {
    id: 'soundRipple',
    label: 'Riak Suara',
    description: 'Gelombang lingkaran memancar saat tombol suara diklik.',
  },
  {
    id: 'bubbles',
    label: 'Gelembung Melayang',
    description: 'Gelembung pelangi naik dan pecah saat disentuh.',
  },
];

export function getPrefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function sanitizePointerEffectsSettings(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    enabled: Boolean(obj.enabled),
    loveTrail: Boolean(obj.loveTrail),
    starTrail: Boolean(obj.starTrail),
    contextualRing: Boolean(obj.contextualRing),
    confetti: Boolean(obj.confetti),
    soundRipple: Boolean(obj.soundRipple),
    bubbles: Boolean(obj.bubbles),
  };
}

export function getPointerEffectsSettings() {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { ...DEFAULT_POINTER_EFFECTS };
  }
  try {
    const raw = localStorage.getItem(POINTER_EFFECTS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_POINTER_EFFECTS };
    return sanitizePointerEffectsSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_POINTER_EFFECTS };
  }
}

export function savePointerEffectsSettings(partial) {
  const current = getPointerEffectsSettings();
  const merged = sanitizePointerEffectsSettings({ ...current, ...partial });
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(POINTER_EFFECTS_STORAGE_KEY, JSON.stringify(merged));
      window.dispatchEvent(
        new CustomEvent(POINTER_EFFECTS_EVENT, { detail: merged })
      );
    } catch (err) {
      console.warn('Gagal menyimpan pengaturan efek pointer:', err);
    }
  }
  return merged;
}

export function resetPointerEffectsSettings() {
  return savePointerEffectsSettings({ ...DEFAULT_POINTER_EFFECTS });
}

export function isAnyEffectEnabled(settings) {
  if (!settings?.enabled) return false;
  return Boolean(
    settings.loveTrail ||
      settings.starTrail ||
      settings.contextualRing ||
      settings.confetti ||
      settings.soundRipple ||
      settings.bubbles
  );
}

export function isContextualRingActive(settings) {
  return Boolean(settings?.enabled && settings?.contextualRing);
}
