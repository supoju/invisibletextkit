import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const moduleURL=new URL('../fancy-src/engine.mjs',import.meta.url);
assert.ok(existsSync(moduleURL),'Fancy engine must exist (first red)');
const {transform,transformAll,styles,filterStyles,limits}=await import(moduleURL);
const literal=JSON.parse(readFileSync(new URL('../fancy-contract/literals.json',import.meta.url)));
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
eq(styles.length,12);eq(new Set(styles.map(s=>s.id)).size,12);
for(const s of styles){
 const expected=literal.outputs[s.id];eq(transform(literal.input,s.id).text,expected);
 for(const [i,c] of Array.from(literal.input).entries())eq(transform(c,s.id).text,Array.from(expected)[i]);
 eq(transform(literal.preserved,s.id).text,literal.preserved);
 for(const cluster of ['e\u0301','A\u0301','1\uFE0F\u20E3','👩🏽‍💻','🇺🇸','क्‍ष','a\u200d','é','العربية','日本','한국','\r\n','𐐀'])eq(transform(cluster,s.id).text,cluster);
 eq(transform('',s.id).text,'');eq(transform('a'.repeat(2000),s.id).ok,true);eq(transform('a'.repeat(2001),s.id).error,'INPUT_LIMIT');
 eq(transform('👩🏽‍💻'.repeat(1000),s.id).error,'INPUT_LIMIT');eq(transform('\n'.repeat(39),s.id).ok,true);eq(transform('\n'.repeat(40),s.id).error,'INPUT_LIMIT');eq(transform('\ud800',s.id).error,'INVALID_UNICODE');
}
eq(transform('h','italic').text,'ℎ');eq(transform('BEFHILMR','script').text,literal.exceptions.script_BEFHILMR);eq(transform('ego','script').text,literal.exceptions.script_ego);eq(transform('CHIRZ','fraktur').text,literal.exceptions.fraktur_CHIRZ);eq(transform('CHNPQRZ','double-struck').text,literal.exceptions.double_CHNPQRZ);
eq(transform('x','not-a-style').error,'UNKNOWN_STYLE');eq(transform(null,'bold').error,'INVALID_REQUEST');
eq(filterStyles('','All').length,12);eq(filterStyles('script','All').map(s=>s.id),['script','bold-script']);eq(filterStyles('zz-no-match','All'),[]);eq(filterStyles('italic','Script'),[]);eq(filterStyles('','Script').length,2);eq(filterStyles('SANS','All').length,3);
eq(limits.inputUnits,2000);eq(limits.outputUnits,4000);eq(limits.totalUnits,48000);
const originalSegment=Intl.Segmenter.prototype.segment;let segmentCalls=0;Intl.Segmenter.prototype.segment=function(...args){segmentCalls++;return originalSegment.apply(this,args);};
const all=transformAll(literal.input+literal.preserved);Intl.Segmenter.prototype.segment=originalSegment;
eq(all.ok,true);eq(all.results.length,12);for(const r of all.results)eq(r.text,literal.outputs[r.id]+literal.preserved);eq(segmentCalls,1);eq(all.totalUnits,all.results.reduce((sum,r)=>sum+r.text.length,0));
console.log(JSON.stringify({status:'PASS',checks,literal_characters:12*62,unicode_clusters:true}));
