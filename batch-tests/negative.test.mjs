import assert from 'node:assert/strict';import {repeat,clean,describeDiff,defaultOptions} from '../app/src/text-engine.mjs';import {createTextSession} from '../app/src/text-session.mjs';
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
for(const input of ['A \u2028','\u2028',' \u2029','\u00a0\u200d','A\u2029 ']){const r=clean({tool:'cleaner',input,options:{...defaultOptions(),ascii_line_edge_trim:true,remove_blank_lines:true}});eq(r.text,input===' \u2029'?'\u2029':input==='A\u2029 '?'A\u2029':input);}
for(const input of ['\ud800','\udc00']){eq(repeat({tool:'repeater',input,count:'0',separator:''}),{ok:false,error:'INVALID_UNICODE',field:'input'});eq(clean({tool:'cleaner',input,options:defaultOptions()}),{ok:false,error:'INVALID_UNICODE',field:'input'});}
for(const request of [null,[],{},true,{tool:'repeater',input:1,count:'1',separator:''},{tool:'repeater',input:'x',count:1,separator:''},{tool:'repeater',input:'x',count:'1',separator:'',extra:0}])eq(repeat(request),{ok:false,error:'INVALID_REQUEST',field:'request'});
for(const options of [null,[],{},true,{...defaultOptions(),x:true},{...defaultOptions(),collapse_ascii_space:'true'}])eq(clean({tool:'cleaner',input:'x',options}),{ok:false,error:'INVALID_REQUEST',field:'request'});
eq(repeat({tool:'repeater',input:'',count:'0',separator:'x'.repeat(101)}),{ok:false,error:'EMPTY_INPUT',field:'input'});
eq(repeat({tool:'repeater',input:'x'.repeat(10001),count:'0',separator:''}),{ok:false,error:'INVALID_COUNT',field:'count'});
eq(repeat({tool:'repeater',input:'x'.repeat(10001),count:'1',separator:'x'.repeat(101)}),{ok:false,error:'INPUT_LIMIT',field:'input'});
eq(repeat({tool:'repeater',input:'x',count:'1',separator:'x'.repeat(101)}),{ok:false,error:'SEPARATOR_LIMIT',field:'separator'});
assert.throws(()=>describeDiff('x'.repeat(100001),'x'));checks++;
const calls=[];let timer;const c=createTextSession('repeater',{render(){},modernWrite:(p,id)=>calls.push({p,id}),legacyWrite(){},select:()=>true,schedule:fn=>{timer=fn;return 1},cancel(){}});
c.dispatch({type:'edit_input',value:'A'});c.dispatch({type:'compute',trusted:true});const before=c.state();
for(const e of [{type:'edit_input',value:'B'},{type:'edit_count',value:'8'},{type:'edit_separator',value:'space'},{type:'edit_custom',value:'-'},{type:'edit_option',key:'collapse_ascii_space',value:true},{type:'compute',trusted:true},{type:'copy',trusted:true},{type:'select',trusted:true},{type:'reset',trusted:true},{type:'undo',trusted:true}]){eq(c.dispatch(e),false);eq(c.state(),before);}
timer();eq(c.state().copy.locked,true);eq(calls.length,1);c.copyController.dispatch({type:'modern_resolve',identity:calls[0].id});eq(c.state().copy.status,'success');timer();eq(c.state().copy.status,'success');
console.log(JSON.stringify({status:'PASS_INDEPENDENT_NEGATIVE_SUT',checks}));
