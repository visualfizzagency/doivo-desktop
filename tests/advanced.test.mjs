import { test } from "node:test";
import assert from "node:assert";
import { VoiceSession, instantCommand, detectLang } from "../src/agent/voice.js";
import { MacroRecorder, replayMacro, WORKFLOW_TEMPLATES, planWorkflow } from "../src/agent/macros.js";
import { suggestions, UndoStack } from "../src/agent/proactive.js";

const s = { assistantName: "Bondhu", wakePhrase: "Hey Bondhu", voiceMode: "continuous" };

test("wake phrase custom name + continuous ignores no-wake", () => {
  const v = new VoiceSession(s);
  assert.equal(v.hear("open photoshop").ignored, true);
  assert.equal(v.hear("Hey Bondhu, open Photoshop").instant.action, "open-app");
});
test("push-to-talk needs no wake; Bangla/Banglish instant offline", () => {
  const v = new VoiceSession({ ...s, voiceMode: "push-to-talk" });
  assert.equal(v.pushToTalk("screenshot nao").instant.action, "screenshot");
  assert.equal(instantCommand("স্ক্রিনশট নাও").offline, true);
  assert.equal(detectLang("file ta kholo"), "banglish");
  assert.equal(detectLang("ফাইলটা খোলো"), "bn");
});
test("teach-by-demonstration records semantic steps, skips secrets, replay vars", () => {
  const r = new MacroRecorder("poster");
  r.record({ app: "photoshop", action: "open", target: "{{file}}" });
  r.record({ app: "browser", action: "type", target: "password field" });
  r.record({ app: "photoshop", action: "export", target: "poster.png" });
  const macro = r.stop();
  assert.equal(macro.steps.length, 2);
  assert.equal(replayMacro(macro, { file: "a.psd" })[0].target, "a.psd");
});
test("multi-app workflow plan with confirm gates", () => {
  const plan = planWorkflow(WORKFLOW_TEMPLATES[0]);
  assert.equal(plan.length, 3);
  assert.equal(plan.at(-1).needsConfirm, true);
});
test("proactive suggestions + undo stack", () => {
  const tips = suggestions({ hour: 10, calendarToday: [1, 2], repeatedTask: { name: "Export", count: 4 }, downloadsCount: 30 });
  assert.ok(tips.length >= 3);
  const u = new UndoStack(); u.push({ action: "move file", inverse: "move back" });
  assert.equal(u.undo().inverse, "move back");
  assert.equal(u.undo(), null);
});
