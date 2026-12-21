import React,{useEffect,useRef,useState} from "react";
import {loadInk,saveInk,makeMark,eraseAt,moveMark,resizeMark,copyMark,INK_KEY} from "./lib/ink.js";
// Transparent annotation layer. Default click-through (Rust sets ignore
// cursor); Ctrl+Shift+D toggles edit mode where this toolbar + drawing work,
// so ink never clicks the app below and never blocks input when passive.
export default function Overlay(){
 const monId="mon"+((location.hash.match(/overlay-(\d+)/)||[])[1]||"0");
 const [allMarks,setAllMarks]=useState(loadInk);
 const marks=allMarks.filter(m=>(m.monitor||"mon0")===monId);const [tool,setTool]=useState("pen");
 const [color,setColor]=useState("#6D28D9");const [width,setWidth]=useState(5);
 const [opacity,setOpacity]=useState(.95);const [sel,setSel]=useState(null);
 const drag=useRef(null);const clip=useRef(null);
 useEffect(()=>{const on=e=>{if(e.key===INK_KEY)setAllMarks(loadInk())};addEventListener("storage",on);return()=>removeEventListener("storage",on)},[]);
 const commit=m=>{const next=[...loadInk().filter(x=>(x.monitor||"mon0")!==monId),...m.map(x=>({...x,monitor:monId}))];setAllMarks(next);saveInk(next)};
 const pt=e=>({x:e.clientX/innerWidth,y:e.clientY/innerHeight});
 const down=e=>{if(e.target.closest(".ink-tools"))return;const p=pt(e);
  if(tool==="eraser"){commit(eraseAt(marks,p,.04));drag.current={erase:true};return}
  if(tool==="select"){const hit=[...marks].reverse().find(m=>Math.hypot(m.x-p.x,m.y-p.y)<.08);setSel(hit?.id||null);drag.current=hit?{move:hit.id,last:p}:null;return}
  if(tool==="label"){const text=prompt("Label text");if(text)commit([...marks,makeMark("label",{text,...p,color,width,opacity})]);return}
  const m=makeMark(tool,{...p,color,width,opacity});m.points=tool==="arrow"?undefined:[p];if(tool==="arrow"){m.x2=p.x;m.y2=p.y}
  drag.current={draw:m.id};commit([...marks,m])};
 const move=e=>{if(!drag.current)return;const p=pt(e);
  if(drag.current.erase){commit(eraseAt(loadInk(),p,.04));return}
  if(drag.current.move){const dx=p.x-drag.current.last.x,dy=p.y-drag.current.last.y;drag.current.last=p;
   commit(marks.map(m=>m.id===drag.current.move?moveMark(m,dx,dy):m));return}
  commit(marks.map(m=>{if(m.id!==drag.current.draw)return m;
   return m.kind==="arrow"?{...m,x2:p.x,y2:p.y}:{...m,points:[...(m.points||[]),p]}}))};
 const selected=marks.find(m=>m.id===sel);
 return <div className="overlay" onPointerDown={down} onPointerMove={move} onPointerUp={()=>drag.current=null}>
  <svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none">
   <defs><marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6" fill="context-stroke"/></marker></defs>
   {marks.map(m=>m.points?<polyline key={m.id} fill="none" stroke={m.color} strokeOpacity={m.kind==="marker"?.35:m.opacity}
     strokeWidth={m.kind==="marker"?m.width*5:m.width} strokeLinecap="round" strokeLinejoin="round"
     points={m.points.map(p=>`${p.x*1000},${p.y*1000}`).join(" ")}/>
    :m.kind==="arrow"?<line key={m.id} x1={m.x*1000} y1={m.y*1000} x2={m.x2*1000} y2={m.y2*1000}
     stroke={m.color} strokeOpacity={m.opacity} strokeWidth={m.width} strokeLinecap="round" markerEnd="url(#ah)"/>:null)}
  </svg>
  {marks.filter(m=>m.kind==="label").map(m=><div key={m.id} className="ink-label"
    style={{left:`${m.x*100}%`,top:`${m.y*100}%`,color:m.color,opacity:m.opacity,fontSize:15+m.width}}>{m.text}</div>)}
  <div className="ink-tools">
   {["pen","marker","arrow","label","eraser","select"].map(t=><button key={t} className={tool===t?"on":""} onClick={()=>setTool(t)}>{t}</button>)}
   <input type="color" value={color} onChange={e=>setColor(e.target.value)}/>
   <input type="range" min="2" max="16" value={width} onChange={e=>setWidth(+e.target.value)} title="Width"/>
   <input type="range" min="30" max="100" value={opacity*100} onChange={e=>setOpacity(e.target.value/100)} title="Opacity"/>
   <button disabled={!selected} onClick={()=>{clip.current=selected}}>Copy</button>
   <button disabled={!clip.current} onClick={()=>commit([...marks,copyMark(clip.current)])}>Paste</button>
   <button disabled={!selected} onClick={()=>commit(marks.map(m=>m.id===sel?resizeMark(m,1.25):m))}>Bigger</button>
   <button disabled={!selected} onClick={()=>commit(marks.map(m=>m.id===sel?resizeMark(m,.8):m))}>Smaller</button>
   <button onClick={()=>{if(confirm("Sob dag muchben?"))commit([])}}>Clear</button>
   <span>Ctrl+Shift+D = hide / passthrough</span>
  </div></div>}
