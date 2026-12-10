// Power-v2: bounded decorative text; no normalization, no security randomness.
import {pools,levels,stackingPools} from './marks.mjs';
export const limits=Object.freeze({inputUnits:2000,inputBytes:8000,lines:40,outputUnits:20000,outputBytes:64000,totalRenderUnits:20512,maxMarksPerGrapheme:363,hardDraftUnits:4096,hardDraftLines:80});
export const nextSeed=seed=>(Math.imul(1664525,seed)+1013904223)>>>0;
const encoder=new TextEncoder();
export function validateDraft(input,hard=false){
 if(typeof input!=='string')return 'INVALID_REQUEST';
 if(input.length>(hard?limits.hardDraftUnits:limits.inputUnits)||input.split(/\r\n|\r|\n/).length>(hard?limits.hardDraftLines:limits.lines))return hard?'DRAFT_LIMIT':'INPUT_LIMIT';
 if(!input.isWellFormed())return 'INVALID_UNICODE';
 if(!hard&&encoder.encode(input).length>limits.inputBytes)return 'INPUT_LIMIT';
 return null;
}
export function generate(input,{intensity=1,directions=['above','through','below'],seed=1}={}){
 const error=validateDraft(input);if(error)return {ok:false,error};
 if(!Number.isInteger(intensity)||intensity<0||intensity>4||!Number.isInteger(seed)||seed<0||seed>4294967295||!Array.isArray(directions)||directions.some(d=>!['above','through','below'].includes(d))||new Set(directions).size!==directions.length)return {ok:false,error:'INVALID_OPTIONS'};
 if(typeof Intl.Segmenter!=='function')return {ok:false,error:'SEGMENTATION_UNAVAILABLE'};
 const segments=[...new Intl.Segmenter('en',{granularity:'grapheme'}).segment(input)].map(x=>x.segment);
 const eligible=segments.filter(x=>/^[A-Za-z0-9]$/.test(x)).length;
 const maxPer= ['above','through','below'].reduce((n,d)=>n+(directions.includes(d)?levels[intensity][d][1]:0),0);
 // Every added code point is BMP and two UTF8 bytes. Reject BEFORE allocation.
 if(input.length+eligible*maxPer>limits.outputUnits||encoder.encode(input).length+eligible*maxPer*2>limits.outputBytes)return {ok:false,error:'OUTPUT_LIMIT'};
 if(!intensity||!directions.length)return {ok:true,text:input,eligible};
 let state=seed,ordinal=0;const parts=[];
 for(const segment of segments){
  parts.push(segment);
  if(!/^[A-Za-z0-9]$/.test(segment))continue;
  // Four spire clusters then one broad texture cluster: diversity must not
  // trigger whole-cluster font fallback and collapse ALL vertical stacking.
  const family=intensity>=2 && ordinal%5!==4?stackingPools:pools;ordinal++;
  for(const d of ['above','through','below'])if(directions.includes(d)){
   const [lo,hi]=levels[intensity][d];state=nextSeed(state);const count=lo+state%(hi-lo+1);
   for(let i=0;i<count;i++){state=nextSeed(state);parts.push(family[d][state%family[d].length]);}
  }
 }
 return {ok:true,text:parts.join(''),eligible};
}
