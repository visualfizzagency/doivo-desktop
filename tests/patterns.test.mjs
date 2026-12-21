import assert from "node:assert";
import { parseCommand, CommandStream } from "../src/agent/commandStream.js";
import { FrameGate } from "../src/agent/frameGate.js";
import { decide } from "../src/agent/decision.js";
import { MCP_TOOLS, createMcpHandler } from "../src/agent/mcp.js";
import { VoicePipeline, STT_TIERS } from "../src/agent/voicePipeline.js";

let pass = 0; const ok = (c, n) => { assert(c, n); pass++; console.log("ok -", n); };
const settings = { assistantName: "Doivo", permissionMode: "auto", alwaysConfirm: ["delete", "send", "pay", "password", "otp"] };

// command grammar + streaming dispatch before full reply
ok(parseCommand('click 100 200').action === "click", "parse click");
ok(parseCommand('type "hello"').text === "hello", "parse type");
const done = [];
const cs = new CommandStream({ executor: { execute: async (c) => { done.push(c.action); return { ok: true }; } }, settings, confirm: async () => false });
await cs.feed('click 10 20\ntype "hi"\npress Enter\n');
ok(done.join() === "click,type,press", "streaming lines dispatch immediately");
await cs.feed('type "delete file"\nclick 1 1\n');
ok(cs.stopped && done.length === 3, "hard gate declines and stops stream");

// frame gate
const fg = new FrameGate({ threshold: 0.01, heartbeatMs: 2000 });
const f1 = { thumb: new Uint8Array(100).fill(0) };
ok(fg.offer(f1, 0).send, "first frame sent");
ok(!fg.offer(f1, 500).send, "unchanged frame skipped");
ok(fg.offer(f1, 2500).reason === "heartbeat", "heartbeat resends stale view");
ok(fg.offer({ thumb: new Uint8Array(100).fill(255) }, 2600).send, "changed frame sent");

// decision lane
ok(decide("is this risky?", { actionText: "delete the file" }, settings).answer === true, "decision risky");
ok(decide("is it done?", { compareScore: 0.94 }, settings).answer === true, "decision done");
ok(decide("is this for me?", { transcript: "hey doivo open photoshop" }, settings).answer === true, "decision for-me");

// MCP surface through same gate
ok(MCP_TOOLS.length === 5, "mcp tools listed");
const h = createMcpHandler({ executor: { execute: async () => ({ ok: true }) }, settings, confirm: async () => true, decideFn: decide });
const r = await h("doivo_act", { lines: "click 5 5\npress Tab" });
ok(r.results.filter(x => x.ok).length === 2, "mcp act executes gated lines");
ok((await h("doivo_observe")).mode === "dry-run", "mcp observe");

// voice pipeline partials + tiers
ok(STT_TIERS.every(t => t.sizeMB >= 0 && t.label.includes("MB")), "stt tier sizes upfront");
let early = null; const vp = new VoicePipeline(settings, { onInstant: c => early = c });
vp.onPartial("screenshot");
ok(early?.action === "screenshot", "partial transcript early instant dispatch");
ok(vp.typed("open photoshop").instant?.action === "open-app", "typed bypasses STT");
ok(vp.onFinal("photoshop e poster banao").needsBrain, "task routes to planner");

console.log(`\n${pass} passed`);
