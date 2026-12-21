import assert from "node:assert";
import { isTeachIntent, annotationFor, stepAnnotations, annotationAlive } from "../src/agent/annotate.js";
import { SessionBudget } from "../src/agent/sessionBudget.js";
import { nextRun, dueRoutines, checkpoint, resumePrompt } from "../src/agent/routines.js";
let n = 0; const ok = (name, fn) => { fn(); n++; console.log("ok -", name); };

ok("teach intent en/banglish/bn, action intent not teach", () => {
  assert.equal(isTeachIntent("show me where to click"), true);
  assert.equal(isTeachIntent("kothay click korbo dekhao"), true);
  assert.equal(isTeachIntent("কোথায় ক্লিক করবো"), true);
  assert.equal(isTeachIntent("click the blue button"), false);
});
ok("annotation circles target with note/color/ttl", () => {
  const a = annotationFor({ bounds: [100, 200, 80, 30], name: "Export" });
  assert.deepEqual(a.center, { x: 140, y: 215 });
  assert.equal(a.note, "Export"); assert.equal(annotationAlive(a), true);
  assert.equal(annotationAlive(a, a.createdAt + a.ttlMs + 1), false);
  assert.equal(annotationFor(null), null);
  assert.equal(stepAnnotations([{ bounds: [0,0,10,10] }, { bounds: [0,0,10,10] }])[1].step, 2);
});
ok("budget separates listening/acting, warns 50%, pauses at limit", () => {
  const warns = [];
  const b = new SessionBudget({ limitMinutes: 10, onWarn: (e) => warns.push(e.at) });
  b.start("listening", 0); b.stop(5 * 60000);
  assert.equal(b.summary().listeningMin, 5);
  assert.deepEqual(warns, [0.5]);
  b.start("acting", 0); b.stop(5 * 60000);
  assert.equal(b.paused, true); assert.equal(b.summary().totalMin, 10);
  b.resume(); assert.equal(b.paused, false);
});
ok("budget unlimited by default (free, no cap)", () => {
  const b = new SessionBudget(); b.start("acting", 0); b.stop(999 * 60000);
  assert.equal(b.check().unlimited, true); assert.equal(b.paused, false);
});
ok("routine next run + due window, confirm at run", () => {
  const r = { id: "r1", time: "09:00", days: [], enabled: true };
  const from = new Date("2026-12-21T08:00:00");
  assert.equal(nextRun(r, from).getHours(), 9);
  assert.equal(nextRun({ ...r, enabled: false }, from), null);
  const due = dueRoutines([r], new Date("2026-12-21T09:02:00"), {});
  assert.equal(due.length, 1); assert.equal(due[0].needsConfirmAtRun, true);
  assert.equal(dueRoutines([r], new Date("2026-12-21T09:02:00"),
    { r1: due[0].fireKey }).length, 0);
});
ok("checkpoint compresses old steps, resume keeps goal+recent", () => {
  const steps = Array.from({ length: 20 }, (_, i) =>
    ({ action: i % 2 ? "click" : "type", target: `f${i}` }));
  const cp = checkpoint({ goal: "invoice sheet", steps });
  assert.equal(cp.recent.length, 8); assert.match(cp.summary, /click×6/);
  assert.match(resumePrompt(cp), /Goal: invoice sheet/);
  assert.match(resumePrompt(cp), /Do not redo/);
});
console.log(`\n${n} passed`);
