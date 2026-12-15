// Shared server-side LLM tier order & in-memory cooldown cache for automatic failover

export const AUTO_MODEL_ID = 'auto';

export const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite-preview',
];

export const GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
];

export const OPENROUTER_FREE_MODELS = [
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'google/gemma-4-31b-it:free',
  'openrouter/free',
];

// modelName -> cooldownExpiryMs
const modelCooldowns = new Map();

export function markModelUnhealthy(model, statusOrReason = 503) {
  if (!model) return;
  const isMissingOrInvalid = statusOrReason === 404 || statusOrReason === 400;
  const ttlMs = isMissingOrInvalid ? 120_000 : 45_000;
  modelCooldowns.set(model, Date.now() + ttlMs);
}

export function clearModelCooldown(model) {
  if (!model) return;
  modelCooldowns.delete(model);
}

export function isModelInCooldown(model, now = Date.now()) {
  if (!model) return false;
  const until = modelCooldowns.get(model);
  if (!until) return false;
  if (until <= now) {
    modelCooldowns.delete(model);
    return false;
  }
  return true;
}

export function resetModelCooldowns() {
  modelCooldowns.clear();
}

/**
 * Orders candidate models placing healthy models first and temporarily cooled-down models last,
 * ensuring automatic failover skips sluggish/errored providers without dropping ultimate fallbacks.
 */
export function prioritizeHealthyModels(baseModels = [], preferredModel = '', filterFn = null) {
  const cleanPref = typeof preferredModel === 'string' ? preferredModel.trim() : '';
  const usePreferred =
    cleanPref &&
    cleanPref !== AUTO_MODEL_ID &&
    (typeof filterFn === 'function' ? filterFn(cleanPref) : true);

  const ordered = usePreferred
    ? [cleanPref, ...baseModels.filter((m) => m !== cleanPref)]
    : [...baseModels];

  const now = Date.now();
  const healthy = [];
  const cooled = [];
  for (const m of ordered) {
    if (isModelInCooldown(m, now)) cooled.push(m);
    else healthy.push(m);
  }
  return [...healthy, ...cooled];
}
