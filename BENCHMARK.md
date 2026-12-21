# Lightweight benchmark — 22 Dec 2026 (measured, not claimed)
## Size
- Windows NSIS installer v0.3.0: 3.56 MB; macOS dmg 6.13 MB; Linux deb 5.48 MB;
  AppImage 83.7 MB (bundles runtime — heaviest, optional).
- Frontend dist: 376 KB total (JS ~195 KB). Tauri shell, no Electron/Chromium bundle
  (uses system WebView2 on Windows).
## Latency (live, this VM -> gateway, single samples — indicative)
- STT 6s Bangla clip via gateway Groq Whisper: 1.24 s end-to-end.
- Vision grounding: ~3-8 s typical when lane free; free-lane 429s observed
  (Groq Qwen VLM TPM) — fallback lanes then answer or honest busy message.
- Chat full reply: gateway 503 on sample (free lanes busy) after 1.45 s —
  first-token streaming exists client-side but gateway lanes are non-streaming
  internally, so first-token ~= full latency today. Honest gap.
- Voice endpoint silence: 0.8 s native / 0.9 s web after speech ends.
- Local action parse: <1 ms (unit tests); SendInput steps immediate.
## Startup / RAM / CPU
Not measured on a real Windows PC in this environment (no Windows host) —
do not claim numbers. Expected Tauri-class footprint; verify on user's PC
with Task Manager + opt-in local metrics (Settings, p50/p95 durations only).
## Streaming STT Bangla, free tier compare (web check 22 Dec 2026)
- Groq Whisper (current): recurring free, no card, ~8 audio-hrs/day, Bangla ok
  with language=bn pin; NO streaming endpoint (batch per utterance).
- Deepgram Nova-3: true streaming, $200 one-time credit, Bangla support to
  verify before adoption; credit eventually ends -> paid. Needs new account/key
  (owner notice required before adding).
- AssemblyAI: streaming, $50/free-hours credit, then paid; same notice rule.
- Azure F0: 5 real-time hrs/month free, Bangla supported, needs Azure account.
- Local whisper.cpp: no quota/privacy best, CPU cost + model download size,
  Bangla accuracy depends on model size; candidate optional offline lane.
Decision: stay Groq batch (recurring free) + 0.8s endpoint; streaming only via
Deepgram/Azure credit if owner approves new credential — not added silently.
