# Illustrator playbook — reference design, same-to-same, better output

Same loop as Photoshop, vector-first: everything stays editable vector.

1. **Analyze reference**: artboard size, palette (exact hex sampled), type
   hierarchy, shapes, logo placement, reading order.
2. **Plan**: artboard → background shapes (Rectangle/Ellipse, exact fill) →
   placed photo/logo (clipping mask) → badge → body → headline (Type tool,
   outlined only on export copy, never in the working file).
3. **Confirm gates** as Photoshop playbook; work on a copy.
4. **Execute** semantic-first: Illustrator scripting (ExtendScript/UXP) for
   shapes/type/placement, UIA for panels, vision ROI for canvas compare only.
5. **Compare + iterate** to score ≥0.90, max 4 rounds; snap to grid,
   align/distribute, fix tracking/leading for cleaner-than-reference type.
6. **Export**: AI (working) + PDF (print) + PNG at exact size; fonts listed.
7. **Report**: preview, score, diffs fixed, files.

Speed + safety: identical to Photoshop playbook.
