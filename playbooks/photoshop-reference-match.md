# Photoshop playbook — reference design, same-to-same, better output

Goal: user drops a reference poster/design → Doivo recreates it fast in
Photoshop, editable layers, cleaner than the reference (type, spacing, export).

## Workflow (agent loop)
1. **Analyze reference** (vision): canvas size/ratio, palette, reading order,
   every element (headline, photo, shape, logo, badge, body) with position/size.
2. **Plan layers** back-to-front: background/shape → photo (Place Embedded +
   mask, never destructive) → logo → badge → body → headline (Type tool,
   editable text, matched font weight/tracking; Bangla+Latin → Hind Siliguri).
3. **Confirm gate** before first action (ask-first) and before
   overwrite-original / export-over-existing. Work on a copy, never the original.
4. **Execute** semantic-first: Photoshop scripting/UXP actions where possible,
   UIA tree for panels/menus, OCR fallback, vision ROI only for canvas checks.
   Verify after every step (screenshot region, layer exists).
5. **Compare**: screenshot vs reference — layout score (position/size/type).
   Below 0.90 → adjust steps (move/resize/retype) and re-compare, max 4 rounds.
6. **Better-output pass**: alignment grid snap, consistent margins, contrast
   check, export PNG/JPG at exact platform size (4:5, 9:16, 16:9) + PSD kept.
7. **Report**: preview image, score, what changed vs reference, files saved.

## Speed targets
First reaction <500ms · median step <1.5s · simple poster <3 min end-to-end ·
match score ≥0.90 within ≤4 iterations.

## Safety
Ask-first · always confirm delete/send/pay/install/password/OTP/UAC/overwrite ·
blackout apps never read · Esc Esc / mouse-pause / voice stop · audit log every step.
