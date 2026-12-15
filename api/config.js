/**
 * Runtime public configuration endpoint for Supabase client hydration.
 * Exposes ONLY public Supabase URL and public anon/publishable key (never service_role or AI keys).
 */
function isServiceRoleKey(key) {
  if (typeof key !== "string") return false;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return payload?.role === "service_role";
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawUrl =
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    "";

  const rawAnonKey =
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    "";

  const supabaseUrl = String(rawUrl).trim();
  const supabaseAnonKey = String(rawAnonKey).trim();

  const valid =
    supabaseUrl.startsWith("https://") &&
    supabaseAnonKey.length > 20 &&
    !isServiceRoleKey(supabaseAnonKey);

  return res.status(200).json({
    configured: valid,
    supabaseUrl: valid ? supabaseUrl : null,
    supabaseAnonKey: valid ? supabaseAnonKey : null,
  });
}
