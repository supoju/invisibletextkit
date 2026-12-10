import assert from 'node:assert/strict';import {existsSync} from 'node:fs';
const url=new URL('../fancy-src/session.mjs',import.meta.url);assert.ok(existsSync(url),'Fancy session must exist (first red)');const {createFancySession}=await import(url);
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
function setup(){const writes=[],legacy=[],timers=[],renders=[];let selected;
 const s=createFancySession({render:x=>renders.push(x),modernWrite:(p,id)=>writes.push({p,id}),legacyWrite:(p,id)=>legacy.push({p,id}),select:p=>{selected=p;return true;},schedule:f=>{timers.push(f);return timers.length;},cancel:()=>{}});
 return {s,writes,legacy,timers,renders,get selected(){return selected;}};
}
for(const terminal of ['modern_resolve','modern_reject','modern_throw']){
 const h=setup(),{s,writes,legacy}=h;s.edit('h é 👩🏽‍💻');eq(s.state().results.length,12);eq(s.copy('italic',false,true),false);eq(writes.length,0);
 s.copy('italic',true,true);eq(writes[0].p,'ℎ é 👩🏽‍💻');eq(s.state().copy.locked,true);eq(s.edit('new'),false);eq(s.reset(),false);eq(s.filter('script','All'),false);s.copy('bold',true,true);eq(writes.length,1);
 const id=writes[0].id;s.callback({type:terminal,identity:id});
 if(terminal!=='modern_resolve'){eq(legacy.length,1);s.callback({type:'legacy_result',identity:id,value:false});eq(s.state().copy.status,'failure');s.select('italic',true);eq(s.state().copy.status,'selected');eq(h.selected,'ℎ é 👩🏽‍💻');}
 else eq(s.state().copy.status,'success');
 eq(s.edit('new'),true);eq(s.state().copy.status,'dirty');s.callback({type:'modern_resolve',identity:id});eq(s.state().copy.status,'dirty');s.copy('bold',true,true);const id2=writes[1].id;h.timers[0]();eq(s.state().copy.status,'pending');s.callback({type:'modern_resolve',identity:id});eq(s.state().copy.locked,true);s.callback({type:'modern_resolve',identity:id2});eq(s.state().copy.locked,false);s.reset();eq(s.state().input,'');eq(s.state().results,[]);s.callback({type:'modern_resolve',identity:id2});eq(s.state().copy.status,'initial');
}
for(const value of [true,false,'true',1,undefined]){const {s,legacy}=setup();s.edit('A');s.copy('script',true,false);eq(legacy[0].p,'𝒜');s.callback({type:'legacy_result',identity:legacy[0].id,value});eq(s.state().copy.status,value===true?'success':'failure');}
const h=setup();h.s.edit('A');h.s.copy('bold',true,true);h.timers[0]();eq(h.s.state().copy.status,'hang');eq(h.s.reset(),false);h.s.destroy();h.s.callback({type:'modern_resolve',identity:h.writes[0].id});eq(h.s.state().copy.alive,false);eq(h.legacy.length,0);eq(h.s.edit('new'),false);
const z=setup();z.s.edit('A'.repeat(2001));eq(z.s.state().error,'INPUT_LIMIT');eq(z.s.state().results,[]);eq(z.s.copy('bold',true,true),false);z.s.reset();z.s.edit('A');z.s.filter('fraktur','All');eq(z.s.state().visible.map(s=>s.id),['fraktur','bold-fraktur']);z.s.filter('','All');eq(z.s.state().visible.length,6);z.s.more();eq(z.s.state().visible.length,12);z.s.filter('zz-no-match','All');eq(z.s.state().visible.length,0);eq(z.s.state().input,'A');
console.log(JSON.stringify({status:'PASS',checks}));
