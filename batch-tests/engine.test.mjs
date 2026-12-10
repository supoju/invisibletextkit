import assert from 'node:assert/strict';
import fs from 'node:fs';
const url=new URL('../app/src/text-engine.mjs',import.meta.url);
assert.ok(fs.existsSync(url),'RED: product text engine does not exist');
const s=await import(url);
const which=process.argv[2]||'repeat';
const files=which==='clean'?['core.json','cleaner-matrix.json']:which==='diff'?['diff.json']:['core.json'];
let checks=0,outputs=[];
for(const f of files){const data=JSON.parse(fs.readFileSync(new URL('../batch-contract/contract/fixtures/'+f,import.meta.url)));for(const c of data.cases){
 if(which!=='diff'&&c.request.tool!==(which==='clean'?'cleaner':'repeater'))continue;
 const req=structuredClone(c.request),before=JSON.stringify(req);
 const a=which==='diff'?s.describeDiff(c.input,c.output):s[which](req);
 assert.deepEqual(a,c.expected,c.id);assert.equal(JSON.stringify(req),before,c.id+' immutable');
 if(which==='clean'&&a.ok)assert.equal(s.clean({...req,input:a.text}).text,a.text,c.id+' idempotent');
 outputs.push({id:c.id,actual:a});checks++;
}}
if(which==='repeat')for(const count of ['1\n','1\r','1\u2028','1\u2029','01',' 1','1 ','1e2','١','10001']){assert.deepEqual(s.repeat({tool:'repeater',input:'x',separator:'',count}),{ok:false,error:'INVALID_COUNT',field:'count'});checks++;}
console.log(JSON.stringify({status:'PASS',which,checks}));
