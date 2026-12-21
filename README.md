# Doivo Desktop

Free AI agent for every language — floating orb + Quick Ask, built-in skills,
ask-first safety. Tauri 2 + React. **Prototype / early build.** Frontend, skills, safety gates and agent
logic are built and unit-tested; real Windows behaviour (orb, hotkey,
install, computer-use actions) still needs testing on a Windows machine.
v0.1.0 is published on GitHub Releases (unsigned until SignPath approval).

## What's built
- **Floating orb** window (light-glass 3D icon, transparent, always on top,
  bottom-right, draggable) — click opens Quick Ask.
- **Quick Ask**: global **Ctrl+Space** toggles a compact chat anywhere.
- **Main app**: chat (saved history), skill store, settings & safety.
- **Chat lanes (brain)**: Doivo gateway by default
  (`https://doivo-gateway.loomreply.workers.dev`, full provider pool;
  changeable in Settings) → Kilo no-key → Pollinations no-key fallback.
  Free, $0, no key needed; model name never shown in chat.
- **BYOK (optional)**: Settings → Your own API key — OpenRouter / Groq /
  Gemini / any OpenAI-compatible base URL + model + key. When set it is the
  first lane for better results, free pool stays as fallback. Key stored
  only in local app storage, sent only to that provider, masked in UI,
  removable any time.
- **Custom assistant name + wake phrase**, language auto (reply in user's
  language), saved locally.
- **Skills**: core 5 (research, coding, writing, data-math, document) built in
  always-on; 13 optional packs toggled in Skills, saved per user.
- **Safety**: ask-first default; always-confirm gates for
  delete/send/pay/install/password/OTP/UAC with an in-app confirm dialog;
  blackout apps list; **Esc Esc** kill switch; audit log (UI + app-data
  `audit.log` via Tauri command).
- **Windows installer**: NSIS per-user (no admin) config + GitHub Actions
  workflow (`.github/workflows/windows-build.yml`) building on
  `windows-latest`, draft release + artifact upload.
- **Auto-updater**: Tauri updater plugin + config pointing at GitHub Releases
  `latest.json` (needs updater keypair — see below).

## Run / build
```sh
npm install
npm run dev            # frontend preview at http://localhost:1420 (#orb #quick #main)
npm run build          # frontend dist/
npm run tauri dev      # desktop app (needs Rust + platform webview deps)
npm run tauri build    # installer for the current OS
```
Windows NSIS installer is produced by the GitHub Actions workflow (or
`npm run tauri build -- --bundles nsis` on Windows).

## Install (Windows)
Download the `-setup.exe` from GitHub Releases and run it — per-user install,
no admin rights needed. If Windows SmartScreen appears, click
**More info → Run anyway**. Signed releases show publisher
**SignPath Foundation**; verify the SHA-256 checksum in the release notes
against your download.

## Code signing policy
Free code signing provided by SignPath.io, certificate by SignPath Foundation.
Only binaries built by GitHub Actions from this repository's tagged releases
are signed, with manual maintainer approval per release. Full policy:
[CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md). Signing setup and the
SmartScreen plan: [SIGNING.md](SIGNING.md).

## Pending before public launch
1. **Windows test**: first CI run / real Windows machine — orb position,
   Ctrl+Space conflicts, WebView2 bootstrapper, NSIS install/uninstall.
2. **Code signing**: SignPath Foundation free OSS application pack ready
   (`SIGNPATH-APPLICATION.md`, `SIGNING.md`,
   `.github/workflows/windows-release.yml` wired, gated on
   `SIGNPATH_ENABLED`). Public MIT repo + v0.1.0 release done; remaining:
   maintainer GitHub MFA confirmation + application submission + SignPath
   approval, then repo secrets/variable. Until a signed build is verified,
   releases are unsigned (SmartScreen "More info → Run anyway").
3. **Updater keys**: done — public key in `tauri.conf.json`, private key in
   repo secret `TAURI_SIGNING_PRIVATE_KEY`.
4. **Release**: v0.1.0 published; signed re-release after SignPath approval.
5. Next features: voice push-to-talk + Bangla STT, screen grounding
   (UIA → OCR → vision), pairing with web account, computer-use actions
   behind the confirm gates already in place.
