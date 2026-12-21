// Voice PC control: wake phrase (custom name), push-to-talk, continuous toggle,
// Bangla/Banglish/English detection, offline instant commands (<300ms, no network).
export function detectLang(text) {
  if (/[\u0980-\u09FF]/.test(text)) return "bn";
  if (/\b(koro|kor|dao|kholo|bondho|pathao|dekhao|bolo|shuno|ekhon|ajke|kalke|file ta|photo ta)\b/i.test(text)) return "banglish";
  return "en";
}
export function stripWake(text, settings) {
  const phrases = [settings.wakePhrase, `Hey ${settings.assistantName}`, settings.assistantName]
    .filter(Boolean).map(p => p.toLowerCase());
  const low = text.toLowerCase().trim();
  for (const p of phrases) if (low.startsWith(p)) return { woke: true, command: text.slice(p.length).replace(/^[,:\s]+/, "") };
  return { woke: false, command: text };
}
// Offline instant commands: matched locally, executed without any API call.
const INSTANT = [
  [/^(open|kholo|খোলো)\s+(.+)/i, (m) => ({ action: "open-app", target: m[2].trim() })],
  [/^(close|bondho koro|বন্ধ করো)\s*(.*)/i, (m) => ({ action: "close-app", target: m[2].trim() })],
  [/^(screenshot|screen shot nao|স্ক্রিনশট)/i, () => ({ action: "screenshot" })],
  [/^(volume up|sound barao|ভলিউম বাড়াও)/i, () => ({ action: "volume", delta: +10 })],
  [/^(volume down|sound komao|ভলিউম কমাও)/i, () => ({ action: "volume", delta: -10 })],
  [/^(mute|chup koro)/i, () => ({ action: "mute" })],
  [/^(lock|lock koro|লক করো)/i, () => ({ action: "lock-pc" })],
  [/^(stop|thamo|থামো|esc)/i, () => ({ action: "kill-switch" })],
  [/^(undo|ferot nao|ফেরত নাও)/i, () => ({ action: "undo-last" })],
  [/^(time|koyta baje|কয়টা বাজে)/i, () => ({ action: "speak-time" })],
];
export function instantCommand(text) {
  for (const [re, fn] of INSTANT) { const m = text.trim().match(re); if (m) return { ...fn(m), offline: true, lang: detectLang(text) }; }
  return null;
}
export class VoiceSession {
  constructor(settings, { onCommand, onInstant } = {}) {
    this.settings = settings; this.mode = settings.voiceMode || "push-to-talk"; // or "continuous"
    this.listening = this.mode === "continuous"; this.onCommand = onCommand; this.onInstant = onInstant;
  }
  setMode(mode) { this.mode = mode; this.listening = mode === "continuous"; return this.mode; }
  pushToTalk(transcript) { return this.handle(transcript, true); }
  hear(transcript) { if (!this.listening) return { ignored: true }; return this.handle(transcript, false); }
  handle(transcript, explicit) {
    const { woke, command } = stripWake(transcript, this.settings);
    if (!explicit && !woke) return { ignored: true, reason: "no wake phrase" };
    const cmd = command || transcript;
    const instant = instantCommand(cmd);
    if (instant) { this.onInstant?.(instant); return { instant }; }
    const routed = { command: cmd, lang: detectLang(cmd), needsBrain: true };
    this.onCommand?.(routed); return routed;
  }
}
