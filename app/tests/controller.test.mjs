import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCopyController} from '../src/controller.mjs';
import {event} from '../src/core.mjs';
function setup(modern,legacy=()=>false){
 const calls=[], timers=[],cancelled=[],renders=[];
 const c=createCopyController({modernWrite:text=>{calls.push(['modern',text]);return modern(text);},legacyWrite:text=>{calls.push(['legacy',text]);return legacy(text);},schedule:(fn,delay)=>{const t={fn,delay};timers.push(t);return t;},cancel:t=>cancelled.push(t),render:(s,b)=>renders.push([s,b]),select:()=>true});
 return {c,calls,timers,cancelled,renders};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
for(const [label,modern,legacy,expected] of [
 ['resolve',()=>Promise.resolve(),()=>false,'success'],
 ['reject true',()=>Promise.reject(),()=>true,'success'],
 ['reject false',()=>Promise.reject(),()=>false,'failure'],
 ['reject truthy',()=>Promise.reject(),()=>1,'failure'],
 ['throw false',()=>{throw Error();},()=>false,'failure'],
 ['throw throw',()=>{throw Error();},()=>{throw Error();},'failure']
])test('adapter '+label,async()=>{
 const x=setup(modern,legacy); x.c.dispatch(event('quick',{quick_quantity:3}));await flush();
 assert.equal(x.c.getState().copy_state,expected);assert.equal(x.c.getState().copy_lock,false);
 assert.equal(x.calls.every(a=>a[1]==='\u3164'.repeat(3)),true);
 assert.equal(x.calls.length,label==='resolve'?1:2);assert.equal(x.cancelled.length,1);x.c.destroy();
});
test('missing modern branch and strict false',()=>{
 const x=setup(()=>{throw Error('should never call');});x.c.dispatch(event('copy',{modern_available:false}));
 assert.deepEqual(x.calls,[['legacy','\u3164']]);assert.equal(x.c.getState().copy_state,'failure');x.c.destroy();
});
test('hang + all pending handlers + independent inspector + exact timer',async()=>{
 let resolve;const x=setup(()=>new Promise(r=>{resolve=r;}));x.c.dispatch(event('copy'));
 const before=x.c.getState();
 for(const type of ['edit','generate_copy','quick','copy','select','selection_fail']){x.c.dispatch(event(type,{quantity_raw:'5',quick_quantity:5}));assert.deepEqual(x.c.getState(),before);}
 for(const type of ['inspect','clear']){x.c.dispatch(event(type));assert.deepEqual(x.c.getState(),before);}
 assert.equal(x.timers[0].delay,10000);x.timers[0].fn();assert.equal(x.c.getState().copy_lock,true);assert.equal(x.c.getBlock(),'tool.state.hang');assert.equal(x.calls.length,1);
 resolve();await flush();assert.equal(x.c.getState().copy_state,'success');assert.equal(x.cancelled[0],x.timers[0]);x.c.destroy();
});
test('same revision old timer + cancel + stale effects no writes',async()=>{
 let resolve;let count=0;const x=setup(()=>++count===1?Promise.resolve():new Promise(r=>{resolve=r;}));
 x.c.dispatch(event('copy'));await flush();const a=x.c.getState();const old=x.timers.find(t=>t.delay===2000);assert.ok(old);
 x.c.dispatch(event('copy'));const b=x.c.getState();assert.equal(b.copy_state,'pending');assert.ok(x.cancelled.includes(old));
 old.fn();assert.deepEqual(x.c.getState(),b);
 x.c.dispatch(event('modern_reject',{identity:a.success_timer.identity}));assert.deepEqual(x.c.getState(),b);
 x.c.performCopyEffects([{kind:'legacy_write',identity:a.success_timer.identity,payload:'\u3164'}]);assert.equal(x.calls.length,2);
 resolve();await flush();x.c.destroy();
});
test('dead-page reject never fallback or render',async()=>{
 let reject;const x=setup(()=>new Promise((_,r)=>{reject=r;}));x.c.dispatch(event('copy'));x.c.destroy();const count=x.renders.length;
 reject();await flush();assert.equal(x.calls.length,1);assert.equal(x.renders.length,count);assert.equal(x.c.getState().page_alive,false);
});
test('wrong hang identity ignored and selection without write',()=>{
 const x=setup(()=>new Promise(()=>{}));x.c.dispatch(event('select'));assert.equal(x.c.getBlock(),'tool.state.selected');assert.equal(x.calls.length,0);
 x.c.dispatch(event('copy'));const s=x.c.getState();x.c.dispatch(event('hang_timer',{identity:{...s.operation.identity,operation_id:99},timer_id:s.hang_timer.timer_id}));assert.deepEqual(x.c.getState(),s);x.c.destroy();
});
