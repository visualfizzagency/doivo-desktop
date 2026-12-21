// Real microphone capture for Doivo Desktop.
// Root-cause fix (v0.1.1): v0.1.0 shipped voice *settings* and transcript
// logic only — nothing ever opened the microphone, so speaking did nothing.
// This module opens the mic (getUserMedia), records with MediaRecorder,
// and transcribes through the Doivo gateway STT lane (free Whisper).
import { DEFAULT_GATEWAY_URL } from "./chat.js";
import { recordMetric } from "./metrics.js";

export function micSupported() {
  return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

export function micErrorMessage(e) {
  const n = e?.name || "";
  if (n === "NotAllowedError" || n === "SecurityError")
    return "Microphone blocked. Windows Settings → Privacy & security → Microphone → turn ON “Let desktop apps access your microphone”, then try again.";
  if (n === "NotFoundError" || n === "OverconstrainedError")
    return "No microphone found. Plug in / enable a mic, then try again.";
  if (n === "NotReadableError")
    return "Microphone is busy in another app. Close it there, then try again.";
  return "Microphone could not start: " + (e?.message || n || "unknown error");
}

// Bangla/Banglish is the primary voice-command language. Whisper auto-detect
// mangles short Banglish commands ("Illustrator kholo" -> gibberish/other
// language), so pin STT to bn; English app names inside Bangla speech still
// transcribe fine, and the action parser accepts Bangla script + Banglish.
export const STT_LANGUAGE = "bn";
export const STT_PROMPT =
  "Bangla/Banglish voice commands: Illustrator kholo, Photoshop kholo, " +
  "Facebook-e jao, comment likho, porer tab, click koro, scroll niche, Save button-e click koro, ektu thamo, chalao, mone rakho, mouse 10px dane, " +
  "ইলাস্ট্রেটর খোলো, ফেসবুকে যাও, কমেন্ট লেখো।";

export async function transcribe(blob, gatewayUrl = DEFAULT_GATEWAY_URL) {
  const t0 = performance.now();
  const fd = new FormData();
  const ext = (blob.type || "").includes("mp4") ? "mp4" : "webm";
  fd.append("file", blob, `voice.${ext}`);
  fd.append("language", STT_LANGUAGE);
  fd.append("prompt", STT_PROMPT);
  const r = await fetch(gatewayUrl.replace(/\/$/, "") + "/v1/audio/transcriptions",
    { method: "POST", body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || ("transcription failed " + r.status));
  recordMetric("stt", performance.now() - t0, "gateway-whisper");
  return (j.text || "").trim();
}

// Push-to-talk recorder: start() opens mic, stop() returns transcript.
export class MicRecorder {
  constructor(gatewayUrl) { this.gatewayUrl = gatewayUrl; this.stream = null; this.rec = null; this.chunks = []; }
  get recording() { return this.rec?.state === "recording"; }
  async start() {
    if (!micSupported()) throw new Error("Microphone recording is not supported in this window.");
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]
      .find((m) => MediaRecorder.isTypeSupported(m));
    this.chunks = [];
    this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.rec.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.rec.start(250);
  }
  stopTracks() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; }
  async stop() {
    if (!this.recording) { this.stopTracks(); return ""; }
    const done = new Promise((res) => { this.rec.onstop = res; });
    this.rec.stop(); await done; this.stopTracks();
    const blob = new Blob(this.chunks, { type: this.rec.mimeType || "audio/webm" });
    this.rec = null;
    if (blob.size < 1200) return ""; // too short / silence
    return transcribe(blob, this.gatewayUrl);
  }
  cancel() { try { this.rec?.stop(); } catch {} this.stopTracks(); this.rec = null; }
}

// Continuous listening: record until ~1.4s of silence after speech (VAD via
// AnalyserNode RMS), return transcript; caller loops. Max 15s per utterance.
export async function listenOnce(gatewayUrl, { isCancelled } = {}) {
  const rec = new MicRecorder(gatewayUrl);
  await rec.start();
  const ctx = new AudioContext();
  const src = ctx.createMediaStreamSource(rec.stream);
  const an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
  const buf = new Float32Array(an.fftSize);
  const t0 = Date.now(); let spokeAt = 0, lastLoud = 0;
  try {
    for (;;) {
      if (isCancelled?.()) { rec.cancel(); return ""; }
      an.getFloatTimeDomainData(buf);
      let sum = 0; for (const v of buf) sum += v * v;
      const rms = Math.sqrt(sum / buf.length);
      const now = Date.now();
      if (rms > 0.015) { if (!spokeAt) spokeAt = now; lastLoud = now; }
      if (spokeAt && now - lastLoud > 900) break;
      if (!spokeAt && now - t0 > 20000) { rec.cancel(); return ""; } // idle reset
      if (now - t0 > 15000 && spokeAt) break;
      await new Promise((r) => setTimeout(r, 90));
    }
    return await rec.stop();
  } finally { ctx.close().catch(() => {}); }
}

// --- Native voice (v0.1.5): WebView2 denies getUserMedia in Tauri, so use
// Rust cpal recording + native TTS; web APIs only as browser fallback. ---
async function invoke(cmd, args) {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke(cmd, args);
}
export const isTauri = () => !!window.__TAURI_INTERNALS__;
function b64Blob(b64) {
  const bin = atob(b64), buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return new Blob([buf], { type: "audio/wav" });
}
export async function nativeMicStart() { await invoke("mic_start"); }
export async function nativeMicLevel() { try { return await invoke("mic_level"); } catch { return 0; } }
export async function nativeMicStop(gatewayUrl) {
  const b64 = await invoke("mic_stop");
  if (!b64) return "";
  return transcribe(b64Blob(b64), gatewayUrl);
}
export async function nativeListenOnce(gatewayUrl) {
  const b64 = await invoke("mic_listen");
  if (!b64) return "";
  return transcribe(b64Blob(b64), gatewayUrl);
}
export async function speakReply(text) {
  const clean = String(text || "").replace(/[#*_`>]/g, "").slice(0, 600);
  if (!clean) return;
  if (isTauri()) { try { await invoke("speak", { text: clean }); return; } catch {} }
  try { const u = new SpeechSynthesisUtterance(clean); u.lang = "bn-BD"; speechSynthesis.speak(u); } catch {}
}
