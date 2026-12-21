// Streaming command-line dispatch (pattern: planner emits one command per
// line, each line executes as soon as its newline arrives — no waiting for
// the full reply). Original Doivo implementation.
// Grammar: click x y | type "text" | press Key | scroll up|down n |
//          open <app> | wait ms | done | ask "question"
import { classifyAction } from "../lib/safety.js";

export function parseCommand(line) {
  const s = String(line || "").trim();
  if (!s || s.startsWith("#")) return null;
  let m;
  if ((m = s.match(/^click\s+(\d+)\s+(\d+)$/i))) return { action: "click", x: +m[1], y: +m[2] };
  if ((m = s.match(/^type\s+"(.*)"$/i))) return { action: "type", text: m[1] };
  if ((m = s.match(/^press\s+(\S+)$/i))) return { action: "press", key: m[1] };
  if ((m = s.match(/^scroll\s+(up|down)(?:\s+(\d+))?$/i)))
    return { action: "scroll", dir: m[1].toLowerCase(), amount: +(m[2] || 3) };
  if ((m = s.match(/^open\s+(.+)$/i))) return { action: "open-app", target: m[1].trim() };
  if ((m = s.match(/^wait\s+(\d+)$/i))) return { action: "wait", ms: Math.min(+m[1], 10000) };
  if (/^done$/i.test(s)) return { action: "done" };
  if ((m = s.match(/^ask\s+"(.*)"$/i))) return { action: "ask", question: m[1] };
  return { action: "unknown", raw: s };
}

export class CommandStream {
  constructor({ executor, settings, confirm, onEvent } = {}) {
    this.buf = ""; this.executor = executor; this.settings = settings || {};
    this.confirm = confirm; this.onEvent = onEvent; this.stopped = false; this.results = [];
  }
  stop() { this.stopped = true; }
  async feed(chunk) {
    this.buf += chunk;
    let i;
    while ((i = this.buf.indexOf("\n")) >= 0) {
      const line = this.buf.slice(0, i); this.buf = this.buf.slice(i + 1);
      await this.dispatch(line);
      if (this.stopped) break;
    }
  }
  async flush() { if (this.buf.trim()) await this.dispatch(this.buf); this.buf = ""; }
  async dispatch(line) {
    const cmd = parseCommand(line);
    if (!cmd || this.stopped) return null;
    const cls = classifyAction(JSON.stringify(cmd), this.settings);
    if (cls.hardGate || cmd.action === "ask") {
      const ok = this.confirm ? await this.confirm(cmd, cls.reason) : false;
      this.results.push({ cmd, gated: true, approved: !!ok });
      this.onEvent?.(this.results.at(-1));
      if (!ok) { this.stopped = true; return this.results.at(-1); }
      if (cmd.action === "ask") return this.results.at(-1);
    }
    if (cmd.action === "unknown") {
      this.results.push({ cmd, ok: false, error: "unknown command" });
    } else if (cmd.action === "done") {
      this.stopped = true; this.results.push({ cmd, ok: true });
    } else {
      const r = this.executor ? await this.executor.execute(cmd) : { ok: true, dryRun: true };
      this.results.push({ cmd, ok: !!r.ok, ms: r.ms });
    }
    this.onEvent?.(this.results.at(-1));
    return this.results.at(-1);
  }
}
