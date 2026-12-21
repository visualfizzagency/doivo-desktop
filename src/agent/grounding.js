// Screen grounding ladder (local-first, original Doivo implementation):
// 1) UIA accessibility tree (exact, fast, no pixels leave PC)
// 2) OCR (WinRT on Windows) for text UIA misses
// 3) Vision ROI / Set-of-Mark only for the cropped region that failed 1+2
// On Linux/CI a MockGrounder simulates the tree so the loop is testable.
// Real UIA/OCR/vision providers are Windows-side (Tauri commands, TODO spike).

export class MockGrounder {
  constructor(tree) { this.tree = tree; } // [{id,name,role,bounds:[x,y,w,h],app}]
  async find(query, { app } = {}) {
    const q = query.toLowerCase();
    const hit = this.tree.find((n) =>
      (!app || n.app === app) &&
      (n.name.toLowerCase().includes(q) || n.role.toLowerCase() === q));
    if (hit) return { ...hit, via: "uia", confidence: 0.99 };
    const ocr = this.tree.find((n) => n.ocrText?.toLowerCase().includes(q));
    if (ocr) return { ...ocr, via: "ocr", confidence: 0.9 };
    return null; // caller escalates to vision ROI
  }
  async screenshot() { return { mock: true, note: "simulated frame" }; }
}

export async function ground(grounder, query, opts = {}) {
  const t0 = Date.now();
  const hit = await grounder.find(query, opts);
  if (hit) return { ...hit, ms: Date.now() - t0 };
  // Vision escalation is explicit and region-scoped, never whole-desktop cloud video.
  return { via: "vision-roi", confidence: 0, needsVision: true, query, ms: Date.now() - t0 };
}

export const SPEED_TARGETS = {
  instantCommandMs: 300, firstReactionMs: 500, medianStepMs: 1500,
  referenceMatchIterations: 4, referenceMatchScore: 0.9,
};
