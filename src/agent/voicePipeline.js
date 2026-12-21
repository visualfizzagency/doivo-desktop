// Voice pipeline (pattern: push-to-talk/wake -> local Whisper STT ->
// partial transcripts dispatch instant commands early, full tasks go to
// planner; typed input bypasses STT). Original Doivo implementation.
// Tier sizes shown upfront — no surprise large voice pack.
import { instantCommand, detectLang } from "./voice.js";
export const STT_TIERS = [
  { id: "tiny", label: "Tiny (fast, ~75 MB)", sizeMB: 75, bangla: "basic" },
  { id: "base", label: "Base (balanced, ~145 MB)", sizeMB: 145, bangla: "good" },
  { id: "small-bn", label: "Small + Bangla pack (~480 MB)", sizeMB: 480, bangla: "best" },
  { id: "cloud-free", label: "Free cloud lane (0 MB, audio leaves PC)", sizeMB: 0, bangla: "good" },
];
export class VoicePipeline {
  constructor(settings, { onInstant, onTask } = {}) {
    this.settings = settings; this.onInstant = onInstant; this.onTask = onTask;
    this.partial = ""; this.dispatchedInstant = false;
  }
  // Streaming partial transcript: fire instant command as soon as it is
  // unambiguous, while user is still talking.
  onPartial(text) {
    this.partial = text;
    if (!this.dispatchedInstant) {
      const cmd = instantCommand(text);
      if (cmd && ["screenshot", "mute", "lock-pc", "kill-switch"].includes(cmd.action)) {
        this.dispatchedInstant = true; this.onInstant?.(cmd);
        return { early: cmd };
      }
    }
    return { partial: text, lang: detectLang(text) };
  }
  onFinal(text) {
    const cmd = instantCommand(text);
    this.partial = ""; const was = this.dispatchedInstant; this.dispatchedInstant = false;
    if (cmd && !was) { this.onInstant?.(cmd); return { instant: cmd }; }
    if (cmd && was) return { instant: cmd, alreadyDispatched: true };
    const task = { command: text, lang: detectLang(text), needsBrain: true };
    this.onTask?.(task); return task;
  }
  typed(text) { return this.onFinal(text); } // bypass STT
}
