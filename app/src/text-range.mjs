// Selection is verified against immutable raw text, never textarea.value.
export function fillRaw(pre,payload,endLabel){
 const node=document.createTextNode(payload),marker=document.createElement('span');
 marker.className='result-tail';marker.textContent=endLabel;marker.setAttribute('aria-hidden','true');pre.replaceChildren(node,marker);return node;
}
export function exactRange(pre,payload,endLabel){
 const node=fillRaw(pre,payload,endLabel);pre.focus({preventScroll:true});
 const range=document.createRange();range.setStart(node,0);range.setEnd(node,payload.length);
 const selection=window.getSelection();if(!selection)return false;selection.removeAllRanges();selection.addRange(range);
 const exact=selection.toString()===payload;
 if(!exact)selection.removeAllRanges();return exact;
}
export function legacyCopy(payload,endLabel){
 const pre=document.createElement('pre');pre.className='legacy-raw';pre.tabIndex=-1;
 document.body.append(pre);const active=document.activeElement;
 try{if(!exactRange(pre,payload,endLabel))return false;return document.execCommand('copy')===true;}
 finally{pre.remove();if(active instanceof HTMLElement)active.focus({preventScroll:true});}
}
