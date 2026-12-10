import {styles} from './maps.mjs';
export {styles};
export const limits=Object.freeze({inputUnits:2000,inputBytes:8000,lines:40,outputUnits:4000,outputBytes:16000,totalUnits:48000});
const encoder=new TextEncoder();
let segmenter;
export function validateInput(input){
 if(typeof input!=='string')return 'INVALID_REQUEST';
 if(input.length>limits.inputUnits)return 'INPUT_LIMIT';
 if(!input.isWellFormed())return 'INVALID_UNICODE';
 if(encoder.encode(input).length>limits.inputBytes||input.split(/\r\n|\r|\n/).length>limits.lines)return 'INPUT_LIMIT';
 if(typeof Intl.Segmenter!=='function')return 'SEGMENTATION_UNAVAILABLE';
 return null;
}
function mapSegments(segments,style){
 let text='';
 for(const segment of segments)text+=style.map[segment]??segment;
 if(text.length>limits.outputUnits||encoder.encode(text).length>limits.outputBytes)return {ok:false,error:'OUTPUT_LIMIT'};
 return {ok:true,text};
}
function segmentInput(input){segmenter??=new Intl.Segmenter('en',{granularity:'grapheme'});return Array.from(segmenter.segment(input),s=>s.segment);}
export function transform(input,id){
 const style=styles.find(s=>s.id===id);if(!style)return {ok:false,error:'UNKNOWN_STYLE'};
 const error=validateInput(input);if(error)return {ok:false,error};
 return mapSegments(segmentInput(input),style);
}
export function filterStyles(query='',category='All'){
 const q=String(query).trim().toLowerCase();
 return styles.filter(s=>(category==='All'||s.category===category)&&s.name.toLowerCase().includes(q));
}
export function transformAll(input){
 const error=validateInput(input);if(error)return {ok:false,error};
 const results=[],segments=segmentInput(input);let total=0;
 for(const s of styles){const result=mapSegments(segments,s);if(!result.ok)return result;total+=result.text.length;if(total>limits.totalUnits)return {ok:false,error:'OUTPUT_LIMIT'};results.push({id:s.id,text:result.text});}
 return {ok:true,results,totalUnits:total};
}
