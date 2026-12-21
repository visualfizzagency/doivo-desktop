// Opt-in local latency metrics. Durations + lane names ONLY — never audio,
// screenshots, transcripts, credentials, or content. Off by default.
const KEY = "doivo-desktop-metrics";
export function recordMetric(kind, ms, lane = "") {
  try {
    const s = JSON.parse(localStorage.getItem("doivo-desktop-settings") || "{}");
    if (!s.metricsOptIn) return;
    const rows = JSON.parse(localStorage.getItem(KEY) || "[]");
    rows.push({ kind, ms: Math.round(ms), lane: String(lane).slice(0, 40), ts: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(rows.slice(-500)));
  } catch {}
}
export const loadMetrics = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
};
export const clearMetrics = () => localStorage.removeItem(KEY);
export function percentile(values, p) {
  if (!values.length) return null;
  const v = [...values].sort((a, b) => a - b);
  return v[Math.min(v.length - 1, Math.floor((p / 100) * v.length))];
}
export function summarizeMetrics(rows = loadMetrics()) {
  const by = {};
  for (const r of rows) (by[r.kind] ||= []).push(r.ms);
  return Object.entries(by).map(([kind, v]) => ({
    kind, n: v.length, p50: percentile(v, 50), p95: percentile(v, 95),
  }));
}
export async function timed(kind, fn, lane = "") {
  const t0 = performance.now();
  try { return await fn(); }
  finally { recordMetric(kind, performance.now() - t0, lane); }
}
