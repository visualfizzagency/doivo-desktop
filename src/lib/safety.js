// Ask-first safety: classify an intended action, decide if it needs a confirm gate.
const RULES = [
  ["delete", /\b(delete|remove|erase|format|uninstall)\b|মুছে|ডিলিট/i],
  ["send", /\b(send|email|message|post|publish|submit)\b|পাঠাও|পাঠিয়ে/i],
  ["pay", /\b(pay|buy|purchase|checkout|transfer money)\b|টাকা পাঠা/i],
  ["install", /\b(install|download and run)\b/i],
  ["password", /\b(password|passcode|pin)\b/i],
  ["otp", /\b(otp|verification code|2fa)\b/i],
  ["uac", /\b(admin|administrator|uac|elevat)/i],
];
export function classifyAction(text, settings) {
  const hits = RULES.filter(([, re]) => re.test(text)).map(([k]) => k);
  const gated = hits.filter((h) => (settings.alwaysConfirm || []).includes(h));
  return {
    hits,
    needsConfirm: settings.permissionMode === "ask-first" ? true : gated.length > 0,
    hardGate: gated.length > 0,
    reason: gated.length ? `Always-confirm: ${gated.join(", ")}` : "Ask-first mode",
  };
}
export const isBlackout = (appName, settings) =>
  (settings.blackoutApps || []).some((b) => appName.toLowerCase().includes(b.toLowerCase()));

// Audit log: localStorage in preview, Tauri command (app-data file) in the real app.
const AKEY = "doivo-desktop-audit";
export function audit(event, detail = "") {
  const row = { ts: new Date().toISOString(), event, detail };
  try {
    const rows = JSON.parse(localStorage.getItem(AKEY) || "[]");
    rows.unshift(row); localStorage.setItem(AKEY, JSON.stringify(rows.slice(0, 500)));
  } catch {}
  import("@tauri-apps/api/core").then(({ invoke }) =>
    invoke("audit_append", { event, detail }).catch(() => {})).catch(() => {});
  return row;
}
export const loadAudit = () => {
  try { return JSON.parse(localStorage.getItem(AKEY) || "[]"); } catch { return []; }
};
