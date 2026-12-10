import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=dirname(fileURLToPath(import.meta.url));
const core=['fixtures/core.json','fixtures/cleaner-matrix.json'].flatMap(f=>JSON.parse(readFileSync(resolve(root,f))).cases);
const diff=JSON.parse(readFileSync(resolve(root,'fixtures/diff.json'))).cases;
if(process.argv.includes('--check-fixtures')){
 let measures=0,budgets=0;
 for(const c of core){
  if(c.expected.ok){assert.equal(c.expected.text.length,c.expected.utf16_units,c.id+' units');assert.equal(Buffer.byteLength(c.expected.text),c.expected.utf8_bytes,c.id+' bytes');assert.equal(c.expected.changed,c.expected.text!==c.request.input,c.id+' changed');measures++;}
  if(c.request.tool==='repeater'&&/^R-B/.test(c.id)){
   const r=c.request,n=Number(r.count),u=n*r.input.length+(n-1)*r.separator.length,b=n*Buffer.byteLength(r.input)+(n-1)*Buffer.byteLength(r.separator);
   assert.equal(c.expected.ok,u<=100000&&b<=200000,c.id+' preflight');budgets++;
  }
 }
 const plus=core.find(c=>c.id==='R-B-BYTES-PLUS1').request;
 assert.equal(Number(plus.count)*Buffer.byteLength(plus.input)+(Number(plus.count)-1)*Buffer.byteLength(plus.separator),200001);
 console.log(JSON.stringify({status:'PASS_INDEPENDENT_NODE_MEASURES_ONLY',measures,budgets,product_sut:'NOT_RUN'}));
 process.exit(0);
}
const flag=process.argv.indexOf('--adapter');
if(flag<0||!process.argv[flag+1]){console.error('No product adapter supplied. Product SUT NOT_RUN. Use --adapter /absolute/product/module.mjs');process.exit(2);}
const sut=await import(pathToFileURL(resolve(process.argv[flag+1])));
for(const name of ['repeat','clean','describeDiff'])assert.equal(typeof sut[name],'function','Required export '+name);
const results=[];
for(const c of core){
 const req=structuredClone(c.request),original=JSON.stringify(req);
 const actual=await sut[c.request.tool==='repeater'?'repeat':'clean'](req);
 assert.deepEqual(actual,c.expected,c.id);assert.equal(JSON.stringify(req),original,c.id+' request mutated');
 if(c.request.tool==='cleaner'&&actual.ok){const again=await sut.clean({...req,input:actual.text});assert.equal(again.text,actual.text,c.id+' idempotence');}
 results.push({id:c.id,actual});
}
for(const c of diff){const actual=await sut.describeDiff(c.input,c.output);assert.deepEqual(actual,c.expected,c.id);results.push({id:c.id,actual});}
const report={status:'PASS_PRODUCT_ADAPTER_ONLY_NOT_BROWSER_QA',core_cases:core.length,diff_cases:diff.length,results};
const out=process.argv.indexOf('--output');if(out>=0)writeFileSync(resolve(process.argv[out+1]),JSON.stringify(report,null,2));
console.log(JSON.stringify({status:report.status,core_cases:core.length,diff_cases:diff.length}));
