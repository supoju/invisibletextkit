import {createTextSession} from './text-session.mjs';
import {guardTextInput} from './text-input-guard.mjs';
import {messages} from './text-copy.mjs';
import {exactRange,legacyCopy,fillRaw} from './text-range.mjs';
const $=s=>document.querySelector(s),tool=document.body.dataset.tool;
const input=$('#'+(tool==='repeater'?'repeat-input':'clean-input')),out=$('#text-result'),status=$('#text-status');
let session,focusTrigger=null,lastResult=null,recoveryRangePossible=false;
const message=(id,count)=>messages[id]?.replace('{count}',count)||(()=>{throw new TypeError('Unknown message')})();
function preview(text){let end=Math.min(text.length,4000);if(end<text.length&&text.charCodeAt(end-1)>=0xd800&&text.charCodeAt(end-1)<=0xdbff)end--;return text.slice(0,end);}
function render(s){
 const locked=s.copy.locked,dirty=['dirty','invalid'].includes(s.copy.status),current=s.result&&!dirty;
 if(input.value!==s.input)input.value=s.input;input.disabled=locked;
 if(tool==='repeater'){
  $('#repeat-count').value=s.count;$('#repeat-separator').value=s.separatorKind;$('#repeat-custom').value=s.custom;$('#custom-field').hidden=s.separatorKind!=='custom';
 }else for(const el of document.querySelectorAll('[data-option]'))el.checked=s.options[el.dataset.option];
 for(const el of document.querySelectorAll('form input,form select,form textarea,form button'))el.disabled=locked;
 $('#text-reset').disabled=locked;
 for(const id of ['#text-copy','#text-select'])$(id).disabled=locked||!current||!s.result.text;
 if($('#text-undo'))$('#text-undo').disabled=locked||!current||!s.undoAvailable;
 out.disabled=locked||!current;out.classList.toggle('stale',!!s.result&&!current);
 if(lastResult!==s.result?.text){out.value=s.result?(tool==='repeater'?preview(s.result.text):s.result.text):'';lastResult=s.result?.text;}
 $('#partial-hint').hidden=tool!=='repeater'||!s.result||out.value.length===s.result.text.length;
 status.textContent=message(s.message,s.count);status.dataset.state=s.copy.status;status.dataset.message=s.message;
 status.className='status'+(s.message.startsWith('invalid.')||s.copy.status==='failure'?' error':'');
 input.setAttribute('aria-invalid',String(s.message==='invalid.input_limit'||s.message==='invalid.invalid_unicode'||s.message==='invalid.input_empty'));
 if($('#repeat-count'))$('#repeat-count').setAttribute('aria-invalid',String(s.message==='invalid.count'));
 const manual=$('#manual-payload'),raw=$('#raw-result'),snapshot=s.copy.snapshot;
 const recovering=current&&['failure','selected','selection_unavailable'].includes(s.copy.status);
 if(recovering&&snapshot&&(s.copy.status==='failure'||manual.dataset.resultId===snapshot.result_id)){
  manual.hidden=false;
  if(s.copy.status==='failure'){
   fillRaw(raw,snapshot.text,messages['result.end']);
   // The visible surface can own a user-made Range even without Select result.
   recoveryRangePossible=true;
   manual.dataset.resultId=snapshot.result_id;
  }
 }else{
  // A recovery surface belongs to one immutable snapshot, not just equal bytes.
  // Retire its DOM and any owned Range on Undo/recompute/dirty/reset.
  if(recoveryRangePossible){
   const selection=window.getSelection();
   if(selection&&(raw.contains(selection.anchorNode)||raw.contains(selection.focusNode)))selection.removeAllRanges();
   recoveryRangePossible=false;
  }
  manual.hidden=true;raw.replaceChildren();delete manual.dataset.resultId;
 }
 const d=s.result?.diff;
 if($('#changes')){
  $('#changes').hidden=!current||!d||d.mode==='none';$('#diff-summary').hidden=d?.mode!=='summary';
  const parent=$('#diff-segments');parent.replaceChildren();
  if(current&&d?.mode==='inline')for(const seg of d.segments){const node=document.createElement(seg.kind==='removed'?'del':seg.kind==='inserted'?'ins':'span');node.textContent=seg.text;parent.append(node);}
 }
 $('#text-measures').textContent=s.result?`UTF-16: ${s.result.utf16_units} · UTF-8: ${s.result.utf8_bytes}`:'';
 if(!locked&&focusTrigger&&document.activeElement===document.body){focusTrigger.focus({preventScroll:true});focusTrigger=null;}
}
session=createTextSession(tool,{
 render,
 modernWrite:(payload,identity)=>{
  let promise;try{promise=navigator.clipboard.writeText(payload);}catch{session.copyController.dispatch({type:'modern_throw',identity});return;}
  Promise.resolve(promise).then(()=>session.copyController.dispatch({type:'modern_resolve',identity}),()=>session.copyController.dispatch({type:'modern_reject',identity}));
 },
 legacyWrite:(payload,identity)=>{
  try{const value=legacyCopy(payload,messages['result.end']);session.copyController.dispatch({type:'legacy_result',identity,value});}
  catch{session.copyController.dispatch({type:'legacy_throw',identity});}
 },
 select:payload=>{const manual=$('#manual-payload');manual.hidden=false;manual.dataset.resultId=session.copyController.state().snapshot.result_id;recoveryRangePossible=true;return exactRange($('#raw-result'),payload,messages['result.end']);},
 schedule:(fn,ms)=>setTimeout(fn,ms),cancel:id=>clearTimeout(id)
});
function action(e,type,patch={}){if(e?.isTrusted)focusTrigger=document.activeElement;session.dispatch({type,...patch,trusted:e?.isTrusted===true,modern:typeof navigator.clipboard?.writeText==='function'});}
guardTextInput(input,{accept:(value,e)=>action(e,'edit_input',{value}),reject:()=>session.dispatch({type:'reject_input'}),locked:()=>session.copyController.state().locked});
if(tool==='repeater'){
 $('#repeat-count').addEventListener('input',e=>action(e,'edit_count',{value:e.target.value}));
 $('#repeat-separator').addEventListener('change',e=>action(e,'edit_separator',{value:e.target.value}));
 $('#repeat-custom').addEventListener('input',e=>action(e,'edit_custom',{value:e.target.value}));
}else for(const el of document.querySelectorAll('[data-option]'))el.addEventListener('change',e=>action(e,'edit_option',{key:el.dataset.option,value:el.checked}));
$('#'+tool+'-form').addEventListener('submit',e=>{e.preventDefault();action(e,'compute');});
for(const [id,type] of [['text-copy','copy'],['text-select','select'],['text-undo','undo'],['text-reset','reset']])if($('#'+id))$('#'+id).addEventListener('click',e=>action(e,type));
window.addEventListener('pagehide',()=>session.destroy(),{once:true});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
session.render();document.documentElement.dataset.textReady='true';
