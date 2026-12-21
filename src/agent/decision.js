// Fast decision lane (pattern: bounded yes/no judgments — risky? done?
// for-me? — answered by a cheap/offline decider so the big planner only
// plans). Original Doivo implementation, heuristic offline tier.
import { classifyAction } from "../lib/safety.js";
export function decide(question, context = {}, settings = {}) {
  const q = String(question).toLowerCase();
  if (/risk|danger|safe/.test(q)) {
    const cls = classifyAction(context.actionText || "", settings);
    return { answer: cls.hardGate, confidence: cls.hardGate ? 0.95 : 0.7, lane: "offline-heuristic", reason: cls.reason };
  }
  if (/done|finished|complete/.test(q)) {
    const done = !!context.verifyOk || (context.compareScore ?? 0) >= 0.9;
    return { answer: done, confidence: done ? 0.9 : 0.6, lane: "offline-heuristic" };
  }
  if (/for me|relevant|mine/.test(q)) {
    const wake = (settings.assistantName || "doivo").toLowerCase();
    return { answer: (context.transcript || "").toLowerCase().includes(wake), confidence: 0.8, lane: "offline-heuristic" };
  }
  return { answer: null, confidence: 0, lane: "needs-brain" };
}
export const DECISION_QUESTIONS = ["is-risky", "is-done", "is-for-me"];
