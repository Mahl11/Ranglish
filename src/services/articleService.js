import {
  parseAcademicStructure,
  buildCompactArticlePayload,
  buildLocalFallbackAnalysis,
  buildLocalFallbackQuiz,
} from '../utils/articleParser.js';
import { getSettings, AUTO_MODEL_ID } from './storage.js';

const ARTICLE_LIBRARY_KEY = 'ranglish_article_library_v1';
const MAX_SAVED_ARTICLES = 12;

export function getSavedArticles() {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ARTICLE_LIBRARY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('[ArticleService] Failed reading saved articles:', err);
    return [];
  }
}

export function replaceArticleLibrary(items = [], source = 'local') {
  const safe = (Array.isArray(items) ? items : []).slice(0, MAX_SAVED_ARTICLES);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(ARTICLE_LIBRARY_KEY, JSON.stringify(safe));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('ranglish_articles_changed', {
            detail: { articles: safe, source },
          })
        );
      }
    } catch (err) {
      console.warn('[ArticleService] Failed saving article library:', err);
    }
  }
  return safe;
}

export function mergeArticleLists(localList = [], incomingList = []) {
  const byId = new Map();
  for (const item of [...(Array.isArray(incomingList) ? incomingList : []), ...(Array.isArray(localList) ? localList : [])]) {
    if (!item || !item.id) continue;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
      continue;
    }
    const prevTs = new Date(prev.updatedAt || prev.createdAt || 0).getTime();
    const nextTs = new Date(item.updatedAt || item.createdAt || 0).getTime();
    const newer = nextTs >= prevTs ? item : prev;
    const older = nextTs >= prevTs ? prev : item;
    byId.set(item.id, {
      ...older,
      ...newer,
      bestScore: Math.max(Number(prev.bestScore || 0), Number(item.bestScore || 0)),
      bestTotal: Math.max(Number(prev.bestTotal || 0), Number(item.bestTotal || 0)),
      quiz: newer.quiz?.questions?.length ? newer.quiz : older.quiz || null,
    });
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
    .slice(0, MAX_SAVED_ARTICLES);
}

export function saveArticleRecord(record) {
  if (!record || !record.id) return getSavedArticles();
  const now = new Date().toISOString();
  const nextRecord = {
    ...record,
    updatedAt: now,
    createdAt: record.createdAt || now,
  };
  const existing = getSavedArticles().filter((a) => a.id !== nextRecord.id);
  const nextList = [nextRecord, ...existing].slice(0, MAX_SAVED_ARTICLES);
  return replaceArticleLibrary(nextList, 'local');
}

export function deleteArticleRecord(articleId) {
  if (!articleId) return getSavedArticles();
  const nextList = getSavedArticles().filter((a) => a.id !== articleId);
  return replaceArticleLibrary(nextList, 'local');
}

export function createArticleId(title = '') {
  const slug = String(title || 'artikel')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 28);
  return `art_${slug || 'paper'}_${Date.now().toString(36)}`;
}

/**
 * Calls /api/article to analyze paper structure top-to-bottom (Overview -> Abstract -> Sections -> References).
 * Gracefully degrades to local structural parsing if server/LLM is unreachable.
 */
export async function analyzeArticleWithAI({ text, title = '', model = '' }) {
  const parsed = parseAcademicStructure(text, title);
  const { compactText, wasTrimmed } = buildCompactArticlePayload(parsed);
  const activeModel = model || getSettings()?.model || AUTO_MODEL_ID;

  try {
    const res = await fetch('/api/article', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'analyze',
        text: parsed.cleanText,
        title: parsed.title,
        model: activeModel,
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error || `HTTP ${res.status}`);
    }

    const data = await res.json();
    if (data?.analysis) {
      return {
        rawText: parsed.cleanText,
        analysis: data.analysis,
        meta: data._meta || { wasTrimmed },
      };
    }
  } catch (err) {
    console.warn('[ArticleService] AI analyze fallback to local parser:', err?.message || err);
  }

  return {
    rawText: compactText ? parsed.cleanText : text,
    analysis: buildLocalFallbackAnalysis(parsed, wasTrimmed),
    meta: { provider: 'local_parser', model: 'structural-fallback', wasTrimmed },
  };
}

/**
 * Calls /api/article to generate a 6-question academic quiz grounded in the uploaded paper.
 */
export async function generateArticleQuizWithAI({ text, title = '', analysis = null, variationSeed = 0, model = '' }) {
  const parsed = parseAcademicStructure(text, title);
  const activeModel = model || getSettings()?.model || AUTO_MODEL_ID;

  try {
    const res = await fetch('/api/article', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'quiz',
        text: parsed.cleanText,
        title: parsed.title,
        variationSeed,
        model: activeModel,
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error || `HTTP ${res.status}`);
    }

    const data = await res.json();
    if (data?.quiz?.questions?.length > 0) {
      return {
        quiz: data.quiz,
        meta: data._meta || {},
      };
    }
  } catch (err) {
    console.warn('[ArticleService] AI quiz fallback to local generator:', err?.message || err);
  }

  return {
    quiz: buildLocalFallbackQuiz(parsed, analysis),
    meta: { provider: 'local_parser', model: 'structural-fallback' },
  };
}
