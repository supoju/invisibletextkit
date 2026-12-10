import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCopyController} from '../src/controller.mjs';
import {initialState,reduceCopy,event} from '../src/core.mjs';

test('stale callback must not call render or issue effects',async()=>{
 const renders=[],calls=[];let count=0,resolve;
 const c=createCopyController({render:(...x)=>renders.push(x),modernWrite:t=>{calls.push(t);return ++count===1?Promise.resolve():new Promise(r=>resolve=r);},legacyWrite:()=>{throw Error('stale legacy');},schedule:()=>1,cancel:()=>{},select:()=>true});
 c.dispatch(event('copy'));await new Promise(r=>setImmediate(r));const old=c.getState().success_timer;
 c.dispatch(event('copy'));const n=renders.length,s=c.getState();
 c.dispatch(event('success_timer',{identity:old.identity,timer_id:old.timer_id}));
 c.dispatch(event('modern_reject',{identity:old.identity}));
 assert.deepEqual(c.getState(),s);assert.equal(renders.length,n);assert.equal(calls.length,2);
 resolve();await new Promise(r=>setImmediate(r));c.destroy();
});
test('identity operation must be positive, payload strictly bounded',()=>{
 assert.throws(()=>reduceCopy(initialState(),event('modern_reject',{identity:{operation_id:0,generation_revision:0,result_id:'g:0'}})),TypeError);
 const pending=reduceCopy(initialState(),event('copy')).state;
 for(const payload of ['\u3164\n','\u3164'.repeat(10001)])assert.throws(()=>reduceCopy({...pending,operation:{...pending.operation,payload}},event('inspect')),TypeError);
});
