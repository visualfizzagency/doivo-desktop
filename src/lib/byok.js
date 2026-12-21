// BYOK: user's own OpenAI-compatible API. Key lives only in local app
// storage (settings) and is sent only to the provider the user chose.
export const BYOK_PRESETS = {
  none: { label: "Off — use free Doivo pool", baseUrl: "", model: "" },
  openrouter: { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" },
  groq: { label: "Groq", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  gemini: { label: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash" },
  custom: { label: "Custom (OpenAI-compatible)", baseUrl: "", model: "" },
};

export function resolveByok(s = {}) {
  const key = (s.byokApiKey || "").trim();
  const base = (s.byokBaseUrl || "").trim().replace(/\/$/, "");
  const model = (s.byokModel || "").trim();
  if (!key || !base || !model) return null;
  let u;
  try { u = new URL(base); } catch { return null; }
  const local = ["localhost", "127.0.0.1"].includes(u.hostname);
  if (u.protocol !== "https:" && !local) return null; // never send a key over plain http
  const url = base.endsWith("/chat/completions") ? base : base + "/chat/completions";
  return { url, model, headers: { Authorization: `Bearer ${key}` } };
}

export const maskKey = (k = "") => (k.length > 8 ? k.slice(0, 4) + "••••" + k.slice(-4) : k ? "••••" : "");
