// MCP server surface (pattern: other agents — Claude Code/Codex/Cursor —
// observe screen and act through the SAME safety gate). Original Doivo
// implementation; transport (stdio/HTTP+token) wired in Tauri shell.
import { CommandStream } from "./commandStream.js";
export const MCP_TOOLS = [
  { name: "doivo_observe", description: "Latest screen frame, mode and running tasks", inputSchema: { type: "object", properties: {} } },
  { name: "doivo_run_task", description: "Start a desktop task from a text instruction", inputSchema: { type: "object", required: ["task"], properties: { task: { type: "string" } } } },
  { name: "doivo_act", description: "Send command lines through the safety gate", inputSchema: { type: "object", required: ["lines"], properties: { lines: { type: "string" } } } },
  { name: "doivo_decide", description: "Ask a bounded yes/no decision question", inputSchema: { type: "object", required: ["question"], properties: { question: { type: "string" } } } },
  { name: "doivo_stop", description: "Stop planner and cancel pending commands", inputSchema: { type: "object", properties: {} } },
];
export function createMcpHandler({ executor, settings, confirm, observe, decideFn }) {
  let stream = null;
  return async function handle(name, args = {}) {
    switch (name) {
      case "doivo_observe": return observe ? await observe() : { mode: "dry-run", tasks: [] };
      case "doivo_stop": stream?.stop(); return { stopped: true };
      case "doivo_decide": return decideFn ? decideFn(args.question, args.context || {}, settings) : { answer: null };
      case "doivo_act":
      case "doivo_run_task": {
        stream = new CommandStream({ executor, settings, confirm });
        await stream.feed((args.lines || args.task || "") + "\n");
        await stream.flush();
        return { results: stream.results, stopped: stream.stopped };
      }
      default: return { error: `unknown tool ${name}` };
    }
  };
}
