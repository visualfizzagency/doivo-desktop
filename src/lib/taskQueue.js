// Sequential task queue: new instructions while busy are queued, stop /
// correction preempt safely. Background speech filter lives in App.
export class TaskQueue{
 constructor(run){this.run=run;this.items=[];this.busy=false;this.current=null;this.generation=0}
 enqueue(item){if(/^(stop|thamo|থামো|cancel|batil|বাতিল)\b/i.test(item.text||"")){this.stop();return{stopped:true}}
  if(/^(correction|na,|na |not that|bhul|ভুল)/i.test(item.text||""))this.items.length=0;
  this.items.push(item);this.pump();return{queued:this.items.length}}
 stop(){this.generation++;this.items.length=0;this.current?.abort?.()}
 async pump(){if(this.busy)return;this.busy=true;
  while(this.items.length){const gen=this.generation;const item=this.items.shift();
   const ctl=new AbortController();this.current=ctl;
   try{await this.run(item,{signal:ctl.signal,cancelled:()=>gen!==this.generation})}catch(e){if(e?.name!=="AbortError")console.warn(e)}}
  this.busy=false;this.current=null}
}
export const isStopCommand=q=>/^(stop|thamo|থামো|cancel|session sesh|session end|bondho koro session)/i.test((q||"").trim());
