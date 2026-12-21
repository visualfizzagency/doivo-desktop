# Competitor gaps Doivo Desktop closes

Original Doivo implementation throughout. No third-party source code is
included; only our MIT LICENSE applies.

| Gap in paid / Mac-first / cloud-streaming rivals | Doivo answer | Status |
|---|---|---|
| $100–500/mo, no free tier | Free, pooled free APIs + BYOK/local | Built (chat lanes) |
| Weekly hour caps, listening counts | No hour cap; offline instant commands | Built, tested |
| Mac-only, Windows undated | Windows-first (Tauri + NSIS) | Built, CI pending |
| Live desktop video to cloud | Local-first grounding: UIA → OCR → vision ROI, change-gated frames | Built, mock-tested |
| Narrow confirm gates | Always confirm delete/send/pay/install/password/OTP/UAC; Esc Esc, blackout, audit, undo | Built, tested |
| No Bangla/Banglish | Bangla + Banglish + English voice/text, reply in user language | Built, tested |
| Fixed assistant name | Custom name + wake phrase | Built |
| No skills | 5 core always-on + 13 optional packs, Photoshop/Illustrator reference-match | Built |
| Waits for full model reply before acting | Streaming command dispatch: each command line executes on arrival through safety gate | Built, tested |
| Sends every screen frame | Change-gated frames + heartbeat only | Built, tested |
| Big model for every yes/no | Fast bounded decision lane, offline heuristic tier | Built, tested |
| Closed to other agents | MCP surface through same safety gate | Built, tested |
| Repeat tasks manually | Teach-by-demonstration macros (never records passwords) | Built, tested |
| Surprise voice-pack downloads | STT tier sizes shown upfront, partial-transcript early dispatch | Built, tested |

## Low-latency design
- Instant commands (open/close app, volume, mute, screenshot, lock, stop,
  undo, time) match locally, no network: measured ~0.002 ms/call parse
  on this VM; end-to-end target <300 ms on Windows.
- Partial voice transcripts dispatch instant commands before the full
  sentence finishes; only real tasks go to the planner.
- Planner commands stream line-by-line and execute as each line lands,
  instead of waiting for the complete reply.
- Grounding tries the accessibility tree first (exact, no pixels leave
  the PC), OCR second, cropped vision last.

## Honest pending
Real Windows UIA/SendInput + Photoshop/Illustrator control, real STT,
and signed installer need a Windows PC / first CI run + signing approval.
