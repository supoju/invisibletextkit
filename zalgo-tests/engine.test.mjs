import assert from 'node:assert/strict';
import fs from 'node:fs';
import {generate,nextSeed,limits,validateDraft} from '../zalgo-src/engine.mjs';
const fixtures=JSON.parse(fs.readFileSync(new URL('../zalgo-contract/fixtures.json',import.meta.url)));
let checks=0;const eq=(a,b)=>{checks++;assert.deepEqual(a,b);};
// First tracer: a published literal independent of the JS implementation.
eq(generate('A',{intensity:1,seed:1,directions:['above','through','below']}).text,'A\u0300\u0334\u0323');
for(const row of fixtures.cases){const r=generate(row.input,row);eq(r.ok,true);eq(r.text,row.expected);}
for(let intensity=0;intensity<=3;intensity++){
 eq(generate(fixtures.unsupported,{intensity}).text,fixtures.unsupported);
 eq(generate('A'+fixtures.preserved,{intensity:0}).text,'A'+fixtures.preserved);
 eq(generate('A'+fixtures.preserved,{intensity,directions:[]}).text,'A'+fixtures.preserved);
 const mixed=generate('A'+fixtures.preserved,{intensity});eq(mixed.text.endsWith(fixtures.preserved),true);eq(mixed.text.isWellFormed(),true);
}
eq(generate('').text,'');eq(nextSeed(1),1015568748);eq(nextSeed(0),1013904223);
eq(generate('A',{seed:nextSeed(1)}).text,fixtures.shuffle.after);
eq(generate('A',{seed:1}).text,fixtures.shuffle.before);
eq(generate('A'.repeat(2000),{intensity:3}).text.length,20000);
eq(generate('A'.repeat(2001)).error,'INPUT_LIMIT');eq(generate('a\n'.repeat(39)+'a').ok,true);eq(generate('a\n'.repeat(40)+'a').error,'INPUT_LIMIT');
eq(generate('\ud800').error,'INVALID_UNICODE');eq(generate(null).error,'INVALID_REQUEST');
for(const intensity of [-1,4,NaN,1.5,'1'])eq(generate('A',{intensity}).error,'INVALID_OPTIONS');
for(const seed of [-1,4294967296,1.1,NaN,'1'])eq(generate('A',{seed}).error,'INVALID_OPTIONS');
for(const directions of [['nope'],['above','above'],null,'above'])eq(generate('A',{directions}).error,'INVALID_OPTIONS');
eq(validateDraft('a'.repeat(4096),true),null);eq(validateDraft('a'.repeat(4097),true),'DRAFT_LIMIT');eq(validateDraft('\n'.repeat(79),true),null);eq(validateDraft('\n'.repeat(80),true),'DRAFT_LIMIT');
const seg=Intl.Segmenter;Intl.Segmenter=undefined;eq(generate('A').error,'SEGMENTATION_UNAVAILABLE');Intl.Segmenter=seg;
console.log('ZALGO_ENGINE_PASS',checks);
