# v0.2 gap audit -> fix
Was: native mic/TTS, open/tab/click/type/scroll, orb+quick, confirm gate.
Missing/wrong: no overlay window (annotate mock), no ink edit, busy blocked new
instructions, Esc only alert, no drag, no step verify, grounding mock.
Fixed: transparent overlay (Ctrl+Shift+D edit/passthrough), pen/marker/arrow/
label/eraser/select move/resize/copy/paste, normalized per-monitor coords,
task queue + stop/correction + abort, drag, screen_probe verify (cursor/
foreground/sampled hash, no pixels leave PC).
Limits: vision grounding of named UI elements still not real (click = cursor
place); multi-monitor overlay = primary fullscreen, marks normalized;
real mic/overlay test needs user Windows PC.
Usage: Ctrl+Space composer; mic/continuous; say "label Save", "arrow dao",
"highlight koro", "sob dag muche dao", "stop"; Ctrl+Shift+D draw/edit.

## v0.3.0 — screen vision grounding + multi-monitor overlay
- Say "Save button-e click koro" / "click the Save button" / "Post button ta dekhao":
  Doivo screenshots the monitor (only after one-time consent in Settings/chat),
  a free vision lane (gateway Groq Qwen VLM, grid-annotated shot; BYOK first if set)
  returns coordinates, Doivo moves + clicks. Low confidence = arrow only, no click.
  Screenshot is downscaled JPEG, sent once, never stored.
- One transparent ink overlay per monitor (physical rect, exact scaling);
  marks are stored per monitor. Ctrl+Shift+D toggles edit on all displays.
- Limits: vision accuracy is model-dependent (small/dense UI can miss);
  free-lane rate limits can make grounding wait; capture/click Windows-only;
  real multi-monitor + mic test on user's PC still pending.

## v0.3.1 — pause/resume, memory/checkpoints, creative precision
- "ektu thamo" = pause queue, "chalao" = resume; stop still aborts.
- "mone rakho X" saves local memory; Settings view/edit/delete memory +
  task checkpoints (queue snapshot survives restart, delete anytime).
- Creative: "mouse 25px dane", "nudge 10 dan" (Shift+arrow), align left/
  center/right, duplicate layer, group/ungroup, brush boro/choto, zoom fit/100.
- Voice latency: silence endpoint 1.2s -> 0.8s native (0.9s web), STT prompt
  extended with Banglish command vocabulary. Safety gates: Bangla send/delete/pay.
- Stack audit + C#/.NET tradeoff: STACK-AUDIT.md (no forced rewrite).
