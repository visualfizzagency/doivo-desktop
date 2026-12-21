// Proactive suggestions + undo stack. Suggestions are opt-in, local signals
// only (time, repeated macro, idle app), never prompt content sent anywhere.
export function suggestions(ctx) {
  const out = [];
  if (ctx.hour >= 9 && ctx.hour <= 11 && ctx.calendarToday?.length)
    out.push({ id: "morning-brief", text: `আজ ${ctx.calendarToday.length}টা meeting আছে — brief বানিয়ে দিই?`, action: "morning-brief" });
  if (ctx.repeatedTask && ctx.repeatedTask.count >= 3)
    out.push({ id: "teach-macro", text: `"${ctx.repeatedTask.name}" ${ctx.repeatedTask.count}বার করলে — macro শিখিয়ে দিলে এক command-এ হবে।`, action: "teach-macro" });
  if (ctx.downloadsCount > 20)
    out.push({ id: "tidy-downloads", text: "Downloads-এ অনেক file জমেছে — সাজিয়ে দিই?", action: "file-organise" });
  if (ctx.idleMinutes > 45)
    out.push({ id: "break", text: "অনেকক্ষণ কাজ করছো — ৫ মিনিট break নাও, আমি state save রাখছি।", action: "break" });
  return out;
}
export class UndoStack {
  constructor() { this.stack = []; }
  push(entry) { this.stack.push({ ...entry, ts: Date.now() }); }
  undo() { const e = this.stack.pop(); return e ? { undone: e.action, inverse: e.inverse } : null; }
  get size() { return this.stack.length; }
}
