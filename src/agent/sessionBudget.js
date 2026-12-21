// Session budget guard: track listening vs acting time separately (listening
// idle should not silently burn the user's allowance), warn at 50%/80% of a
// user-set limit and pause-and-ask before continuing. Doivo is free with no
// cap by default — limitMinutes 0 means unlimited, tracking still shown.
// Original Doivo implementation.
export class SessionBudget {
  constructor({ limitMinutes = 0, onWarn } = {}) {
    this.limitMs = limitMinutes > 0 ? limitMinutes * 60000 : 0;
    this.onWarn = onWarn; this.listeningMs = 0; this.actingMs = 0;
    this.warned = new Set(); this.paused = false; this._since = null; this._mode = null;
  }
  start(mode, now = Date.now()) { this.stop(now); this._mode = mode; this._since = now; }
  stop(now = Date.now()) {
    if (this._since == null) return;
    const d = Math.max(0, now - this._since);
    if (this._mode === "listening") this.listeningMs += d; else this.actingMs += d;
    this._since = null; this._mode = null; this.check();
  }
  get totalMs() { return this.listeningMs + this.actingMs; }
  get fraction() { return this.limitMs ? this.totalMs / this.limitMs : 0; }
  check() {
    if (!this.limitMs) return { ok: true, unlimited: true };
    let last = null;
    for (const at of [0.5, 0.8, 1]) {
      if (this.fraction >= at && !this.warned.has(at)) {
        this.warned.add(at);
        last = { at, fraction: this.fraction, pauseAndAsk: at >= 0.5 };
        if (at >= 1) this.paused = true;
        this.onWarn?.(last);
      }
    }
    if (last) return { ok: last.at < 1, ...last };
    return { ok: !this.paused, fraction: this.fraction };
  }
  resume() { this.paused = false; this.warned.delete(1); }
  summary() {
    const min = (ms) => Math.round(ms / 60000 * 10) / 10;
    return { listeningMin: min(this.listeningMs), actingMin: min(this.actingMs),
      totalMin: min(this.totalMs), limitMin: this.limitMs / 60000 || null,
      fraction: Math.round(this.fraction * 100) / 100 };
  }
}
