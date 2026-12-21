import React, { useEffect, useRef, useState } from "react";
import { askDoivo, systemPrompt } from "./lib/chat.js";
import { CORE_SKILLS, OPTIONAL_SKILLS, loadSettings, saveSettings } from "./lib/settings.js";
import { BYOK_PRESETS, maskKey } from "./lib/byok.js";
import { audit, classifyAction, loadAudit } from "./lib/safety.js";
import { WORKFLOW_TEMPLATES, planWorkflow } from "./agent/macros.js";
import { suggestions } from "./agent/proactive.js";
import { MicRecorder, micErrorMessage, listenOnce, isTauri, nativeMicStart, nativeMicStop, nativeMicLevel, nativeListenOnce, speakReply } from "./lib/mic.js";
import { parseVoiceAction } from "./lib/actions.js";
import { stripWake } from "./agent/voice.js";
import { runVoiceAction } from "./lib/actions.js";
import Overlay from "./Overlay.jsx";
import {TaskQueue,isStopCommand,isPauseCommand,isResumeCommand} from "./lib/taskQueue.js";
import {summarizeMetrics,clearMetrics} from "./lib/metrics.js";
import {parseMemoryCommand,addMemory,loadMemory,editMemory,deleteMemory,clearMemory,memoryPrompt,loadCheckpoints,saveCheckpoint,deleteCheckpoint,clearCheckpoints} from "./lib/memory.js";
import {parseGroundCommand,runGroundCommand} from "./lib/vision.js";
import {loadInk,saveInk,makeMark} from "./lib/ink.js";

const route = () => location.hash.replace("#", "") || "main";

function useSettings() {
  const [s, setS] = useState(loadSettings);
  const update = (patch) => setS((prev) => { const n = { ...prev, ...patch }; saveSettings(n); return n; });
  return [s, update];
}

async function showWindow(label) {
  try {
    const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");
    const w = await WebviewWindow.getByLabel(label);
    if (w) { await w.show(); await w.setFocus(); }
  } catch { location.hash = label === "quick" ? "quick" : "main"; }
}

function Orb() {
  const [s] = useSettings();
  return (
    <div className="orb-wrap" data-tauri-drag-region title={`${s.assistantName} — click to ask, Ctrl+Space anywhere`}>
      <button className="orb" onClick={() => showWindow("quick")} aria-label={`Ask ${s.assistantName}`}>
        <img src="/orb.png" alt="" draggable="false" />
        <span className="orb-dot" />
      </button>
    </div>
  );
}

function Chat({ s, compact, update }) {
  const [msgs, setMsgs] = useState(() => {
    try { return JSON.parse(localStorage.getItem("doivo-desktop-chat") || "[]"); } catch { return []; }
  });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [gate, setGate] = useState(null);
  const [mic, setMic] = useState("idle"); // idle|recording|transcribing
  const [micMsg, setMicMsg] = useState("");
  const micRef = useRef(null);
  const [continuous, setContinuous] = useState(false);
  const contRef = useRef(false);
  async function toggleMic() {
    if (mic === "transcribing") return;
    if (mic === "recording") {
      setMic("transcribing"); setMicMsg("Listening done — understanding…");
      try {
        const text = isTauri() ? await nativeMicStop(s.gatewayUrl) : await micRef.current.stop();
        setMic("idle");
        if (!text) { setMicMsg("Didn't hear anything — tap mic and speak again."); return; }
        setMicMsg("");
        const { command } = stripWake(text, s);
        send(command || text, true);
      } catch (e) { setMic("idle"); setMicMsg(micErrorMessage(e)); }
      return;
    }
    try {
      if (isTauri()) await nativeMicStart();
      else { micRef.current = new MicRecorder(s.gatewayUrl); await micRef.current.start(); }
      setMic("recording"); setMicMsg(`Shunchi… (interim, ekhono command na) bolun, sesh hole mic tap korun.`);
    } catch (e) { setMic("idle"); setMicMsg(micErrorMessage(e)); }
  }
  async function toggleContinuous() {
    if (contRef.current) { contRef.current = false; setContinuous(false); setMicMsg(""); return; }
    contRef.current = true; setContinuous(true);
    setMicMsg("Continuous listening ON — bollei shunbo. Illustrator kholo / Facebook-e jao bolun.");
    while (contRef.current) {
      try {
        const text = isTauri() ? await nativeListenOnce(s.gatewayUrl) : await listenOnce(s.gatewayUrl, { isCancelled: () => !contRef.current });
        if (!contRef.current) break;
        if (!text) continue;
        const { woke, command } = stripWake(text, s);
        const cmd = command || text;
        // Act on direct PC commands always; chat only after wake phrase,
        // so background conversation doesn't trigger replies.
        if (parseVoiceAction(cmd) || parseGroundCommand(cmd) || woke) await send(cmd, true);
      } catch (e) {
        setMicMsg(micErrorMessage(e)); contRef.current = false; setContinuous(false); break;
      }
    }
  }
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);
  useEffect(() => { localStorage.setItem("doivo-desktop-chat", JSON.stringify(msgs.slice(-200))); }, [msgs]);

  const queueRef=useRef(null);const visionOkRef=useRef(false);
  if(!queueRef.current)queueRef.current=new TaskQueue(async(item,ctl)=>{await sendNow(item.text,item.viaVoice,ctl)},snap=>{if(snap.current||snap.pending.length)saveCheckpoint({id:'queue',...snap});else deleteCheckpoint('queue')});
  function send(text, viaVoice){const q=(text??input).trim();if(!q)return;
    if(isStopCommand(q)){queueRef.current.stop();contRef.current=false;setContinuous(false);setBusy(false);setMicMsg("Stopped.");return}
    if(isPauseCommand(q)){queueRef.current.pause();setMicMsg("Paused — 'chalao' bolle resume hobe.");return}
    if(isResumeCommand(q)){queueRef.current.resume();setMicMsg("Resumed.");return}
    setInput("");queueRef.current.enqueue({text:q,viaVoice});}
  async function sendNow(text, viaVoice, ctl) {
    const q = (text ?? "").trim(); if (!q) return;
    const mem = parseMemoryCommand(q);
    if (mem) { addMemory(mem); const reply = "Mone rakhlam: " + mem;
      setMsgs([...msgs, { role: "user", content: q }, { role: "assistant", content: reply }]);
      audit("memory-add", mem.slice(0, 120)); if (viaVoice) speakReply(reply); return; }
    const ground = parseGroundCommand(q);
    if (ground) {
      if (!s.screenVisionConsent && !visionOkRef.current) {
        setGate({ q, vision: true, check: { reason: "Screen dekhe element khujte screenshot lagbe. Screenshot shudhu ekbar free vision model-e jabe, save hobe na. Allow korben?" } });
        audit("vision-consent-ask", q.slice(0, 120)); return;
      }
      setGate(null); setBusy(true);
      try {
        const reply = await runGroundCommand(ground,
          { gatewayUrl: s.gatewayUrl, byok: s },
          { hideSelf: async () => { try { const { getCurrentWindow } = await import("@tauri-apps/api/window"); const w = getCurrentWindow(); if (w.label !== "orb") await w.hide(); } catch {} },
            markInk: async (mon, p, label) => {
              const marks = loadInk();
              saveInk([...marks,
                { ...makeMark("arrow", { x: Math.max(.02, p.nx - .12), y: Math.max(.02, p.ny - .1), monitor: mon.id }), x2: p.nx, y2: p.ny },
                makeMark("label", { text: label, x: Math.min(.9, p.nx + .02), y: Math.max(.02, p.ny - .06), monitor: mon.id })]);
            } });
        setMsgs([...msgs, { role: "user", content: q }, { role: "assistant", content: reply }]);
        audit("vision-ground", (ground.action + " " + ground.target).slice(0, 120));
        if (viaVoice) speakReply(reply);
      } catch (e) {
        const reply = "Screen dekhe khujte parlam na: " + (e?.message || e);
        setMsgs([...msgs, { role: "user", content: q }, { role: "assistant", content: reply }]);
        if (viaVoice) speakReply(reply);
      } finally { setBusy(false); }
      return;
    }
    const acted = await runVoiceAction(q).catch(() => null);
    if (acted) { setInput(""); setMsgs([...msgs, { role: "user", content: q }, { role: "assistant", content: acted }]); audit("voice-action", q.slice(0,120)); if (viaVoice) speakReply(acted); return; }
    const check = classifyAction(q, s);
    if (check.hardGate && !gate) { setGate({ q, check }); audit("confirm-gate", q.slice(0, 120)); return; }
    setGate(null); setInput(""); setBusy(true);
    const history = [...msgs, { role: "user", content: q }];
    setMsgs([...history, { role: "assistant", content: "…" }]);
    audit("ask", q.slice(0, 120));
    try {
      const reply = await askDoivo(
        [{ role: "system", content: systemPrompt(s) + memoryPrompt() }, ...history],
        { gatewayUrl: s.gatewayUrl, byok: s, signal: ctl?.signal, onToken: (t) =>
            setMsgs([...history, { role: "assistant", content: t }]) });
      setMsgs([...history, { role: "assistant", content: reply }]);
      if (viaVoice) speakReply(reply);
    } catch (e) {
      setMsgs([...history, { role: "assistant", content: "Free lanes are busy right now — try again in a minute." }]);
    } finally { setBusy(false); }
  }

  return (
    <div className={compact ? "chat compact" : "chat"}>
      <div className="msgs">
        {msgs.length === 0 && (
          <div className="empty">
            <img src="/orb.png" alt="" />
            <h2>Hey, I'm {s.assistantName}</h2>
            <p>Ask in any language. Free · $0 · no key needed.</p>
            <div className="chips">
              {["আজকের কাজের plan বানাও", "Write a product post", "Fix my code error", "Summarize this document"]
                .map((c) => <button key={c} onClick={() => send(c)}>{c}</button>)}
            </div>
          </div>
        )}
        {msgs.map((m, i) => <div key={i} className={"msg " + m.role}>{m.content}</div>)}
        <div ref={endRef} />
      </div>
      {gate && (
        <div className="gate" role="alertdialog">
          <b>Confirm before I act</b>
          <p>{gate.check.reason}. “{gate.q}”</p>
          <div>
            <button className="primary" onClick={() => { audit("confirm-approved", gate.q.slice(0, 120)); if (gate.vision && update) update({ screenVisionConsent: true }); if (gate.vision) visionOkRef.current = true; send(gate.q); }}>Yes, go ahead</button>
            <button onClick={() => { audit("confirm-cancelled", gate.q.slice(0, 120)); setGate(null); }}>Cancel</button>
          </div>
        </div>
      )}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input autoFocus value={input} onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask ${s.assistantName} anything…`} />
        <button type="button" className={"mic" + (mic === "recording" ? " rec" : "")}
          onClick={toggleMic} aria-label="Voice command"
          title="Tap, speak (Bangla / Banglish / English), tap again to send">
          {mic === "recording" ? "■" : mic === "transcribing" ? "…" : "🎙"}</button>
        <button type="button" className={"mic" + (continuous ? " rec" : "")}
          onClick={toggleContinuous} aria-label="Continuous listening"
          title="Continuous: bollei shunbe, tap lagbe na">{continuous ? "◉" : "◎"}</button>
        <button className="primary">{busy ? "Queue" : "Ask"}</button>{busy&&<button type="button" onClick={()=>send("stop")}>Stop</button>}
      </form>
      {micMsg && <p className="fine mic-msg" role="status">{micMsg}</p>}
      <p className="fine">Free · $0 · no key needed · Ctrl+Shift+D drawing overlay · say stop to interrupt</p>
    </div>
  );
}

function Skills({ s, update }) {
  const toggle = (id) => update({
    enabledSkills: s.enabledSkills.includes(id)
      ? s.enabledSkills.filter((x) => x !== id) : [...s.enabledSkills, id],
  });
  return (
    <div className="panel">
      <h2>Skills</h2>
      <p>Core skills are built in and always on — no setup.</p>
      <div className="grid">{CORE_SKILLS.map((id) =>
        <div key={id} className="card on"><b>{id}</b><span>Built in · always on</span></div>)}</div>
      <h3>Optional packs</h3>
      <div className="grid">{OPTIONAL_SKILLS.map(([id, name]) => (
        <button key={id} className={"card toggle" + (s.enabledSkills.includes(id) ? " on" : "")}
          onClick={() => toggle(id)}>
          <b>{name}</b><span>{s.enabledSkills.includes(id) ? "On" : "Off — tap to enable"}</span>
        </button>))}</div>
    </div>
  );
}

function Settings({ s, update }) {
  const [rows, setRows] = useState(loadAudit);
  return (
    <div className="panel">
      <h2>Settings</h2>
      <label>Assistant name
        <input value={s.assistantName} maxLength={24}
          onChange={(e) => update({ assistantName: e.target.value })} /></label>
      <label>Wake phrase
        <input value={s.wakePhrase} maxLength={40}
          onChange={(e) => update({ wakePhrase: e.target.value })} /></label>
      <label>Language
        <select value={s.language} onChange={(e) => update({ language: e.target.value })}>
          <option value="auto">Auto — reply in my language</option>
          <option value="en">English</option><option value="bn">বাংলা</option>
          <option value="banglish">Banglish</option>
        </select></label>
      <label>Permission mode
        <select value={s.permissionMode} onChange={(e) => update({ permissionMode: e.target.value })}>
          <option value="ask-first">Ask first (recommended)</option>
          <option value="auto-low-risk">Auto for low-risk only</option>
          <option value="full-auto-session">Full auto this session</option>
        </select></label>
      <p className="fine">Always confirm: {s.alwaysConfirm.join(", ")} — even in auto modes.</p>
      <label>Blackout apps (never look or act, comma separated)
        <input value={s.blackoutApps.join(", ")}
          onChange={(e) => update({ blackoutApps: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></label>
      <label className="row">
        <input type="checkbox" checked={!!s.screenVisionConsent}
          onChange={(e) => update({ screenVisionConsent: e.target.checked })} />
        Screen vision — screenshot diye button/element khuje click (screenshot save hoy na, shudhu command-er somoy free vision model-e jay)</label>
      <label className="row">
        <input type="checkbox" checked={!!s.metricsOptIn}
          onChange={(e) => update({ metricsOptIn: e.target.checked })} />
        Local latency metrics (opt-in, durations only — no audio/screenshot/text)</label>
      {s.metricsOptIn && <p className="fine">{summarizeMetrics().map(m=>`${m.kind}: n=${m.n} p50=${m.p50}ms p95=${m.p95}ms`).join(" · ")||"No samples yet."}
        <button onClick={()=>clearMetrics()}>Clear metrics</button></p>}
      <label className="row">
        <input type="checkbox" checked={s.privateOffline}
          onChange={(e) => update({ privateOffline: e.target.checked })} />
        Private offline mode (local only, nothing leaves this PC)</label>
      <label>Doivo gateway URL (brain — full provider pool)
        <input value={s.gatewayUrl} placeholder="https://…workers.dev"
          onChange={(e) => update({ gatewayUrl: e.target.value })} /></label>
      <h3>Your own API key (optional, better results)</h3>
      <p className="fine">Add your own model API and it becomes the first lane; the free
        Doivo pool stays as fallback. Your key is stored only on this PC and sent
        only to the provider you choose — never to Doivo.</p>
      <label>Provider
        <select value={s.byokPreset || "none"} onChange={(e) => {
          const preset = BYOK_PRESETS[e.target.value];
          update({ byokPreset: e.target.value,
            ...(e.target.value !== "custom" && e.target.value !== "none"
              ? { byokBaseUrl: preset.baseUrl, byokModel: preset.model } : {}) });
        }}>
          {Object.entries(BYOK_PRESETS).map(([id, pr]) =>
            <option key={id} value={id}>{pr.label}</option>)}
        </select></label>
      {(s.byokPreset && s.byokPreset !== "none") && <>
        <label>Base URL
          <input value={s.byokBaseUrl} placeholder="https://…/v1"
            onChange={(e) => update({ byokBaseUrl: e.target.value })} /></label>
        <label>Model name
          <input value={s.byokModel} placeholder="model-id"
            onChange={(e) => update({ byokModel: e.target.value })} /></label>
        <label>API key {s.byokApiKey ? `(${maskKey(s.byokApiKey)} saved)` : ""}
          <input type="password" value={s.byokApiKey} placeholder="sk-…"
            autoComplete="off"
            onChange={(e) => update({ byokApiKey: e.target.value })} /></label>
        {s.byokApiKey && <button onClick={() =>
          update({ byokApiKey: "", byokPreset: "none" })}>Remove my key</button>}
      </>}
      <MemoryPanel />
      <h3>Audit log</h3>
      <button onClick={() => setRows(loadAudit())}>Refresh</button>
      <ul className="audit">{rows.slice(0, 30).map((r, i) =>
        <li key={i}><code>{r.ts.slice(0, 19).replace("T", " ")}</code> {r.event} — {r.detail}</li>)}
        {rows.length === 0 && <li>No actions yet.</li>}</ul>
    </div>
  );
}


function MemoryPanel() {
  const [rows, setRows] = useState(loadMemory);
  const [cps, setCps] = useState(loadCheckpoints);
  const [draft, setDraft] = useState("");
  return (<>
    <h3>Memory (local only — view / edit / delete)</h3>
    <p className="fine">Voice: "mone rakho …" bollei save hobe. Ekhane edit/delete korte parben.</p>
    <label>Add memory<input value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
    <button disabled={!draft.trim()} onClick={() => { setRows(addMemory(draft)); setDraft(""); }}>Save memory</button>
    <ul className="audit">{rows.map((r) => (
      <li key={r.id}><input defaultValue={r.text} onBlur={(e) => setRows(editMemory(r.id, e.target.value))} />
        <button onClick={() => setRows(deleteMemory(r.id))}>Delete</button></li>))}
      {rows.length === 0 && <li>No memory saved.</li>}</ul>
    {rows.length > 0 && <button onClick={() => setRows(clearMemory())}>Delete all memory</button>}
    <h3>Task checkpoints</h3>
    <ul className="audit">{cps.map((c) => (
      <li key={c.id}>{new Date(c.ts).toLocaleString()} — current: {c.current || "-"}; pending: {(c.pending || []).join(" | ") || "-"}
        <button onClick={() => setCps(deleteCheckpoint(c.id))}>Delete</button></li>))}
      {cps.length === 0 && <li>No checkpoint.</li>}</ul>
    {cps.length > 0 && <button onClick={() => setCps(clearCheckpoints())}>Clear checkpoints</button>}
  </>);
}
function VoiceWorkflows({ s, update }) {
  const tips = suggestions({ hour: new Date().getHours(), calendarToday: [1], repeatedTask: { name: "Export poster", count: 3 }, downloadsCount: 25 });
  return (
    <div className="panel">
      <h2>Voice & Workflows</h2>
      <label>Voice mode
        <select value={s.voiceMode} onChange={(e) => update({ voiceMode: e.target.value })}>
          <option value="push-to-talk">Push-to-talk (Ctrl+Space, hold)</option>
          <option value="continuous">Continuous listening (wake phrase: {s.wakePhrase})</option>
        </select></label>
      <p className="fine">Tap the 🎙 mic in Chat, speak in Bangla, Banglish or English, tap again — {s.assistantName} hears and acts. First time, Windows may ask microphone permission: Allow it. If blocked: Windows Settings → Privacy &amp; security → Microphone → “Let desktop apps access your microphone” ON.</p>
      <label className="row"><input type="checkbox" checked={s.proactive}
        onChange={(e) => update({ proactive: e.target.checked })} /> Proactive suggestions (local signals only)</label>
      {s.proactive && tips.map((t) => <div key={t.id} className="card"><b>Suggestion</b><span>{t.text}</span></div>)}
      <h3>Multi-app workflows</h3>
      {WORKFLOW_TEMPLATES.map((w) => (
        <div key={w.id} className="card"><b>{w.name}</b>
          <span>{planWorkflow(w).map((st) => `${st.app}: ${st.action}${st.needsConfirm ? " (confirm)" : ""}`).join(" → ")}</span></div>))}
      <h3>Teach by demonstration</h3>
      <p>Show {s.assistantName} once — steps are recorded as app + action (never passwords), replayed with your variables. Confirm gates still apply.</p>
      <p className="fine">{(s.macros || []).length} macros taught. Undo: say “undo” or Esc Esc to stop.</p>
    </div>
  );
}

export default function App() {
  const [s, update] = useSettings();
  const [view, setView] = useState(route);
  useEffect(() => {
    const on = () => setView(route());
    addEventListener("hashchange", on);
    let esc = 0, timer;
    const key = (e) => {
      if (e.key !== "Escape") return;
      esc += 1; clearTimeout(timer); timer = setTimeout(() => (esc = 0), 600);
      if (esc >= 2) { esc = 0; audit("kill-switch", "Esc x2"); alert(`${s.assistantName} stopped.`); }
    };
    addEventListener("keydown", key);
    return () => { removeEventListener("hashchange", on); removeEventListener("keydown", key); };
  }, [s.assistantName]);

  useEffect(() => { document.documentElement.classList.toggle("orb-mode", view === "orb"||view.startsWith("overlay")); }, [view]);
  if (view.startsWith("overlay")) return <Overlay />;
  if (view === "orb") return <Orb />;
  if (view === "quick") return (
    <div className="quick">
      <header><img src="/orb.png" alt="" /><b>{s.assistantName}</b>
        <span>Quick Ask · Ctrl+Space</span>
        <button onClick={() => showWindow("main")}>Open app</button></header>
      <Chat s={s} compact update={update} />
    </div>
  );
  return (
    <div className="shell">
      <aside>
        <div className="brand"><img src="/orb.png" alt="" /><div><b>{s.assistantName}</b><span>Desktop · Free</span></div></div>
        {[["main", "Chat"], ["skills", "Skills"], ["voice", "Voice & Workflows"], ["settings", "Settings & Safety"]].map(([v, label]) => (
          <button key={v} className={view === v ? "nav on" : "nav"}
            onClick={() => { location.hash = v; }}>{label}</button>
        ))}
        <p className="fine side">Ctrl+Space anywhere for Quick Ask.<br />Esc Esc = stop everything.</p>
      </aside>
      <main>
        {view === "skills" ? <Skills s={s} update={update} />
          : view === "settings" ? <Settings s={s} update={update} />
          : view === "voice" ? <VoiceWorkflows s={s} update={update} />
          : <Chat s={s} update={update} />}
      </main>
    </div>
  );
}
