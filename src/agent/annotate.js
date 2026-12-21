// Teach/show mode: overlay annotations instead of acting. When the user
// asks "show me / teach me / kothay click korbo", Doivo circles the target
// and adds a short note — it never clicks in teach mode. Overlay shapes are
// plain data; the Tauri shell renders them in a transparent always-on-top
// window. Original Doivo implementation.
const TEACH = /(\b(show me|teach me|where (do|should) i|how do i|guide me|dekhao|shikhao|kothay click|kivabe korbo)\b|দেখাও|শেখাও|কোথায়)/i;
export const isTeachIntent = (text) => TEACH.test(String(text || ""));

// target: grounded element {bounds:[x,y,w,h], name} from grounding.js
export function annotationFor(target, { note = "", color = "#6D28D9", ttlMs = 6000 } = {}) {
  if (!target?.bounds) return null;
  const [x, y, w, h] = target.bounds;
  const pad = 8;
  return {
    kind: "circle",
    rect: { x: x - pad, y: y - pad, w: w + pad * 2, h: h + pad * 2 },
    center: { x: x + w / 2, y: y + h / 2 },
    note: note || target.name || "",
    color, ttlMs, createdAt: Date.now(),
  };
}
export function stepAnnotations(targets, opts = {}) {
  return targets.map((t, i) => {
    const a = annotationFor(t, { ...opts, note: t.note || t.name || "" });
    return a ? { ...a, step: i + 1, total: targets.length } : null;
  }).filter(Boolean);
}
export const annotationAlive = (a, now = Date.now()) => !!a && now - a.createdAt < a.ttlMs;
