// Chat lanes: BYOK (user key, if set) -> Doivo gateway pool -> Kilo -> Pollinations.
import { resolveByok } from "./byok.js";
// Same lanes as the website. Model name is never shown in chat.
async function openAICompat(url, model, messages, headers = {}, onToken, signal) {
  const r = await fetch(url, {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ model, messages, max_tokens: 1500, stream: !!onToken }),
  });
  if (!r.ok) throw new Error(url + " " + r.status);
  if (onToken && r.body) {
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = "", out = "";
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      for (const line of buf.split("\n")) {
        if (!line.startsWith("data:")) continue;
        const d = line.slice(5).trim(); if (d === "[DONE]") continue;
        try { const t = JSON.parse(d).choices?.[0]?.delta?.content || ""; out += t; onToken(out); } catch {}
      }
      buf = buf.slice(buf.lastIndexOf("\n") + 1);
    }
    if (out) return out;
  }
  const j = await r.json();
  return j.choices?.[0]?.message?.content || "";
}

export const DEFAULT_GATEWAY_URL = "https://doivo-gateway.loomreply.workers.dev";
export async function askDoivo(messages, { gatewayUrl = DEFAULT_GATEWAY_URL, byok = null, onToken, signal } = {}) {
  const lanes = [];
  const own = resolveByok(byok || {});
  if (own) lanes.push(() => openAICompat(own.url, own.model, messages, own.headers, onToken, signal));
  if (gatewayUrl) lanes.push(() =>
    openAICompat(gatewayUrl.replace(/\/$/, "") + "/v1/chat/completions", "doivo/free", messages, {}, onToken, signal));
  lanes.push(() => openAICompat("https://ai-gateway.kilo.ai/api/v1/chat/completions", "kilo-auto/free", messages, {}, onToken, signal));
  lanes.push(() => openAICompat("https://text.pollinations.ai/openai", "openai-fast", messages));
  let last;
  for (const lane of lanes) {
    try { const t = await lane(); if (t && t.trim()) return t; } catch (e) { if(e?.name==="AbortError") throw e; last = e; }
  }
  throw last || new Error("All free lanes are busy — try again in a minute.");
}

export const systemPrompt = (s) =>
  `You are ${s.assistantName || "Doivo"}, a free AI agent. Understand every language and reply in the user's language (Bangla, Banglish, English, any). Be direct and useful. Core skills always on: research, coding, writing, data/math, documents. Enabled optional skills: ${(s.enabledSkills || []).join(", ") || "none"}. Safety: ask first before risky actions; always confirm delete/send/pay/install/password/OTP/UAC; never act inside blackout apps (${(s.blackoutApps || []).join(", ")}).`;
