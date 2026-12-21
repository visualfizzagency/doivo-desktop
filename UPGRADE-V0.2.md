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
