import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/core.mjs';
import {createCopyController} from '../src/controller.mjs';
import fs from 'node:fs';
const flush=()=>new Promise(r=>setImmediate(r));
function setup(modern=()=>Promise.resolve(),legacy=()=>false){
 const calls=[],timers=[],renders=[];
 const c=createCopyController({modernWrite:text=>{calls.push(text);return modern(text);},legacyWrite:text=>{calls.push(text);return legacy(text);},render:(s,b)=>renders.push([s,b]),schedule:(fn,delay)=>{const t={fn,delay};timers.push(t);return t;},cancel:()=>{},select:()=>true});return {c,calls,timers,renders};
}
test('V4 custom 77 synchronously generates AND starts exactly one copy',async()=>{
 const x=setup();x.c.dispatch(core.event('edit',{quantity_raw:'77'}));assert.equal(x.calls.length,0);
 const r=x.c.dispatch(core.event('generate_copy'));assert.equal(r.error,null);
 assert.deepEqual(x.calls,['\u3164'.repeat(77)],'must write in same stack, before awaiting');
 assert.equal(x.c.getState().snapshot.quantity,77);assert.equal(x.c.getState().snapshot.output,x.calls[0]);assert.equal(x.c.getState().copy_state,'pending');
 await flush();assert.equal(x.c.getBlock(),'tool.state.success');assert.equal(x.c.getState().copy_state,'success');
 x.timers.find(t=>t.delay===2000).fn();assert.equal(x.c.getBlock(),'tool.state.success','timer must not say not copied');assert.equal(x.c.getState().copy_state,'success');x.c.destroy();
});
test('V4 generate_copy is trusted-only, invalid input never writes',()=>{
 for(const raw of ['77','0','1.2','10001','ABC']){const x=setup();x.c.dispatch(core.event('edit',{quantity_raw:raw}));const before=x.c.getState();x.c.dispatch(core.event('generate_copy',{user_gesture:false}));assert.deepEqual(x.c.getState(),before);assert.equal(x.calls.length,0);if(raw!=='77'){x.c.dispatch(core.event('generate_copy'));assert.equal(x.calls.length,0);}x.c.destroy();}
});
test('V4 pending custom request guards ALL generation/copy/selection; late callbacks inert',async()=>{
 let resolve;const x=setup(()=>new Promise(r=>resolve=r));x.c.dispatch(core.event('edit',{quantity_raw:'77'}));x.c.dispatch(core.event('generate_copy'));const before=x.c.getState();
 for(const type of ['edit','generate_copy','quick','copy','select']){x.c.dispatch(core.event(type,{quantity_raw:'5',quick_quantity:5}));assert.deepEqual(x.c.getState(),before);}
 assert.deepEqual(x.calls,['\u3164'.repeat(77)]);x.c.destroy();const n=x.renders.length;resolve();await flush();assert.equal(x.renders.length,n);assert.equal(x.calls.length,1);
});
test('V4 summary distinguishes input without claiming perceived character counts',()=>{
 const cases=[['','empty',0,0],['ABC','other',0,3],['\u3164','known',1,0],[' ','other',0,1],['A\u3164😀','mixed',1,2],['😀','other',0,1],['e\u0301','other',0,2],['\u200b\u202e','other',0,2],['\ud800','other',0,1]];
 const outputs=[];
 for(const [text,kind,known_count,other_count] of cases){const r=core.summarizePaste({text});assert.deepEqual(r,{kind,known_count,other_count,sample:Array.from(text).slice(0,24).map(c=>c==='\u3164'?'known':'other'),truncated:false,error:null});outputs.push(['PasteSummary',r]);}
 const r=core.summarizePaste({text:'\u3164'.repeat(10000)});assert.equal(r.sample.length,24);assert.equal(r.known_count,10000);assert.equal(r.truncated,true);outputs.push(['PasteSummary',r]);
 const too=core.summarizePaste({text:'a'.repeat(10001)});assert.deepEqual(too,{kind:'too_long',known_count:null,other_count:null,sample:[],truncated:false,error:'input_too_long'});outputs.push(['PasteSummary',too]);
 for(const req of [{text:'a',extra:1},{text:null}])assert.throws(()=>core.summarizePaste(req),TypeError);
 fs.writeFileSync(new URL('../evidence/v4-outputs.json',import.meta.url),JSON.stringify(outputs));
});
test('V4 literal77 fixture verifies every whole state and emits schema inputs',()=>{
 const fixture=JSON.parse(fs.readFileSync(new URL('../../contracts/v4-journeys.json',import.meta.url)));let state=core.initialState(),writes=0;const outputs=[];
 for(const step of fixture.steps){const {type,...patch}=step.event;const e=core.event(type,patch),r=core.reduceCopy(state,e);state=r.state;
  writes+=r.effects.filter(f=>['modern_write','legacy_write'].includes(f.kind)).length;
  assert.deepEqual({raw:state.quantity_raw,quantity_state:state.quantity_state,quantity:state.snapshot.quantity,revision:state.generation_revision,snapshot_revision:state.snapshot.generation_revision,operation_id:state.copy_operation_id,copy_state:state.copy_state,locked:state.copy_lock,write_count:writes},step.expected);
  assert.equal(state.snapshot.output,'\u3164'.repeat(state.snapshot.quantity));
  for(const f of r.effects.filter(f=>['modern_write','legacy_write'].includes(f.kind)))assert.equal(f.payload,'\u3164'.repeat(77));
  outputs.push(['CopyEvent',e],['CopyReduction',r]);
 }
 fs.writeFileSync(new URL('../evidence/v4-reductions.json',import.meta.url),JSON.stringify(outputs));
});
test('V4 10000 pure payload and snapshot synchronize in custom action',()=>{
 const x=setup(()=>new Promise(()=>{}));x.c.dispatch(core.event('edit',{quantity_raw:'10000'}));x.c.dispatch(core.event('generate_copy'));assert.equal(x.calls[0],'\u3164'.repeat(10000));assert.equal(x.c.getState().snapshot.quantity,10000);assert.equal(x.c.getState().snapshot.output,x.calls[0]);x.c.destroy();
});
