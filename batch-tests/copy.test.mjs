import fs from 'node:fs';import assert from 'node:assert/strict';
const url=new URL('../app/src/text-controller.mjs',import.meta.url);assert.ok(fs.existsSync(url),'RED: product copy controller missing');
const {createTextCopyController}=await import(url);
let steps=0,logs=[];
for(const file of ['copy-journeys.json','copy-identity-probes.json'])for(const trace of JSON.parse(fs.readFileSync(new URL('../batch-contract/contract/'+file,import.meta.url))).traces){
 let exact=true;const calls=[];const c=createTextCopyController({render(){},modernWrite:(text,id)=>calls.push({kind:'modern',text,id}),legacyWrite:(text,id)=>calls.push({kind:'legacy',text,id}),schedule:()=>0,cancel(){},select:()=>exact});
 for(const step of trace.steps){exact=step.event.exact!==false;c.dispatch(step.event);const s=c.state();const actual={status:s.status,locked:s.locked,modern_calls:calls.filter(x=>x.kind==='modern').length,legacy_calls:calls.filter(x=>x.kind==='legacy').length,operation_id:s.operation_id,alive:s.alive};assert.deepEqual(actual,step.expected,trace.id+' '+steps);logs.push({trace:trace.id,event:step.event,actual});steps++;}
}
fs.mkdirSync(new URL('../evidence/batch1/',import.meta.url),{recursive:true});fs.writeFileSync(new URL('../evidence/batch1/copy-outputs.json',import.meta.url),JSON.stringify(logs,null,2));
console.log(JSON.stringify({status:'PASS_REAL_PRODUCT_CONTROLLER',traces:14,steps}));
