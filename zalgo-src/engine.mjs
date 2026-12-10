// Bounded decorative text, not cryptographic randomness. No normalization.
export const limits=Object.freeze({inputUnits:2000,inputBytes:8000,lines:40,outputUnits:20000,outputBytes:64000,totalRenderUnits:20256,maxMarksPerGrapheme:9,hardDraftUnits:4096,hardDraftLines:80});
const pools={above:['\u0300','\u0301','\u0302'],through:['\u0334','\u0335','\u0336'],below:['\u0316','\u0317','\u0323']};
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
 if(!Number.isInteger(intensity)||intensity<0||intensity>3||!Number.isInteger(seed)||seed<0||seed>4294967295||!Array.isArray(directions)||directions.some(d=>!['above','through','below'].includes(d))||new Set(directions).size!==directions.length)return {ok:false,error:'INVALID_OPTIONS'};
 if(typeof Intl.Segmenter!=='function')return {ok:false,error:'SEGMENTATION_UNAVAILABLE'};
 let text='',state=seed,eligible=0;
 for(const {segment} of new Intl.Segmenter('en',{granularity:'grapheme'}).segment(input)){
  text+=segment;
  if(/^[A-Za-z0-9]$/.test(segment)){
   eligible++;
   for(const direction of ['above','through','below'])if(directions.includes(direction))for(let i=0;i<intensity;i++){state=nextSeed(state);text+=pools[direction][state%3];}
  }
 }
 if(text.length>limits.outputUnits||encoder.encode(text).length>limits.outputBytes)return {ok:false,error:'OUTPUT_LIMIT'};
 return {ok:true,text,eligible};
}
