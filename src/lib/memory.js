// User-controlled memory + long-task checkpoints. Local only (localStorage),
// view/edit/delete in Settings. Nothing here leaves the PC.
const MKEY = "doivo-desktop-memory";
const CKEY = "doivo-desktop-checkpoints";
const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch { return []; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
let seq = 0;
const id = () => Date.now().toString(36) + (seq++);

export const loadMemory = () => load(MKEY);
export function addMemory(text) {
  const rows = loadMemory();
  rows.unshift({ id: id(), text: String(text).slice(0, 500), ts: Date.now() });
  save(MKEY, rows.slice(0, 200)); return rows;
}
export function editMemory(mid, text) {
  const rows = loadMemory().map((r) => r.id === mid ? { ...r, text: String(text).slice(0, 500) } : r);
  save(MKEY, rows); return rows;
}
export function deleteMemory(mid) {
  const rows = loadMemory().filter((r) => r.id !== mid);
  save(MKEY, rows); return rows;
}
export const clearMemory = () => { save(MKEY, []); return []; };
// "mone rakho X" / "remember X" / "মনে রাখো X"
export function parseMemoryCommand(q) {
  const m = (q || "").trim().match(/^(?:mone rakho|mone rakhen|remember|মনে রাখো|মনে রাখেন)\s*[:\-]?\s+(.+)$/i);
  return m ? m[1].slice(0, 500) : null;
}
export const memoryPrompt = () => {
  const rows = loadMemory();
  return rows.length ? "\nUser memory (user-controlled, local): " + rows.map((r) => r.text).join("; ") : "";
};

// Checkpoints: queue snapshot so a long task survives restart; user can
// resume or delete from Settings. Steps are instructions only, no secrets.
export const loadCheckpoints = () => load(CKEY);
export function saveCheckpoint(cp) {
  const rows = loadCheckpoints().filter((r) => r.id !== cp.id);
  rows.unshift({ ...cp, ts: Date.now() });
  save(CKEY, rows.slice(0, 20)); return rows;
}
export function deleteCheckpoint(cid) {
  const rows = loadCheckpoints().filter((r) => r.id !== cid);
  save(CKEY, rows); return rows;
}
export const clearCheckpoints = () => { save(CKEY, []); return []; };
