import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Cpu,
  Check,
  Sun,
  Moon,
  Coffee,
  Palette,
  Sparkles,
  RotateCcw,
  Heart,
  Star,
  Target,
  PartyPopper,
  Radio,
  Circle,
  Volume2,
  Music,
  Zap,
  Play,
  Pause,
  BookOpen,
} from 'lucide-react';
import {
  getSettings,
  saveSettings,
  DEFAULT_MODELS,
  getAppTheme,
  setAppTheme,
} from '../services/storage';
import {
  AUDIO_SETTINGS_EVENT,
  BGM_TRACKS,
  getAudioRuntimeState,
  saveAudioSettings,
  toggleBgm,
  playSfx,
} from '../services/soundEngine';
import {
  DEFAULT_POINTER_EFFECTS,
  POINTER_EFFECTS_EVENT,
  POINTER_EFFECT_ITEMS,
  getPointerEffectsSettings,
  savePointerEffectsSettings,
  resetPointerEffectsSettings,
  getPrefersReducedMotion,
} from './PointerEffects/settings';
import { CONFIG } from './PointerEffects/config';

const THEME_CARDS = [
  {
    id: 'standar',
    label: 'Standar',
    sub: 'Terang / Light',
    icon: Sun,
    cardBg: 'bg-[#f8f9fa]',
    iconBg: 'bg-white border-slate-200 text-[#5842f5]',
    titleColor: 'text-slate-900',
    subColor: 'text-slate-500',
    accentDot: 'bg-[#5842f5]',
    ringClass: 'border-[#5842f5] ring-2 ring-[#5842f5]/20',
    swatches: ['#f8f9fa', '#ffffff', '#5842f5'],
  },
  {
    id: 'malam',
    label: 'Malam',
    sub: 'Dark Klasik',
    icon: Moon,
    cardBg: 'bg-[#161927]',
    iconBg: 'bg-[#0d0f18] border-[#2a2f45] text-[#7c6cf0]',
    titleColor: 'text-slate-100',
    subColor: 'text-slate-400',
    accentDot: 'bg-[#7c6cf0]',
    ringClass: 'border-[#7c6cf0] ring-2 ring-[#7c6cf0]/25',
    swatches: ['#0d0f18', '#161927', '#7c6cf0'],
  },
  {
    id: 'kalem',
    label: 'Kalem',
    sub: 'Sepia / Warm',
    icon: Coffee,
    cardBg: 'bg-[#f7f4ec]',
    iconBg: 'bg-[#fffdf8] border-[#e2dacd] text-[#5842f5]',
    titleColor: 'text-[#2d261e]',
    subColor: 'text-[#63584c]',
    accentDot: 'bg-[#5842f5]',
    ringClass: 'border-[#5842f5] ring-2 ring-[#5842f5]/20',
    swatches: ['#f3efe6', '#fffdf8', '#b08968'],
  },
];

const EFFECT_META = {
  loveTrail: {
    icon: Heart,
    iconTint: 'text-rose-500 bg-rose-500/12 border-rose-500/25',
  },
  starTrail: {
    icon: Star,
    iconTint: 'text-amber-500 bg-amber-500/12 border-amber-500/25',
  },
  contextualRing: {
    icon: Target,
    iconTint: 'text-[#5842f5] bg-[#5842f5]/12 border-[#5842f5]/25',
  },
  confetti: {
    icon: PartyPopper,
    iconTint: 'text-emerald-600 bg-emerald-500/12 border-emerald-500/25',
  },
  soundRipple: {
    icon: Radio,
    iconTint: 'text-sky-600 bg-sky-500/12 border-sky-500/25',
  },
  bubbles: {
    icon: Circle,
    iconTint: 'text-violet-600 bg-violet-500/12 border-violet-500/25',
  },
};

function ToggleSwitch({ checked, disabled, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none ${
        disabled
          ? 'bg-slate-200 dark:bg-slate-700 opacity-45 cursor-not-allowed'
          : checked
          ? 'bg-[#5842f5] cursor-pointer shadow-inner'
          : 'bg-slate-300 dark:bg-slate-600 cursor-pointer hover:bg-slate-400 dark:hover:bg-slate-500'
      }`}
    >
      <span
        style={{ transform: checked ? 'translateX(20px)' : 'translateX(0px)' }}
        className="block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out pointer-events-none"
      />
    </button>
  );
}

function PointerPreviewSandbox({ pointerSettings, reducedMotion }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const stateRef = useRef({
    items: [],
    ripples: [],
    ring: { x: 80, y: 48, tx: 80, ty: 48, active: false },
    lastSpawnX: -999,
    lastSpawnY: -999,
    rafId: null,
  });

  const isEnabled = !reducedMotion && pointerSettings.enabled;
  const pointerSettingsRef = useRef(pointerSettings);
  pointerSettingsRef.current = pointerSettings;

  const ensureLoop = () => {
    const st = stateRef.current;
    if (st.rafId !== null) return;
    st.rafId = window.requestAnimationFrame(renderFrame);
  };

  const renderFrame = (now) => {
    const st = stateRef.current;
    st.rafId = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);

    let keepGoing = false;

    for (let i = st.items.length - 1; i >= 0; i--) {
      const p = st.items[i];
      const age = now - p.bornAt;
      if (age >= p.lifeMs) {
        st.items.splice(i, 1);
        continue;
      }
      const progress = age / p.lifeMs;
      p.x += p.vx;
      p.y += p.vy;
      if (p.gravity) p.vy += p.gravity;

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
      if (p.kind === 'heart') {
        ctx.fillStyle = p.color;
        ctx.font = `${p.size}px sans-serif`;
        ctx.fillText('♥', p.x, p.y);
      } else if (p.kind === 'star') {
        ctx.fillStyle = p.color;
        ctx.font = `${p.size}px sans-serif`;
        ctx.fillText('★', p.x, p.y);
      } else if (p.kind === 'bubble') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size * 0.7);
      }
      ctx.restore();
      keepGoing = true;
    }

    for (let i = st.ripples.length - 1; i >= 0; i--) {
      const r = st.ripples[i];
      const age = now - r.bornAt;
      if (age < 0) {
        keepGoing = true;
        continue;
      }
      if (age >= 550) {
        st.ripples.splice(i, 1);
        continue;
      }
      const p = age / 550;
      const radius = 6 + p * 34;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      keepGoing = true;
    }

    if (pointerSettingsRef.current.contextualRing && st.ring.active) {
      st.ring.x += (st.ring.tx - st.ring.x) * 0.18;
      st.ring.y += (st.ring.ty - st.ring.y) * 0.18;
      ctx.save();
      ctx.beginPath();
      ctx.arc(st.ring.x, st.ring.y, 12, 0, Math.PI * 2);
      ctx.strokeStyle = CONFIG.COLORS.primary;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(st.ring.x, st.ring.y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = CONFIG.COLORS.accent;
      ctx.fill();
      ctx.restore();
      if (
        Math.abs(st.ring.tx - st.ring.x) > 0.2 ||
        Math.abs(st.ring.ty - st.ring.y) > 0.2
      ) {
        keepGoing = true;
      }
    }

    if (keepGoing) ensureLoop();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const syncSize = () => {
      canvas.width = Math.floor(box.clientWidth * dpr);
      canvas.height = Math.floor(box.clientHeight * dpr);
      const ctx = canvas.getContext('2d');
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncSize();
    if (!isEnabled) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    window.addEventListener('resize', syncSize);
    return () => {
      window.removeEventListener('resize', syncSize);
      if (stateRef.current.rafId !== null) {
        window.cancelAnimationFrame(stateRef.current.rafId);
        stateRef.current.rafId = null;
      }
    };
  }, [isEnabled]);

  const handleMove = (e) => {
    if (!isEnabled || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const st = stateRef.current;

    st.ring.tx = x;
    st.ring.ty = y;
    st.ring.active = true;

    if (Math.hypot(x - st.lastSpawnX, y - st.lastSpawnY) >= 18) {
      st.lastSpawnX = x;
      st.lastSpawnY = y;
      const now = performance.now();

      if (pointerSettings.loveTrail) {
        st.items.push({
          kind: 'heart',
          x,
          y,
          vx: (Math.random() - 0.5) * 0.4,
          vy: -0.9,
          size: 13 + Math.random() * 5,
          color: '#ec4899',
          lifeMs: 650,
          bornAt: now,
        });
      }
      if (pointerSettings.starTrail) {
        st.items.push({
          kind: 'star',
          x,
          y,
          vx: (Math.random() - 0.5) * 0.5,
          vy: 0.7,
          size: 11 + Math.random() * 5,
          color: CONFIG.COLORS.accent,
          lifeMs: 600,
          bornAt: now,
        });
      }
      if (pointerSettings.bubbles) {
        st.items.push({
          kind: 'bubble',
          x,
          y,
          vx: (Math.random() - 0.5) * 0.5,
          vy: -0.8,
          size: 16 + Math.random() * 14,
          color: CONFIG.COLORS.primaryLight,
          lifeMs: 900,
          bornAt: now,
        });
      }
    }

    ensureLoop();
  };

  const triggerPreviewConfetti = (e) => {
    e.stopPropagation();
    if (!isEnabled || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const x = e.clientX ? e.clientX - rect.left : rect.width / 2;
    const y = e.clientY ? e.clientY - rect.top : rect.height / 2;
    const now = performance.now();
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.5 + Math.random() * 3.2;
      stateRef.current.items.push({
        kind: 'confetti',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1.4,
        gravity: 0.14,
        size: 5 + Math.random() * 3,
        color: CONFIG.COLORS.palette[i % CONFIG.COLORS.palette.length],
        lifeMs: 750,
        bornAt: now,
      });
    }
    ensureLoop();
  };

  const triggerPreviewRipple = (e) => {
    e.stopPropagation();
    if (!isEnabled || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const x = e.clientX ? e.clientX - rect.left : rect.width / 2;
    const y = e.clientY ? e.clientY - rect.top : rect.height / 2;
    const now = performance.now();
    for (let i = 0; i < 3; i++) {
      stateRef.current.ripples.push({
        x,
        y,
        color: i % 2 === 0 ? CONFIG.COLORS.primary : CONFIG.COLORS.accent,
        bornAt: now + i * 95,
      });
    }
    ensureLoop();
  };

  return (
    <div
      ref={boxRef}
      onPointerMove={handleMove}
      onPointerLeave={() => {
        stateRef.current.ring.active = false;
      }}
      className={`relative h-[88px] rounded-2xl border border-dashed overflow-hidden flex items-center justify-between px-3.5 transition ${
        isEnabled
          ? 'theme-bg-card border-[#5842f5]/40'
          : 'theme-bg-subtle/50 theme-border opacity-60'
      }`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      <div className="relative z-10 min-w-0 pr-2 pointer-events-none">
        <p className="text-[11px] font-extrabold theme-text-main">
          {isEnabled ? 'Coba di sini' : 'Pratinjau Efek'}
        </p>
        <p className="text-[11px] theme-text-muted truncate">
          {isEnabled
            ? 'Gerakkan pointer di kotak ini untuk melihat hasil.'
            : 'Nyalakan Efek Pointer untuk mencoba di sini.'}
        </p>
      </div>

      {isEnabled && (
        <div className="relative z-10 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={triggerPreviewConfetti}
            className="px-2.5 py-1 rounded-xl text-[10.5px] font-bold bg-emerald-500/12 text-emerald-600 border border-emerald-500/25 hover:bg-emerald-500/20 transition cursor-pointer"
          >
            Tes Konfeti
          </button>
          <button
            type="button"
            onClick={triggerPreviewRipple}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10.5px] font-bold bg-[#5842f5]/12 text-[#5842f5] border border-[#5842f5]/25 hover:bg-[#5842f5]/20 transition cursor-pointer"
          >
            <Volume2 className="w-3 h-3" />
            <span>Riak</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function SettingsModal({ isOpen, onClose, onSaveSuccess }) {
  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODELS[0].id);
  const [customModel, setCustomModel] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState(() => getAppTheme());
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [pointerSettings, setPointerSettings] = useState(DEFAULT_POINTER_EFFECTS);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [audioState, setAudioState] = useState(() => getAudioRuntimeState());
  const saveTimerRef = useRef(null);

  useEffect(() => {
    setPointerSettings(getPointerEffectsSettings());
    setReducedMotion(getPrefersReducedMotion());
    setAudioState(getAudioRuntimeState());

    const syncTheme = (e) => {
      if (e.detail) setSelectedTheme(e.detail);
    };
    const syncPointerEffects = (e) => {
      setPointerSettings(e.detail || getPointerEffectsSettings());
    };
    const syncAudioSettings = () => {
      setAudioState(getAudioRuntimeState());
    };

    window.addEventListener('ranglish_theme_changed', syncTheme);
    window.addEventListener(POINTER_EFFECTS_EVENT, syncPointerEffects);
    window.addEventListener(AUDIO_SETTINGS_EVENT, syncAudioSettings);

    let mql = null;
    const onMotionChange = (e) => setReducedMotion(e.matches);
    if (typeof window.matchMedia === 'function') {
      mql = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onMotionChange);
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(onMotionChange);
      }
    }

    return () => {
      window.removeEventListener('ranglish_theme_changed', syncTheme);
      window.removeEventListener(POINTER_EFFECTS_EVENT, syncPointerEffects);
      window.removeEventListener(AUDIO_SETTINGS_EVENT, syncAudioSettings);
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', onMotionChange);
        } else if (typeof mql.removeListener === 'function') {
          mql.removeListener(onMotionChange);
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    const current = getSettings();
    setSelectedTheme(current.theme || getAppTheme());

    const isPredefined = DEFAULT_MODELS.some((m) => m.id === current.model);
    if (isPredefined) {
      setSelectedModel(current.model);
      setIsCustom(false);
    } else if (current.model) {
      setIsCustom(true);
      setCustomModel(current.model);
    }

    setPointerSettings(getPointerEffectsSettings());
    setReducedMotion(getPrefersReducedMotion());
    setAudioState(getAudioRuntimeState());

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSelectTheme = (themeId) => {
    setSelectedTheme(themeId);
    setAppTheme(themeId);
  };

  const handleToggleMaster = (nextEnabled) => {
    const updated = savePointerEffectsSettings({ enabled: nextEnabled });
    setPointerSettings(updated);
  };

  const handleToggleEffect = (effectId, nextVal) => {
    const updated = savePointerEffectsSettings({ [effectId]: nextVal });
    setPointerSettings(updated);
  };

  const handleResetPointerEffects = () => {
    const updated = resetPointerEffectsSettings();
    setPointerSettings(updated);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (savedSuccess) return;
    const finalModel = isCustom ? customModel.trim() : selectedModel;
    saveSettings({
      model: finalModel || DEFAULT_MODELS[0].id,
      theme: selectedTheme,
    });

    setSavedSuccess(true);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      setSavedSuccess(false);
      if (onSaveSuccess) onSaveSuccess();
      onClose?.();
    }, 400);
  };

  const masterDisabled = reducedMotion;
  const subTogglesDisabled = reducedMotion || !pointerSettings.enabled;
  const hasAnyActiveSetting =
    pointerSettings.enabled ||
    POINTER_EFFECT_ITEMS.some((item) => Boolean(pointerSettings[item.id]));

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Ranglish"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg theme-bg-card border theme-border rounded-[24px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-page-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 sm:px-6 pb-4 border-b theme-border-subtle shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 rounded-xl bg-[#5842f5]/15 text-[#5842f5] border border-[#5842f5]/30">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-lg theme-text-main">Pengaturan Ranglish</h2>
              <p className="text-xs theme-text-muted font-medium">
                Tema warna, model AI, dan efek pointer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="p-2 rounded-xl theme-text-faint hover:theme-text-main hover:theme-bg-subtle transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0 text-sm">
          <div className="flex-1 overflow-y-auto p-5 sm:px-6 space-y-5">
            {/* SECTION 1: TEMA TAMPILAN */}
            <div className="space-y-2.5">
              <label className="text-xs font-extrabold theme-text-main uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#5842f5]" />
                <span>Tema Tampilan</span>
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                {THEME_CARDS.map((card) => {
                  const Icon = card.icon;
                  const isSelected = selectedTheme === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleSelectTheme(card.id)}
                      className={`p-3 rounded-2xl border-2 text-left flex flex-col items-center text-center gap-2 transition duration-150 shadow-2xs relative cursor-pointer ${
                        isSelected
                          ? `${card.cardBg} ${card.ringClass}`
                          : 'theme-border theme-bg-subtle hover:border-[#5842f5]/40'
                      }`}
                    >
                      {isSelected && (
                        <span
                          className={`absolute top-2 right-2 w-4.5 h-4.5 rounded-full ${card.accentDot} text-white flex items-center justify-center shadow-xs`}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}

                      <div
                        className={`w-8 h-8 rounded-full border shadow-sm flex items-center justify-center ${card.iconBg}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>

                      <div>
                        <div
                          className={`text-xs font-extrabold ${
                            isSelected ? card.titleColor : 'theme-text-main'
                          }`}
                        >
                          {card.label}
                        </div>
                        <div
                          className={`text-[10px] ${
                            isSelected ? card.subColor : 'theme-text-muted'
                          }`}
                        >
                          {card.sub}
                        </div>
                      </div>

                      {/* Mini Color Swatch */}
                      <div className="flex items-center gap-1 pt-0.5" aria-hidden="true">
                        {card.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="w-3 h-3 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SECTION 2: MODEL LLM */}
            <div className="space-y-2 pt-3 border-t theme-border-subtle">
              <label className="text-xs font-extrabold theme-text-main uppercase tracking-wider flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-[#5842f5]" />
                <span>Pilih Model LLM</span>
              </label>

              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {DEFAULT_MODELS.map((model, idx) => (
                  <label
                    key={model.id}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                      !isCustom && selectedModel === model.id
                        ? 'bg-[#5842f5]/15 border-[#5842f5]/50 theme-text-main font-bold'
                        : 'theme-bg-subtle theme-border theme-text-muted hover:theme-text-main'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <input
                        type="radio"
                        name="modelOption"
                        checked={!isCustom && selectedModel === model.id}
                        onChange={() => {
                          setSelectedModel(model.id);
                          setIsCustom(false);
                        }}
                        className="text-[#5842f5] focus:ring-[#5842f5]"
                      />
                      <span>{model.name}</span>
                    </div>
                    {idx === 0 ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-extrabold border border-indigo-500/30 shrink-0">
                        PRIMARY
                      </span>
                    ) : model.id.includes('gemini') && !model.id.includes('/') ? (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-sky-500/20 text-sky-600 dark:text-sky-400 font-extrabold border border-sky-500/30 shrink-0">
                        FREE · GEMINI
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-extrabold border border-emerald-500/30 shrink-0">
                        FREE
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </div>

            {/* SECTION 3: MUSIK BELAJAR & EFEK SUARA */}
            <div className="space-y-3 pt-3 border-t theme-border-subtle">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold theme-text-main uppercase tracking-wider flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-[#5842f5]" />
                  <span>Musik Belajar & Efek Suara</span>
                </span>

                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                    audioState.isBgmPlaying
                      ? 'bg-[#5842f5]/15 text-[#5842f5] border-[#5842f5]/30'
                      : 'theme-bg-subtle theme-text-faint theme-border'
                  }`}
                >
                  {audioState.isMicPaused
                    ? 'Senyap (Mic)'
                    : audioState.isDucked
                    ? 'Mengecil (TTS)'
                    : audioState.isBgmPlaying
                    ? 'Memutar'
                    : 'Mati'}
                </span>
              </div>

              {/* Master Backsound Toggle */}
              <div
                className={`p-3.5 rounded-2xl border-2 transition flex items-center justify-between gap-3 ${
                  audioState.isBgmPlaying
                    ? 'bg-[#5842f5]/12 border-[#5842f5]/50 shadow-xs'
                    : 'theme-bg-subtle theme-border'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setAudioState((prev) => { toggleBgm(); return { ...prev, ...getAudioRuntimeState() }; })}
                    aria-label={audioState.isBgmPlaying ? 'Jeda musik' : 'Putar musik'}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition cursor-pointer ${
                      audioState.isBgmPlaying
                        ? 'bg-[#5842f5] text-white'
                        : 'theme-bg-card theme-text-main border theme-border'
                    }`}
                  >
                    {audioState.isBgmPlaying ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 ml-0.5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p className="text-[13px] font-extrabold theme-text-main">
                      Musik Latar Belajar (Backsound)
                    </p>
                    <p className="text-[11px] theme-text-muted mt-0.5">
                      Musik belajar ceria & groovy · otomatis kecil saat TTS bicara.
                    </p>
                  </div>
                </div>
                <ToggleSwitch
                  checked={audioState.isBgmPlaying}
                  onChange={(next) => {
                    const updated = saveAudioSettings({ bgmEnabled: next });
                    setAudioState({ ...updated, ...getAudioRuntimeState() });
                  }}
                  ariaLabel="Aktifkan Musik Latar Belajar"
                />
              </div>

              {/* 4 Preset Suasana */}
              <div className="grid grid-cols-2 gap-2">
                {BGM_TRACKS.map((track) => {
                  const selected = audioState.bgmTrackId === track.id;
                  const TrackIcon =
                    track.icon === 'sun'
                      ? Sun
                      : track.icon === 'sparkles'
                      ? Sparkles
                      : track.icon === 'zap'
                      ? Zap
                      : track.icon === 'coffee'
                      ? Coffee
                      : Music;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => {
                        const updated = saveAudioSettings({
                          bgmTrackId: track.id,
                          bgmEnabled: true,
                        });
                        setAudioState({ ...updated, ...getAudioRuntimeState() });
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition cursor-pointer flex items-start gap-2 ${
                        selected
                          ? 'bg-[#5842f5]/12 border-[#5842f5] ring-1 ring-[#5842f5]/30'
                          : 'theme-bg-subtle theme-border hover:border-[#5842f5]/40'
                      }`}
                    >
                      <TrackIcon
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          selected ? 'text-[#5842f5]' : 'theme-text-muted'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-[12px] font-extrabold theme-text-main truncate">
                          {track.label}
                        </p>
                        <p className="text-[10.5px] theme-text-muted line-clamp-1">
                          {track.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Volume Musik + Auto-Ducking */}
              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11.5px] font-bold theme-text-main">
                    Volume Musik ({Math.round(audioState.bgmVolume * 100)}%)
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round(audioState.bgmVolume * 100)}
                    onChange={(e) => {
                      const vol = Number(e.target.value) / 100;
                      const updated = saveAudioSettings({ bgmVolume: vol });
                      setAudioState({ ...updated, ...getAudioRuntimeState() });
                    }}
                    aria-label="Volume Musik"
                    className="w-36 accent-[#5842f5] cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t theme-border-subtle">
                  <div className="min-w-0">
                    <p className="text-[12px] font-extrabold theme-text-main">
                      Auto-Ducking Pintar
                    </p>
                    <p className="text-[10.5px] theme-text-muted">
                      Otomatis mengecil saat audio TTS bicara & senyap saat merekam mic.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={audioState.autoDuckOnSpeech}
                    onChange={(next) => {
                      const updated = saveAudioSettings({ autoDuckOnSpeech: next });
                      setAudioState({ ...updated, ...getAudioRuntimeState() });
                    }}
                    ariaLabel="Aktifkan Auto-Ducking Pintar"
                  />
                </div>
              </div>

              {/* SFX Toggle + Volume + Quick Test */}
              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-extrabold theme-text-main">
                      Efek Suara Fantasi / Isekai (SFX)
                    </p>
                    <p className="text-[10.5px] theme-text-muted">
                      Nuansa kristal mana, harpa sihir, & portal ala dunia fantasi RPG.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={audioState.sfxEnabled}
                    onChange={(next) => {
                      const updated = saveAudioSettings({ sfxEnabled: next });
                      setAudioState({ ...updated, ...getAudioRuntimeState() });
                      if (next) playSfx('click');
                    }}
                    ariaLabel="Aktifkan Efek Suara SFX"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t theme-border-subtle">
                  <span className="text-[11.5px] font-bold theme-text-main">
                    Volume SFX ({Math.round(audioState.sfxVolume * 100)}%)
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    disabled={!audioState.sfxEnabled}
                    value={Math.round(audioState.sfxVolume * 100)}
                    onChange={(e) => {
                      const vol = Number(e.target.value) / 100;
                      const updated = saveAudioSettings({ sfxVolume: vol });
                      setAudioState({ ...updated, ...getAudioRuntimeState() });
                    }}
                    aria-label="Volume Efek Suara"
                    className="w-36 accent-[#5842f5] cursor-pointer disabled:opacity-40"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10.5px] font-bold theme-text-faint mr-1">Tes SFX:</span>
                  {[
                    { id: 'click', label: 'Kristal' },
                    { id: 'shuffle', label: 'Harpa Sihir' },
                    { id: 'correct', label: 'Mana Benar' },
                    { id: 'wrong', label: 'Spell Fizz' },
                    { id: 'micStart', label: 'Portal Mic' },
                    { id: 'levelUp', label: 'Rank Up!' },
                    { id: 'receive', label: 'Peri Chat' },
                  ].map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      disabled={!audioState.sfxEnabled}
                      onClick={() => playSfx(sample.id)}
                      className="px-2.5 py-1 rounded-xl text-[11px] font-bold theme-bg-card border theme-border theme-text-main hover:border-[#5842f5]/50 transition cursor-pointer disabled:opacity-40"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* SECTION 4: EFEK POINTER */}
            <div className="space-y-3 pt-3 border-t theme-border-subtle">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold theme-text-main uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#5842f5]" />
                  <span>Efek Pointer</span>
                </span>

                <button
                  type="button"
                  onClick={handleResetPointerEffects}
                  disabled={reducedMotion || !hasAnyActiveSetting}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold theme-bg-subtle border theme-border theme-text-main hover:border-rose-500/40 hover:text-rose-600 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Matikan Semua Efek</span>
                </button>
              </div>

              {reducedMotion && (
                <p className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11.5px] font-bold text-amber-600">
                  Dimatikan oleh pengaturan perangkatmu
                </p>
              )}

              {/* Master Switch (Elevated Primary Control) */}
              <div
                className={`p-3.5 rounded-2xl border-2 transition flex items-center justify-between gap-3 ${
                  pointerSettings.enabled && !reducedMotion
                    ? 'bg-[#5842f5]/12 border-[#5842f5]/50 shadow-xs'
                    : 'theme-bg-subtle theme-border'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-extrabold theme-text-main">
                    Aktifkan Efek Pointer
                  </p>
                  <p className="text-[11.5px] theme-text-muted mt-0.5">
                    Saklar utama untuk efek animasi pointer tambahan.
                  </p>
                </div>
                <ToggleSwitch
                  checked={!reducedMotion && pointerSettings.enabled}
                  disabled={masterDisabled}
                  onChange={handleToggleMaster}
                  ariaLabel="Aktifkan Efek Pointer"
                />
              </div>

              {/* Indented Child Group: Live Preview + Individual Effect Toggles */}
              <div
                className={`ml-2.5 pl-3 border-l-2 space-y-2.5 transition ${
                  subTogglesDisabled
                    ? 'theme-border opacity-50'
                    : 'border-[#5842f5]/40'
                }`}
              >
                <PointerPreviewSandbox
                  pointerSettings={pointerSettings}
                  reducedMotion={reducedMotion}
                />

                <div
                  className={`space-y-1.5 ${
                    subTogglesDisabled ? 'pointer-events-none select-none' : ''
                  }`}
                >
                  {POINTER_EFFECT_ITEMS.map((item) => {
                    const meta = EFFECT_META[item.id] || {
                      icon: Sparkles,
                      iconTint: 'text-[#5842f5] bg-[#5842f5]/12 border-[#5842f5]/25',
                    };
                    const IconComp = meta.icon;
                    const isChecked = Boolean(pointerSettings[item.id]);
                    const showActive = !subTogglesDisabled && isChecked;

                    return (
                      <div
                        key={item.id}
                        className={`px-3 py-2.5 rounded-2xl border flex items-center justify-between gap-3 transition ${
                          showActive
                            ? 'theme-bg-card border-[#5842f5]/30 shadow-2xs'
                            : 'theme-bg-subtle/60 theme-border'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-xl border flex items-center justify-center shrink-0 ${
                              showActive
                                ? meta.iconTint
                                : 'theme-bg-card theme-border theme-text-faint'
                            }`}
                          >
                            <IconComp className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold theme-text-main truncate">
                              {item.label}
                            </p>
                            <p className="text-[11px] theme-text-muted truncate">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <ToggleSwitch
                          checked={isChecked}
                          disabled={subTogglesDisabled}
                          onChange={(val) => handleToggleEffect(item.id, val)}
                          ariaLabel={item.label}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* SECTION 5: TENTANG & LISENSI DATA */}
            <div className="space-y-2 pt-3 border-t theme-border-subtle">
              <span className="text-xs font-extrabold theme-text-main uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#5842f5]" />
                <span>Tentang & Lisensi Data</span>
              </span>

              <div className="p-3 rounded-2xl theme-bg-subtle border theme-border">
                <p className="text-[11px] leading-relaxed theme-text-muted">
                  Core English wordlist adapted from the{' '}
                  <a
                    href="https://www.newgeneralservicelist.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#5842f5] hover:underline"
                  >
                    New General Service List (NGSL)
                  </a>{' '}
                  by Browne, Culligan &amp; Phillips (
                  <a
                    href="https://creativecommons.org/licenses/by-sa/4.0/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#5842f5] hover:underline"
                  >
                    CC-BY-SA 4.0
                  </a>
                  ).
                </p>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2.5 px-5 sm:px-6 py-3.5 border-t theme-border-subtle shrink-0 theme-bg-card">
            <p className="text-[11.5px] theme-text-muted font-medium">
              Tema dan efek berlaku langsung.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-bold theme-text-muted hover:theme-text-main hover:theme-bg-subtle transition cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#5842f5] hover:bg-[#4338ca] text-white transition flex items-center gap-1.5 shadow-md shadow-indigo-500/20 cursor-pointer"
              >
                {savedSuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-white" />
                    <span>Tersimpan!</span>
                  </>
                ) : (
                  <span>Simpan Model</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
