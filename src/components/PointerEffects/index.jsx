import React, { useEffect, useRef, useState } from 'react';
import { CONFIG } from './config';
import {
  DEFAULT_POINTER_EFFECTS,
  POINTER_EFFECTS_EVENT,
  getPointerEffectsSettings,
  getPrefersReducedMotion,
  isAnyEffectEnabled,
} from './settings';

// Bridge imperatif agar triggerConfetti(x, y) bisa dipanggil manual dari komponen lain.
// Bernilai null saat efek mati sehingga pemanggilan tidak melakukan apa-apa.
const activeBridge = {
  confetti: null,
};

export function triggerConfetti(x, y) {
  if (typeof window === 'undefined') return;
  if (typeof activeBridge.confetti === 'function') {
    activeBridge.confetti(x, y);
  }
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getClickBounceScale(progress) {
  // Keyframes scale: 1 -> 0.8 -> 1.1 -> 1
  if (progress < 0.3) {
    const t = progress / 0.3;
    return 1 - 0.2 * t;
  }
  if (progress < 0.7) {
    const t = (progress - 0.3) / 0.4;
    return 0.8 + 0.3 * t;
  }
  const t = (progress - 0.7) / 0.3;
  return 1.1 - 0.1 * t;
}

function isTextInputElement(el) {
  if (!el || typeof el.closest !== 'function') return false;
  const target = el.closest('input, textarea, [contenteditable="true"]');
  if (!target) return false;
  if (target.tagName === 'INPUT') {
    const t = (target.getAttribute('type') || 'text').toLowerCase();
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file'].includes(t);
  }
  return true;
}

function isSoundTriggerElement(el) {
  if (!el || typeof el.closest !== 'function') return false;
  const btn = el.closest('button, [role="button"], [data-pointer-sound]');
  if (!btn) return false;
  if (btn.hasAttribute('data-pointer-sound')) return true;

  const label = `${btn.getAttribute('aria-label') || ''} ${btn.getAttribute('title') || ''}`;
  if (/\b(dengar|dengarkan|suara|audio|speak|listen|ucapkan)\b/i.test(label)) {
    return true;
  }
  if (btn.querySelector('svg.lucide-volume-2, svg.lucide-volume-1')) {
    return true;
  }
  return false;
}

function detectRingContext(el) {
  if (!el || typeof el.closest !== 'function') {
    return { mode: 'default', icon: '', color: CONFIG.COLORS.primary, scale: 1 };
  }

  if (isTextInputElement(el)) {
    return { mode: 'text', icon: '', color: CONFIG.COLORS.primary, scale: 1 };
  }

  const actionEl = el.closest('button, a, [role="button"], .card-interactive');
  if (!actionEl) {
    return { mode: 'default', icon: '', color: CONFIG.COLORS.primary, scale: 1 };
  }

  const text = (actionEl.textContent || '').trim();
  if (/\bI Agree\b/i.test(text)) {
    return {
      mode: 'agree',
      icon: CONFIG.CONTEXTUAL_RING.icons.agree,
      color: CONFIG.COLORS.agree,
      scale: CONFIG.CONTEXTUAL_RING.hoverScale,
    };
  }
  if (/\bI Disagree\b/i.test(text)) {
    return {
      mode: 'disagree',
      icon: CONFIG.CONTEXTUAL_RING.icons.disagree,
      color: CONFIG.COLORS.disagree,
      scale: CONFIG.CONTEXTUAL_RING.hoverScale,
    };
  }
  if (/\bIt Depends\b/i.test(text)) {
    return {
      mode: 'depends',
      icon: CONFIG.CONTEXTUAL_RING.icons.depends,
      color: CONFIG.COLORS.accent,
      scale: CONFIG.CONTEXTUAL_RING.hoverScale,
    };
  }

  if (isSoundTriggerElement(el)) {
    return {
      mode: 'sound',
      icon: CONFIG.CONTEXTUAL_RING.icons.sound,
      color: CONFIG.COLORS.primary,
      scale: CONFIG.CONTEXTUAL_RING.hoverScale,
    };
  }

  return {
    mode: 'interactive',
    icon: '',
    color: CONFIG.COLORS.accent,
    scale: CONFIG.CONTEXTUAL_RING.hoverScale,
  };
}

function isConfettiActionButton(el) {
  if (!el || typeof el.closest !== 'function') return false;
  const btn = el.closest('button, [role="button"]');
  if (!btn) return false;
  const text = (btn.textContent || '').trim();
  return /\b(I Agree|I Disagree|It Depends)\b/i.test(text) || /Kocok Statement/i.test(text);
}

function createStarSvgNode(size, color) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.style.position = 'fixed';
  svg.style.left = '0px';
  svg.style.top = '0px';
  svg.style.pointerEvents = 'none';
  svg.style.willChange = 'transform, opacity';

  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute(
    'd',
    'M12 2.2l2.9 6.1 6.7.9-4.9 4.7 1.2 6.7L12 17.4l-5.9 3.2 1.2-6.7-4.9-4.7 6.7-.9z'
  );
  path.setAttribute('fill', color);
  svg.appendChild(path);
  return svg;
}

function createHeartSvgNode(size, color) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.style.position = 'fixed';
  svg.style.left = '0px';
  svg.style.top = '0px';
  svg.style.pointerEvents = 'none';
  svg.style.willChange = 'transform, opacity';
  svg.style.filter = `drop-shadow(0 2px 6px ${color}55)`;

  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute(
    'd',
    'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'
  );
  path.setAttribute('fill', color);
  svg.appendChild(path);
  return svg;
}

export default function PointerEffects() {
  // Mulai dengan default mati agar aman saat SSR/hydration, lalu sinkronkan di client
  const [settings, setSettings] = useState(DEFAULT_POINTER_EFFECTS);
  const [reducedMotion, setReducedMotion] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    setSettings(getPointerEffectsSettings());
    const reduced = getPrefersReducedMotion();
    setReducedMotion(reduced);

    const onSettingsChanged = (e) => {
      setSettings(e.detail || getPointerEffectsSettings());
    };
    window.addEventListener(POINTER_EFFECTS_EVENT, onSettingsChanged);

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
      window.removeEventListener(POINTER_EFFECTS_EVENT, onSettingsChanged);
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', onMotionChange);
        } else if (typeof mql.removeListener === 'function') {
          mql.removeListener(onMotionChange);
        }
      }
    };
  }, []);

  const shouldMount = !reducedMotion && isAnyEffectEnabled(settings);

  useEffect(() => {
    if (!shouldMount) {
      activeBridge.confetti = null;
      return undefined;
    }

    const container = containerRef.current;
    if (!container) return undefined;

    const isCoarsePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    const hearts = [];
    const stars = [];
    const confettiList = [];
    const ripples = [];
    const bubbles = [];
    const splashes = [];

    let rafId = null;
    let pointerX = -200;
    let pointerY = -200;
    let ringX = -200;
    let ringY = -200;
    let ringVisible = false;
    let lastHeartX = -999;
    let lastHeartY = -999;
    let lastStarX = -999;
    let lastStarY = -999;
    let lastBubbleX = -999;
    let lastBubbleY = -999;
    let clickBounceStart = 0;

    // Elemen DOM untuk Efek 2: Kursor Cincin Kontekstual
    let ringEl = null;
    let ringDotEl = null;
    let ringIconEl = null;
    let currentContext = {
      mode: 'default',
      icon: '',
      color: CONFIG.COLORS.primary,
      scale: 1,
    };

    if (settings.contextualRing && !isCoarsePointer) {
      ringEl = document.createElement('div');
      ringEl.style.position = 'fixed';
      ringEl.style.left = '0px';
      ringEl.style.top = '0px';
      ringEl.style.width = `${CONFIG.CONTEXTUAL_RING.baseSize}px`;
      ringEl.style.height = `${CONFIG.CONTEXTUAL_RING.baseSize}px`;
      ringEl.style.borderRadius = '9999px';
      ringEl.style.border = `2px solid ${CONFIG.COLORS.primary}`;
      ringEl.style.display = 'flex';
      ringEl.style.alignItems = 'center';
      ringEl.style.justifyContent = 'center';
      ringEl.style.pointerEvents = 'none';
      ringEl.style.opacity = '0';
      ringEl.style.willChange = 'transform, opacity, width, height, border-color';
      ringEl.style.transition =
        'width 140ms ease, height 140ms ease, border-color 140ms ease, background-color 140ms ease, border-radius 140ms ease';

      ringDotEl = document.createElement('span');
      ringDotEl.style.width = `${CONFIG.CONTEXTUAL_RING.dotSize}px`;
      ringDotEl.style.height = `${CONFIG.CONTEXTUAL_RING.dotSize}px`;
      ringDotEl.style.borderRadius = '9999px';
      ringDotEl.style.backgroundColor = CONFIG.COLORS.accent;
      ringDotEl.style.pointerEvents = 'none';

      ringIconEl = document.createElement('span');
      ringIconEl.style.fontSize = '13px';
      ringIconEl.style.lineHeight = '1';
      ringIconEl.style.display = 'none';
      ringIconEl.style.pointerEvents = 'none';

      ringEl.appendChild(ringDotEl);
      ringEl.appendChild(ringIconEl);
      container.appendChild(ringEl);
    }

    const ensureLoop = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const applyRingAppearance = (ctx) => {
      if (!ringEl) return;
      if (ctx.mode === 'text') {
        ringEl.style.width = `${CONFIG.CONTEXTUAL_RING.textBarWidth}px`;
        ringEl.style.height = `${CONFIG.CONTEXTUAL_RING.textBarHeight}px`;
        ringEl.style.borderRadius = '9999px';
        ringEl.style.border = 'none';
        ringEl.style.backgroundColor = CONFIG.COLORS.primary;
        ringDotEl.style.display = 'none';
        ringIconEl.style.display = 'none';
        return;
      }

      ringEl.style.width = `${CONFIG.CONTEXTUAL_RING.baseSize}px`;
      ringEl.style.height = `${CONFIG.CONTEXTUAL_RING.baseSize}px`;
      ringEl.style.borderRadius = '9999px';
      ringEl.style.border = `2px solid ${ctx.color}`;
      ringEl.style.backgroundColor =
        ctx.mode === 'sound'
          ? 'rgba(88, 66, 245, 0.08)'
          : ctx.mode === 'agree'
          ? 'rgba(16, 185, 129, 0.12)'
          : ctx.mode === 'disagree'
          ? 'rgba(239, 68, 68, 0.10)'
          : ctx.mode === 'depends'
          ? 'rgba(245, 158, 11, 0.12)'
          : 'transparent';

      if (ctx.icon) {
        ringDotEl.style.display = 'none';
        ringIconEl.style.display = 'inline-block';
        ringIconEl.textContent = ctx.icon;
      } else {
        ringIconEl.style.display = 'none';
        ringDotEl.style.display = 'block';
      }
    };

    const spawnHeart = (x, y, burst = false) => {
      if (hearts.length >= CONFIG.LOVE_TRAIL.maxParticles) {
        const oldest = hearts.shift();
        oldest?.el?.remove();
      }
      const size = burst
        ? randRange(CONFIG.LOVE_TRAIL.minSize, CONFIG.LOVE_TRAIL.maxSize - 2)
        : randRange(CONFIG.LOVE_TRAIL.minSize, CONFIG.LOVE_TRAIL.maxSize);
      const color = pickRandom(CONFIG.LOVE_TRAIL.colors);
      const el = createHeartSvgNode(size, color);
      container.appendChild(el);

      const angle = burst ? randRange(-Math.PI * 0.9, -Math.PI * 0.1) : 0;
      const speed = burst ? randRange(1.4, 3.2) : 0;
      const originX = x - size / 2 + (burst ? randRange(-6, 6) : randRange(-8, 8));
      const originY = y - size / 2 + (burst ? randRange(-6, 6) : randRange(-6, 4));

      hearts.push({
        el,
        baseX: originX,
        x: originX,
        y: originY,
        vx: burst ? Math.cos(angle) * speed : randRange(-0.25, 0.25),
        vy: burst
          ? Math.max(0.8, -Math.sin(angle) * speed * 0.75)
          : randRange(CONFIG.LOVE_TRAIL.riseSpeedMin, CONFIG.LOVE_TRAIL.riseSpeedMax),
        tilt: randRange(-18, 18),
        swayPhase: randRange(0, Math.PI * 2),
        burst,
        bornAt: performance.now(),
      });
      ensureLoop();
    };

    const spawnStar = (x, y) => {
      if (stars.length >= CONFIG.STAR_TRAIL.maxParticles) {
        const oldest = stars.shift();
        oldest?.el?.remove();
      }
      const size = randRange(CONFIG.STAR_TRAIL.minSize, CONFIG.STAR_TRAIL.maxSize);
      const color = pickRandom(CONFIG.COLORS.palette);
      const el = createStarSvgNode(size, color);
      container.appendChild(el);
      stars.push({
        el,
        x: x - size / 2 + randRange(-6, 6),
        y: y - size / 2 + randRange(-4, 4),
        vx: randRange(-0.35, 0.35),
        vy: randRange(CONFIG.STAR_TRAIL.fallSpeedMin, CONFIG.STAR_TRAIL.fallSpeedMax),
        rot: randRange(0, 360),
        rotSpeed: randRange(-CONFIG.STAR_TRAIL.spinSpeedMax, CONFIG.STAR_TRAIL.spinSpeedMax),
        bornAt: performance.now(),
      });
      ensureLoop();
    };

    const spawnConfetti = (x, y) => {
      const originX = typeof x === 'number' ? x : window.innerWidth / 2;
      const originY = typeof y === 'number' ? y : window.innerHeight / 2;

      while (
        confettiList.length + CONFIG.CONFETTI.particleCount >
        CONFIG.CONFETTI.maxActive
      ) {
        const dropped = confettiList.shift();
        dropped?.el?.remove();
      }

      const now = performance.now();
      for (let i = 0; i < CONFIG.CONFETTI.particleCount; i++) {
        const angle = randRange(0, Math.PI * 2);
        const speed = randRange(CONFIG.CONFETTI.minSpeed, CONFIG.CONFETTI.maxSpeed);
        const size = randRange(CONFIG.CONFETTI.minSize, CONFIG.CONFETTI.maxSize);
        const el = document.createElement('div');
        el.style.position = 'fixed';
        el.style.left = '0px';
        el.style.top = '0px';
        el.style.width = `${size}px`;
        el.style.height = `${Math.random() > 0.4 ? size * 0.6 : size}px`;
        el.style.borderRadius = Math.random() > 0.5 ? '2px' : '9999px';
        el.style.backgroundColor = pickRandom(CONFIG.COLORS.palette);
        el.style.pointerEvents = 'none';
        el.style.willChange = 'transform, opacity';
        container.appendChild(el);

        confettiList.push({
          el,
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.2,
          rot: randRange(0, 360),
          rotSpeed: randRange(-12, 12),
          bornAt: now,
        });
      }
      ensureLoop();
    };

    activeBridge.confetti = settings.confetti ? spawnConfetti : null;

    const spawnSoundRipples = (x, y) => {
      const now = performance.now();
      for (let i = 0; i < CONFIG.SOUND_RIPPLE.ringCount; i++) {
        const el = document.createElement('div');
        el.style.position = 'fixed';
        el.style.left = '0px';
        el.style.top = '0px';
        el.style.width = `${CONFIG.SOUND_RIPPLE.startSize}px`;
        el.style.height = `${CONFIG.SOUND_RIPPLE.startSize}px`;
        el.style.borderRadius = '9999px';
        el.style.border = `${CONFIG.SOUND_RIPPLE.borderWidth}px solid ${
          i % 2 === 0 ? CONFIG.COLORS.primary : CONFIG.COLORS.accent
        }`;
        el.style.pointerEvents = 'none';
        el.style.opacity = '0';
        el.style.willChange = 'transform, opacity';
        container.appendChild(el);

        ripples.push({
          el,
          x,
          y,
          startAt: now + i * CONFIG.SOUND_RIPPLE.staggerMs,
        });
      }
      ensureLoop();
    };

    const popBubble = (index) => {
      const b = bubbles[index];
      if (!b) return;
      bubbles.splice(index, 1);
      b.el.remove();

      const now = performance.now();
      const cx = b.x + b.size / 2;
      const cy = b.y + b.size / 2;
      for (let i = 0; i < CONFIG.BUBBLES.splashCount; i++) {
        const angle = (i * Math.PI * 2) / CONFIG.BUBBLES.splashCount + randRange(-0.2, 0.2);
        const speed = randRange(1.8, 3.4);
        const splashEl = document.createElement('div');
        splashEl.style.position = 'fixed';
        splashEl.style.left = '0px';
        splashEl.style.top = '0px';
        splashEl.style.width = '6px';
        splashEl.style.height = '6px';
        splashEl.style.borderRadius = '9999px';
        splashEl.style.backgroundColor = pickRandom(CONFIG.COLORS.palette);
        splashEl.style.pointerEvents = 'none';
        splashEl.style.willChange = 'transform, opacity';
        container.appendChild(splashEl);

        splashes.push({
          el: splashEl,
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          bornAt: now,
        });
      }
      ensureLoop();
    };

    const spawnBubble = (x, y) => {
      if (bubbles.length >= CONFIG.BUBBLES.maxBubbles) {
        const oldest = bubbles.shift();
        oldest?.el?.remove();
      }
      const size = randRange(CONFIG.BUBBLES.minSize, CONFIG.BUBBLES.maxSize);
      const rainbowRim = pickRandom(CONFIG.COLORS.bubbleRainbow);
      const el = document.createElement('div');
      el.style.position = 'fixed';
      el.style.left = '0px';
      el.style.top = '0px';
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.borderRadius = '9999px';
      el.style.border = `1.5px solid ${rainbowRim}`;
      el.style.background =
        'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.22) 28%, rgba(88,66,245,0.10) 68%, rgba(245,158,11,0.16) 100%)';
      el.style.boxShadow = `inset -2px -2px 6px rgba(88,66,245,0.18), 0 0 8px ${rainbowRim}`;
      el.style.pointerEvents = 'none';
      el.style.willChange = 'transform, opacity';
      container.appendChild(el);

      bubbles.push({
        el,
        baseX: x - size / 2 + randRange(-8, 8),
        x: x - size / 2,
        y: y - size / 2,
        size,
        riseSpeed: randRange(CONFIG.BUBBLES.riseSpeedMin, CONFIG.BUBBLES.riseSpeedMax),
        sineAmp: randRange(CONFIG.BUBBLES.sineAmpMin, CONFIG.BUBBLES.sineAmpMax),
        sineFreq: randRange(CONFIG.BUBBLES.sineFreqMin, CONFIG.BUBBLES.sineFreqMax),
        phase: randRange(0, Math.PI * 2),
        bornAt: performance.now(),
      });
      ensureLoop();
    };

    const checkBubbleTouch = (x, y) => {
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        const cx = b.x + b.size / 2;
        const cy = b.y + b.size / 2;
        const r = b.size / 2 + CONFIG.BUBBLES.touchPadding;
        if (Math.hypot(x - cx, y - cy) <= r) {
          popBubble(i);
        }
      }
    };

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const { clientX, clientY } = e;

      if (!ringVisible) {
        ringX = clientX;
        ringY = clientY;
      }
      pointerX = clientX;
      pointerY = clientY;
      ringVisible = true;

      if (settings.contextualRing && ringEl) {
        const nextCtx = detectRingContext(e.target);
        if (
          nextCtx.mode !== currentContext.mode ||
          nextCtx.color !== currentContext.color ||
          nextCtx.icon !== currentContext.icon
        ) {
          currentContext = nextCtx;
          applyRingAppearance(currentContext);
        }
        ensureLoop();
      }

      if (settings.loveTrail) {
        if (Math.hypot(clientX - lastHeartX, clientY - lastHeartY) >= CONFIG.LOVE_TRAIL.spawnDistance) {
          spawnHeart(clientX, clientY, false);
          lastHeartX = clientX;
          lastHeartY = clientY;
        }
      }

      if (settings.starTrail) {
        if (Math.hypot(clientX - lastStarX, clientY - lastStarY) >= CONFIG.STAR_TRAIL.spawnDistance) {
          spawnStar(clientX, clientY);
          lastStarX = clientX;
          lastStarY = clientY;
        }
      }

      if (settings.bubbles) {
        checkBubbleTouch(clientX, clientY);
        if (Math.hypot(clientX - lastBubbleX, clientY - lastBubbleY) >= CONFIG.BUBBLES.spawnDistance) {
          spawnBubble(clientX, clientY);
          lastBubbleX = clientX;
          lastBubbleY = clientY;
        }
      }
    };

    const handlePointerDown = (e) => {
      const { clientX, clientY } = e;
      const isTouch = e.pointerType === 'touch';

      if (settings.contextualRing && ringEl && !isTouch) {
        pointerX = clientX;
        pointerY = clientY;
        ringVisible = true;
        clickBounceStart = performance.now();
        ensureLoop();
      }

      if (settings.loveTrail) {
        for (let i = 0; i < CONFIG.LOVE_TRAIL.clickBurstCount; i++) {
          spawnHeart(clientX, clientY, true);
        }
      }

      if (settings.bubbles) {
        checkBubbleTouch(clientX, clientY);
      }

      if (settings.soundRipple && isSoundTriggerElement(e.target)) {
        spawnSoundRipples(clientX, clientY);
      }

      if (settings.confetti && isConfettiActionButton(e.target)) {
        spawnConfetti(clientX, clientY);
      }
    };

    const handlePointerLeave = () => {
      ringVisible = false;
      if (ringEl) {
        ensureLoop();
      }
    };

    const tick = (now) => {
      rafId = null;
      let keepRunning = false;

      // Update Efek Love Love: Hati Melayang
      for (let i = hearts.length - 1; i >= 0; i--) {
        const h = hearts[i];
        const age = now - h.bornAt;
        if (age >= CONFIG.LOVE_TRAIL.durationMs) {
          h.el.remove();
          hearts.splice(i, 1);
          continue;
        }
        const progress = age / CONFIG.LOVE_TRAIL.durationMs;
        h.y -= h.vy;
        if (h.burst) {
          h.x += h.vx;
          h.vx *= 0.96;
        } else {
          h.baseX += h.vx;
          h.x =
            h.baseX +
            Math.sin(age * 0.008 + h.swayPhase) * CONFIG.LOVE_TRAIL.swayAmp * progress;
        }
        const scale =
          progress < 0.2
            ? 0.55 + (progress / 0.2) * 0.55
            : 1.1 - ((progress - 0.2) / 0.8) * 0.25;
        const opacity = progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85;
        h.el.style.opacity = String(Math.max(0, opacity));
        h.el.style.transform = `translate3d(${h.x.toFixed(1)}px, ${h.y.toFixed(1)}px, 0) rotate(${h.tilt.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        keepRunning = true;
      }

      // Update Efek 1: Jejak Bintang Kecil
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        const age = now - s.bornAt;
        if (age >= CONFIG.STAR_TRAIL.durationMs) {
          s.el.remove();
          stars.splice(i, 1);
          continue;
        }
        const progress = age / CONFIG.STAR_TRAIL.durationMs;
        s.x += s.vx;
        s.y += s.vy;
        s.rot += s.rotSpeed;
        s.el.style.opacity = String(Math.max(0, 1 - progress));
        s.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) rotate(${s.rot.toFixed(1)}deg) scale(${(1 - progress * 0.35).toFixed(3)})`;
        keepRunning = true;
      }

      // Update Efek 2: Kursor Cincin Kontekstual
      if (settings.contextualRing && ringEl) {
        ringX += (pointerX - ringX) * CONFIG.CONTEXTUAL_RING.lerp;
        ringY += (pointerY - ringY) * CONFIG.CONTEXTUAL_RING.lerp;

        let bounceFactor = 1;
        if (clickBounceStart > 0) {
          const bounceAge = now - clickBounceStart;
          if (bounceAge < CONFIG.CONTEXTUAL_RING.clickBounceDurationMs) {
            bounceFactor = getClickBounceScale(
              bounceAge / CONFIG.CONTEXTUAL_RING.clickBounceDurationMs
            );
            keepRunning = true;
          } else {
            clickBounceStart = 0;
          }
        }

        const w =
          currentContext.mode === 'text'
            ? CONFIG.CONTEXTUAL_RING.textBarWidth
            : CONFIG.CONTEXTUAL_RING.baseSize;
        const h =
          currentContext.mode === 'text'
            ? CONFIG.CONTEXTUAL_RING.textBarHeight
            : CONFIG.CONTEXTUAL_RING.baseSize;
        const totalScale = currentContext.scale * bounceFactor;

        ringEl.style.opacity = ringVisible ? '1' : '0';
        ringEl.style.transform = `translate3d(${(ringX - w / 2).toFixed(1)}px, ${(ringY - h / 2).toFixed(1)}px, 0) scale(${totalScale.toFixed(3)})`;

        if (
          ringVisible &&
          (Math.abs(pointerX - ringX) > 0.2 || Math.abs(pointerY - ringY) > 0.2)
        ) {
          keepRunning = true;
        }
      }

      // Update Efek 3: Konfeti
      for (let i = confettiList.length - 1; i >= 0; i--) {
        const c = confettiList[i];
        const age = now - c.bornAt;
        if (age >= CONFIG.CONFETTI.durationMs) {
          c.el.remove();
          confettiList.splice(i, 1);
          continue;
        }
        const progress = age / CONFIG.CONFETTI.durationMs;
        c.vx *= CONFIG.CONFETTI.drag;
        c.vy = c.vy * CONFIG.CONFETTI.drag + CONFIG.CONFETTI.gravity;
        c.x += c.vx;
        c.y += c.vy;
        c.rot += c.rotSpeed;
        c.el.style.opacity = String(Math.max(0, 1 - progress * progress));
        c.el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0) rotate(${c.rot.toFixed(1)}deg)`;
        keepRunning = true;
      }

      // Update Efek 4: Riak Tombol Suara
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const age = now - rp.startAt;
        if (age < 0) {
          keepRunning = true;
          continue;
        }
        if (age >= CONFIG.SOUND_RIPPLE.durationMs) {
          rp.el.remove();
          ripples.splice(i, 1);
          continue;
        }
        const progress = age / CONFIG.SOUND_RIPPLE.durationMs;
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const targetScale =
          1 +
          ((CONFIG.SOUND_RIPPLE.maxSize - CONFIG.SOUND_RIPPLE.startSize) /
            CONFIG.SOUND_RIPPLE.startSize) *
            easeOut;
        const half = CONFIG.SOUND_RIPPLE.startSize / 2;
        rp.el.style.opacity = String((1 - progress) * 0.78);
        rp.el.style.transform = `translate3d(${(rp.x - half).toFixed(1)}px, ${(rp.y - half).toFixed(1)}px, 0) scale(${targetScale.toFixed(3)})`;
        keepRunning = true;
      }

      // Update Efek 5: Gelembung Melayang + Percikan Pecah
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        const age = now - b.bornAt;
        if (age >= CONFIG.BUBBLES.lifeMs || b.y < -b.size - 20) {
          b.el.remove();
          bubbles.splice(i, 1);
          continue;
        }
        const progress = age / CONFIG.BUBBLES.lifeMs;
        b.y -= b.riseSpeed;
        b.x = b.baseX + Math.sin(age * b.sineFreq + b.phase) * b.sineAmp;
        const opacity = progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85;
        b.el.style.opacity = String(Math.max(0, opacity * 0.92));
        b.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0)`;
        keepRunning = true;
      }

      for (let i = splashes.length - 1; i >= 0; i--) {
        const sp = splashes[i];
        const age = now - sp.bornAt;
        if (age >= CONFIG.BUBBLES.splashDurationMs) {
          sp.el.remove();
          splashes.splice(i, 1);
          continue;
        }
        const progress = age / CONFIG.BUBBLES.splashDurationMs;
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.08;
        sp.el.style.opacity = String(1 - progress);
        sp.el.style.transform = `translate3d(${sp.x.toFixed(1)}px, ${sp.y.toFixed(1)}px, 0) scale(${(1 - progress * 0.5).toFixed(2)})`;
        keepRunning = true;
      }

      if (keepRunning) {
        ensureLoop();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('blur', handlePointerLeave);
    document.addEventListener('mouseleave', handlePointerLeave);

    return () => {
      activeBridge.confetti = null;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('blur', handlePointerLeave);
      document.removeEventListener('mouseleave', handlePointerLeave);
      container.innerHTML = '';
    };
  }, [shouldMount, settings]);

  if (!shouldMount) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden"
      style={{ zIndex: CONFIG.Z_INDEX }}
    />
  );
}
