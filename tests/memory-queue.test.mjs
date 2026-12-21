import test from "node:test";import assert from "node:assert";
globalThis.localStorage={_:{},getItem(k){return this._[k]||null},setItem(k,v){this._[k]=v}};
const {addMemory,editMemory,deleteMemory,parseMemoryCommand,saveCheckpoint,loadCheckpoints}=await import("../src/lib/memory.js");
const {TaskQueue,isPauseCommand,isResumeCommand}=await import("../src/lib/taskQueue.js");
const {parseVoiceAction}=await import("../src/lib/actions.js");
test("memory crud + parse",()=>{assert.equal(parseMemoryCommand("mone rakho amar brand color violet"),"amar brand color violet");
 const r=addMemory("brand violet");assert.equal(editMemory(r[0].id,"brand blue")[0].text,"brand blue");
 assert.equal(deleteMemory(r[0].id).length,0);});
test("checkpoint save/load",()=>{saveCheckpoint({id:"queue",current:"a",pending:["b"]});
 assert.equal(loadCheckpoints()[0].pending[0],"b");});
test("pause/resume queue",async()=>{const done=[];const q=new TaskQueue(async i=>{done.push(i.text)});
 q.pause();q.enqueue({text:"one"});await new Promise(r=>setTimeout(r,30));assert.equal(done.length,0);
 q.resume();await new Promise(r=>setTimeout(r,30));assert.deepEqual(done,["one"]);
 assert.ok(isPauseCommand("ektu thamo"));assert.ok(isResumeCommand("chalao"));});
test("creative precision parse",()=>{
 assert.equal(parseVoiceAction("mouse 25px dane").steps[0].args.dx,25);
 assert.equal(parseVoiceAction("nudge 10 dan").steps[0].args.combo,"shift+right");
 assert.equal(parseVoiceAction("nudge bam").steps[0].args.combo,"left");
 assert.equal(parseVoiceAction("duplicate layer").steps[0].args.combo,"ctrl+j");});
