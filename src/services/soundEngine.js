/**
 * Centralized Audio & SFX Engine for Ranglish
 * - 4 built-in upbeat, cheerful & groovy Web Audio API study tracks (0 KB external asset cost)
 * - Lookahead 16th-note step sequencer (drums, bassline, rhythmic chords, catchy A/B melodies)
 * - Optional support for custom local MP3 files in `public/audio/` (type: 'file')
 * - Selective tactile SFX (quiz correct/wrong, levelUp, shuffle, stance, mic, chat)
 * - Smart Auto-Ducking during TTS playback & Auto-Mute during Mic recording
 * - SSR-safe for Node unit tests
 */

export const AUDIO_STORAGE_KEY = 'ranglish_audio_settings';
export const AUDIO_SETTINGS_EVENT = 'ranglish_audio_changed';

export const DEFAULT_AUDIO_SETTINGS = {
  bgmEnabled: false,
  bgmTrackId: 'sunny-pop',
  bgmVolume: 0.4,
  sfxEnabled: true,
  sfxVolume: 0.55,
  autoDuckOnSpeech: true,
};

export const BGM_TRACKS = [
  {
    id: 'sunny-pop',
    label: 'Sunny Study Pop',
    subtitle: 'Ceria & ringan · marimba pop 114 BPM',
    icon: 'sun',
    type: 'synth',
  },
  {
    id: 'happy-groove',
    label: 'Upbeat Lo-fi Funk',
    subtitle: 'Asik & groovy · electric piano 108 BPM',
    icon: 'sparkles',
    type: 'synth',
  },
  {
    id: 'arcade-energy',
    label: 'Happy Arcade Beat',
    subtitle: 'Semangat & playful · synth pop 120 BPM',
    icon: 'zap',
    type: 'synth',
  },
  {
    id: 'bossa-vibe',
    label: 'Bossa Cafe Groove',
    subtitle: 'Enak & ceria · gitar bossa 112 BPM',
    icon: 'coffee',
    type: 'synth',
  },
];

let audioCtx = null;
let bgmMasterGain = null;
let bgmWarmFilter = null;
let bgmCompressor = null;
let sfxBus = null;
let sfxBusCtx = null;
let bgmTimerId = null;
let bgmNodes = [];
let bgmFileAudio = null;
let bgmFileSource = null;
let cachedPercNoiseBuffer = null;

let isBgmPlaying = false;
let isSpeechDucked = false;
let isMicPaused = false;
let activeTrackId = null;
let cachedSettings = null;

function clampVolume(val, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(1, num));
}

function normalizeSettings(raw = {}) {
  const validTrack = BGM_TRACKS.some((t) => t.id === raw.bgmTrackId)
    ? raw.bgmTrackId
    : DEFAULT_AUDIO_SETTINGS.bgmTrackId;

  return {
    bgmEnabled: Boolean(raw.bgmEnabled),
    bgmTrackId: validTrack,
    bgmVolume: clampVolume(raw.bgmVolume, DEFAULT_AUDIO_SETTINGS.bgmVolume),
    sfxEnabled: raw.sfxEnabled !== undefined ? Boolean(raw.sfxEnabled) : DEFAULT_AUDIO_SETTINGS.sfxEnabled,
    sfxVolume: clampVolume(raw.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
    autoDuckOnSpeech:
      raw.autoDuckOnSpeech !== undefined
        ? Boolean(raw.autoDuckOnSpeech)
        : DEFAULT_AUDIO_SETTINGS.autoDuckOnSpeech,
  };
}

export function getAudioSettings() {
  if (cachedSettings) return { ...cachedSettings };
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
  try {
    const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
    if (raw) {
      cachedSettings = normalizeSettings(JSON.parse(raw));
      return { ...cachedSettings };
    }
  } catch {
    // Ignore storage read errors
  }
  cachedSettings = { ...DEFAULT_AUDIO_SETTINGS };
  return { ...cachedSettings };
}

export function getAudioRuntimeState() {
  const settings = getAudioSettings();
  return {
    ...settings,
    isBgmPlaying,
    isDucked: isSpeechDucked,
    isMicPaused,
  };
}

function dispatchAudioChange() {
  if (typeof window === 'undefined') return;
  const settings = getAudioSettings();
  window.dispatchEvent(
    new CustomEvent(AUDIO_SETTINGS_EVENT, {
      detail: {
        settings,
        isBgmPlaying,
        isDucked: isSpeechDucked,
        isMicPaused,
      },
    })
  );
}

function getOrCreateAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function ensureBgmBus(ctx) {
  if (!bgmMasterGain) {
    bgmMasterGain = ctx.createGain();
    bgmMasterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    bgmWarmFilter = ctx.createBiquadFilter();
    bgmWarmFilter.type = 'lowpass';
    bgmWarmFilter.frequency.setValueAtTime(6800, ctx.currentTime);
    bgmWarmFilter.Q.setValueAtTime(0.45, ctx.currentTime);

    bgmCompressor = ctx.createDynamicsCompressor();
    bgmCompressor.threshold.setValueAtTime(-16, ctx.currentTime);
    bgmCompressor.knee.setValueAtTime(18, ctx.currentTime);
    bgmCompressor.ratio.setValueAtTime(3, ctx.currentTime);
    bgmCompressor.attack.setValueAtTime(0.008, ctx.currentTime);
    bgmCompressor.release.setValueAtTime(0.15, ctx.currentTime);

    bgmMasterGain.connect(bgmWarmFilter);
    bgmWarmFilter.connect(bgmCompressor);
    bgmCompressor.connect(ctx.destination);
  }
  return bgmMasterGain;
}

function computeTargetBgmGain(settings = getAudioSettings()) {
  if (!isBgmPlaying || isMicPaused) return 0;
  // Balanced max amplitude (~0.34 at 100%) so upbeat music feels lively yet comfortable under voice
  const baseGain = clampVolume(settings.bgmVolume, DEFAULT_AUDIO_SETTINGS.bgmVolume) * 0.34;
  if (isSpeechDucked && settings.autoDuckOnSpeech) {
    return baseGain * 0.16;
  }
  return baseGain;
}

function applyBgmGainRamp(rampSeconds = 0.25) {
  const settings = getAudioSettings();
  const target = computeTargetBgmGain(settings);

  if (bgmMasterGain && audioCtx) {
    const now = audioCtx.currentTime;
    try {
      bgmMasterGain.gain.cancelScheduledValues(now);
      bgmMasterGain.gain.setValueAtTime(bgmMasterGain.gain.value, now);
      bgmMasterGain.gain.linearRampToValueAtTime(Math.max(target, 0.0001), now + rampSeconds);
    } catch {
      bgmMasterGain.gain.value = target;
    }
  } else if (bgmFileAudio) {
    bgmFileAudio.volume = Math.max(0, Math.min(1, target * 2.8));
  }
}

function getPercNoiseBuffer(ctx) {
  if (cachedPercNoiseBuffer && cachedPercNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedPercNoiseBuffer;
  }
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.floor(sampleRate * 0.5);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedPercNoiseBuffer = buffer;
  return buffer;
}

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function teardownActiveBgmEngine() {
  if (bgmTimerId) {
    clearInterval(bgmTimerId);
    bgmTimerId = null;
  }
  for (const node of bgmNodes) {
    try {
      if (typeof node.stop === 'function') node.stop();
    } catch {}
    try {
      if (typeof node.disconnect === 'function') node.disconnect();
    } catch {}
  }
  bgmNodes = [];

  if (bgmFileAudio) {
    try {
      bgmFileAudio.pause();
      bgmFileAudio.currentTime = 0;
    } catch {}
    bgmFileAudio = null;
  }
  if (bgmFileSource) {
    try {
      bgmFileSource.disconnect();
    } catch {}
    bgmFileSource = null;
  }
}

/* ===========================
 * Upbeat Synth Instrument Voices
 * =========================== */

function playKick(ctx, bus, time, vol = 0.42) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(155, time);
  osc.frequency.exponentialRampToValueAtTime(44, time + 0.11);

  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(vol, time + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

  osc.connect(env);
  env.connect(bus);
  osc.start(time);
  osc.stop(time + 0.24);
}

function playSnareClap(ctx, bus, time, vol = 0.22, style = 'clap') {
  if (style === 'rim') {
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(780, time);
    osc.frequency.exponentialRampToValueAtTime(420, time + 0.032);
    oscGain.gain.setValueAtTime(vol * 0.85, time);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.042);
    osc.connect(oscGain);
    oscGain.connect(bus);
    osc.start(time);
    osc.stop(time + 0.05);

    const click = ctx.createBufferSource();
    click.buffer = getPercNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, time);
    bp.Q.setValueAtTime(2.2, time);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.45, time);
    nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);
    click.connect(bp);
    bp.connect(nGain);
    nGain.connect(bus);
    click.start(time);
    click.stop(time + 0.045);
    return;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = getPercNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(style === 'snare' ? 1850 : 2100, time);
  bp.Q.setValueAtTime(0.85, time);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, time);
  nGain.gain.linearRampToValueAtTime(vol, time + 0.005);
  nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.105);

  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(bus);
  noise.start(time);
  noise.stop(time + 0.12);

  const body = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(220, time);
  body.frequency.exponentialRampToValueAtTime(130, time + 0.055);
  bodyGain.gain.setValueAtTime(vol * 0.55, time);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);
  body.connect(bodyGain);
  bodyGain.connect(bus);
  body.start(time);
  body.stop(time + 0.075);
}

function playHiHat(ctx, bus, time, vol = 0.085, open = false) {
  const noise = ctx.createBufferSource();
  noise.buffer = getPercNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(7200, time);

  const env = ctx.createGain();
  const decay = open ? 0.115 : 0.034;
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(vol, time + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, time + decay);

  noise.connect(hp);
  hp.connect(env);
  env.connect(bus);
  noise.start(time);
  noise.stop(time + decay + 0.015);
}

function playShaker(ctx, bus, time, vol = 0.065) {
  const noise = ctx.createBufferSource();
  noise.buffer = getPercNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(5600, time);
  bp.Q.setValueAtTime(1.4, time);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(vol, time + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, time + 0.042);

  noise.connect(bp);
  bp.connect(env);
  env.connect(bus);
  noise.start(time);
  noise.stop(time + 0.055);
}

function playBass(ctx, bus, time, midi, dur = 0.24, vol = 0.3) {
  const freq = midiToFreq(midi);
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq, time);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.55, time);
  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.65, time);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(950, time);
  lp.frequency.exponentialRampToValueAtTime(240, time + dur);

  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(vol, time + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(oscGain);
  sub.connect(subGain);
  oscGain.connect(lp);
  subGain.connect(lp);
  lp.connect(env);
  env.connect(bus);

  osc.start(time);
  sub.start(time);
  osc.stop(time + dur + 0.03);
  sub.stop(time + dur + 0.03);
}

function playChordStab(ctx, bus, time, midis, dur = 0.28, vol = 0.14, style = 'pluck') {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.setValueAtTime(0.55, time);

  if (style === 'ep') {
    lp.frequency.setValueAtTime(3400, time);
    lp.frequency.exponentialRampToValueAtTime(1400, time + dur);
  } else if (style === 'synth') {
    lp.frequency.setValueAtTime(4800, time);
    lp.frequency.exponentialRampToValueAtTime(1600, time + dur);
  } else {
    // 'pluck' (bright ukulele / nylon guitar)
    lp.frequency.setValueAtTime(4200, time);
    lp.frequency.exponentialRampToValueAtTime(1200, time + dur);
  }

  lp.connect(bus);
  const strumStep = style === 'pluck' ? 0.012 : style === 'ep' ? 0.007 : 0.004;
  const perNoteVol = vol / Math.sqrt(Math.max(1, midis.length));

  midis.forEach((midi, idx) => {
    const start = time + idx * strumStep;
    const freq = midiToFreq(midi);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    if (style === 'ep') {
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      const overtone = ctx.createOscillator();
      const overGain = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, start);
      overGain.gain.setValueAtTime(0.16, start);
      overtone.connect(overGain);
      overGain.connect(env);
      overtone.start(start);
      overtone.stop(start + dur + 0.03);
    } else if (style === 'synth') {
      osc.type = 'triangle';
      osc.detune.setValueAtTime(idx % 2 === 0 ? -5 : 5, start);
    } else {
      osc.type = 'triangle';
    }

    osc.frequency.setValueAtTime(freq, start);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(perNoteVol, start + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(env);
    env.connect(lp);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  });
}

function playMelody(ctx, bus, time, midi, dur = 0.24, vol = 0.19, timbre = 'marimba') {
  const freq = midiToFreq(midi);

  if (timbre === 'marimba') {
    // Warm sine body + crisp woody mallet knock
    const body = ctx.createOscillator();
    const mallet = ctx.createOscillator();
    const env = ctx.createGain();
    const mEnv = ctx.createGain();

    body.type = 'sine';
    body.frequency.setValueAtTime(freq, time);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    mallet.type = 'triangle';
    mallet.frequency.setValueAtTime(freq * 4, time);
    mEnv.gain.setValueAtTime(vol * 0.28, time);
    mEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);

    body.connect(env);
    mallet.connect(mEnv);
    env.connect(bus);
    mEnv.connect(bus);
    body.start(time);
    mallet.start(time);
    body.stop(time + dur + 0.02);
    mallet.stop(time + 0.04);
    return;
  }

  if (timbre === 'bell-ep') {
    const body = ctx.createOscillator();
    const chime = ctx.createOscillator();
    const cGain = ctx.createGain();
    const env = ctx.createGain();

    body.type = 'sine';
    body.frequency.setValueAtTime(freq, time);
    chime.type = 'sine';
    chime.frequency.setValueAtTime(freq * 2, time);
    cGain.gain.setValueAtTime(0.24, time);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.007);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    body.connect(env);
    chime.connect(cGain);
    cGain.connect(env);
    env.connect(bus);
    body.start(time);
    chime.start(time);
    body.stop(time + dur + 0.03);
    chime.stop(time + dur + 0.03);
    return;
  }

  if (timbre === 'pluck-lead') {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(freq, time);

    const sqGain = ctx.createGain();
    sqGain.gain.setValueAtTime(0.14, time);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3600, time);
    lp.frequency.exponentialRampToValueAtTime(900, time + dur);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(lp);
    osc2.connect(sqGain);
    sqGain.connect(lp);
    lp.connect(env);
    env.connect(bus);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.03);
    osc2.stop(time + dur + 0.03);
    return;
  }

  // 'flute' (breezy sunny lead)
  const osc = ctx.createOscillator();
  const tri = ctx.createOscillator();
  const triGain = ctx.createGain();
  const env = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, time);
  tri.type = 'triangle';
  tri.frequency.setValueAtTime(freq, time);
  triGain.gain.setValueAtTime(0.18, time);

  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(vol * 0.9, time + 0.022);
  env.gain.setValueAtTime(vol * 0.8, time + dur * 0.65);
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(env);
  tri.connect(triGain);
  triGain.connect(env);
  env.connect(bus);
  osc.start(time);
  tri.start(time);
  osc.stop(time + dur + 0.03);
  tri.stop(time + dur + 0.03);
}

/* ===========================
 * 4 Upbeat 8-Bar Song Charts (16th-note resolution)
 * =========================== */

const TRACK_CHARTS = {
  'sunny-pop': {
    bpm: 114,
    swing: 0,
    chordStyle: 'pluck',
    melodyTimbre: 'marimba',
    snareStyle: 'clap',
    hatStyle: 'hat',
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 0],
    chordSteps: { 0: 0.34, 6: 0.2, 10: 0.26, 14: 0.2 },
    chords: [
      [60, 64, 67, 72], // C
      [59, 62, 67, 71], // G
      [57, 60, 64, 69], // Am
      [57, 60, 65, 69], // F
    ],
    bassBars: [
      { 0: 48, 6: 48, 8: 55, 12: 48, 14: 55 },
      { 0: 43, 6: 43, 8: 50, 12: 43, 14: 50 },
      { 0: 45, 6: 45, 8: 52, 12: 45, 14: 52 },
      { 0: 41, 6: 41, 8: 48, 12: 43, 14: 43 },
    ],
    melodyBars: [
      [72, 0, 76, 79, 0, 0, 76, 0, 72, 74, 76, 0, 79, 0, 76, 0],
      [74, 0, 79, 83, 0, 0, 79, 0, 74, 76, 74, 0, 71, 0, 74, 0],
      [72, 0, 76, 81, 0, 0, 79, 0, 76, 0, 72, 0, 74, 76, 0, 0],
      [77, 0, 76, 74, 0, 0, 72, 0, 74, 0, 76, 0, 79, 0, 0, 0],
      [84, 0, 79, 76, 0, 0, 72, 74, 76, 79, 76, 0, 72, 0, 0, 0],
      [79, 0, 74, 71, 0, 0, 74, 76, 79, 0, 76, 74, 71, 0, 0, 0],
      [76, 0, 81, 84, 0, 0, 83, 81, 79, 76, 74, 0, 72, 0, 0, 0],
      [77, 0, 76, 74, 0, 0, 76, 74, 72, 0, 74, 0, 76, 0, 79, 0],
    ],
  },

  'happy-groove': {
    bpm: 108,
    swing: 0.014,
    chordStyle: 'ep',
    melodyTimbre: 'bell-ep',
    snareStyle: 'snare',
    hatStyle: 'hat',
    kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 2, 0],
    chordSteps: { 0: 0.38, 6: 0.2, 10: 0.34, 14: 0.2 },
    chords: [
      [65, 69, 72, 76], // Fmaj7
      [65, 67, 71, 74], // G7/6
      [64, 67, 71, 74], // Em7
      [64, 67, 69, 72], // Am7
    ],
    bassBars: [
      { 0: 41, 3: 48, 6: 41, 10: 45, 14: 48 },
      { 0: 43, 3: 50, 6: 43, 10: 47, 14: 50 },
      { 0: 40, 3: 47, 6: 40, 10: 43, 14: 47 },
      { 0: 45, 3: 52, 6: 45, 10: 48, 12: 52, 14: 43 },
    ],
    melodyBars: [
      [76, 0, 79, 81, 0, 0, 79, 0, 76, 72, 74, 0, 76, 0, 0, 0],
      [74, 0, 79, 83, 0, 0, 81, 0, 79, 77, 74, 0, 71, 0, 0, 0],
      [79, 0, 76, 74, 0, 0, 72, 0, 71, 72, 74, 0, 76, 0, 0, 0],
      [72, 0, 76, 81, 0, 0, 79, 76, 72, 0, 0, 74, 76, 0, 0, 0],
      [81, 0, 84, 81, 0, 0, 79, 0, 76, 79, 76, 0, 72, 0, 0, 0],
      [79, 0, 83, 81, 0, 0, 79, 0, 74, 77, 76, 0, 74, 0, 0, 0],
      [76, 0, 79, 83, 0, 0, 81, 79, 76, 0, 74, 0, 72, 0, 0, 0],
      [72, 74, 76, 0, 79, 0, 81, 0, 79, 76, 74, 0, 72, 0, 0, 0],
    ],
  },

  'arcade-energy': {
    bpm: 120,
    swing: 0,
    chordStyle: 'synth',
    melodyTimbre: 'pluck-lead',
    snareStyle: 'clap',
    hatStyle: 'hat',
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 2, 0],
    chordSteps: { 0: 0.28, 4: 0.22, 8: 0.28, 12: 0.22 },
    arpSteps: { 2: 1, 6: 2, 10: 3, 14: 2 },
    chords: [
      [62, 66, 69, 74], // D
      [61, 64, 69, 73], // A
      [59, 62, 66, 71], // Bm
      [59, 62, 67, 71], // G
    ],
    bassBars: [
      { 0: 50, 2: 50, 6: 50, 8: 57, 10: 50, 14: 57 },
      { 0: 45, 2: 45, 6: 45, 8: 52, 10: 45, 14: 52 },
      { 0: 47, 2: 47, 6: 47, 8: 54, 10: 47, 14: 54 },
      { 0: 43, 2: 43, 6: 43, 8: 50, 10: 43, 12: 45, 14: 45 },
    ],
    melodyBars: [
      [74, 0, 78, 81, 0, 0, 78, 0, 74, 76, 78, 0, 81, 0, 0, 0],
      [73, 0, 76, 81, 0, 0, 76, 0, 73, 74, 76, 0, 78, 0, 0, 0],
      [71, 0, 74, 78, 0, 0, 81, 0, 78, 76, 74, 0, 71, 0, 0, 0],
      [79, 0, 78, 76, 0, 0, 74, 0, 76, 0, 78, 0, 81, 0, 0, 0],
      [86, 0, 81, 78, 0, 0, 74, 76, 78, 81, 78, 0, 74, 0, 0, 0],
      [85, 0, 81, 76, 0, 0, 73, 76, 81, 0, 78, 76, 73, 0, 0, 0],
      [83, 0, 81, 78, 0, 0, 74, 78, 81, 78, 76, 0, 74, 0, 0, 0],
      [79, 0, 78, 76, 74, 0, 76, 0, 78, 0, 81, 0, 76, 0, 0, 0],
    ],
  },

  'bossa-vibe': {
    bpm: 112,
    swing: 0,
    chordStyle: 'pluck',
    melodyTimbre: 'flute',
    snareStyle: 'rim',
    hatStyle: 'shaker',
    kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],
    snare: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0],
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    chordSteps: { 0: 0.34, 3: 0.24, 6: 0.32, 10: 0.28, 14: 0.22 },
    chords: [
      [65, 69, 72, 76], // Fmaj7
      [67, 70, 74, 77], // Gm7
      [64, 67, 70, 74], // C9
      [65, 69, 72, 76], // Fmaj7
    ],
    bassBars: [
      { 0: 41, 3: 41, 8: 48, 11: 48 },
      { 0: 43, 3: 43, 8: 50, 11: 50 },
      { 0: 48, 3: 48, 8: 43, 11: 43 },
      { 0: 41, 3: 41, 8: 48, 11: 45 },
    ],
    melodyBars: [
      [76, 0, 77, 81, 0, 0, 79, 0, 76, 0, 72, 0, 74, 0, 0, 0],
      [74, 0, 77, 82, 0, 0, 81, 0, 79, 0, 77, 0, 74, 0, 0, 0],
      [79, 0, 76, 74, 0, 0, 72, 0, 74, 76, 79, 0, 81, 0, 0, 0],
      [77, 0, 76, 74, 0, 0, 72, 0, 69, 0, 72, 0, 77, 0, 0, 0],
      [81, 0, 79, 77, 0, 0, 76, 0, 77, 0, 81, 0, 84, 0, 0, 0],
      [82, 0, 81, 79, 0, 0, 77, 0, 74, 0, 77, 0, 79, 0, 0, 0],
      [79, 0, 82, 81, 0, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0],
      [74, 0, 76, 77, 0, 0, 81, 0, 79, 0, 77, 0, 76, 0, 0, 0],
    ],
  },
};

function scheduleChartStep(ctx, bus, chart, stepIndex, time, sixteenthSec) {
  const stepInBar = stepIndex % 16;
  const barIndex = Math.floor(stepIndex / 16) % 8;
  const chordBar = barIndex % 4;
  const chordMidis = chart.chords[chordBar];

  if (chart.kick[stepInBar]) {
    playKick(ctx, bus, time, 0.42);
  }
  if (chart.snare[stepInBar]) {
    const isGhost = chart.snareStyle === 'snare' && stepInBar === 15;
    playSnareClap(ctx, bus, time, isGhost ? 0.09 : 0.21, chart.snareStyle);
  }
  const hatVal = chart.hat[stepInBar];
  if (hatVal) {
    if (chart.hatStyle === 'shaker') {
      playShaker(ctx, bus, time, stepInBar % 4 === 0 ? 0.075 : 0.05);
    } else {
      playHiHat(ctx, bus, time, hatVal === 2 ? 0.1 : 0.068, hatVal === 2);
    }
  }

  const bassMidi = chart.bassBars[chordBar]?.[stepInBar];
  if (bassMidi) {
    playBass(ctx, bus, time, bassMidi, sixteenthSec * 2.1, 0.32);
  }

  const chordDur = chart.chordSteps[stepInBar];
  if (chordDur) {
    playChordStab(ctx, bus, time, chordMidis, chordDur, 0.16, chart.chordStyle);
  }

  if (chart.arpSteps && chart.arpSteps[stepInBar] !== undefined) {
    const noteMidi = chordMidis[chart.arpSteps[stepInBar] % chordMidis.length] + 12;
    playMelody(ctx, bus, time, noteMidi, sixteenthSec * 1.4, 0.085, 'pluck-lead');
  }

  const melMidi = chart.melodyBars[barIndex]?.[stepInBar];
  if (melMidi) {
    // Hold note length nicely until next rest or 2.2 steps
    const melRow = chart.melodyBars[barIndex];
    let holdSteps = 1;
    for (let look = stepInBar + 1; look < 16 && melRow[look] === 0 && holdSteps < 4; look++) {
      holdSteps += 1;
    }
    const melDur = Math.max(sixteenthSec * 1.5, sixteenthSec * holdSteps * 0.92);
    playMelody(ctx, bus, time, melMidi, melDur, 0.21, chart.melodyTimbre);
  }
}

function startSynthTrack(ctx, bus, trackId) {
  const chart = TRACK_CHARTS[trackId] || TRACK_CHARTS[DEFAULT_AUDIO_SETTINGS.bgmTrackId];
  const sixteenthSec = 60 / chart.bpm / 4;
  let stepIndex = 0;
  let nextNoteTime = ctx.currentTime + 0.04;

  const scheduleAhead = () => {
    if (!isBgmPlaying || activeTrackId !== trackId) return;

    // Resync smoothly if browser tab was backgrounded
    if (nextNoteTime < ctx.currentTime - 0.35) {
      nextNoteTime = ctx.currentTime + 0.03;
    }

    const horizon = ctx.currentTime + 0.12;
    while (nextNoteTime < horizon) {
      const swingOffset = stepIndex % 2 === 1 ? chart.swing || 0 : 0;
      scheduleChartStep(ctx, bus, chart, stepIndex, nextNoteTime + swingOffset, sixteenthSec);
      nextNoteTime += sixteenthSec;
      stepIndex = (stepIndex + 1) % 128;
    }
  };

  scheduleAhead();
  bgmTimerId = setInterval(scheduleAhead, 25);
}

export function startBgm(trackId = null) {
  if (typeof window === 'undefined') return false;
  const settings = getAudioSettings();
  const nextTrackId =
    trackId && BGM_TRACKS.some((t) => t.id === trackId) ? trackId : settings.bgmTrackId;
  const track = BGM_TRACKS.find((t) => t.id === nextTrackId) || BGM_TRACKS[0];

  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;

  teardownActiveBgmEngine();
  const bus = ensureBgmBus(ctx);

  isBgmPlaying = true;
  activeTrackId = track.id;

  if (cachedSettings) {
    cachedSettings = { ...cachedSettings, bgmEnabled: true, bgmTrackId: track.id };
  } else {
    cachedSettings = { ...settings, bgmEnabled: true, bgmTrackId: track.id };
  }
  try {
    localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(cachedSettings));
  } catch {}

  if (track.type === 'file' && track.src) {
    try {
      bgmFileAudio = new Audio(track.src);
      bgmFileAudio.loop = true;
      bgmFileAudio.crossOrigin = 'anonymous';
      bgmFileSource = ctx.createMediaElementSource(bgmFileAudio);
      bgmFileSource.connect(bus);
      bgmFileAudio.play().catch(() => {});
    } catch {
      startSynthTrack(ctx, bus, DEFAULT_AUDIO_SETTINGS.bgmTrackId);
    }
  } else {
    startSynthTrack(ctx, bus, track.id);
  }

  applyBgmGainRamp(0.3);
  dispatchAudioChange();
  return true;
}

export function stopBgm() {
  isBgmPlaying = false;
  activeTrackId = null;
  teardownActiveBgmEngine();

  if (bgmMasterGain && audioCtx) {
    try {
      bgmMasterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.05);
    } catch {}
  }

  const settings = getAudioSettings();
  cachedSettings = { ...settings, bgmEnabled: false };
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(cachedSettings));
    } catch {}
  }
  dispatchAudioChange();
  return true;
}

export function toggleBgm() {
  if (isBgmPlaying) {
    stopBgm();
    return false;
  }
  startBgm();
  return true;
}

export function cycleBgmTrack() {
  const settings = getAudioSettings();
  const currentIdx = BGM_TRACKS.findIndex((t) => t.id === settings.bgmTrackId);
  const nextTrack = BGM_TRACKS[(currentIdx + 1) % BGM_TRACKS.length];
  return saveAudioSettings({ bgmTrackId: nextTrack.id, bgmEnabled: true });
}

export function saveAudioSettings(patch = {}) {
  const current = getAudioSettings();
  const next = normalizeSettings({ ...current, ...patch });
  cachedSettings = next;

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }

  if (typeof window !== 'undefined') {
    const toggledOn = 'bgmEnabled' in patch && next.bgmEnabled;
    const switchedTrack = 'bgmTrackId' in patch && next.bgmEnabled && activeTrackId !== next.bgmTrackId;
    if (next.bgmEnabled && (toggledOn || switchedTrack) && (!isBgmPlaying || activeTrackId !== next.bgmTrackId)) {
      startBgm(next.bgmTrackId);
      return getAudioSettings();
    }
    if (!next.bgmEnabled && isBgmPlaying) {
      stopBgm();
      return getAudioSettings();
    }
    if (isBgmPlaying) {
      applyBgmGainRamp(0.15);
    }
  }

  dispatchAudioChange();
  return { ...next };
}

export function setSpeechDucking(active) {
  const nextVal = Boolean(active);
  if (isSpeechDucked === nextVal) return;
  isSpeechDucked = nextVal;
  if (isBgmPlaying) {
    applyBgmGainRamp(nextVal ? 0.25 : 0.45);
  }
  dispatchAudioChange();
}

export function setMicRecordingPause(active) {
  const nextVal = Boolean(active);
  if (isMicPaused === nextVal) return;
  isMicPaused = nextVal;
  if (isBgmPlaying) {
    applyBgmGainRamp(nextVal ? 0.12 : 0.4);
  }
  dispatchAudioChange();
}

function createShimmerImpulseBuffer(ctx, durationSec = 0.55) {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const channel = buffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      const decay = Math.pow(1 - t, 2.8);
      // Slight fade-in on early reflections so reverb feels ethereal without a sharp slap
      const preFade = Math.min(1, i / (sampleRate * 0.012));
      channel[i] = (Math.random() * 2 - 1) * decay * preFade * 0.65;
    }
  }
  return buffer;
}

function ensureSfxBus(ctx) {
  if (sfxBus && sfxBusCtx === ctx) {
    return sfxBus;
  }

  sfxBusCtx = ctx;
  const input = ctx.createGain();
  input.gain.setValueAtTime(1, ctx.currentTime);

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.setValueAtTime(-12, ctx.currentTime);
  limiter.knee.setValueAtTime(14, ctx.currentTime);
  limiter.ratio.setValueAtTime(4, ctx.currentTime);
  limiter.attack.setValueAtTime(0.004, ctx.currentTime);
  limiter.release.setValueAtTime(0.12, ctx.currentTime);
  limiter.connect(ctx.destination);

  // Instant crisp dry path
  const dryGain = ctx.createGain();
  dryGain.gain.setValueAtTime(0.95, ctx.currentTime);
  input.connect(dryGain);
  dryGain.connect(limiter);

  // Ethereal Hall / Shimmer Reverb wet path
  try {
    const convolver = ctx.createConvolver();
    convolver.buffer = createShimmerImpulseBuffer(ctx, 0.55);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(550, ctx.currentTime);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(6400, ctx.currentTime);

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.34, ctx.currentTime);

    input.connect(convolver);
    convolver.connect(hp);
    hp.connect(lp);
    lp.connect(wetGain);
    wetGain.connect(limiter);
  } catch {
    // Gracefully fall back to dry path if ConvolverNode is unavailable
  }

  sfxBus = input;
  return sfxBus;
}

function scheduleCrystalBell(ctx, bus, freq, offset = 0, duration = 0.22, volume = 0.06) {
  const start = ctx.currentTime + offset;
  const masterEnv = ctx.createGain();
  masterEnv.gain.setValueAtTime(0.0001, start);
  masterEnv.gain.linearRampToValueAtTime(Math.max(volume, 0.0002), start + 0.005);
  masterEnv.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  masterEnv.connect(bus);

  // Fundamental sine
  const fund = ctx.createOscillator();
  fund.type = 'sine';
  fund.frequency.setValueAtTime(freq, start);
  fund.connect(masterEnv);
  fund.start(start);
  fund.stop(start + duration + 0.03);

  // Shimmering 2nd harmonic
  const harm2 = ctx.createOscillator();
  const harm2Gain = ctx.createGain();
  const h2Dur = Math.max(0.03, duration * 0.65);
  harm2.type = 'sine';
  harm2.frequency.setValueAtTime(freq * 2.0, start);
  harm2Gain.gain.setValueAtTime(Math.max(volume * 0.32, 0.0002), start);
  harm2Gain.gain.exponentialRampToValueAtTime(0.0001, start + h2Dur);
  harm2.connect(harm2Gain);
  harm2Gain.connect(bus);
  harm2.start(start);
  harm2.stop(start + h2Dur + 0.03);

  // Crystalline 3rd shimmer overtone
  const harm3 = ctx.createOscillator();
  const harm3Gain = ctx.createGain();
  const h3Dur = Math.max(0.025, duration * 0.4);
  harm3.type = 'sine';
  harm3.frequency.setValueAtTime(freq * 3.004, start);
  harm3Gain.gain.setValueAtTime(Math.max(volume * 0.14, 0.0002), start);
  harm3Gain.gain.exponentialRampToValueAtTime(0.0001, start + h3Dur);
  harm3.connect(harm3Gain);
  harm3Gain.connect(bus);
  harm3.start(start);
  harm3.stop(start + h3Dur + 0.03);

  // Delicate bell chime attack ping
  const chime = ctx.createOscillator();
  const chimeGain = ctx.createGain();
  chime.type = 'sine';
  chime.frequency.setValueAtTime(freq * 4.01, start);
  chimeGain.gain.setValueAtTime(Math.max(volume * 0.08, 0.0002), start);
  chimeGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);
  chime.connect(chimeGain);
  chimeGain.connect(bus);
  chime.start(start);
  chime.stop(start + 0.06);
}

function scheduleHarpPluck(ctx, bus, freq, offset = 0, duration = 0.28, volume = 0.055) {
  const start = ctx.currentTime + offset;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(4800, start);
  lp.frequency.exponentialRampToValueAtTime(1100, start + duration);
  lp.Q.setValueAtTime(0.65, start);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(Math.max(volume, 0.0002), start + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  lp.connect(env);
  env.connect(bus);

  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, start);
  osc.connect(lp);
  osc.start(start);
  osc.stop(start + duration + 0.03);

  const over = ctx.createOscillator();
  const overGain = ctx.createGain();
  over.type = 'sine';
  over.frequency.setValueAtTime(freq * 2, start);
  overGain.gain.setValueAtTime(0.22, start);
  over.connect(overGain);
  overGain.connect(lp);
  over.start(start);
  over.stop(start + duration + 0.03);
}

function scheduleMagicWhoosh(
  ctx,
  bus,
  offset = 0,
  duration = 0.2,
  startFreq = 700,
  endFreq = 2400,
  volume = 0.04
) {
  const start = ctx.currentTime + offset;
  const noise = ctx.createBufferSource();
  noise.buffer = getPercNoiseBuffer(ctx);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.setValueAtTime(3.2, start);
  bp.frequency.setValueAtTime(Math.max(80, startFreq), start);
  bp.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), start + duration);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(Math.max(volume, 0.0002), start + duration * 0.4);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  noise.connect(bp);
  bp.connect(env);
  env.connect(bus);
  noise.start(start);
  noise.stop(start + duration + 0.03);
}

function scheduleShimmerPad(ctx, bus, freqs, offset = 0, duration = 0.95, volume = 0.05) {
  const start = ctx.currentTime + offset;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2800, start);
  lp.Q.setValueAtTime(0.5, start);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(Math.max(volume, 0.0002), start + 0.08);
  env.gain.setValueAtTime(Math.max(volume * 0.78, 0.0002), start + duration * 0.48);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  lp.connect(env);
  env.connect(bus);

  const perVoice = 1 / Math.sqrt(Math.max(1, freqs.length));
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const vGain = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(f, start);
    osc.detune.setValueAtTime(idx % 2 === 0 ? -6 : 6, start);
    vGain.gain.setValueAtTime(perVoice * (idx % 2 === 0 ? 0.8 : 0.45), start);

    osc.connect(vGain);
    vGain.connect(lp);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  });
}

/**
 * Play selective magical / isekai RPG sound effects via Web Audio API.
 */
export function playSfx(type = 'click') {
  const settings = getAudioSettings();
  if (!settings.sfxEnabled || settings.sfxVolume <= 0) return false;
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;

  const bus = ensureSfxBus(ctx);
  const scale = clampVolume(settings.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume);

  try {
    switch (type) {
      case 'click':
        // Crystal Rune Tap (D6 + sparkle A6)
        scheduleCrystalBell(ctx, bus, 1174.66, 0, 0.13, 0.045 * scale);
        scheduleCrystalBell(ctx, bus, 1760.0, 0.018, 0.08, 0.02 * scale);
        break;

      case 'stance':
        // Rune Seal Lock (upward whoosh + fifth harp pluck + crystal lock)
        scheduleMagicWhoosh(ctx, bus, 0, 0.13, 900, 2600, 0.03 * scale);
        scheduleHarpPluck(ctx, bus, 659.25, 0.01, 0.22, 0.045 * scale);
        scheduleHarpPluck(ctx, bus, 987.77, 0.055, 0.25, 0.048 * scale);
        scheduleCrystalBell(ctx, bus, 1318.51, 0.095, 0.2, 0.045 * scale);
        break;

      case 'shuffle': {
        // Grimoire / Tarot Harp Glissando (C Lydian 6 notes + sparkle)
        scheduleMagicWhoosh(ctx, bus, 0, 0.22, 700, 2400, 0.035 * scale);
        const lydianNotes = [523.25, 587.33, 659.25, 739.99, 783.99, 987.77];
        lydianNotes.forEach((f, idx) => {
          scheduleHarpPluck(ctx, bus, f, idx * 0.036, 0.24, (0.042 + idx * 0.003) * scale);
        });
        scheduleCrystalBell(ctx, bus, 1174.66, 0.215, 0.26, 0.045 * scale);
        break;
      }

      case 'correct': {
        // Mana Crystal Quest Clear (D Major / Lydian rising sparkle)
        scheduleMagicWhoosh(ctx, bus, 0.02, 0.22, 1400, 3800, 0.026 * scale);
        const questNotes = [587.33, 739.99, 880.0, 1108.73, 1174.66];
        questNotes.forEach((f, idx) => {
          const isFinal = idx === questNotes.length - 1;
          scheduleCrystalBell(
            ctx,
            bus,
            f,
            idx * 0.055,
            isFinal ? 0.36 : 0.18,
            (isFinal ? 0.068 : 0.052) * scale
          );
        });
        break;
      }

      case 'wrong':
        // Arcane Spell Fizz (soft dimmed descending crystals + downward aether puff)
        scheduleMagicWhoosh(ctx, bus, 0, 0.18, 1400, 360, 0.038 * scale);
        scheduleHarpPluck(ctx, bus, 311.13, 0, 0.17, 0.05 * scale);
        scheduleHarpPluck(ctx, bus, 233.08, 0.075, 0.24, 0.052 * scale);
        break;

      case 'levelUp': {
        // Isekai Guild Rank-Up Fanfare
        const introSweep = [587.33, 739.99, 880.0, 1108.73];
        introSweep.forEach((f, idx) => {
          scheduleHarpPluck(ctx, bus, f, idx * 0.045, 0.28, 0.046 * scale);
        });
        scheduleMagicWhoosh(ctx, bus, 0.06, 0.36, 800, 3600, 0.036 * scale);
        scheduleShimmerPad(ctx, bus, [293.66, 440.0, 554.37, 659.25, 739.99], 0.14, 0.95, 0.058 * scale);
        const fanfareNotes = [
          { f: 1174.66, at: 0.18, dur: 0.26, vol: 0.06 },
          { f: 1318.51, at: 0.26, dur: 0.24, vol: 0.058 },
          { f: 1479.98, at: 0.34, dur: 0.28, vol: 0.064 },
          { f: 1760.0, at: 0.44, dur: 0.56, vol: 0.075 },
        ];
        fanfareNotes.forEach((n) => {
          scheduleCrystalBell(ctx, bus, n.f, n.at, n.dur, n.vol * scale);
        });
        break;
      }

      case 'micStart':
        // Summoning Portal Open
        scheduleMagicWhoosh(ctx, bus, 0, 0.22, 550, 2400, 0.04 * scale);
        scheduleCrystalBell(ctx, bus, 659.25, 0.02, 0.2, 0.045 * scale);
        scheduleCrystalBell(ctx, bus, 987.77, 0.075, 0.22, 0.05 * scale);
        scheduleCrystalBell(ctx, bus, 1318.51, 0.13, 0.3, 0.058 * scale);
        break;

      case 'micStop':
        // Portal Seal Close
        scheduleMagicWhoosh(ctx, bus, 0.02, 0.18, 2200, 650, 0.036 * scale);
        scheduleCrystalBell(ctx, bus, 1318.51, 0, 0.16, 0.048 * scale);
        scheduleCrystalBell(ctx, bus, 987.77, 0.055, 0.18, 0.044 * scale);
        scheduleCrystalBell(ctx, bus, 830.61, 0.11, 0.24, 0.042 * scale);
        break;

      case 'send':
        // Spell / Messenger Launch
        scheduleMagicWhoosh(ctx, bus, 0, 0.14, 1100, 3400, 0.032 * scale);
        scheduleCrystalBell(ctx, bus, 783.99, 0.01, 0.14, 0.044 * scale);
        scheduleCrystalBell(ctx, bus, 1174.66, 0.055, 0.2, 0.052 * scale);
        break;

      case 'receive':
        // Fairy Messenger Chime
        scheduleCrystalBell(ctx, bus, 987.77, 0, 0.16, 0.048 * scale);
        scheduleCrystalBell(ctx, bus, 1108.73, 0.045, 0.14, 0.044 * scale);
        scheduleCrystalBell(ctx, bus, 1479.98, 0.095, 0.32, 0.056 * scale);
        break;

      case 'read':
        // Stardust Droplet
        scheduleCrystalBell(ctx, bus, 1760.0, 0, 0.07, 0.024 * scale);
        break;

      default:
        // Crystal Rune Tap fallback
        scheduleCrystalBell(ctx, bus, 1174.66, 0, 0.13, 0.045 * scale);
        scheduleCrystalBell(ctx, bus, 1760.0, 0.018, 0.08, 0.02 * scale);
        break;
    }
    return true;
  } catch {
    return false;
  }
}
