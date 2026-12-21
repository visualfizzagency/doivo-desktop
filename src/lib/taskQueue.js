// Sequential task queue: new instructions while busy are queued, stop /
// correction preempt safely. Background speech filter lives in App.
export class TaskQueue{
 constructor(run,onChange){this.run=run;this.onChange=onChange;this.items=[];this.busy=false;this.current=null;this.generation=0;this.paused=false;this.currentItem=null}
 enqueue(item){if(/^(stop|thamo|থামো|cancel|batil|বাতিল)\b/i.test(item.text||"")){this.stop();return{stopped:true}}
  if(/^(correction|na,|na |not that|bhul|ভুল)/i.test(item.text||""))this.items.length=0;
  this.items.push(item);this.pump();return{queued:this.items.length}}
 stop(){this.generation++;this.items.length=0;this.paused=false;this.current?.abort?.();this.onChange?.(this.snapshot())}
 pause(){this.paused=true;this.onChange?.(this.snapshot())}
 resume(){this.paused=false;this.onChange?.(this.snapshot());this.pump()}
 snapshot(){return{paused:this.paused,current:this.currentItem?.text||null,pending:this.items.map(i=>i.text)}}
 async pump(){if(this.busy||this.paused)return;this.busy=true;
  while(this.items.length&&!this.paused){const gen=this.generation;const item=this.items.shift();this.currentItem=item;this.onChange?.(this.snapshot());
   const ctl=new AbortController();this.current=ctl;
   try{await this.run(item,{signal:ctl.signal,cancelled:()=>gen!==this.generation})}catch(e){if(e?.name!=="AbortError")console.warn(e)}}
  this.busy=false;this.current=null;this.currentItem=null;this.onChange?.(this.snapshot())}
}
export const isStopCommand=q=>/^(stop|thamo|থামো|cancel|session sesh|session end|bondho koro session)/i.test((q||"").trim());

export const isPauseCommand=q=>/^(pause|ektu thamo|একটু থামো|wait koro|opekkha koro)$/i.test((q||"").trim());
export const isResumeCommand=q=>/^(resume|chalao|চালাও|abar shuru|continue|cholte thako)$/i.test((q||"").trim());
