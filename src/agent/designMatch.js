// Reference-design recreation: analyze reference -> plan layers/tools ->
// execute -> screenshot compare -> iterate until close (score >= 0.9) or
// iteration cap. Same-to-same layout, better output (cleaner type, spacing,
// export sizes). Works for Photoshop + Illustrator playbooks.

export function analyzeReference(ref) {
  // ref: {width,height,elements:[{type:'headline'|'photo'|'shape'|'logo'|'badge'|'body',x,y,w,h,color?,text?}],palette:[]}
  const sorted = [...ref.elements].sort((a, b) => a.y - b.y || a.x - b.x);
  return {
    canvas: { width: ref.width, height: ref.height },
    palette: ref.palette || [],
    readingOrder: sorted.map((e) => e.type),
    elements: sorted,
    headline: sorted.find((e) => e.type === "headline") || null,
  };
}

export function planLayers(analysis, app = "photoshop") {
  const tool = {
    photoshop: { headline: "Type tool", photo: "Place Embedded + mask", shape: "Shape layer",
      logo: "Place Embedded", badge: "Shape + Type", body: "Type tool" },
    illustrator: { headline: "Type tool", photo: "Place + clipping mask", shape: "Rectangle/Ellipse",
      logo: "Place", badge: "Shape + Type", body: "Type tool" },
  }[app] || { headline: "Type tool", photo: "Place", shape: "Shape", logo: "Place", badge: "Shape + Type", body: "Type tool" };
  const steps = [{ action: "new-document", ...analysis.canvas, app }];
  // Build back-to-front: shapes/photos first, text last (editable, never flattened).
  const order = { shape: 0, photo: 1, logo: 2, badge: 3, body: 4, headline: 5 };
  for (const e of [...analysis.elements].sort((a, b) => order[a.type] - order[b.type])) {
    steps.push({ action: "create", layer: e.type, tool: tool[e.type], at: [e.x, e.y],
      size: [e.w, e.h], color: e.color, text: e.text, editable: true });
  }
  steps.push({ action: "export", formats: app === "photoshop" ? ["png", "jpg", "psd"] : ["png", "pdf", "ai"] });
  return steps;
}

// Compare a produced layout against the reference: position/size/type overlap.
export function compareLayout(reference, produced) {
  if (!produced?.elements?.length) return { score: 0, diffs: ["nothing produced"] };
  const diffs = []; let total = 0;
  for (const ref of reference.elements) {
    const got = produced.elements.find((e) => e.type === ref.type &&
      Math.abs(e.x - ref.x) < reference.width * 0.25);
    if (!got) { diffs.push(`missing ${ref.type}`); continue; }
    const dx = Math.abs(got.x - ref.x) / reference.width;
    const dy = Math.abs(got.y - ref.y) / reference.height;
    const dw = Math.abs(got.w - ref.w) / reference.width;
    const s = Math.max(0, 1 - (dx + dy + dw) * 2);
    total += s;
    if (s < 0.85) diffs.push(`${ref.type} off by dx=${dx.toFixed(2)} dy=${dy.toFixed(2)} dw=${dw.toFixed(2)}`);
  }
  return { score: total / reference.elements.length, diffs };
}

export function refinePlan(steps, diffs) {
  // Turn diffs into concrete fix steps for the next iteration.
  return diffs.map((d) => ({ action: "adjust", note: d, verifyAfter: true }));
}
