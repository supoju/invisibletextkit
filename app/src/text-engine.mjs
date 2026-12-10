// Pure arbitrary-text engines. No DOM, requests, persistence or clipboard access.
import {withinBudget,repeatFits} from './text-budget.mjs';
const encoder=new TextEncoder();
export const optionKeys=['normalize_line_breaks','ascii_line_edge_trim','collapse_ascii_space','remove_blank_lines'];
export const defaultOptions=()=>Object.fromEntries(optionKeys.map(k=>[k,false]));
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const keys=(x,expected)=>object(x)&&Object.keys(x).length===expected.length&&expected.every(k=>Object.hasOwn(x,k));
const error=(e,field)=>({ok:false,error:e,field});
const bytes=s=>encoder.encode(s).length;
const result=(s,input)=>({ok:true,text:s,utf16_units:s.length,utf8_bytes:bytes(s),changed:s!==input});
export function repeat(r){
 if(!keys(r,['tool','input','count','separator'])||r.tool!=='repeater'||!['input','count','separator'].every(k=>typeof r[k]==='string'))return error('INVALID_REQUEST','request');
 for(const k of ['input','separator'])if(!r[k].isWellFormed())return error('INVALID_UNICODE',k);
 if(r.input==='')return error('EMPTY_INPUT','input');
 if(!/^[1-9][0-9]{0,4}$/.test(r.count)||r.count.match(/^[1-9][0-9]{0,4}$/)?.[0]!==r.count||Number(r.count)>10000)return error('INVALID_COUNT','count');
 if(!withinBudget(r.input))return error('INPUT_LIMIT','input');
 if(r.separator.length>100||bytes(r.separator)>400)return error('SEPARATOR_LIMIT','separator');
 const n=Number(r.count);
 if(!repeatFits(r.input,r.separator,n))return error('OUTPUT_LIMIT','output');
 const text=Array(n).fill(r.input).join(r.separator);
 return result(text,r.input);
}
export function clean(r){
 if(!keys(r,['tool','input','options'])||r.tool!=='cleaner'||typeof r.input!=='string')return error('INVALID_REQUEST','request');
 if(!keys(r.options,optionKeys)||!optionKeys.every(k=>typeof r.options[k]==='boolean'))return error('INVALID_REQUEST','request');
 if(!r.input.isWellFormed())return error('INVALID_UNICODE','input');
 if(!withinBudget(r.input))return error('INPUT_LIMIT','input');
 const o=r.options;
 // Each record owns its following delimiter. No virtual trailing empty record.
 const out=[];let start=0;
 while(start<r.input.length){
  let end=start;while(end<r.input.length&&r.input.charCodeAt(end)!==13&&r.input.charCodeAt(end)!==10)end++;
  let next=end;if(next<r.input.length)next+=r.input.charCodeAt(next)===13&&r.input.charCodeAt(next+1)===10?2:1;
  let text=r.input.slice(start,end);const delimiter=r.input.slice(end,next);start=next;
  // Empty physical records need no regex or intermediate record allocation.
  if(o.remove_blank_lines&&text==='')continue;
  if(o.ascii_line_edge_trim)text=text.replace(/^[ \t]+|[ \t]+$/g,'');
  if(o.collapse_ascii_space)text=text.replace(/ {2,}/g,' ');
  if(o.remove_blank_lines&&/^[ \t]*$/.test(text))continue;
  out.push(text+(o.normalize_line_breaks&&delimiter?'\n':delimiter));
 }
 return result(out.join(''),r.input);
}
export function describeDiff(input,output){
 if(typeof input!=='string'||typeof output!=='string'||!input.isWellFormed()||!output.isWellFormed()||!withinBudget(input)||!withinBudget(output))throw new TypeError('Invalid bounded diff input');
 if(input===output)return {mode:'none',changed:false,prefix_units:input.length,suffix_units:0,removed_units:0,inserted_units:0,segments:[]};
 // Walk scalars without quadratic edit matrices or per-character DOM objects.
 let p=0,s=0;
 while(p<input.length&&p<output.length&&input.codePointAt(p)===output.codePointAt(p))p+=input.codePointAt(p)>65535?2:1;
 const scalarStart=(t,end)=>end>=2&&t.charCodeAt(end-1)>=0xdc00&&t.charCodeAt(end-1)<=0xdfff?end-2:end-1;
 while(input.length-s>p&&output.length-s>p){const a=scalarStart(input,input.length-s),b=scalarStart(output,output.length-s);if(a<p||b<p||input.slice(a,input.length-s)!==output.slice(b,output.length-s))break;s+=input.length-s-a;}
 const removed=input.slice(p,input.length-s),inserted=output.slice(p,output.length-s);
 const long=t=>t.split(/\r\n|\r|\n/).some(l=>l.length>2000);
 const inline=input.length<=4000&&output.length<=4000&&!long(input)&&!long(output)&&removed.length<=2000&&inserted.length<=2000;
 const segments=[];
 if(inline){
  let start=Math.max(0,p-512);if(start&&input.charCodeAt(start)>=0xdc00&&input.charCodeAt(start)<=0xdfff)start++;
  let end=Math.min(input.length-s+512,input.length);if(end<input.length&&input.charCodeAt(end-1)>=0xd800&&input.charCodeAt(end-1)<=0xdbff)end--;
  for(const [kind,text] of [['prefix',input.slice(start,p)],['removed',removed],['inserted',inserted],['suffix',input.slice(input.length-s,end)]])if(text)segments.push({kind,text});
 }
 return {mode:inline?'inline':'summary',changed:true,prefix_units:p,suffix_units:s,removed_units:removed.length,inserted_units:inserted.length,segments};
}
