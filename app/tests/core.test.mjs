import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {generate, inspect, reduceCopy, initialState, event, checkPublicPrerequisites} from '../src/core.mjs';
const fixture = JSON.parse(fs.readFileSync(new URL('../../contracts/qa-fixtures.json', import.meta.url)));
const seed = JSON.parse(fs.readFileSync(new URL('../../contracts/seed-fixture.json', import.meta.url)));
const schema = JSON.parse(fs.readFileSync(new URL('../../contracts/schemas.json', import.meta.url)));
// Validate complete runtime outputs against frozen JSON Schema in system_test.py.
const outputs=[];
for(const c of fixture.generation_cases) test(c.id,()=>{ const result=generate(c.request); assert.deepEqual(result,c.expected); outputs.push(['GenerateResult',result]); });
for(const c of fixture.inspection_cases) test(c.id,()=>{ const result=inspect(c.request); assert.deepEqual(result,c.expected); outputs.push(['InspectResult',result]); });
for(const c of fixture.copy_scenarios) test(c.id,()=>{
 let state=initialState(), ui='tool.state.initial', writes=[], cancelled=[], actions=0;
 for(const [i,step] of c.steps.entries()) {
  const before=structuredClone(state); const r=reduceCopy(state,step.event);
  assert.deepEqual(state,before,'pure reducer must not mutate input');
  assert.deepEqual(Object.keys(r).sort(),['effects','error','state']); state=r.state;
  outputs.push(['CopyReduction',r]);
  for(const ef of r.effects){
   if(ef.kind==='modern_write'||ef.kind==='legacy_write') {
    assert.equal(ef.payload,state.operation.payload); assert.equal(ef.payload,'\u3164'.repeat(state.snapshot.quantity));
    writes.push(`${ef.kind==='modern_write'?'modern':'legacy'}:${ef.identity.operation_id}:${Array.from(ef.payload).length}`);
   }
   if(ef.kind==='cancel_timer') cancelled.push(ef.timer.timer_id);
   if(ef.kind==='render_status') { if(ef.copy_block_id.startsWith('inspector.')) actions++; else ui=ef.copy_block_id; }
  }
  const summary={quantity_raw:state.quantity_raw,quantity_state:state.quantity_state,revision:state.generation_revision,snapshot_revision:state.snapshot.generation_revision,snapshot_quantity:state.snapshot.quantity,operation_id:state.copy_operation_id,copy_lock:state.copy_lock,copy_state:state.copy_state,phase:state.operation?.phase??null,success_timer:state.success_timer?.timer_id??null,hang_timer:state.hang_timer?.timer_id??null,hang_warning:state.hang_warning,selection:state.selection,page_alive:state.page_alive,writes:[...writes],cancelled_timers:[...cancelled],ui_block_id:ui,inspector_actions:actions};
  assert.deepEqual(summary,step.expected,`${c.id} step ${i} ${step.event.type}`);
 }
});
for(const c of fixture.guard_cases) test(c.id,()=>assert.equal(checkPublicPrerequisites(c.mode,c.prerequisites,c.has_private_tbc),c.expected_decision));
test('initial complete frozen schema state',()=>assert.deepEqual(initialState(),seed.copy_state));
test('request types and unknown fields fail closed',()=>{
 for(const q of [1,true,null,{},[]]) assert.throws(()=>generate({character_id:'hangul_filler',quantity_raw:q,generation_revision:0}),TypeError);
 assert.throws(()=>generate({...seed.generate_request,extra:1}),TypeError);
 assert.throws(()=>inspect({text:'a',extra:1}),TypeError);
 assert.throws(()=>reduceCopy({...initialState(),extra:1},event('copy')),TypeError);
 assert.throws(()=>reduceCopy(initialState(),{...event('copy'),extra:1}),TypeError);
 for(const value of [false,0,'',[]]){
  assert.throws(()=>reduceCopy(initialState(),event('copy',{identity:value})),TypeError);
  for(const key of ['operation','success_timer','hang_timer'])assert.throws(()=>reduceCopy({...initialState(),[key]:value},event('copy')),TypeError);
 }
 const pending=reduceCopy(initialState(),event('copy')).state;
 for(const where of ['snapshot','operation','hang_timer'])assert.throws(()=>reduceCopy({...pending,[where]:{...pending[where],extra:1}},event('copy')),TypeError);
 assert.throws(()=>reduceCopy(pending,event('modern_reject',{identity:{...pending.operation.identity,extra:1}})),TypeError);
});
test('safe identity exhaustion and immutable snapshot',()=>{
 const s=initialState(); s.copy_operation_id=Number.MAX_SAFE_INTEGER;
 assert.equal(reduceCopy(s,event('copy')).error,'id_exhausted');
 s.generation_revision=Number.MAX_SAFE_INTEGER;
 assert.equal(reduceCopy(s,event('generate_copy')).error,'id_exhausted');
 assert.equal(Object.isFrozen(generate(seed.generate_request).snapshot),true);
});
test('timer identity each field, no fresh-state corruption',()=>{
 let r=reduceCopy(initialState(),event('copy')); r=reduceCopy(r.state,event('modern_resolve',{identity:r.state.operation.identity}));
 for(const patch of [{operation_id:99},{generation_revision:99},{result_id:'g:99'}]) {
  const e=event('success_timer',{identity:{...r.state.success_timer.identity,...patch},timer_id:r.state.success_timer.timer_id});
  assert.deepEqual(reduceCopy(r.state,e).state,r.state);
 }
 assert.deepEqual(reduceCopy(r.state,event('success_timer',{identity:r.state.success_timer.identity,timer_id:'wrong'})).state,r.state);
});
test('V4 QA cross-references name live scenarios',()=>{const ids=new Set(fixture.copy_scenarios.map(c=>c.id));assert.equal(ids.has('C-generate-never-copies'),false);assert.equal(ids.has('C-generate-and-copies-same-event'),true);for(const q of fixture.obligations)for(const id of q.contract_case_ids)if(id.startsWith('C-'))assert.equal(ids.has(id),true,id);});
test('schema output capture',()=>{fs.mkdirSync(new URL('../evidence/',import.meta.url),{recursive:true}); fs.writeFileSync(new URL('../evidence/runtime-outputs.json',import.meta.url),JSON.stringify(outputs));});
