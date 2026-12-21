import test from "node:test";import assert from "node:assert";
globalThis.localStorage={_:{},getItem(k){return this._[k]||null},setItem(k,v){this._[k]=v},removeItem(k){delete this._[k]}};
const {recordMetric,summarizeMetrics,percentile}=await import("../src/lib/metrics.js");
test("metrics opt-in only, p50/p95",()=>{recordMetric("stt",100);assert.equal(summarizeMetrics().length,0);
 localStorage.setItem("doivo-desktop-settings",JSON.stringify({metricsOptIn:true}));
 [100,200,300,400,1000].forEach(ms=>recordMetric("stt",ms,"lane"));
 const s=summarizeMetrics()[0];assert.equal(s.n,5);assert.equal(s.p50,300);assert.equal(percentile([1,2,3],95),3);});
