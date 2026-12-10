import {inspect,summarizePaste,quantity,event} from './core.mjs';
import {createCopyController} from './controller.mjs';
import {blocks} from './copy.mjs';
const $=s=>document.querySelector(s);
export function format(id,values={}){
 const template=blocks[id];if(typeof template!=='string')throw new TypeError('Unknown copy block');
 return template.replace(/\{([a-z0-9_]+)\}/g,(_,key)=>{
  const v=values[key];if(key==='code_point'&&/^U\+[0-9A-F]{4,6}$/.test(v))return v;
  if(Number.isSafeInteger(v)&&v>=0&&v<=10000)return String(v);
  throw new TypeError('Invalid copy interpolation');
 });
}
function set(node,id,values){const text=format(id,values);node.dataset.copy=id;if(node.textContent!==text)node.textContent=text;}
function sample(node,tokens){
 const key=tokens.join(',');if(node.dataset.sample===key)return;
 node.dataset.sample=key;node.replaceChildren();
 for(const token of tokens){const mark=document.createElement('span');mark.className='mark '+token;mark.textContent=token==='known'?'○':'◆';node.append(mark);}
}
if($('#generated')){
 const output=$('#generated'),input=$('#quantity'),status=$('#generator-status'),summary=$('#result-summary'),visual=$('#result-visual'),manual=$('#manual-copy');
 const button=id=>$(`[data-copy="${id}"]`);
 function render(s,block){
  input.value=s.quantity_raw;output.value=s.snapshot.output;
  const current=s.quantity_state==='valid'&&s.snapshot.generation_revision===s.generation_revision;
  input.disabled=s.copy_lock;output.disabled=s.copy_lock||!current;
  button('tool.generate').disabled=s.copy_lock||quantity(s.quantity_raw)===null;
  for(const id of ['tool.quick.one','tool.quick.three','tool.quick.five'])button(id).disabled=s.copy_lock;
  for(const id of ['tool.copy','tool.select'])button(id).disabled=s.copy_lock||!current;
  input.setAttribute('aria-invalid',String(s.quantity_state==='invalid'));
  $('#quantity-error').hidden=s.quantity_state!=='invalid';
  output.classList.toggle('stale',!current);summary.hidden=!current;visual.hidden=!current;
  $('#result-help').hidden=!current;$('#result-sample-help').hidden=!current||s.snapshot.quantity<=24;
  $('#repeat-copy').hidden=!current||s.copy_state!=='success';
  if(current){set(summary,'tool.result.summary',{quantity:s.snapshot.quantity});sample(visual,Array(Math.min(24,s.snapshot.quantity)).fill('known'));}
  if(['tool.state.failure','tool.state.selection_unavailable'].includes(block))manual.open=true;
  set(status,block,{quantity:s.snapshot.quantity});
  status.className='status js-state'+(['tool.state.invalid','tool.state.failure','tool.state.selection_unavailable'].includes(block)?' error':block==='tool.state.hang'?' warning':'');
 }
 const controller=createCopyController({
  render,
  modernWrite:text=>navigator.clipboard.writeText(text),
  legacyWrite:text=>{
   // Captured pure snapshot; never copy the visible markers or read the clipboard.
   const temp=document.createElement('textarea');temp.value=text;temp.readOnly=true;
   temp.setAttribute('aria-label',blocks['tool.result.label']);
   temp.style.cssText='position:fixed;left:-9999px;top:0;';document.body.append(temp);
   const active=document.activeElement;
   try{temp.focus({preventScroll:true});temp.select();return document.execCommand('copy')===true;}
   finally{temp.remove();if(active instanceof HTMLElement)active.focus({preventScroll:true});}
  },
  schedule:(fn,delay)=>setTimeout(fn,delay),cancel:handle=>clearTimeout(handle),
  select:()=>{manual.open=true;output.focus({preventScroll:true});output.select();return output.selectionStart===0&&output.selectionEnd===output.value.length;}
 });
 function generatorAction(type,patch={},gesture=false){
  if(controller.getState().copy_lock){render(controller.getState(),controller.getBlock());return;}
  controller.dispatch(event(type,{...patch,user_gesture:gesture,modern_available:typeof navigator.clipboard?.writeText==='function'}));
 }
 input.addEventListener('input',()=>generatorAction('edit',{quantity_raw:input.value}));
 // One native submit path for pointer and Enter. No await before clipboard write.
 $('#copy-form').addEventListener('submit',e=>{e.preventDefault();generatorAction('generate_copy',{},e.isTrusted);});
 button('tool.copy').addEventListener('click',e=>generatorAction('copy',{},e.isTrusted));
 for(const [id,n] of [['tool.quick.one',1],['tool.quick.three',3],['tool.quick.five',5]])button(id).addEventListener('click',e=>generatorAction('quick',{quick_quantity:n},e.isTrusted));
 button('tool.select').addEventListener('click',e=>generatorAction('select',{},e.isTrusted));
 const inspection=$('#inspection'),inspectionStatus=$('#inspection-status'),pasteSummary=$('#inspection-summary'),pasteVisual=$('#inspection-visual'),list=$('#code-points'),listTitle=$('#code-list-heading'),listHelp=$('#code-list-help');
 function inspectInput(cleared=false){
  const result=inspect({text:inspection.value}),user=summarizePaste({text:inspection.value});
  set(pasteSummary,result.error?'inspector.state.too_long':'inspector.summary.'+user.kind,user);
  pasteSummary.className='status js-state'+(result.error?' error':'');
  sample(pasteVisual,user.sample);pasteVisual.hidden=!!result.error||user.kind==='empty';
  $('#inspection-visual-help').hidden=pasteVisual.hidden;
  const id=result.error?'inspector.state.too_long':cleared?'inspector.state.cleared':result.code_point_count===0?'inspector.state.empty':'inspector.state.result';
  set(inspectionStatus,id,result);
  inspection.setAttribute('aria-invalid',String(!!result.error));list.replaceChildren();
  const hasRows=!result.error&&result.code_point_count>0;
  for(const node of [list,listHelp,listTitle])node.hidden=!hasRows;
  if(hasRows){
   set(listTitle,'inspector.list.heading');
   set(listHelp,result.truncated?'inspector.list.truncated':'inspector.list.complete',{displayed_count:result.displayed_code_points.length,total_count:result.code_point_count});
   for(const row of result.displayed_code_points){const li=document.createElement('li');set(li,row.copy_block_id,{code_point:row.code_point});list.append(li);}
  }
 }
 inspection.disabled=false;button('inspector.clear').disabled=false;
 inspection.addEventListener('input',()=>inspectInput());
 button('inspector.clear').addEventListener('click',()=>{inspection.value='';inspectInput(true);});
 window.addEventListener('pagehide',()=>controller.destroy(),{once:true});
 window.addEventListener('pageshow',e=>{if(e.persisted)window.location.reload();});
 render(controller.getState(),controller.getBlock());inspectInput();
 document.documentElement.classList.add('js');document.documentElement.dataset.ready='true';
}
