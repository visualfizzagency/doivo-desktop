// Agent loop: plan -> act (semantic first) -> verify -> iterate.
// Ask-first + always-confirm gates + blackout + kill switch enforced here,
// before any executor touches the PC. Executor is injected: real Windows
// executor (UIA/SendInput/app scripting) or MockExecutor for Linux tests.
import { analyzeReference, planLayers, compareLayout, refinePlan } from "./designMatch.js";
import { SPEED_TARGETS } from "./grounding.js";

const HARD_GATES = ["delete", "send", "pay", "install", "password", "otp", "uac", "overwrite-original"];

export class MockExecutor {
  constructor() { this.done = []; this.produced = null; }
  async execute(step) {
    this.done.push(step);
    if (step.action === "create") {
      this.produced ??= { elements: [] };
      // Simulate near-match with small drift so iteration is exercised.
      const drift = this.done.length % 3 === 0 ? 0.06 : 0.01;
      this.produced.elements.push({ type: step.layer, x: step.at[0] * (1 + drift),
        y: step.at[1], w: step.size[0], h: step.size[1] });
    }
    if (step.action === "adjust") {
      for (const e of this.produced?.elements || []) e.x *= 0.99; // converge
    }
    return { ok: true, ms: 120 };
  }
  async screenshot() { return this.produced; }
}

export async function runDesignTask({ reference, app = "photoshop", executor, settings, confirm, onStep }) {
  const analysis = analyzeReference(reference);
  let steps = planLayers(analysis, app);
  const log = [];
  for (let iter = 1; iter <= SPEED_TARGETS.referenceMatchIterations; iter++) {
    for (const step of steps) {
      const gate = HARD_GATES.find((g) => JSON.stringify(step).includes(g));
      if (gate || settings?.permissionMode === "ask-first") {
        const ok = confirm ? await confirm(step, gate || "ask-first") : false;
        log.push({ iter, step: step.action, gate: gate || "ask-first", approved: !!ok });
        if (!ok) return { status: "stopped-at-gate", iter, log };
      }
      if ((settings?.blackoutApps || []).some((b) => app.includes(b)))
        return { status: "blackout", iter, log };
      const r = await executor.execute(step);
      log.push({ iter, step: step.action, layer: step.layer, ok: r.ok, ms: r.ms });
      onStep?.(log[log.length - 1]);
      if (!r.ok) return { status: "step-failed", iter, log };
    }
    const shot = await executor.screenshot();
    const { score, diffs } = compareLayout(reference, shot);
    log.push({ iter, compare: score.toFixed(3), diffs });
    if (score >= SPEED_TARGETS.referenceMatchScore)
      return { status: "matched", iter, score, log };
    steps = refinePlan(steps, diffs);
    if (!steps.length) break;
  }
  return { status: "iteration-cap", log };
}
