import { test } from "node:test";
import assert from "node:assert";
import { MockGrounder, ground } from "../src/agent/grounding.js";
import { analyzeReference, planLayers, compareLayout } from "../src/agent/designMatch.js";
import { MockExecutor, runDesignTask } from "../src/agent/loop.js";

const reference = { width: 1080, height: 1350, palette: ["#6d28d9", "#111827"], elements: [
  { type: "shape", x: 0, y: 0, w: 1080, h: 500, color: "#6d28d9" },
  { type: "photo", x: 540, y: 300, w: 480, h: 700 },
  { type: "headline", x: 60, y: 120, w: 700, h: 220, text: "Free AI Agent" },
  { type: "badge", x: 60, y: 380, w: 220, h: 64, text: "$0" },
  { type: "body", x: 60, y: 1100, w: 800, h: 120, text: "Every language." },
]};

test("grounding ladder: UIA hit, OCR hit, vision escalation", async () => {
  const g = new MockGrounder([
    { id: 1, name: "Layers panel", role: "panel", bounds: [0,0,200,600], app: "photoshop" },
    { id: 2, name: "", role: "canvas", bounds: [200,0,800,600], app: "photoshop", ocrText: "Free AI Agent" },
  ]);
  assert.equal((await ground(g, "Layers")).via, "uia");
  assert.equal((await ground(g, "Free AI")).via, "ocr");
  assert.equal((await ground(g, "nonexistent")).needsVision, true);
});

test("reference analysis + layer plan back-to-front, editable", () => {
  const plan = planLayers(analyzeReference(reference), "photoshop");
  assert.equal(plan[0].action, "new-document");
  const creates = plan.filter((s) => s.action === "create");
  assert.equal(creates[0].layer, "shape");
  assert.equal(creates.at(-1).layer, "headline");
  assert.ok(creates.every((s) => s.editable));
  assert.equal(plan.at(-1).action, "export");
});

test("compare score: identical = 1, drifted < 1 with diffs", () => {
  assert.equal(compareLayout(reference, reference).score, 1);
  const drifted = { elements: reference.elements.map((e) => ({ ...e, x: e.x + 200 })) };
  const r = compareLayout(reference, drifted);
  assert.ok(r.score < 0.9 && r.diffs.length > 0);
});

test("full loop matches reference with confirm gates approved", async () => {
  const r = await runDesignTask({ reference, app: "photoshop",
    executor: new MockExecutor(), settings: { permissionMode: "ask-first" },
    confirm: async () => true });
  assert.equal(r.status, "matched");
  assert.ok(r.score >= 0.9);
});

test("loop stops at gate when user declines; blackout blocks", async () => {
  const declined = await runDesignTask({ reference, executor: new MockExecutor(),
    settings: { permissionMode: "ask-first" }, confirm: async () => false });
  assert.equal(declined.status, "stopped-at-gate");
  const blackout = await runDesignTask({ reference, app: "banking",
    executor: new MockExecutor(), settings: { permissionMode: "auto", blackoutApps: ["banking"] },
    confirm: async () => true });
  assert.equal(blackout.status, "blackout");
});
