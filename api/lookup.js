import {
  GEMINI_MODELS,
  GROQ_MODELS,
  OPENROUTER_FREE_MODELS,
  prioritizeHealthyModels,
  markModelUnhealthy,
  clearModelCooldown,
} from "./_lib/llmHealth.js";

// In-memory rate limiting store: IP -> array of timestamps (ms)
const requestLog = new Map();

/**
 * Validates request rate for a given IP address.
 * Limit: maximum 30 requests in any 60-second window.
 */
function checkRateLimit(ip) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxAllowed = 30;

  const timestamps = requestLog.get(ip) || [];
  // Clean up entries older than 60 seconds
  const validTimestamps = timestamps.filter((t) => now - t < windowMs);

  if (validTimestamps.length >= maxAllowed) {
    requestLog.set(ip, validTimestamps);
    return false; // Rate limit exceeded
  }

  validTimestamps.push(now);
  requestLog.set(ip, validTimestamps);
  return true; // Allowed
}

/**
 * Call Google Gemini API directly with Native JSON Schema support.
 */
async function callGemini(systemPrompt, userPrompt, apiKey, preferredModel = "") {
  const models = prioritizeHealthyModels(
    GEMINI_MODELS,
    preferredModel,
    (m) => m.startsWith("gemini-") && !m.includes("/")
  );

  for (const model of models) {
    const controller = new AbortController();
    const geminiTimeoutMs = model === "gemini-3.1-flash-lite-preview" ? 9500 : 5000;
    const timeoutId = setTimeout(() => controller.abort(), geminiTimeoutMs);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: userPrompt }],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
              maxOutputTokens: 1200,
            },
          }),
        }
      );

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (candidateText) {
          clearModelCooldown(model);
          return {
            success: true,
            model,
            content: candidateText,
          };
        }
      } else if (response.status === 401 || response.status === 403) {
        break;
      } else {
        markModelUnhealthy(model, response.status);
      }
    } catch {
      clearTimeout(timeoutId);
      markModelUnhealthy(model, 504);
    }
  }

  return { success: false };
}

async function callGroqLookup({ messages, temperature, max_tokens, groqKey }) {
  if (!groqKey || !groqKey.trim()) return { ok: false };
  const groqModels = prioritizeHealthyModels(GROQ_MODELS);

  for (const groqModel of groqModels) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${groqKey.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: groqModel,
          messages,
          temperature: typeof temperature === "number" ? temperature : 0.3,
          max_tokens: typeof max_tokens === "number" ? max_tokens : 800,
        }),
      });

      clearTimeout(timeoutId);

      const data = await response.json().catch(() => null);
      const content = data?.choices?.[0]?.message?.content;
      if (response.ok && typeof content === "string" && content.trim().length > 0) {
        clearModelCooldown(groqModel);
        return { ok: true, data };
      }

      if (response.status === 401 || response.status === 403) {
        break;
      }
      markModelUnhealthy(groqModel, response.status);
    } catch {
      clearTimeout(timeoutId);
      markModelUnhealthy(groqModel, 504);
    }
  }

  return { ok: false };
}

async function callOpenRouterCascade({
  messages,
  preferredModel,
  temperature,
  max_tokens,
  openrouterKey,
  origin,
}) {
  const candidates = prioritizeHealthyModels(
    OPENROUTER_FREE_MODELS,
    preferredModel,
    (m) => m.includes("/") && (m.endsWith(":free") || m === "openrouter/free")
  );

  let lastStatus = 500;
  let lastErrorData = null;

  for (const candidateModel of candidates) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${openrouterKey.trim()}`,
            "Content-Type": "application/json",
            "HTTP-Referer": origin,
            "X-Title": "Ranglish App",
          },
          body: JSON.stringify({
            model: candidateModel,
            messages,
            temperature: typeof temperature === "number" ? temperature : 0.3,
            max_tokens: typeof max_tokens === "number" ? max_tokens : 800,
          }),
        }
      );

      clearTimeout(timeoutId);

      const data = await response.json().catch(() => null);
      const content = data?.choices?.[0]?.message?.content;

      if (response.ok && typeof content === "string" && content.trim().length > 0) {
        clearModelCooldown(candidateModel);
        return { ok: true, data };
      }

      lastStatus = response.status || 502;
      lastErrorData = data;

      // Only short-circuit immediately on auth/billing failures; 429 on one free model should try remaining free pools
      if (
        response.status === 401 ||
        response.status === 402 ||
        response.status === 403
      ) {
        break;
      }
      markModelUnhealthy(candidateModel, response.status);
    } catch (err) {
      clearTimeout(timeoutId);
      markModelUnhealthy(candidateModel, err.name === "AbortError" ? 504 : 503);
      if (err.name === "AbortError") {
        lastStatus = 504;
        lastErrorData = { error: `OpenRouter API timeout (${candidateModel})` };
      } else {
        lastStatus = 500;
        lastErrorData = { error: err.message || "Gagal menghubungi OpenRouter API" };
      }
    }
  }

  return { ok: false, status: lastStatus, data: lastErrorData };
}

/**
 * Cascading Multi-Provider Proxy:
 * 1. Google Gemini Flash (Tier 1 Primary)
 * 2. Groq Llama 3.3 (Tier 2 Ultra-Fast Backup if configured)
 * 3. OpenRouter Free Cascade (Tier 3 Fallback)
 */
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      providers: {
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        groq: Boolean(process.env.GROQ_API_KEY?.trim()),
        openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      },
    });
  }

  // 1. Only allow POST method for lookup requests
  if (req.method !== "POST") {
    res.setHeader("Allow", ["GET", "POST", "OPTIONS"]);
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  // 2. Rate limiting check (max 30 requests / 60s per IP)
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (
    typeof forwarded === "string"
      ? forwarded.split(",")[0]
      : req.socket?.remoteAddress || "unknown"
  ).trim();

  if (!checkRateLimit(ip)) {
    return res
      .status(429)
      .json({ error: "Terlalu banyak permintaan, coba lagi sebentar" });
  }

  // 3. Validate request body
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Format JSON body tidak valid" });
    }
  }
  body = body || {};

  const { messages, model, temperature, max_tokens } = body;
  if (!messages || !Array.isArray(messages)) {
    return res
      .status(400)
      .json({ error: "Parameter messages wajib ada dan berupa array" });
  }

  const systemMessage = messages.find((m) => m.role === "system")?.content || "";
  const userMessage = messages.find((m) => m.role === "user")?.content || "";

  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  const openrouterKey = process.env.OPENROUTER_API_KEY;

  if (
    (!geminiKey || !geminiKey.trim()) &&
    (!groqKey || !groqKey.trim()) &&
    (!openrouterKey || !openrouterKey.trim())
  ) {
    return res.status(500).json({ error: "Server belum dikonfigurasi API key" });
  }

  const origin =
    req.headers.origin ||
    req.headers.referer ||
    "https://ranglish.vercel.app";

  const explicitModel = typeof model === "string" && model.trim() && model.trim() !== "auto" ? model.trim() : "";
  const prefersOpenRouter =
    Boolean(explicitModel) &&
    explicitModel.includes("/") &&
    (explicitModel.endsWith(":free") || explicitModel === "openrouter/free");

  // If explicitly overridden to an OpenRouter model, try it first, otherwise run Smart Tier 1 -> 2 -> 3
  if (prefersOpenRouter && openrouterKey && openrouterKey.trim()) {
    const orFirst = await callOpenRouterCascade({
      messages,
      preferredModel: explicitModel,
      temperature,
      max_tokens,
      openrouterKey,
      origin,
    });
    if (orFirst.ok) {
      return res.status(200).json({
        ...orFirst.data,
        _meta: { provider: "openrouter", model: orFirst.data?.model || explicitModel },
      });
    }
  }

  // 4. PRIORITY 1: Google Gemini API
  if (geminiKey && geminiKey.trim()) {
    try {
      const geminiResult = await callGemini(systemMessage, userMessage, geminiKey.trim(), explicitModel);
      if (geminiResult.success) {
        return res.status(200).json({
          provider: "gemini",
          model: geminiResult.model,
          _meta: { provider: "gemini", model: geminiResult.model },
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: geminiResult.content,
              },
            },
          ],
        });
      }
    } catch (geminiErr) {
      console.warn("Gemini API attempt failed, falling back:", geminiErr.message);
    }
  }

  // 5. PRIORITY 2: Groq Ultra-Fast Backup (if configured)
  if (groqKey && groqKey.trim()) {
    const groqResult = await callGroqLookup({
      messages,
      temperature,
      max_tokens,
      groqKey,
    });
    if (groqResult.ok) {
      return res.status(200).json({
        ...groqResult.data,
        _meta: { provider: "groq", model: groqResult.data?.model || "llama-3.3-70b-versatile" },
      });
    }
  }

  // 6. PRIORITY 3: Fallback to OpenRouter Free Cascade
  if (!prefersOpenRouter && openrouterKey && openrouterKey.trim()) {
    const orFallback = await callOpenRouterCascade({
      messages,
      preferredModel: explicitModel,
      temperature,
      max_tokens,
      openrouterKey,
      origin,
    });
    if (orFallback.ok) {
      return res.status(200).json({
        ...orFallback.data,
        _meta: { provider: "openrouter", model: orFallback.data?.model || "openrouter/free" },
      });
    }
    return res
      .status(orFallback.status || 500)
      .json(orFallback.data || { error: "Gagal menghubungi OpenRouter API" });
  }

  return res.status(500).json({ error: "Semua provider AI tidak dapat dihubungi" });
}
