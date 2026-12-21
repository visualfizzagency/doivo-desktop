// Voice/text PC actions: open apps & sites, type, keys, scroll — via Tauri
// Rust commands (SendInput on Windows). Returns reply text if handled.
const OPEN = [
  [/(illustrator|ইলাস্ট্রেটর)/i, "illustrator", "Illustrator khulchi…"],
  [/(photoshop|ফটোশপ)/i, "photoshop", "Photoshop khulchi…"],
  [/(facebook|ফেসবুক)/i, "https://www.facebook.com", "Facebook khulchi…"],
  [/(youtube|ইউটিউব)/i, "https://www.youtube.com", "YouTube khulchi…"],
  [/(chrome|browser|ব্রাউজার)/i, "https://www.google.com", "Browser khulchi…"],
  [/(notepad|নোটপ্যাড)/i, "notepad", "Notepad khulchi…"],
  [/(calculator|ক্যালকুলেটর)/i, "calc", "Calculator khulchi…"],
  [/(excel|এক্সেল)/i, "excel", "Excel khulchi…"],
  [/(word|ওয়ার্ড)/i, "winword", "Word khulchi…"],
  [/(file explorer|files|ফাইল)/i, "explorer", "Files khulchi…"],
];
const isOpen = (q) => /(open|kholo|khul|চালু|খোল|খুল)/i.test(q);
async function invoke(cmd, args) {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke(cmd, args);
}
export async function runVoiceAction(q) {
  const t = q.trim();
  try {
    if (isOpen(t)) for (const [re, target, reply] of OPEN)
      if (re.test(t)) { await invoke("open_target", { target }); return reply; }
    let m = t.match(/^(?:type|likho|লেখো|লিখো)\s+(.+)$/i);
    if (m) { await invoke("input_type", { text: m[1] }); return "Likhe dilam."; }
    if (/scroll (down|niche|নিচে)/i.test(t)) { await invoke("input_scroll", { notches: -5 }); return "Scroll korlam."; }
    if (/scroll (up|upore|উপরে)/i.test(t)) { await invoke("input_scroll", { notches: 5 }); return "Scroll korlam."; }
    if (/^(enter|press enter|এন্টার)/i.test(t)) { await invoke("input_press", { combo: "enter" }); return "Enter dilam."; }
    if (/(save koro|save|সেভ)/i.test(t) && t.length < 30) { await invoke("input_press", { combo: "ctrl+s" }); return "Save korlam (Ctrl+S)."; }
    if (/^(undo|আনডু)/i.test(t)) { await invoke("input_press", { combo: "ctrl+z" }); return "Undo korlam."; }
    if (/(copy koro|copy)/i.test(t) && t.length < 30) { await invoke("input_press", { combo: "ctrl+c" }); return "Copy korlam."; }
    if (/(paste koro|paste)/i.test(t) && t.length < 30) { await invoke("input_press", { combo: "ctrl+v" }); return "Paste korlam."; }
  } catch (e) { return "Action ta korte parlam na: " + (e?.message || e); }
  return null;
}
