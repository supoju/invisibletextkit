import {withinBudget} from './text-budget.mjs';
// Browser editing admission. Text never leaves this module's transient closure.
export function guardTextInput(el,{accept,reject,locked}){
 let composing=false,compositionStart=null;
 const normalize=s=>s.replace(/\r\n?/g,'\n');
 const proposal=text=>el.value.slice(0,el.selectionStart)+normalize(text)+el.value.slice(el.selectionEnd);
 const refuse=e=>{if(e?.cancelable)e.preventDefault();reject();};
 el.addEventListener('paste',e=>{
  if(locked()){e.preventDefault();return;}
  const text=e.clipboardData?.getData('text/plain');
  if(typeof text!=='string'||!withinBudget(proposal(text)))refuse(e);
 });
 el.addEventListener('beforeinput',e=>{
  if(locked()){if(e.cancelable)e.preventDefault();return;}
  if(composing||e.isComposing)return;
  let text=e.data;
  if(e.inputType==='insertLineBreak'||e.inputType==='insertParagraph')text='\n';
  if(e.inputType==='insertFromPaste'&&text===null)text=e.dataTransfer?.getData('text/plain');
  if(e.cancelable&&typeof text==='string'&&e.inputType.startsWith('insert')&&!withinBudget(proposal(text)))refuse(e);
 });
 el.addEventListener('drop',e=>{
  // A drop replaces the current selection explicitly; do not let an unknown
  // browser hit-test choose an unvalidated replacement after admission.
  e.preventDefault();if(locked())return;
  const text=e.dataTransfer?.getData('text/plain');
  if(typeof text!=='string'||!withinBudget(proposal(text))){reject();return;}
  el.setRangeText(normalize(text),el.selectionStart,el.selectionEnd,'end');accept(el.value,e);
 });
 el.addEventListener('compositionstart',e=>{composing=true;compositionStart={value:el.value,start:el.selectionStart,end:el.selectionEnd};accept(el.value,e);});
 el.addEventListener('compositionend',e=>{
  composing=false;
  if(!withinBudget(el.value)&&compositionStart){el.value=compositionStart.value;el.setSelectionRange(compositionStart.start,compositionStart.end);reject();}
  else accept(el.value,e);
  compositionStart=null;
 });
 el.addEventListener('input',e=>{if(!composing&&!e.isComposing)accept(el.value,e);});
}
