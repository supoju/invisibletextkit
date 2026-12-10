import assert from 'node:assert/strict';import {createTextSession} from './candidate/app/src/text-session.mjs';import {createTextCopyController} from './candidate/app/src/text-controller.mjs';
// Real session/controller; only clipboard/timer boundaries are test ports.
for(const modern of [true,false]){
 const renders=[],calls=[];let c;
 const p={render:s=>renders.push(s),modernWrite:(text,id)=>calls.push({kind:'modern',text,id}),legacyWrite:(text,id)=>calls.push({kind:'legacy',text,id}),schedule:()=>9,cancel(){},select:()=>true};
 c=createTextSession('repeater',p);c.dispatch({type:'edit_input',value:'abc😀'.repeat(10)});c.dispatch({type:'edit_count',value:'80'});c.dispatch({type:'edit_separator',value:'newline'});renders.length=0;
 c.dispatch({type:'compute',trusted:true,modern});
 assert.equal(renders.length,1,'generate_copy must commit pending once, not render an unobservable intermediate ready');
 assert.equal(renders[0].copy.status,'pending');assert.equal(renders[0].copy.locked,true);
 assert.equal(calls.length,1,'clipboard still called synchronously on trusted dispatch');assert.equal(calls[0].kind,modern?'modern':'legacy');
 const expected=Array(80).fill('abc😀'.repeat(10)).join('\n');assert.equal(calls[0].text,expected);assert.equal(c.state().result.text,expected);
 const before=c.state();c.dispatch({type:'edit_input',value:'bad'});assert.deepEqual(c.state(),before,'copy lock retained');
 const id=calls[0].id;
 if(modern){c.copyController.dispatch({type:'modern_reject',identity:id});assert.equal(calls.length,2);assert.equal(calls[1].kind,'legacy');}
 c.copyController.dispatch({type:'legacy_result',identity:id,value:false});assert.equal(c.state().copy.status,'failure');assert.equal(c.state().copy.snapshot.text,expected);c.dispatch({type:'select',trusted:true});assert.equal(c.state().copy.status,'selected');c.destroy();
}
const seen=[];const controller=createTextCopyController({render:s=>seen.push(s.status),modernWrite(){},legacyWrite(){},schedule:()=>0,cancel(){},select:()=>true});controller.dispatch({type:'clean',payload:'A\n'});assert.deepEqual(seen,['ready'],'Cleaner ready render is retained');seen.length=0;controller.dispatch({type:'generate_copy',payload:'',trusted:true});assert.deepEqual(seen,['ready_empty'],'empty result still rendered without copy');
console.log('RENDER_REGRESSION_PASS: sync pending once, original payload/lock/activation seam/failure/select/clean empty retained');
