// Scheduled routines + long-session checkpointing. Routines run a saved
// task/macro at a set time (confirm gates still apply at run time — a
// schedule never pre-approves a gated action). Checkpoints compress a long
// session's verified steps into a short summary so context stays small and
// a restart can resume instead of degrading. Original Doivo implementation.
export function nextRun(routine, from = new Date()) {
  // routine: {time:"HH:MM", days:[0-6] (empty=daily), enabled}
  if (!routine?.enabled) return null;
  const [h, m] = String(routine.time || "09:00").split(":").map(Number);
  for (let add = 0; add < 8; add++) {
    const d = new Date(from); d.setDate(d.getDate() + add); d.setHours(h, m, 0, 0);
    if (d > from && (!routine.days?.length || routine.days.includes(d.getDay()))) return d;
  }
  return null;
}
export function dueRoutines(routines, now = new Date(), lastFired = {}) {
  return (routines || []).filter((r) => {
    if (!r.enabled) return false;
    const [h, m] = String(r.time || "").split(":").map(Number);
    const today = new Date(now); today.setHours(h, m, 0, 0);
    const key = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()} ${r.time}`;
    return now >= today && now - today < 5 * 60000 &&
      (!r.days?.length || r.days.includes(now.getDay())) && lastFired[r.id] !== key;
  }).map((r) => ({ ...r,
    fireKey: `${now.getFullYear()}-${now.getMonth()}-${now.getDate()} ${r.time}`,
    needsConfirmAtRun: true }));
}
// Compress verified steps: keep goal + last N steps verbatim, summarise the
// rest as counts per action. Facts (paths/figures) in kept steps survive.
export function checkpoint({ goal, steps = [], keepLast = 8 }) {
  const old = steps.slice(0, Math.max(0, steps.length - keepLast));
  const counts = {};
  for (const s of old) counts[s.action || "step"] = (counts[s.action || "step"] || 0) + 1;
  return {
    goal, totalSteps: steps.length,
    summary: old.length
      ? `Earlier verified steps (${old.length}): ` +
        Object.entries(counts).map(([a, n]) => `${a}×${n}`).join(", ")
      : "",
    recent: steps.slice(-keepLast),
    savedAt: new Date().toISOString(),
  };
}
export const resumePrompt = (cp) =>
  `Goal: ${cp.goal}\n${cp.summary}\nRecent verified steps: ` +
  cp.recent.map((s) => s.action + (s.target ? ` ${s.target}` : "")).join("; ") +
  `\nContinue from here. Do not redo verified steps.`;
