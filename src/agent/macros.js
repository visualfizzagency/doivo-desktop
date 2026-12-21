// Teach-by-demonstration: user shows once, Doivo records semantic steps
// (app + action + target, never raw coordinates/passwords), replays with
// variables, confirm gates still apply on replay.
export class MacroRecorder {
  constructor(name) { this.name = name; this.steps = []; this.recording = true; }
  record(step) {
    if (!this.recording) return;
    if (/password|otp|pin/i.test(step.target || "")) return; // never record secrets
    this.steps.push({ app: step.app, action: step.action, target: step.target, value: step.value ?? null });
  }
  stop() { this.recording = false; return { name: this.name, steps: this.steps, taughtAt: new Date().toISOString() }; }
}
export function replayMacro(macro, vars = {}) {
  return macro.steps.map(s => ({
    ...s,
    target: String(s.target).replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`),
    value: typeof s.value === "string" ? s.value.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`) : s.value,
  }));
}
// Multi-app workflow: ordered steps across apps with handoff data.
export const WORKFLOW_TEMPLATES = [
  { id: "design-to-post", name: "Design → Post", steps: [
    { app: "photoshop", action: "reference-match", target: "poster" },
    { app: "browser", action: "open", target: "facebook.com" },
    { app: "browser", action: "create-post", target: "caption from chat", gate: "send" } ] },
  { id: "invoice-flow", name: "Invoice → Email", steps: [
    { app: "excel", action: "update-sheet", target: "invoice" },
    { app: "files", action: "export-pdf", target: "invoice.pdf" },
    { app: "email", action: "draft", target: "client", gate: "send" } ] },
  { id: "research-brief", name: "Research → Brief", steps: [
    { app: "browser", action: "research", target: "topic" },
    { app: "docs", action: "write-brief", target: "summary" },
    { app: "calendar", action: "schedule", target: "follow-up" } ] },
];
export function planWorkflow(template, vars = {}) {
  return template.steps.map((s, i) => ({ ...s, order: i + 1, needsConfirm: !!s.gate }));
}
