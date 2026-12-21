# Doivo Desktop — stack audit (22 Dec 2026)
No claim is made about any competitor's internal language/stack; this is our stack only.

| Component | Language / framework | Key deps (all free/OSS) |
|---|---|---|
| UI (orb, quick ask, chat, settings, ink overlay) | JavaScript + React 18, Vite 5 | @tauri-apps/api |
| Desktop shell / windows / shortcuts / updater | Rust + Tauri 2 | tauri, global-shortcut, updater, process plugins |
| Mouse/keyboard (SendInput), screenshot (GDI BitBlt), probe | Rust + windows-sys (Win32) | windows-sys, image (JPEG encode) |
| Native mic + TTS | Rust cpal/hound; SAPI/say/espeak | cpal, hound |
| Brain / STT / vision grounding | Cloudflare Worker gateway (JS) -> free provider pool (Groq Whisper + Qwen VLM, Kilo, Pollinations; BYOK optional) | none paid |
| Memory/checkpoints/ink/settings | localStorage (local only) | — |
| CI/release | GitHub Actions (Windows/macOS/Linux), SignPath OSS signing route | — |

## C#/.NET option (UIA + Windows Graphics Capture) — tradeoff, no forced rewrite
Pros: first-class UIA accessibility tree (exact element bounds, no screenshot
needed for many apps), Windows.Graphics.Capture (GPU capture, per-window,
HDR/occlusion-correct), WinUI overlay.
Cons: Windows-only (lose macOS/Linux builds), full rewrite of shell+UI bridge,
.NET runtime/installer size, new signing/CI pipeline, team ramp-up; UIA still
misses canvas/custom-drawn UI (Figma/Photoshop canvas) so vision fallback stays.
Middle path (recommended if UIA needed): keep Tauri/Rust, add a small optional
Windows sidecar (Rust `uiautomation` crate or C# helper exe) called over stdio
for UIA tree + Graphics Capture; no rewrite, no paid deps. Any paid/new
dependency will be flagged to the owner before adoption.
