// Serverless API endpoint for Ranglish Academic Article Lab ("Bedah Artikel & Kuis Kontekstual")
// Uses shared Smart LLM Failover across Gemini -> Groq -> OpenRouter with deterministic fallback.
import {
  GEMINI_MODELS,
  GROQ_MODELS,
  OPENROUTER_FREE_MODELS,
  prioritizeHealthyModels,
  markModelUnhealthy,
  clearModelCooldown,
} from './_lib/llmHealth.js';
import {
  parseAcademicStructure,
  buildCompactArticlePayload,
  buildLocalFallbackAnalysis,
  buildLocalFallbackQuiz,
} from '../src/utils/articleParser.js';

const requestLog = new Map();

function checkRateLimit(ip) {
  const isLocal = ip === '127.0.0.1' || ip === '::1' || ip === 'localhost' || ip === 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxAllowed = isLocal ? 60 : 20;

  const timestamps = requestLog.get(ip) || [];
  const valid = timestamps.filter((t) => now - t < windowMs);
  if (valid.length >= maxAllowed) {
    requestLog.set(ip, valid);
    return false;
  }
  valid.push(now);
  requestLog.set(ip, valid);
  return true;
}

function extractJsonObject(rawText) {
  if (typeof rawText !== 'string') return null;
  const cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```(?:json)?\s*([\s\S]*?)```/gi, '$1')
    .replace(/```/g, '')
    .trim();
  if (!cleaned) return null;

  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function runStructuredJsonLlm(systemPrompt, userPrompt, preferredModel = '') {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();

  const tryOpenRouter = async () => {
    if (!openrouterKey) return null;
    const models = prioritizeHealthyModels(
      OPENROUTER_FREE_MODELS,
      preferredModel,
      (m) => m.includes('/') && (m.endsWith(':free') || m === 'openrouter/free')
    );
    for (const model of models) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 9500);
      try {
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${openrouterKey}`,
            'HTTP-Referer': 'https://ranglish.vercel.app',
            'X-Title': 'Ranglish Article Lab',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            temperature: 0.35,
            max_tokens: 2400,
          }),
        });
        clearTimeout(timeoutId);
        if (res.ok) {
          const json = await res.json();
          const parsed = extractJsonObject(json.choices?.[0]?.message?.content);
          if (parsed && typeof parsed === 'object') {
            clearModelCooldown(model);
            return { provider: 'openrouter', model, data: parsed };
          }
        } else {
          if (res.status === 401 || res.status === 402 || res.status === 403) break;
          markModelUnhealthy(model, res.status);
        }
      } catch (err) {
        clearTimeout(timeoutId);
        markModelUnhealthy(model, err?.name === 'AbortError' ? 504 : 503);
      }
    }
    return null;
  };

  const prefersOpenRouter =
    Boolean(preferredModel) &&
    preferredModel.includes('/') &&
    (preferredModel.endsWith(':free') || preferredModel === 'openrouter/free');

  if (prefersOpenRouter) {
    const orRes = await tryOpenRouter();
    if (orRes) return orRes;
  }

  if (geminiKey) {
    const models = prioritizeHealthyModels(
      GEMINI_MODELS,
      preferredModel,
      (m) => m.startsWith('gemini-') && !m.includes('/')
    );
    for (const model of models) {
      const controller = new AbortController();
      const timeoutMs = model === 'gemini-3.1-flash-lite-preview' ? 11000 : 8500;
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            signal: controller.signal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.35,
                maxOutputTokens: 2400,
              },
            }),
          }
        );
        clearTimeout(timeoutId);
        if (res.ok) {
          const json = await res.json();
          const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
          const parsed = extractJsonObject(raw);
          if (parsed && typeof parsed === 'object') {
            clearModelCooldown(model);
            return { provider: 'gemini', model, data: parsed };
          }
        } else {
          if (res.status === 401 || res.status === 403) break;
          markModelUnhealthy(model, res.status);
        }
      } catch (err) {
        clearTimeout(timeoutId);
        markModelUnhealthy(model, err?.name === 'AbortError' ? 504 : 503);
      }
    }
  }

  if (groqKey) {
    const models = prioritizeHealthyModels(
      GROQ_MODELS,
      preferredModel,
      (m) => m.startsWith('llama-')
    );
    for (const model of models) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8500);
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${groqKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            temperature: 0.35,
            max_tokens: 2400,
            response_format: { type: 'json_object' },
          }),
        });
        clearTimeout(timeoutId);
        if (res.ok) {
          const json = await res.json();
          const parsed = extractJsonObject(json.choices?.[0]?.message?.content);
          if (parsed && typeof parsed === 'object') {
            clearModelCooldown(model);
            return { provider: 'groq', model, data: parsed };
          }
        } else {
          if (res.status === 401 || res.status === 403) break;
          markModelUnhealthy(model, res.status);
        }
      } catch (err) {
        clearTimeout(timeoutId);
        markModelUnhealthy(model, err?.name === 'AbortError' ? 504 : 503);
      }
    }
  }

  if (!prefersOpenRouter) {
    const orRes = await tryOpenRouter();
    if (orRes) return orRes;
  }

  return null;
}

function buildAnalyzePrompts(parsed, compactText) {
  const sectionRoster = (parsed.sections || []).map((s) => ({
    id: s.id,
    heading: s.heading,
    detectedCitations: (s.citationLinks || []).map((c) => c.marker),
  }));
  const refRoster = (parsed.references || []).map((r) => ({
    index: r.index,
    citationTag: r.citationTag,
    authorsYear: r.authorsYear,
    raw: r.raw.slice(0, 240),
  }));

  const systemPrompt = `You are Ranglish Academic Reading Coach.
Your ONLY task is helping an Indonesian student dissect and deeply understand ONE uploaded English academic article from top to bottom (Title -> Abstract -> Sections -> References).
Output ONLY valid JSON matching the requested schema. Do NOT add markdown fences or extra text.
Write explanations in clear, helpful Bahasa Indonesia, while preserving quoted English main ideas & academic keywords accurately from the text. Never invent facts or citations not grounded in the article.`;

  const userPrompt = `Analyze this English article from top to bottom and return JSON with this EXACT structure:
{
  "overview": {
    "topicBadge": "2-4 words field in Indonesian e.g. Psikologi Pendidikan",
    "whatIsItAbout": "2-3 clear sentences in Indonesian explaining what this paper is about and why it matters",
    "mainThesis": "1 clear English sentence stating the core thesis/claim"
  },
  "abstractBreakdown": {
    "problemGap": "1-2 sentences in Indonesian: problem or research gap from Abstract/opening",
    "methodUsed": "1-2 sentences in Indonesian: method/approach used",
    "keyFinding": "1-2 sentences in Indonesian: core findings/conclusion"
  },
  "sections": [
    {
      "id": "MUST match provided section id (e.g. sec_1)",
      "roleLabel": "Indonesian academic role label e.g. Pendahuluan / Metode / Hasil / Diskusi / Kesimpulan",
      "mainIdeaId": "1-2 sentences in Indonesian explaining the main idea of THIS section",
      "mainIdeaEn": "1 English topic-sentence summary of this section",
      "supportingDetails": ["2-3 concise bullet points in Indonesian listing concrete evidence/data/examples from this section"],
      "citationsUsed": [
        {
          "marker": "exact citation marker appearing in section e.g. [2] or (Hyland, 2022)",
          "role": "Indonesian explanation: what claim/method does this reference support in this section?"
        }
      ],
      "keyVocab": [
        {
          "word": "important English academic word/phrase from this section",
          "meaningId": "natural Indonesian meaning specifically in this paper's context"
        }
      ]
    }
  ],
  "referencePurposes": [
    {
      "index": 0,
      "purposeSummary": "1 concise Indonesian sentence explaining why this reference was cited in the paper"
    }
  ]
}

SECTION ROSTER (keep every id in exact order):
${JSON.stringify(sectionRoster)}

DETECTED REFERENCES ROSTER:
${JSON.stringify(refRoster)}

ARTICLE TEXT:
${compactText}`;

  return { systemPrompt, userPrompt };
}

export function mergeAiAnalysisWithParsed(aiJson, parsed, baseFallback) {
  const ai = aiJson && typeof aiJson === 'object' ? aiJson : {};
  const fallback = baseFallback || buildLocalFallbackAnalysis(parsed, false);

  const aiSectionsById = new Map();
  if (Array.isArray(ai.sections)) {
    for (const s of ai.sections) {
      if (s && typeof s.id === 'string') aiSectionsById.set(s.id, s);
    }
  }

  const mergedSections = (fallback.sections || []).map((sec, idx) => {
    const aiSec = aiSectionsById.get(sec.id) || (Array.isArray(ai.sections) ? ai.sections[idx] : null);
    if (!aiSec) return sec;

    const citationsByMarker = new Map();
    if (Array.isArray(aiSec.citationsUsed)) {
      for (const c of aiSec.citationsUsed) {
        if (c?.marker) citationsByMarker.set(String(c.marker).trim().toLowerCase(), c.role);
      }
    }

    const mergedCitations = (sec.citationsUsed || []).map((c) => {
      const aiRole = citationsByMarker.get(String(c.marker).trim().toLowerCase());
      return {
        ...c,
        role: typeof aiRole === 'string' && aiRole.trim() ? aiRole.trim() : c.role,
      };
    });

    // Include any extra citation detected by LLM that regex missed
    if (Array.isArray(aiSec.citationsUsed)) {
      const existingMarkers = new Set(mergedCitations.map((c) => c.marker.toLowerCase()));
      for (const c of aiSec.citationsUsed) {
        const marker = String(c?.marker || '').trim();
        if (marker && !existingMarkers.has(marker.toLowerCase())) {
          mergedCitations.push({
            marker,
            targetRefIndex: -1,
            role: String(c?.role || 'Referensi pendukung argumen pada bagian ini.').trim(),
          });
        }
      }
    }

    const cleanDetails = Array.isArray(aiSec.supportingDetails)
      ? aiSec.supportingDetails.map((d) => String(d || '').trim()).filter(Boolean).slice(0, 4)
      : sec.supportingDetails;

    const cleanVocab = Array.isArray(aiSec.keyVocab)
      ? aiSec.keyVocab
          .filter((v) => v?.word && v?.meaningId)
          .map((v) => ({ word: String(v.word).trim(), meaningId: String(v.meaningId).trim() }))
          .slice(0, 5)
      : sec.keyVocab;

    return {
      ...sec,
      roleLabel: String(aiSec.roleLabel || sec.roleLabel).trim(),
      mainIdeaId: String(aiSec.mainIdeaId || sec.mainIdeaId).trim(),
      mainIdeaEn: String(aiSec.mainIdeaEn || sec.mainIdeaEn).trim(),
      supportingDetails: cleanDetails.length > 0 ? cleanDetails : sec.supportingDetails,
      citationsUsed: mergedCitations,
      keyVocab: cleanVocab.length > 0 ? cleanVocab : sec.keyVocab,
    };
  });

  const refPurposeMap = new Map();
  if (Array.isArray(ai.referencePurposes)) {
    for (const rp of ai.referencePurposes) {
      if (Number.isInteger(rp?.index) && typeof rp.purposeSummary === 'string' && rp.purposeSummary.trim()) {
        refPurposeMap.set(rp.index, rp.purposeSummary.trim());
      }
    }
  }

  return {
    ...fallback,
    sourceMode: 'ai',
    overview: {
      topicBadge: String(ai.overview?.topicBadge || fallback.overview.topicBadge).trim(),
      whatIsItAbout: String(ai.overview?.whatIsItAbout || fallback.overview.whatIsItAbout).trim(),
      mainThesis: String(ai.overview?.mainThesis || fallback.overview.mainThesis).trim(),
    },
    abstractBreakdown: {
      ...fallback.abstractBreakdown,
      problemGap: String(ai.abstractBreakdown?.problemGap || fallback.abstractBreakdown.problemGap).trim(),
      methodUsed: String(ai.abstractBreakdown?.methodUsed || fallback.abstractBreakdown.methodUsed).trim(),
      keyFinding: String(ai.abstractBreakdown?.keyFinding || fallback.abstractBreakdown.keyFinding).trim(),
    },
    sections: mergedSections,
    referencesAnalysis: {
      ...fallback.referencesAnalysis,
      items: (fallback.referencesAnalysis?.items || []).map((item) => ({
        ...item,
        purposeSummary: refPurposeMap.get(item.index) || item.purposeSummary,
      })),
    },
  };
}

function buildQuizPrompts(parsed, compactText, variationSeed = 0) {
  const hasRefs = (parsed.references?.length || 0) > 0;
  const systemPrompt = `You are Ranglish Academic Reading Quiz Generator.
Create a rigorous, fair 6-question multiple-choice quiz based STRICTLY on the supplied English article.
Output ONLY valid JSON. Do NOT wrap in markdown code blocks.`;

  const userPrompt = `Create 6 multiple-choice comprehension questions (in English prompts/options, with concise Indonesian explanations pointing to exact sections) covering the article top-to-bottom.
Variation focus seed: ${variationSeed}

Required mix across the 6 questions:
1. "main_idea" — Identify the main idea of the Abstract or a major section
2. "reference_tracking" — ${
    hasRefs
      ? 'Track an in-text citation or bottom reference (which reference supports which claim/argument?)'
      : 'Track a pronoun/referent or key conceptual anchor inside a paragraph'
  }
3. "tfng" — True / False / Not Given / Inference style checking factual accuracy against the text
4. "vocab_context" — Meaning of an academic word as used in a specific sentence of the article
5. "detail_evidence" — Distinguish supporting data/method evidence from the main thesis
6. "summary_conclusion" — Best paraphrase of the Conclusion / author's overall purpose

Return JSON with this EXACT structure:
{
  "questions": [
    {
      "id": "q1",
      "type": "main_idea | reference_tracking | tfng | vocab_context | detail_evidence | summary_conclusion",
      "typeLabel": "Short Indonesian label e.g. Ide Utama / Pelacakan Referensi / Fakta Teks / Kosakata Konteks / Bukti & Detail / Simpulan",
      "sectionRef": "Exact section name from paper e.g. Abstract, 2. Method, 3. Results, References",
      "passageSnippet": "Short 1-2 sentence quote from that section justifying the answer",
      "prompt": "Clear question in English",
      "options": [
        { "key": "A", "text": "..." },
        { "key": "B", "text": "..." },
        { "key": "C", "text": "..." },
        { "key": "D", "text": "..." }
      ],
      "correctKey": "A",
      "explanation": "1-2 sentences in Indonesian explaining why this option is right and referring to the section evidence"
    }
  ]
}

ARTICLE TEXT:
${compactText}`;

  return { systemPrompt, userPrompt };
}

export function normalizeQuizPayload(rawQuiz, fallbackQuiz) {
  const rawQuestions = Array.isArray(rawQuiz?.questions) ? rawQuiz.questions : [];
  const valid = [];

  for (let i = 0; i < rawQuestions.length; i++) {
    const q = rawQuestions[i];
    if (!q || typeof q.prompt !== 'string' || !Array.isArray(q.options) || q.options.length < 3) {
      continue;
    }
    const keys = ['A', 'B', 'C', 'D'];
    const options = q.options.slice(0, 4).map((opt, idx) => ({
      key: keys[idx] || String(opt?.key || keys[idx]).toUpperCase(),
      text: String(opt?.text || opt || '').trim(),
    }));
    if (options.some((o) => !o.text)) continue;

    const rawCorrect = String(q.correctKey || 'A').trim().toUpperCase();
    const correctKey = options.some((o) => o.key === rawCorrect) ? rawCorrect : options[0].key;

    valid.push({
      id: String(q.id || `q_${i + 1}`),
      type: String(q.type || 'main_idea'),
      typeLabel: String(q.typeLabel || 'Pemahaman Naskah').trim(),
      sectionRef: String(q.sectionRef || 'Bagian Artikel').trim(),
      passageSnippet: String(q.passageSnippet || '').trim(),
      prompt: q.prompt.trim(),
      options,
      correctKey,
      explanation: String(q.explanation || 'Sesuai isi paragraf rujukan pada naskah.').trim(),
    });
  }

  if (valid.length >= 4) {
    return {
      sourceMode: 'ai',
      questions: valid.slice(0, 6),
    };
  }
  return fallbackQuiz;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST', 'OPTIONS']);
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
  }
  body = body || {};

  const action = body.action === 'quiz' ? 'quiz' : 'analyze';
  const rawText = String(body.text || '').trim();
  const customTitle = String(body.title || '').trim();
  const preferredModel = typeof body.model === 'string' ? body.model.trim() : '';
  const variationSeed = Number(body.variationSeed || 0);

  if (rawText.length < 120) {
    return res.status(400).json({
      error: 'Teks artikel terlalu pendek (minimal 120 karakter) agar struktur dan kuis bisa dibuat dengan akurat.',
    });
  }

  const forwarded = req.headers['x-forwarded-for'];
  const ip = (
    typeof forwarded === 'string' ? forwarded.split(',')[0] : req.socket?.remoteAddress || 'unknown'
  ).trim();

  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      error: 'Permintaan Bedah Artikel sedang padat. Tunggu beberapa detik lalu coba lagi.',
    });
  }

  const parsed = parseAcademicStructure(rawText, customTitle);
  const { compactText, wasTrimmed, originalChars, sentChars } = buildCompactArticlePayload(parsed);

  if (action === 'analyze') {
    const localFallback = buildLocalFallbackAnalysis(parsed, wasTrimmed);
    const { systemPrompt, userPrompt } = buildAnalyzePrompts(parsed, compactText);
    const llmRes = await runStructuredJsonLlm(systemPrompt, userPrompt, preferredModel);

    if (llmRes?.data) {
      const merged = mergeAiAnalysisWithParsed(llmRes.data, parsed, localFallback);
      return res.status(200).json({
        analysis: merged,
        _meta: {
          provider: llmRes.provider,
          model: llmRes.model,
          wasTrimmed,
          originalChars,
          sentChars,
        },
      });
    }

    return res.status(200).json({
      analysis: localFallback,
      _meta: {
        provider: 'local_parser',
        model: 'structural-fallback',
        wasTrimmed,
        originalChars,
        sentChars,
      },
    });
  }

  const localQuizFallback = buildLocalFallbackQuiz(parsed);
  const { systemPrompt, userPrompt } = buildQuizPrompts(parsed, compactText, variationSeed);
  const llmRes = await runStructuredJsonLlm(systemPrompt, userPrompt, preferredModel);

  if (llmRes?.data) {
    const quiz = normalizeQuizPayload(llmRes.data, localQuizFallback);
    return res.status(200).json({
      quiz,
      _meta: {
        provider: llmRes.provider,
        model: llmRes.model,
        wasTrimmed,
      },
    });
  }

  return res.status(200).json({
    quiz: localQuizFallback,
    _meta: {
      provider: 'local_parser',
      model: 'structural-fallback',
      wasTrimmed,
    },
  });
}
