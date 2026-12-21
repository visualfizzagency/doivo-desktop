// Voice/text PC actions: open apps & sites, tabs, click, type, keys, scroll
// — via Tauri Rust commands (SendInput on Windows).
// parseVoiceAction() is pure (unit-tested); runVoiceAction() executes steps.
// Focus rule: before typing/keys/scroll/click the Doivo window HIDES itself
// so input lands in the app the user is looking at, not in Doivo's own chat.
const OPEN = [
  [/(illustrator|ইলাস্ট্রেটর)/i, "illustrator", "Illustrator khulchi…"],
  [/(photoshop|ফটোশপ)/i, "photoshop", "Photoshop khulchi…"],
  [/(facebook|ফেসবুক)/i, "https://www.facebook.com", "Facebook khulchi…"],
  [/(messenger|মেসেঞ্জার)/i, "https://www.messenger.com", "Messenger khulchi…"],
  [/(whatsapp|হোয়াটসঅ্যাপ)/i, "https://web.whatsapp.com", "WhatsApp khulchi…"],
  [/(gmail|জিমেইল)/i, "https://mail.google.com", "Gmail khulchi…"],
  [/(youtube|ইউটিউব)/i, "https://www.youtube.com", "YouTube khulchi…"],
  [/(chrome|browser|ব্রাউজার)/i, "https://www.google.com", "Browser khulchi…"],
  [/(notepad|নোটপ্যাড)/i, "notepad", "Notepad khulchi…"],
  [/(calculator|ক্যালকুলেটর)/i, "calc", "Calculator khulchi…"],
  [/(excel|এক্সেল)/i, "excel", "Excel khulchi…"],
  [/(word|ওয়ার্ড)/i, "winword", "Word khulchi…"],
  [/(file explorer|files|ফাইল)/i, "explorer", "Files khulchi…"],
];
const isOpen = (q) =>
  /(open|kholo|khul|chalu|চালু|খোল|খুল|jao|যাও|go to|niye jao|নিয়ে যাও)/i.test(q);
import {parseInkCommand,applyInkCommand,loadInk,saveInk} from "./ink.js";
const press = (combo) => ({ cmd: "input_press", args: { combo } });
const type = (text) => ({ cmd: "input_type", args: { text } });
const wait = (ms) => ({ cmd: "__wait", args: { ms } });

export function parseVoiceAction(q) {
  const t = (q || "").trim();
  if (!t) return null;
  let m;
  m = t.match(/^(?:comment|কমেন্ট)\s*(?:likho|lekho|লেখো|লিখো|koro|করো|:)?\s+(.+)$/i);
  if (m) return { hideFirst: true, reply: "Comment likhe dilam — post korte enter dao bolun.",
    steps: [press("c"), wait(700), type(m[1])] };
  m = t.match(/^(?:search koro|search|খুঁজো|খোঁজো)\s+(.+)$/i) ||
      t.match(/^(.+?)\s+(?:search koro|সার্চ করো)$/i);
  if (m) return { hideFirst: true, reply: "Search khulchi…",
    steps: [{ cmd: "open_target", args: { target:
      "https://www.google.com/search?q=" + encodeURIComponent(m[1]) } }] };
  m = t.match(/((?:[a-z0-9-]+\.)+(?:com|org|net|io|ai|bd|co|app|dev)(?:\/\S*)?)/i);
  if (m && isOpen(t) && !OPEN.some(([re]) => re.test(t)))
    return { hideFirst: true, reply: m[1] + " khulchi…",
      steps: [{ cmd: "open_target", args: { target: "https://" + m[1] } }] };
  if (isOpen(t)) for (const [re, target, reply] of OPEN)
    if (re.test(t)) return { hideFirst: true, reply,
      steps: [{ cmd: "open_target", args: { target } }] };
  const ink=parseInkCommand(t);
  if(ink)return{ink,reply:ink.op==="clear"?"Sob dag muche dilam.":"Screen-e dag dilam.",steps:[]};
  if(/(drag|tene nao|টেনে)/i.test(t))return{hideFirst:true,reply:"Drag korlam.",steps:[{cmd:"input_drag_current",args:{dx:240,dy:0}}]};
  if (/(porer tab|next tab|পরের ট্যাব)/i.test(t))
    return { hideFirst: true, reply: "Porer tab-e gelam.", steps: [press("ctrl+tab")] };
  if (/(ager tab|previous tab|আগের ট্যাব)/i.test(t))
    return { hideFirst: true, reply: "Ager tab-e gelam.", steps: [press("ctrl+shift+tab")] };
  if (/(new tab|notun tab|নতুন ট্যাব)/i.test(t))
    return { hideFirst: true, reply: "Notun tab khullam.", steps: [press("ctrl+t")] };
  if (/(tab bondho|close tab|ট্যাব বন্ধ)/i.test(t))
    return { hideFirst: true, reply: "Tab bondho korlam.", steps: [press("ctrl+w")] };
  if (/(window bodlao|switch window|alt tab|উইন্ডো বদলাও)/i.test(t))
    return { hideFirst: true, reply: "Window bodle dilam.", steps: [press("alt+tab")] };
  if (/(window bondho|close window|উইন্ডো বন্ধ)/i.test(t))
    return { hideFirst: true, reply: "Window bondho korlam.", steps: [press("alt+f4")] };
  if (/(desktop dekhao|show desktop|ডেস্কটপ দেখাও)/i.test(t))
    return { hideFirst: true, reply: "Desktop dekhacchi.", steps: [press("win+d")] };
  if (/(refresh|reload|রিফ্রেশ)/i.test(t) && t.length < 30)
    return { hideFirst: true, reply: "Refresh korlam.", steps: [press("f5")] };
  if (/^(back|pichone jao|পিছনে যাও)/i.test(t))
    return { hideFirst: true, reply: "Pichone gelam.", steps: [press("alt+left")] };
  // Creative precision (Figma/Photoshop): 1px/10px nudge, align, layer, brush
  m = t.match(/(?:mouse|মাউস)\s+(\d+)\s*(?:px|pixel)?\s*(dan|right|ডান|bam|left|বাম|upore|up|উপরে|niche|down|নিচে)/i);
  if (m) { const n = Math.min(2000, +m[1]), d = m[2].toLowerCase();
    const dx = /dan|right|ডান/.test(d) ? n : /bam|left|বাম/.test(d) ? -n : 0;
    const dy = /upore|up|উপরে/.test(d) ? -n : /niche|down|নিচে/.test(d) ? n : 0;
    return { hideFirst: true, reply: `Mouse ${n}px soralam.`, steps: [{ cmd: "input_move_relative", args: { dx, dy } }] }; }
  m = t.match(/(?:nudge|sorao|সরাও)\s*(\d+)?\s*(?:px)?\s*(dan|right|ডান|bam|left|বাম|upore|up|উপরে|niche|down|নিচে)/i);
  if (m) { const big = (+m[1] || 1) >= 10, d = m[2].toLowerCase();
    const key = /dan|right|ডান/.test(d) ? "right" : /bam|left|বাম/.test(d) ? "left" : /upore|up|উপরে/.test(d) ? "up" : "down";
    return { hideFirst: true, reply: big ? "10px soralam." : "1px soralam.",
      steps: [press(big ? "shift+" + key : key)] }; }
  if (/(align left|bame align)/i.test(t)) return { hideFirst: true, reply: "Align left (Alt+A).", steps: [press("alt+a")] };
  if (/(align center|majhe align|center align)/i.test(t)) return { hideFirst: true, reply: "Align center (Alt+H).", steps: [press("alt+h")] };
  if (/(align right|dane align)/i.test(t)) return { hideFirst: true, reply: "Align right (Alt+D).", steps: [press("alt+d")] };
  if (/(duplicate layer|layer duplicate|copy layer)/i.test(t)) return { hideFirst: true, reply: "Layer duplicate (Ctrl+J).", steps: [press("ctrl+j")] };
  if (/(group koro|group it|গ্রুপ)/i.test(t) && t.length < 30) return { hideFirst: true, reply: "Group (Ctrl+G).", steps: [press("ctrl+g")] };
  if (/(ungroup)/i.test(t)) return { hideFirst: true, reply: "Ungroup (Ctrl+Shift+G).", steps: [press("ctrl+shift+g")] };
  if (/(brush boro|brush size boro)/i.test(t)) return { hideFirst: true, reply: "Brush boro.", steps: [press("bracketright")] };
  if (/(brush choto|brush size choto)/i.test(t)) return { hideFirst: true, reply: "Brush choto.", steps: [press("bracketleft")] };
  if (/(zoom fit|fit screen|purota dekhao)/i.test(t)) return { hideFirst: true, reply: "Zoom fit (Ctrl+0).", steps: [press("ctrl+0")] };
  if (/(zoom 100|actual size)/i.test(t)) return { hideFirst: true, reply: "Zoom 100% (Ctrl+1).", steps: [press("ctrl+1")] };
  if (/(double click|ডাবল ক্লিক)/i.test(t))
    return { hideFirst: true, reply: "Double click korlam.",
      steps: [{ cmd: "input_click_current", args: { right: false, double: true } }] };
  if (/(right click|রাইট ক্লিক)/i.test(t))
    return { hideFirst: true, reply: "Right click korlam.",
      steps: [{ cmd: "input_click_current", args: { right: true, double: false } }] };
  if (/^(click|click koro|ক্লিক|ক্লিক করো)/i.test(t))
    return { hideFirst: true, reply: "Click korlam.",
      steps: [{ cmd: "input_click_current", args: { right: false, double: false } }] };
  if (/(mouse majhkhane|mouse center|মাউস মাঝখানে)/i.test(t))
    return { hideFirst: true, reply: "Mouse majhkhane nilam.",
      steps: [{ cmd: "input_move_center", args: {} }] };
  m = t.match(/^(?:type|likho|lekho|লেখো|লিখো)\s+(.+)$/i);
  if (m) return { hideFirst: true, reply: "Likhe dilam.", steps: [type(m[1])] };
  if (/scroll (down|niche|নিচে)/i.test(t) || /^(niche|নিচে) (jao|scroll)/i.test(t))
    return { hideFirst: true, reply: "Scroll korlam.",
      steps: [{ cmd: "input_scroll", args: { notches: -5 } }] };
  if (/scroll (up|upore|উপরে)/i.test(t) || /^(upore|উপরে) (jao|scroll)/i.test(t))
    return { hideFirst: true, reply: "Scroll korlam.",
      steps: [{ cmd: "input_scroll", args: { notches: 5 } }] };
  if (/^(enter|press enter|enter dao|এন্টার)/i.test(t))
    return { hideFirst: true, reply: "Enter dilam.", steps: [press("enter")] };
  if (/(save koro|save|সেভ)/i.test(t) && t.length < 30)
    return { hideFirst: true, reply: "Save korlam (Ctrl+S).", steps: [press("ctrl+s")] };
  if (/^(undo|আনডু)/i.test(t))
    return { hideFirst: true, reply: "Undo korlam.", steps: [press("ctrl+z")] };
  if (/(select all|sob select|সব সিলেক্ট)/i.test(t))
    return { hideFirst: true, reply: "Sob select korlam.", steps: [press("ctrl+a")] };
  if (/(copy koro|copy|কপি)/i.test(t) && t.length < 30)
    return { hideFirst: true, reply: "Copy korlam.", steps: [press("ctrl+c")] };
  if (/(paste koro|paste|পেস্ট)/i.test(t) && t.length < 30)
    return { hideFirst: true, reply: "Paste korlam.", steps: [press("ctrl+v")] };
  if (/(zoom in|boro koro|বড় করো)/i.test(t) && t.length < 30)
    return { hideFirst: true, reply: "Zoom in korlam.", steps: [press("ctrl+plus")] };
  if (/(zoom out|choto koro|ছোট করো)/i.test(t) && t.length < 30)
    return { hideFirst: true, reply: "Zoom out korlam.", steps: [press("ctrl+minus")] };
  return null;
}

async function invoke(cmd, args) {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke(cmd, args);
}
async function hideSelf() {
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const w = getCurrentWindow();
    if (w.label !== "orb") await w.hide();
  } catch { /* browser preview: nothing to hide */ }
}
export async function runVoiceAction(q) {
  const plan = parseVoiceAction(q);
  if (!plan) return null;
  try {
    if(plan.ink){saveInk(applyInkCommand(loadInk(),plan.ink));try{const {WebviewWindow}=await import("@tauri-apps/api/webviewWindow");const {getAllWebviewWindows}=await import("@tauri-apps/api/webviewWindow");for(const w of await getAllWebviewWindows()){if(w.label.startsWith("overlay")){if(plan.ink.op==="hide")await w.hide();else await w.show()}}}catch{}return plan.reply}
    let before=null;try{before=await invoke("screen_probe",{})}catch{}
    if (plan.hideFirst) { await hideSelf(); await new Promise((r) => setTimeout(r, 400)); }
    for (const s of plan.steps) {
      if (s.cmd === "__wait") { await new Promise((r) => setTimeout(r, s.args.ms)); continue; }
      await invoke(s.cmd, s.args);
    }
    try{const after=await invoke("screen_probe",{});if(before&&after&&before.hash===after.hash&&/type|comment|search/i.test(q))return plan.reply+" (screen change bujhlam na, check korun)";}catch{}
    return plan.reply;
  } catch (e) { return "Action ta korte parlam na: " + (e?.message || e); }
}
