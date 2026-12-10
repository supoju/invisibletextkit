import {createZalgoSession} from './session.mjs';
import {validateDraft} from './engine.mjs';
import {exactRange,legacyCopy} from './range.mjs';
import {copy} from './copy.mjs';
const $=s=>document.querySelector(s),input=$('#zalgo-input'),output=$('#zalgo-output'),status=$('#zalgo-status');
let session,composing=false,ownedSelection=false,lastRevision=-1,lastResultId=null,lastOutput='',lastFocus=null,blocked=false;
const controls=[...document.querySelectorAll('.zalgo-workbench button,.zalgo-workbench input,.zalgo-workbench textarea')];
function retireSelection(){
 if(!ownedSelection)return;
 const sel=getSelection();if(sel&&(output.contains(sel.anchorNode)||output.contains(sel.focusNode)))sel.removeAllRanges();
 if(output.querySelector('.result-tail'))output.textContent=lastOutput;ownedSelection=false;
}
function render(s){
 if(s.revision!==lastRevision||s.copy.snapshot?.result_id!==lastResultId){retireSelection();lastRevision=s.revision;lastResultId=s.copy.snapshot?.result_id;}
 if(s.copy.status==='selected'||s.copy.status==='selection_unavailable')ownedSelection=true;
 if(!composing&&input.value!==s.input)input.value=s.input;
 if(lastOutput!==s.output){
  output.textContent=s.output;lastOutput=s.output;
  const pad=[28,28,90,250,1400][s.intensity];output.style.setProperty('--effect-space',pad+'px');
  output.parentElement.scrollTop=Math.max(0,pad-output.parentElement.clientHeight/2+24);
 }
 for(const b of document.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',String(Number(b.dataset.level)===s.intensity));
 const locked=s.copy.locked;
 for(const control of controls)control.disabled=locked;
 const disabled=locked||composing||!s.input||!!s.error;
 for(const id of ['copy','select','shuffle'])$('#zalgo-'+id).disabled=disabled;
 $('#zalgo-intensity').value=String(s.intensity);$('#zalgo-level').textContent=s.intensity+' · '+['Original','Light','Common','Heavy','Extreme'][s.intensity];
 for(const box of document.querySelectorAll('[data-direction]'))box.checked=s.directions.includes(box.dataset.direction);
 input.setAttribute('aria-invalid',String(!!s.error));
 output.dataset.copyState=s.copy.status;
 const feedback={pending:copy.pending,hang:copy.hang,success:copy.success,failure:copy.failure,selected:copy.selected,selection_unavailable:copy.selection_unavailable}[s.copy.status];
 status.textContent=blocked?copy.blocked:feedback||(s.error?({INPUT_LIMIT:copy.invalid,OUTPUT_LIMIT:copy.output_budget,INVALID_UNICODE:copy.unicode_error,SEGMENTATION_UNAVAILABLE:copy.unavailable})[s.error]||copy.unavailable:!s.input?copy.empty:!s.intensity||!s.directions.length?copy.identity:!s.eligible?copy.unsupported:copy.ready);
 $('#zalgo-copy').textContent=s.copy.status==='pending'?copy.pending:copy.copy;
 if(!locked&&lastFocus&&document.activeElement===document.body){lastFocus.focus({preventScroll:true});lastFocus=null;}
}
session=createZalgoSession({render,
 modernWrite:(payload,identity)=>{let p;try{p=navigator.clipboard.writeText(payload);}catch{session.callback({type:'modern_throw',identity});return;}Promise.resolve(p).then(()=>session.callback({type:'modern_resolve',identity}),()=>session.callback({type:'modern_reject',identity}));},
 legacyWrite:(payload,identity)=>{try{session.callback({type:'legacy_result',identity,value:legacyCopy(payload,'End of result')});}catch{session.callback({type:'legacy_throw',identity});}},
 select:payload=>{ownedSelection=true;return exactRange(output,payload,'End of result');},schedule:(f,ms)=>setTimeout(f,ms),cancel:id=>clearTimeout(id)});
function edit(){blocked=false;if(!session.edit(input.value))render(session.state());}
function projected(text){return input.value.slice(0,input.selectionStart)+text+input.value.slice(input.selectionEnd);}
function blockIfTooLarge(e,text){if(typeof text==='string'&&validateDraft(projected(text),true)==='DRAFT_LIMIT'){e.preventDefault();blocked=true;render(session.state());return true;}return false;}
input.addEventListener('paste',e=>blockIfTooLarge(e,e.clipboardData?.getData('text/plain')));
input.addEventListener('beforeinput',e=>{if(!e.isComposing)blockIfTooLarge(e,e.data);});
input.addEventListener('compositionstart',()=>{composing=true;render(session.state());});
input.addEventListener('compositionend',()=>{composing=false;edit();});
input.addEventListener('input',e=>{if(!composing&&!e.isComposing)edit();});
$('#zalgo-intensity').addEventListener('input',e=>{blocked=false;session.options({intensity:Number(e.target.value)});});
for(const box of document.querySelectorAll('[data-direction]'))box.addEventListener('change',()=>{blocked=false;session.options({directions:[...document.querySelectorAll('[data-direction]:checked')].map(b=>b.dataset.direction)});});
$('#zalgo-copy').addEventListener('click',e=>{blocked=false;lastFocus=e.currentTarget;session.copy(e.isTrusted,typeof navigator.clipboard?.writeText==='function');});
$('#zalgo-select').addEventListener('click',e=>{blocked=false;session.select(e.isTrusted);});
$('#zalgo-shuffle').addEventListener('click',()=>{blocked=false;session.shuffle();});
$('#zalgo-reset').addEventListener('click',()=>{blocked=false;session.resetEffects();});
$('#zalgo-clear').addEventListener('click',()=>{blocked=false;session.clear();input.focus();});
for(const b of document.querySelectorAll('[data-level]'))b.addEventListener('click',()=>{blocked=false;session.options({intensity:Number(b.dataset.level)});});
$('#zalgo-expand').addEventListener('click',e=>{const frame=output.parentElement,enlarged=frame.classList.toggle('enlarged');e.currentTarget.textContent=enlarged?copy.shorter:copy.taller;e.currentTarget.setAttribute('aria-expanded',String(enlarged));const pad=Number.parseFloat(output.style.getPropertyValue('--effect-space'))||28;frame.scrollTop=Math.max(0,pad-frame.clientHeight/2+24);});
$('#zalgo-example').addEventListener('click',()=>{blocked=false;session.edit('Hello');input.focus();});
window.addEventListener('pagehide',()=>{document.documentElement.dataset.zalgoReady='false';retireSelection();session.destroy();},{once:true});
window.addEventListener('pageshow',e=>{if(e.persisted){location.reload();return;}setTimeout(()=>{blocked=false;render(session.state());document.documentElement.dataset.zalgoReady='true';},0);});
session.render();

// Native text examples use the same containment and baseline-centering as the live output.
for(const sample of document.querySelectorAll('.zalgo-example')){
 const pad={1:96,3:240,4:1400}[sample.dataset.exampleLevel];
 sample.parentElement.scrollTop=Math.max(0,pad-sample.parentElement.clientHeight/2+24);
}
