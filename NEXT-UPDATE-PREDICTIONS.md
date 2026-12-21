# Next-update predictions — research resource (21 Dec 2026)

Internal research only. No competitor name/credit in product UI or README.

## Verified facts (not predictions)
- "Skydive" = OpenAI feature inside ChatGPT desktop app, launched **14 Dec 2026**
  macOS (Pro outside EEA/UK/Switzerland + Business Premium global), GPT-6.1 Terra,
  live desktop video + streamed voice, own cursor, on-screen annotations,
  interrupt by voice/text/mouse/Esc-Esc, review pause before send/delete,
  adjustable mouse speed, custom instructions, usage drawn from ChatGPT/Codex
  allowance (Pro 100 ≈5h/wk … Pro 500 Default 25h, Fastest 2.7h).
  Sources: community.openai.com/t/meet-skydive-use-your-computer-at-the-speed-of-thought/1431315 (14 Dec);
  business-standard.com/technology/tech-news/openai-skydive-lets-chatgpt-operate-desktop-apps-in-real-time-how-it-works-126121500310_1.html;
  siliconpost.tech/articles/openai-skydive-mac-voice-agent/ (17 Dec).
- **18 Dec update already shipped**: Windows app + holiday free 1h/week for
  Plus (outside EEA/UK/CH) & Business Standard until **2 Jan 2027 10:00 PT**.
  Sources: aifrontierpost.com/articles/openai-skydive-windows-plus-free-hour-jan2-dec18/;
  alternativekits.com/news/chatgpt-skydive-windows-plus-free-hour/ (19 Dec);
  deeptechpost.com/story/openai-expands-skydive-computer-use-agent-windows-holiday-access.
- Hands-on friction reported: caps burn while merely listening; degradation
  after ~20–30 min continuous multi-task (context accumulation); GUI typing
  slow vs API/CLI; pop-ups/stray tabs; acts before user finishes speaking.
  Sources: postsingularityinstitute.fr synthesis of Nate Herk test (15 Dec);
  theoutpost.ai/news-story/openai-s-skydive-impresses-one-reviewer-and-fails-another-s-tasks-36104/ (20 Dec).
- Open-source alternative repo PansaLegrand/open-source-skydive (Apache-2.0,
  NOTICE present, checked 21 Dec): roadmap = interruptible spoken replies,
  live guidance/annotation, verified-step history compression, physical
  takeover, Windows UIA parity, multilingual ASR upgrade (TODO).
  Source: github.com/PansaLegrand/open-source-skydive ROADMAP.md (0.7.3-dev.14, 17 Dec).

## Predicted next updates, ranked
| # | Prediction | Likelihood / evidence | Doivo status | Effort |
|---|---|---|---|---|
| 1 | EEA/UK/Switzerland Pro expansion | High — OpenAI said "working to bring… soon" 14 Dec; excluded from both paid+free routes | N/A (free, global) — marketing point | — |
| 2 | Plus becomes permanent (small allowance) after 2 Jan trial; cheaper listening/idle metering + usage meter | High — trial is conversion funnel; listening-burn is top complaint | **Implemented 21 Dec**: sessionBudget.js (listening vs acting split, 50/80% warn, pause-ask, unlimited default) | done (logic); UI meter S |
| 3 | Teach/show annotation upgrades (step-by-step walkthroughs, colour, point-don't-click) | High — launch feature + OSS roadmap "live guidance" | **Implemented 21 Dec**: annotate.js (teach intent EN/Banglish/Bangla, circle+note+TTL, step list); overlay window rendering pending Tauri shell | done (logic); render M |
| 4 | Long-session reliability: context compression, checkpoint/resume, restart recovery | High — reviewer degradation 20–30 min; OSS shipped history compression | **Implemented 21 Dec**: routines.js checkpoint()+resumePrompt() | done (logic) |
| 5 | Scheduled/background routines ("every morning do X") | Medium — natural next step; proactive opt-in exists in ours | **Implemented 21 Dec**: routines.js nextRun/dueRoutines, confirm-at-run (schedule never pre-approves gates) | done (logic); OS scheduler hookup M |
| 6 | Linux app | Medium-low — asked in community thread 14 Dec, no commitment | Tauri cross-platform already; test on Linux S | S |
| 7 | Multi-monitor + per-app permissions/custom instructions | Medium — privacy criticism (whole desktop streamed) | Partial: blackout list + customInstructions setting added 21 Dec; per-app rules M | M |
| 8 | Mobile companion remote (start/approve from phone) | Medium — pairing already planned in ours | Missing (planned v0.2 pairing) | L |
| 9 | API/CLI-first hybrid (prefer API over GUI typing) | Medium — reviewer decision rule | Partial: MCP tools exist; app-scripting adapters missing | L |

## Implemented 21 Dec 2026 (this change)
- `src/agent/annotate.js` — teach/show mode annotations.
- `src/agent/sessionBudget.js` — listening/acting budget guard, pause-and-ask.
- `src/agent/routines.js` — scheduled routines + session checkpoint/resume.
- Settings defaults: annotationColor, sessionLimitMinutes (0=unlimited),
  routines, customInstructions.
- Tests: `tests/predictions.test.mjs` (6 tests). Full suite pass, build pass.

## Code reuse / licenses
- PansaLegrand/open-source-skydive: **Apache-2.0** with NOTICE (verified in
  clone 21 Dec). Its stack is Rust/Tauri-native; no JS module was copyable
  into this codebase without a rewrite, so **no verbatim code was copied** —
  patterns only (verified-step history compression → checkpoint();
  live-guidance annotation → annotate.js), reimplemented originally.
  Attribution recorded here + THIRD_PARTY_NOTICES.md. If Rust actuators are
  ever ported, Apache-2.0 requires keeping LICENSE/NOTICE and marking changes.
- No-license repos: none used. Earlier shared repos were already audited in
  COMPETITOR-GAPS.md (own rewritten JS, no copied upstream source).
