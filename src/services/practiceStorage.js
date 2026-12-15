const PRACTICE_STORAGE_KEY = 'ranglish_practice_progress';
const QUIZ_SESSION_KEY = 'ranglish_active_quiz_session_v1';
export const TOTAL_PRACTICE_LEVELS = 50;

const DEFAULT_PROGRESS = {
  levels: {},
  prep: {},
  streak: 0,
  lastActiveDate: null,
};

/**
 * Returns local calendar date string in YYYY-MM-DD format
 */
export const getLocalDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getYesterdayDateString = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateString(d);
};

export const getPracticeProgress = () => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { ...DEFAULT_PROGRESS };
  }
  try {
    const raw = localStorage.getItem(PRACTICE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw);
    return {
      levels: parsed?.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
      prep: parsed?.prep && typeof parsed.prep === 'object' ? parsed.prep : {},
      streak: typeof parsed?.streak === 'number' ? parsed.streak : 0,
      lastActiveDate: parsed?.lastActiveDate || null,
    };
  } catch (err) {
    console.error('Error reading practice progress:', err);
    return { ...DEFAULT_PROGRESS };
  }
};

const savePracticeProgress = (progress, source = 'local') => {
  try {
    localStorage.setItem(PRACTICE_STORAGE_KEY, JSON.stringify(progress));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('ranglish_practice_changed', {
          detail: { progress, source },
        })
      );
    }
  } catch (err) {
    console.error('Error saving practice progress:', err);
  }
};

export const replacePracticeProgress = (progress) => {
  const normalized = {
    levels: progress?.levels && typeof progress.levels === 'object' ? progress.levels : {},
    prep: progress?.prep && typeof progress.prep === 'object' ? progress.prep : {},
    streak: typeof progress?.streak === 'number' ? progress.streak : 0,
    lastActiveDate: progress?.lastActiveDate || null,
  };
  savePracticeProgress(normalized, 'cloud_sync');
  return normalized;
};

/**
 * Computes active streak; resets visually to 0 if user missed yesterday and hasn't practiced today
 */
export const getEffectiveStreak = (progress = getPracticeProgress()) => {
  if (!progress?.lastActiveDate || !progress?.streak) return 0;
  const today = getLocalDateString();
  const yesterday = getYesterdayDateString();
  if (progress.lastActiveDate === today || progress.lastActiveDate === yesterday) {
    return progress.streak;
  }
  return 0;
};

export const isLevelUnlocked = (levelId, progress = getPracticeProgress()) => {
  if (levelId <= 1) return true;
  const prev = progress?.levels?.[String(levelId - 1)];
  return Boolean(prev?.passed);
};

export const getClearedCount = (progress = getPracticeProgress()) => {
  const levels = progress?.levels || {};
  return Object.values(levels).filter((entry) => entry?.passed).length;
};

export const getNextUnlockedLevelId = (
  progress = getPracticeProgress(),
  totalLevels = TOTAL_PRACTICE_LEVELS
) => {
  for (let id = 1; id <= totalLevels; id++) {
    const entry = progress?.levels?.[String(id)];
    if (!entry?.passed && isLevelUnlocked(id, progress)) {
      return id;
    }
  }
  return 1;
};

const computeNextStreak = (current) => {
  const today = getLocalDateString();
  const yesterday = getYesterdayDateString();
  let nextStreak = current.streak || 0;

  if (current.lastActiveDate === today) {
    nextStreak = Math.max(1, nextStreak);
  } else if (current.lastActiveDate === yesterday) {
    nextStreak = nextStreak + 1;
  } else {
    nextStreak = 1;
  }

  return { streak: nextStreak, lastActiveDate: today };
};

/**
 * Updates daily learning streak safely from Vocab / Flashcard activity (single source of truth)
 */
export const touchLearningStreak = () => {
  const current = getPracticeProgress();
  const streakUpdate = computeNextStreak(current);
  if (
    current.lastActiveDate === streakUpdate.lastActiveDate &&
    current.streak === streakUpdate.streak
  ) {
    return current;
  }
  const updated = {
    ...current,
    ...streakUpdate,
  };
  savePracticeProgress(updated);
  return updated;
};

/**
 * Records a completed 5-question quiz attempt and updates daily streak
 */
export const recordLevelAttempt = (levelId, score, totalQuestions = 5) => {
  const current = getPracticeProgress();
  const key = String(levelId);
  const prev = current.levels[key] || {
    bestScore: 0,
    stars: 0,
    passed: false,
    attempts: 0,
    speakingRating: null,
  };

  const clampedScore = Math.max(0, Math.min(totalQuestions, Number(score) || 0));
  const passedNow = clampedScore >= 3;
  const streakUpdate = computeNextStreak(current);

  const updated = {
    ...current,
    ...streakUpdate,
    levels: {
      ...current.levels,
      [key]: {
        ...prev,
        bestScore: Math.max(prev.bestScore || 0, clampedScore),
        stars: Math.max(prev.stars || 0, clampedScore),
        passed: Boolean(prev.passed || passedNow),
        attempts: (prev.attempts || 0) + 1,
        lastScore: clampedScore,
        lastPlayedAt: new Date().toISOString(),
      },
    },
  };

  savePracticeProgress(updated);
  return updated;
};

export const getPrepCompletedCount = (progress = getPracticeProgress()) => {
  const prep = progress?.prep || {};
  return Object.entries(prep).filter(
    ([key, entry]) =>
      !key.startsWith('crit:') &&
      !key.startsWith('article:') &&
      Boolean(entry?.completed)
  ).length;
};

export const getCritiqueCompletedCount = (progress = getPracticeProgress()) => {
  const prep = progress?.prep || {};
  return Object.entries(prep).filter(
    ([key, entry]) =>
      key.startsWith('crit:') &&
      !key.startsWith('crit:custom:') &&
      key !== 'crit:custom-topic' &&
      Boolean(entry?.completed)
  ).length;
};

export const getArticleCompletedCount = (progress = getPracticeProgress()) => {
  const prep = progress?.prep || {};
  return Object.entries(prep).filter(
    ([key, entry]) => key.startsWith('article:') && Boolean(entry?.completed)
  ).length;
};

/**
 * Records an Agree/Disagree PREP statement speaking practice (lightweight metadata only) and updates daily streak
 */
export const recordPrepPractice = (statementId, { stance, speakingRating } = {}) => {
  const current = getPracticeProgress();
  const key = String(statementId);
  const prev = current.prep?.[key] || {};
  const isSkippedOnly = speakingRating === 'skipped';
  const streakUpdate = isSkippedOnly ? {} : computeNextStreak(current);

  const { draft: _removedDraft, ...cleanPrev } = prev;

  const updated = {
    ...current,
    ...streakUpdate,
    prep: {
      ...(current.prep || {}),
      [key]: {
        ...cleanPrev,
        stance: stance ?? cleanPrev.stance ?? 'agree',
        speakingRating: speakingRating ?? cleanPrev.speakingRating ?? null,
        completed: isSkippedOnly ? Boolean(cleanPrev.completed) : true,
        updatedAt: new Date().toISOString(),
      },
    },
  };

  savePracticeProgress(updated);
  return updated;
};

/**
 * Records a Critical Review (C-P-C-S) speaking practice under 'crit:' namespace so it syncs cleanly with Supabase
 */
export const recordCritiquePractice = (caseId, { tone, speakingRating } = {}) => {
  const current = getPracticeProgress();
  const rawKey = String(caseId);
  const key = rawKey.startsWith('crit:') ? rawKey : `crit:${rawKey}`;
  const prev = current.prep?.[key] || {};
  const isSkippedOnly = speakingRating === 'skipped';
  const streakUpdate = isSkippedOnly ? {} : computeNextStreak(current);

  const updated = {
    ...current,
    ...streakUpdate,
    prep: {
      ...(current.prep || {}),
      [key]: {
        ...prev,
        mode: 'cpcs',
        tone: tone ?? prev.tone ?? 'balanced',
        speakingRating: speakingRating ?? prev.speakingRating ?? null,
        completed: isSkippedOnly ? Boolean(prev.completed) : true,
        updatedAt: new Date().toISOString(),
      },
    },
  };

  savePracticeProgress(updated);
  return updated;
};

/**
 * Saves optional speaking self-assessment ('fluent' | 'okay' | 'short' | 'skipped')
 */
export const recordSpeakingRating = (levelId, rating) => {
  const current = getPracticeProgress();
  const key = String(levelId);
  const prev = current.levels[key] || {
    bestScore: 0,
    stars: 0,
    passed: false,
    attempts: 0,
  };
  const streakUpdate = rating && rating !== 'skipped' ? computeNextStreak(current) : {};

  const updated = {
    ...current,
    ...streakUpdate,
    levels: {
      ...current.levels,
      [key]: {
        ...prev,
        speakingRating: rating,
        speakingCompletedAt: new Date().toISOString(),
      },
    },
  };

  savePracticeProgress(updated);
  return updated;
};

/**
 * Records an Academic Article Quiz attempt under 'article:' namespace & updates daily streak.
 */
export const recordArticleQuizAttempt = (articleId, { title = '', score = 0, totalQuestions = 6 } = {}) => {
  if (!articleId) return getPracticeProgress();
  const current = getPracticeProgress();
  const rawKey = String(articleId);
  const key = rawKey.startsWith('article:') ? rawKey : `article:${rawKey}`;
  const prev = current.prep?.[key] || {};
  const clampedScore = Math.max(0, Math.min(totalQuestions, Number(score) || 0));
  const passedNow = clampedScore >= Math.ceil(totalQuestions * 0.5);
  const streakUpdate = computeNextStreak(current);

  const updated = {
    ...current,
    ...streakUpdate,
    prep: {
      ...(current.prep || {}),
      [key]: {
        ...prev,
        mode: 'article_quiz',
        title: title || prev.title || 'Artikel Akademik',
        bestScore: Math.max(Number(prev.bestScore || 0), clampedScore),
        lastScore: clampedScore,
        totalQuestions,
        attempts: (Number(prev.attempts || 0)) + 1,
        completed: Boolean(prev.completed || passedNow),
        updatedAt: new Date().toISOString(),
      },
    },
  };

  savePracticeProgress(updated);
  return updated;
};

/**
 * Active Quiz Session persistence across tab switches (sessionStorage, SSR-safe)
 */
export const getActiveQuizSession = () => {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(QUIZ_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.levelId !== 'number' || parsed.stageView !== 'quiz') {
      return null;
    }
    return {
      levelId: parsed.levelId,
      stageView: 'quiz',
      currentIndex: Math.max(0, Number(parsed.currentIndex) || 0),
      selectedKey: parsed.selectedKey ?? null,
      answers: Array.isArray(parsed.answers) ? parsed.answers : [],
      mobileShowCard: Boolean(parsed.mobileShowCard),
    };
  } catch {
    return null;
  }
};

export const saveActiveQuizSession = (session) => {
  if (typeof sessionStorage === 'undefined' || !session) return;
  try {
    const normalized = {
      levelId: Number(session.levelId),
      stageView: 'quiz',
      currentIndex: Math.max(0, Number(session.currentIndex) || 0),
      selectedKey: session.selectedKey ?? null,
      answers: Array.isArray(session.answers) ? session.answers : [],
      mobileShowCard: Boolean(session.mobileShowCard),
    };
    sessionStorage.setItem(QUIZ_SESSION_KEY, JSON.stringify(normalized));
  } catch {
    // ignore sessionStorage write errors
  }
};

export const clearActiveQuizSession = () => {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(QUIZ_SESSION_KEY);
  } catch {
    // ignore sessionStorage clear errors
  }
};
