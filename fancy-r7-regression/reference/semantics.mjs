import fs from 'node:fs';import assert from 'node:assert/strict';
import * as sut from '../candidate/app/src/text-engine.mjs';
const C=new URL('../candidate/practical-contract/',import.meta.url),rows=[],counts={};
for(const file of ['core.json','cleaner-matrix.json','diff.json','v21-literals.json']){
 let n=0;for(const c of JSON.parse(fs.readFileSync(new URL(file,C))).cases){
  const request=structuredClone(c.request),before=JSON.stringify(request);
  const actual=file==='diff.json'?sut.describeDiff(c.input,c.output):sut[c.request.tool==='cleaner'?'clean':'repeat'](request);
  assert.deepEqual(actual,c.expected,c.id);assert.equal(JSON.stringify(request),before,'request unchanged '+c.id);
  if(c.request?.tool==='cleaner'&&actual.ok)assert.equal(sut.clean({...request,input:actual.text}).text,actual.text,'idempotent '+c.id);
  rows.push({id:c.id,file,actual});n++;
 }counts[file]=n;
}
fs.writeFileSync(new URL('../evidence/literal-outputs.json',import.meta.url),JSON.stringify({counts,rows},null,2));
console.log('INDEPENDENT_LITERAL_ADAPTER_PASS',JSON.stringify(counts));
// Differential line-preflight properties use independent whole-result splitting,
// only bounded small fixtures, never SUT-derived expected literals.
const alphabet=['','x','\r','\n','\r\n','\nX\r','é','👩🏽‍💻'];let property=0;
for(const input of alphabet.filter(Boolean))for(const separator of alphabet)for(const n of [1,2,3,50,99,100,101]){
 const whole=Array(n).fill(input).join(separator),lines=whole?whole.split(/\r\n|\r|\n/).length:0;
 const ok=whole.length<=5000&&Buffer.byteLength(whole)<=10000&&lines<=100;
 const actual=sut.repeat({tool:'repeater',input,separator,count:String(n)});assert.equal(actual.ok,ok,'independent CRLF projection');if(ok)assert.equal(actual.text,whole);else assert.equal(actual.error,'OUTPUT_LIMIT');property++;
}
console.log('INDEPENDENT_PREFLIGHT_PROPERTY_PASS',property);
