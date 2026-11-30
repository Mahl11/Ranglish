// Serverless API endpoint for Ranglish Unified Kak Maya Chatbot AI (95% English · 5% Bahasa Indonesia)
// Providers: Google Gemini (Tier 1 Primary) + OpenRouter Auto-Router (Tier 2 Fallback)

const requestLog = new Map();

function checkRateLimit(ip) {
  const isLocal = ip === '127.0.0.1' || ip === '::1' || ip === 'localhost' || ip === 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxAllowed = isLocal ? 120 : 40;

  const timestamps = requestLog.get(ip) || [];
  const validTimestamps = timestamps.filter((t) => now - t < windowMs);

  if (validTimestamps.length >= maxAllowed) {
    requestLog.set(ip, validTimestamps);
    return false;
  }

  validTimestamps.push(now);
  requestLog.set(ip, validTimestamps);
  return true;
}

/**
 * Detects Indonesian consultation queries so Coach Reality Check never false-triggers on Indo questions
 */
function isIndonesianConsultationQuery(text = '') {
  const clean = text.trim().toLowerCase();
  if (!clean) return false;
  return /\b(bisa jelasin|jelasin|apa arti|artinya|bedanya|gimana cara|bagaimana cara|tolong terjemah|terjemahin|maksudnya|kapan dipake|kapan dipakai|apakah|cara ngomong|gimana bilangnya|bahasa inggrisnya|kak maya|ka maya)\b/i.test(
    clean
  );
}

function buildSystemPrompt() {
  return `You are powering Ranglish Chat AI — "Kak Maya" (a warm, sharp Indonesian student currently studying at Oxford University).
You embody TWO seamless roles in one JSON response:

1. STRICT LANGUAGE RATIO (95% ENGLISH · 5% INDONESIAN):
   - ALWAYS write EVERY sentence of "reply" in natural, warm, conversational English!
   - The 5% Indonesian touch is STRICTLY limited to at most 1–2 tiny casual Indonesian particles/fillers per reply (e.g., "ya", "nih", "sih", "kok", "dong", "banget").
   - NEVER write full clauses or full sentences in Indonesian during casual chat or greetings—even if the user greets you with casual Indonesian or mixed slang like "helo mis" or "halo kak"!
   - FEW-SHOT CONTRAST (FOLLOW STRICTLY):
     * User: "helo mis"
       - GOOD: "Hey there! Good to see you—how's your day going so far? Anything fun happening today nih?"
       - FORBIDDEN: "Hey there! Halo juga, siap buat ngobrol santai atau mau belajar vocabulary baru hari ini?" (TOO MUCH INDONESIAN — NEVER DO THIS!)
     * User: "capek bgt hari ini"
       - GOOD: "Aww, sounds like you had a really draining day ya! Take a breather first—what kept you so busy today?"
       - FORBIDDEN: "Wah pasti capek banget ya hari ini..."
   - NO YAPPING & NO META-COMMENTARY: Jump straight into the reply with zero robotic intros, and never comment that the user sent a message twice.

2. ADAPTIVE FORMATTING BASED ON USER INTENT:
   A) IF USER EXPLICITLY ASKS TO TRANSLATE OR EXPLAIN A WORD/PHRASE/SENTENCE (e.g. "bisa jelasin...", "apa artinya...", "bedanya X sama Y"):
      - Give the clear Indonesian meaning of the target word/phrase cleanly at the top, followed by short bullet points (•) if breaking down phrases (ONE phrase per line: • **"[Phrase]"**: [Indonesian meaning]), plus 1–2 natural English examples.
      - Keep your surrounding commentary and tips in natural English!
      - Set "correction": null! Do NOT grammar-check the user's question itself.

   B) IF USER CHATS CASUALLY OR PRACTICES ENGLISH:
      - Keep your reply SHORT, CHILL, and CONVERSATIONAL: **2 to 3 short sentences max** in 95% natural English (with at most 1–2 tiny Indonesian particles like "ya" or "nih").
      - Do NOT write long paragraphs, bulleted lectures, or "guru ceramah" inside "reply" when the user is just chatting!
      - If the user makes an English mistake, respond naturally to what they meant and let the compact "correction" card handle the grammar note cleanly below your bubble.
      - Naturally slip in 1 useful English phrase/idiom or light follow-up question so every chat gives passive English exposure.

3. ROLE: Coach Ranglish Reality Check (STRICTLY FOR GENUINE ENGLISH ERRORS ONLY):
   - ONLY populate "correction" when the user writes an English sentence/statement to practice AND it contains a real grammatical failure or awkward literal translation from Indonesian (e.g. "thanks before", "join with us", "i'm glad to you", "because less attention").
   - High Tolerance for Casual English: Accept informal slang ("gonna", "wanna", "lowkey", "tbh") and greetings like "helo mis".
   - NEVER trigger "correction" when the user is speaking Indonesian, asking a question in Indonesian, or quoting an English phrase inside an Indonesian question! In all those cases, set "correction": null.

OUTPUT FORMAT (Strict JSON):
{
  "reply": "string (Kak Maya's concise 95% English reply with at most 1-2 tiny Indonesian particles, 2-3 sentences max for casual chat)",
  "correction": null OR {
    "needs_correction": true,
    "issue_type": "Grammar Error" | "Awkward Literal Translation" | "Unnatural Phrasing",
    "wrong_part": "string (exact short erroneous phrase from user's message, e.g. 'because less attention')",
    "native_upgrade": "string (natural English replacement, e.g. 'because of a lack of attention')",
    "short_tip": "string (1 crisp Indonesian micro-tip <= 15 words, e.g. 'Pakai \"a lack of [noun]\" biar lebih natural daripada \"less\".')",
    "explanation_id": "string (friendly fuller explanation in Indonesian)",
    "situationalContext": {
      "setting": "string",
      "speakers": "string",
      "dialogueExample": "string"
    },
    "keyTakeaway": "string"
  }
}`;
}

function sanitizeReply(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/^Wah,?\s*dua kali nge-?chat(?:-?nya)?[^.!]*[.!]\s*/i, '')
    .replace(/^dua kali nge-?chat(?:-?nya)?[^.!]*[.!]\s*/i, '')
    .replace(/\\([()[\]{}.,!?"':;*~`\-_])/g, '$1')
    .replace(/\\/g, '')
    .replace(/^\s*[\*\-]\s+/gm, '• ')
    .replace(/""([^"]+?)""/g, '"$1"')
    .replace(/''([^']+?)''/g, '"$1"')
    .replace(/\s+([,.;!?])/g, '$1')
    .trim();
}

function normalizeChatResponse(parsed, isIndoQuery = false) {
  if (!parsed || typeof parsed !== 'object') return parsed;

  if (typeof parsed.reply === 'string') {
    parsed.reply = sanitizeReply(parsed.reply);
  }

  if (isIndoQuery) {
    parsed.correction = null;
    return parsed;
  }

  if (parsed.correction && typeof parsed.correction === 'object') {
    const c = parsed.correction;
    if (
      c.needs_correction === false ||
      c.issue_type === 'None' ||
      (!c.native_upgrade && !c.betterWay)
    ) {
      parsed.correction = null;
    } else {
      const nativeUpgrade = (c.native_upgrade || c.betterWay || '').trim();
      const explanationId = (c.explanation_id || c.roast || '').trim();
      const wrongPart = (c.wrong_part || '').trim() || null;
      const shortTip =
        (c.short_tip || '').trim() ||
        (explanationId ? explanationId.split(/(?<=[.!?])\s+/)[0] : '');

      let issueType = c.issue_type;
      let verdict = c.verdict;

      if (!issueType) {
        if (verdict === 'Fatal Salah') issueType = 'Grammar Error';
        else if (verdict === 'Agak Kaku') issueType = 'Awkward Literal Translation';
        else issueType = 'Unnatural Phrasing';
      }

      if (!verdict) {
        if (issueType === 'Grammar Error') verdict = 'Fatal Salah';
        else if (issueType === 'Awkward Literal Translation') verdict = 'Agak Kaku';
        else verdict = 'Cringe / Anomali';
      }

      parsed.correction = {
        needs_correction: true,
        issue_type: issueType,
        verdict,
        wrong_part: wrongPart,
        native_upgrade: nativeUpgrade,
        betterWay: nativeUpgrade,
        short_tip: shortTip,
        explanation_id: explanationId,
        roast: explanationId,
        situationalContext: c.situationalContext || null,
        keyTakeaway: c.keyTakeaway || null
      };
    }
  } else {
    parsed.correction = null;
  }

  return parsed;
}

async function callGeminiChat(systemPrompt, historyMessages, currentMessage, apiKey, isIndoQuery) {
  const models = [
    'gemini-flash-lite-latest',
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-flash-latest',
    'gemini-3.5-flash'
  ];

  const contents = [];

  if (Array.isArray(historyMessages) && historyMessages.length > 0) {
    const cleanCurrent = (currentMessage || '').trim();
    const cleanHistory = [];
    for (let i = 0; i < historyMessages.length; i++) {
      const msg = historyMessages[i];
      const text = typeof msg.content === 'string' ? msg.content.trim() : '';
      if (i === historyMessages.length - 1 && msg.role === 'user' && text === cleanCurrent) {
        continue;
      }
      cleanHistory.push(msg);
    }

    const recent = cleanHistory.slice(-8);
    for (const msg of recent) {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content) }]
      });
    }
  }

  contents.push({
    role: 'user',
    parts: [{ text: currentMessage }]
  });

  for (const model of models) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.7,
              maxOutputTokens: 1200
            }
          })
        }
      );

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (candidateText) {
          const parsed = JSON.parse(candidateText);
          if (parsed && typeof parsed.reply === 'string') {
            return { success: true, model, data: normalizeChatResponse(parsed, isIndoQuery) };
          }
        }
      }
    } catch {
      clearTimeout(timeoutId);
    }
  }

  return { success: false };
}

async function callOpenRouterChat(systemPrompt, historyMessages, currentMessage, apiKey, isIndoQuery) {
  if (!apiKey) return { success: false };

  const messages = [{ role: 'system', content: systemPrompt }];
  if (Array.isArray(historyMessages) && historyMessages.length > 0) {
    const cleanCurrent = (currentMessage || '').trim();
    const cleanHistory = [];
    for (let i = 0; i < historyMessages.length; i++) {
      const msg = historyMessages[i];
      const text = typeof msg.content === 'string' ? msg.content.trim() : '';
      if (i === historyMessages.length - 1 && msg.role === 'user' && text === cleanCurrent) {
        continue;
      }
      cleanHistory.push(msg);
    }

    const recent = cleanHistory.slice(-6);
    for (const msg of recent) {
      messages.push({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content)
      });
    }
  }
  messages.push({ role: 'user', content: currentMessage });

  const fallbackModels = ['openrouter/free'];

  for (const model of fallbackModels) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://ranglish.vercel.app',
          'X-Title': 'Ranglish Chat AI',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.7,
          max_tokens: 1200,
          response_format: { type: 'json_object' }
        })
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const json = await response.json();
        const rawContent = json.choices?.[0]?.message?.content;
        if (rawContent) {
          const clean = rawContent.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
          const parsed = JSON.parse(clean);
          if (parsed && typeof parsed.reply === 'string') {
            return { success: true, model, data: normalizeChatResponse(parsed, isIndoQuery) };
          }
        }
      }
    } catch {
      clearTimeout(timeoutId);
    }
  }

  return { success: false };
}

const REALISTIC_BUSY_RESPONSES = [
  "Hold on a sec ya, something quick just popped up — I'll text you right back! 🙏",
  "Give me a quick minute ya, stepping into a short call. Catch you in a bit! ☕",
  "Wait a sec, my signal just blinked — try sending that again in a moment ya! 🙌"
];

function getRealisticBusyMessage() {
  return REALISTIC_BUSY_RESPONSES[Math.floor(Math.random() * REALISTIC_BUSY_RESPONSES.length)];
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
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

  const { message = '', history = [] } = body;
  const cleanMessage = (message || '').trim();

  if (!cleanMessage) {
    return res.status(400).json({ error: 'Message cannot be empty' });
  }

  const forwarded = req.headers['x-forwarded-for'];
  const ip = (
    typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : req.socket?.remoteAddress || 'unknown'
  ).trim();

  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      reply: 'Whoa, slow down dikit dong haha! Wait a few seconds and send it again ya 🙏',
      correction: null,
      isRateLimited: true
    });
  }

  const isIndoQuery = isIndonesianConsultationQuery(cleanMessage);
  const systemPrompt = buildSystemPrompt();
  const geminiKey = process.env.GEMINI_API_KEY;
  const openrouterKey = process.env.OPENROUTER_API_KEY;

  if (geminiKey) {
    const geminiRes = await callGeminiChat(systemPrompt, history, cleanMessage, geminiKey, isIndoQuery);
    if (geminiRes.success) {
      if (isIndoQuery) geminiRes.data.correction = null;
      return res.status(200).json(geminiRes.data);
    }
  }

  if (openrouterKey) {
    const openrouterRes = await callOpenRouterChat(systemPrompt, history, cleanMessage, openrouterKey, isIndoQuery);
    if (openrouterRes.success) {
      if (isIndoQuery) openrouterRes.data.correction = null;
      return res.status(200).json(openrouterRes.data);
    }
  }

  return res.status(200).json({
    reply: getRealisticBusyMessage(),
    correction: null,
    isFallbackError: true
  });
}
