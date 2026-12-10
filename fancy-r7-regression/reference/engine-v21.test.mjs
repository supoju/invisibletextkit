import assert from 'node:assert/strict';
import fs from 'node:fs';
import {repeat,clean,describeDiff,defaultOptions} from '../candidate/app/src/text-engine.mjs';
const rows=[];
const success=(text,input=text)=>({ok:true,text,utf16_units:text.length,utf8_bytes:Buffer.byteLength(text),changed:text!==input});
const error=(value,field)=>({ok:false,error:value,field});
const c=input=>({tool:'cleaner',input,options:defaultOptions()});
const r=(input,count='1',separator='')=>({tool:'repeater',input,count,separator});
const fixtures=[
 ['unit+1',c('a'.repeat(5001)),error('INPUT_LIMIT','input')],
 ['unit-exact',c('a'.repeat(5000)),success('a'.repeat(5000))],
 ['line+1',c('\n'.repeat(100)),error('INPUT_LIMIT','input')],
 ['line-exact',c('\n'.repeat(99)),success('\n'.repeat(99))],
 ['byte-exact',c('界'.repeat(3333)+'a'),success('界'.repeat(3333)+'a')],
 ['byte+1',c('界'.repeat(3333)+'aa'),error('INPUT_LIMIT','input')],
 ['count10000-valid-syntax',r('x','10000'),error('OUTPUT_LIMIT','output')],
 ['repeat-exact',r('a','5000'),success('a'.repeat(5000),'a')],
 ['repeat+1',r('a','5001'),error('OUTPUT_LIMIT','output')],
 ['repeat-byte-exact',r('界'.repeat(1666)+'a','2','aa'),success(('界'.repeat(1666)+'a')+'aa'+('界'.repeat(1666)+'a'),'界'.repeat(1666)+'a')],
 ['repeat-byte+1',r('界'.repeat(1666)+'a','2','界'),error('OUTPUT_LIMIT','output')],
 ['repeat-lines',r('a','100','\n'),success(Array(100).fill('a').join('\n'),'a')],
 ['repeat-lines+1',r('a','101','\n'),error('OUTPUT_LIMIT','output')],
 ['cross-CRLF',r('X\r','99','\n'),success(Array(99).fill('X\r').join('\n'),'X\r')],
 ['cross-CRLF+1',r('X\r','100','\n'),error('OUTPUT_LIMIT','output')],
 ['empty',c(''),success('')],
 ['Unicode',c('👩🏽‍💻e\u0301\r\n'),success('👩🏽‍💻e\u0301\r\n')],
 ['four-options',{...c('  A  B \r\n\r\n C \n'),options:{normalize_line_breaks:true,ascii_line_edge_trim:true,collapse_ascii_space:true,remove_blank_lines:true}},success('A B\nC\n','  A  B \r\n\r\n C \n')]
];
// Materialize independently declared literals before invoking any SUT.
if(process.env.WRITE_LITERALS)fs.writeFileSync(new URL('../candidate/practical-contract/v21-literals.json',import.meta.url),JSON.stringify({version:'batch1-v2.1',cases:fixtures.map(([id,request,expected])=>({id,request,expected}))},null,2));
for(const [id,request,expected] of fixtures){const actual=request.tool==='cleaner'?clean(request):repeat(request);assert.deepEqual(actual,expected,id);rows.push({id,actual});}
for(const count of ['1\n','1\r','1\u2028','1\u2029','01',' 1','10001'])assert.deepEqual(repeat(r('a',count)),error('INVALID_COUNT','count'));
assert.throws(()=>describeDiff('a'.repeat(5001),'a'));
console.log('V21_LITERAL_PASS',fixtures.length,'+ 8 shape/count/diff assertions');
if(process.env.RESULT_OUTPUT)fs.writeFileSync(process.env.RESULT_OUTPUT,JSON.stringify(rows,null,2));
