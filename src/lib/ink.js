// Transparent screen ink model. Coordinates normalized 0..1 per monitor so
// scaling / resolution changes keep marks in place.
export const INK_KEY="doivo-ink-v1";
let seq=0; const id=()=>"ink"+Date.now().toString(36)+(seq++);
export function loadInk(){try{return JSON.parse(localStorage.getItem(INK_KEY)||"[]")}catch{return[]}}
export function saveInk(marks){localStorage.setItem(INK_KEY,JSON.stringify(marks));dispatchEvent(new StorageEvent("storage",{key:INK_KEY,newValue:JSON.stringify(marks)}));return marks}
export function makeMark(kind,{text="",x=.5,y=.5,color="#6D28D9",opacity=.95,width=5,monitor="primary",scale=1}={}){
 const base={id:id(),kind,text,x,y,color,opacity,width,monitor,scale,createdAt:Date.now()};
 if(kind==="pen"||kind==="marker")return{...base,points:ellipsePoints(x,y,kind==="marker"?.16:.11,kind==="marker"?.07:.09)};
 if(kind==="arrow")return{...base,x2:Math.min(.95,x+.14),y2:Math.max(.05,y-.12)};
 return base;
}
export function ellipsePoints(cx,cy,rx,ry,n=42){return Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2;return{x:cx+Math.cos(a)*rx,y:cy+Math.sin(a)*ry}})}
export function moveMark(m,dx,dy){const c=structuredClone(m);c.x+=dx;c.y+=dy;if(c.x2!=null){c.x2+=dx;c.y2+=dy}c.points?.forEach(p=>{p.x+=dx;p.y+=dy});return c}
export function resizeMark(m,f){const c=structuredClone(m);c.width=Math.max(1,Math.min(40,c.width*f));if(c.x2!=null){c.x2=c.x+(c.x2-c.x)*f;c.y2=c.y+(c.y2-c.y)*f}c.points?.forEach(p=>{p.x=c.x+(p.x-c.x)*f;p.y=c.y+(p.y-c.y)*f});return c}
export function copyMark(m){const c=moveMark(m,.03,.03);c.id=id();return c}
// Erase only stroke points near normalized point; split remaining runs.
export function eraseAt(marks,pt,r=.035){const out=[];for(const m of marks){if(!m.points){if(Math.hypot(m.x-pt.x,m.y-pt.y)>r)out.push(m);continue}
 let run=[];const flush=()=>{if(run.length>1)out.push({...m,id:id(),points:run});run=[]};
 for(const p of m.points){if(Math.hypot(p.x-pt.x,p.y-pt.y)<=r)flush();else run.push(p)}flush()}return out}
export function parseInkCommand(q){const t=(q||"").trim();let m;
 if(/(ink|drawing|annotation|dag|দাগ|আঁকা).*(clear|muche|মুছ|remove all)|sob (dag|ink) muche/i.test(t))return{op:"clear"};
 if(/(eraser|erase|muche dao|মুছে দাও)/i.test(t)&&t.length<40)return{op:"erase-center"};
 m=t.match(/^(?:label|text|likhe dao screen-e|screen-e likho|লেবেল)\s*[:\-]?\s+(.+)$/i);if(m)return{op:"add",kind:"label",text:m[1].slice(0,80)};
 m=t.match(/^(?:arrow|tir|তীর)\s*(?:dao|daw|দাও)?\s*(.*)$/i);if(m&&t.length<80)return{op:"add",kind:"arrow",text:m[1]||""};
 m=t.match(/^(?:highlight|marker)\s*(?:koro|dao)?\s*(.*)$/i);if(m&&t.length<80)return{op:"add",kind:"marker",text:m[1]||""};
 m=t.match(/^(?:circle|pen|gol dag|গোল দাগ)\s*(?:dao|koro)?\s*(.*)$/i);if(m&&t.length<80)return{op:"add",kind:"pen",text:m[1]||""};
 if(/(ink|dag).*(copy|কপি)/i.test(t))return{op:"copy-last"};
 if(/(ink|dag).*(boro|big|resize|বড়)/i.test(t))return{op:"resize-last",factor:1.25};
 if(/(ink|dag).*(choto|small|ছোট)/i.test(t))return{op:"resize-last",factor:.8};
 m=t.match(/(?:ink|dag).*(dan|right|ডান|bam|left|বাম|upore|up|উপরে|niche|down|নিচে)/i);
 if(m){const d=m[1].toLowerCase();return{op:"move-last",dx:/dan|right|ডান/.test(d)?.05:/bam|left|বাম/.test(d)?-.05:0,dy:/upore|up|উপরে/.test(d)?-.05:/niche|down|নিচে/.test(d)?.05:0}}
 if(/(overlay|ink|drawing).*(on|chalu|dekhao|চালু|দেখাও)/i.test(t))return{op:"show"};
 if(/(overlay|ink|drawing).*(off|bondho|lukao|বন্ধ|লুকাও)/i.test(t))return{op:"hide"};
 return null}
export function applyInkCommand(marks,cmd){if(!cmd)return marks;switch(cmd.op){
 case"clear":return[];case"add":return[...marks,makeMark(cmd.kind,{text:cmd.text})];
 case"erase-center":return eraseAt(marks,{x:.5,y:.5},.18);
 case"copy-last":return marks.length?[...marks,copyMark(marks.at(-1))]:marks;
 case"resize-last":return marks.map((m,i)=>i===marks.length-1?resizeMark(m,cmd.factor):m);
 case"move-last":return marks.map((m,i)=>i===marks.length-1?moveMark(m,cmd.dx,cmd.dy):m);
 default:return marks}}
