// Change-gated screen frames (pattern: only send frames that changed,
// downscaled grayscale thumbnail diff + heartbeat so planner never works
// from a stale view). Original Doivo implementation.
export function thumbnailDiff(a, b) {
  if (!a || !b || a.length !== b.length) return 1;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / (a.length * 255);
}
export class FrameGate {
  constructor({ threshold = 0.01, heartbeatMs = 2000 } = {}) {
    this.threshold = threshold; this.heartbeatMs = heartbeatMs;
    this.last = null; this.lastSentAt = 0; this.sent = 0; this.skipped = 0;
  }
  // frame: {thumb: Uint8Array grayscale, ts}
  offer(frame, now = Date.now()) {
    const diff = thumbnailDiff(this.last?.thumb, frame.thumb);
    const heartbeat = now - this.lastSentAt >= this.heartbeatMs;
    if (diff >= this.threshold || heartbeat || !this.last) {
      this.last = frame; this.lastSentAt = now; this.sent++;
      return { send: true, diff, reason: heartbeat && diff < this.threshold ? "heartbeat" : "changed" };
    }
    this.skipped++;
    return { send: false, diff, reason: "unchanged" };
  }
}
