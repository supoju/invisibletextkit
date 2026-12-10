import {createFancySession} from './session.mjs';
import {styles,transform} from './engine.mjs';
import {exactRange,legacyCopy} from './range.mjs';
import {copy} from './copy.mjs';
const $=s=>document.querySelector(s),input=$('#fancy-input'),search=$('#style-search'),cards=new Map(),previews=new Map();
let session,lastRevision=-1,lastSnapshot=null,ownedSelection=false,composing=false,lastFocus=null;
const list=$('#style-list');
for(const style of styles){
 const card=document.createElement('section');card.className='style-card';card.dataset.style=style.id;
 const head=document.createElement('div');head.className='card-head';
 const name=document.createElement('h2');name.textContent=style.name;
 const category=document.createElement('span');category.className='category-note';category.textContent=style.category;
 const title=document.createElement('div');title.append(name,category);
 const button=document.createElement('button');button.type='button';button.dataset.copy=style.id;button.textContent=copy.copy;button.setAttribute('aria-label','Copy '+style.name+' style');
 head.append(title,button);
 const pre=document.createElement('pre');pre.tabIndex=0;pre.className='styled-output';pre.id='preview-'+style.id;pre.setAttribute('aria-label',style.name+' preview');
 const actions=document.createElement('div');actions.className='card-actions';
 const select=document.createElement('button');select.type='button';select.dataset.select=style.id;select.textContent=copy.select;select.setAttribute('aria-label','Select '+style.name+' text');
 const status=document.createElement('p');status.className='card-status';status.id='status-'+style.id;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 button.setAttribute('aria-describedby',status.id);select.setAttribute('aria-describedby',status.id);
 actions.append(select,status);card.append(head,pre,actions);list.append(card);cards.set(style.id,{card,pre,button,select,status});
 button.addEventListener('click',e=>{lastFocus=button;session.copy(style.id,e.isTrusted,typeof navigator.clipboard?.writeText==='function');});
 select.addEventListener('click',e=>session.select(style.id,e.isTrusted));
}
function retireSelection(){
 if(!ownedSelection)return;
 const selection=window.getSelection();
 if(selection&&[...cards.values()].some(c=>c.pre.contains(selection.anchorNode)||c.pre.contains(selection.focusNode)))selection.removeAllRanges();
 for(const c of cards.values())if(c.pre.querySelector('.result-tail'))c.pre.textContent=previews.get(c.card.dataset.style)||'';
 ownedSelection=false;
}
function render(s){
 if(s.revision!==lastRevision||s.copy.snapshot?.result_id!==lastSnapshot){retireSelection();lastRevision=s.revision;lastSnapshot=s.copy.snapshot?.result_id;}
 if(['failure','selected','selection_unavailable'].includes(s.copy.status))ownedSelection=true;
 const locked=s.copy.locked;
 if(input.value!==s.input&&!composing)input.value=s.input;
 input.disabled=locked;search.disabled=locked;$('#category-select').disabled=locked;$('#category-select').value=s.category;
 for(const el of document.querySelectorAll('.source-tools button,.categories button,#clear-search,#clear-filters,#more-styles'))el.disabled=locked;
 $('#edit-text').disabled=false;
 input.setAttribute('aria-invalid',String(!!s.error));
 for(const el of document.querySelectorAll('[data-category]'))el.setAttribute('aria-pressed',String(el.dataset.category===s.category));
 const visible=new Set(s.visible.map(x=>x.id));
 const showingExample=!s.input&&!s.error;
 for(const style of styles){
  const c=cards.get(style.id);c.card.hidden=!visible.has(style.id);
  const payload=showingExample?transform('Hello 123',style.id).text:s.results.find(x=>x.id===style.id)?.text||'';
  if(previews.get(style.id)!==payload){c.pre.textContent=payload;previews.set(style.id,payload);c.pre.scrollTop=0;}
  const disabled=locked||!s.input||!!s.error||composing;
  c.button.disabled=disabled;c.select.disabled=disabled;
  const active=s.activeId===style.id;
  c.card.dataset.copyState=active?s.copy.status:'ready';
  c.status.textContent=active?({pending:copy.pending,hang:copy.hang,success:copy.success,failure:copy.failure,selected:copy.selected,selection_unavailable:copy.selection_unavailable})[s.copy.status]||'':'';
  c.button.textContent=active&&s.copy.status==='pending'?'Copying…':copy.copy;
 }
 $('#result-count').textContent=`${s.visible.length} of ${s.matched} styles${showingExample?' · Example previews':''}`;
 $('#no-match').hidden=s.matched!==0;$('#clear-filters').hidden=!s.query&&s.category==='All';
 $('#more-styles').hidden=s.visible.length>=s.matched;$('#more-styles').textContent=`${copy.show_more} (${s.matched-s.visible.length})`;
 $('#fancy-status').textContent=s.error?({INPUT_LIMIT:copy.invalid,OUTPUT_LIMIT:copy.invalid,INVALID_UNICODE:copy.unicode_error,SEGMENTATION_UNAVAILABLE:copy.unavailable})[s.error]||copy.unavailable:showingExample?copy.empty:copy.ready;
 if(!locked&&lastFocus&&document.activeElement===document.body){lastFocus.focus({preventScroll:true});lastFocus=null;}
}
session=createFancySession({render,
 modernWrite:(payload,identity)=>{let p;try{p=navigator.clipboard.writeText(payload);}catch{session.callback({type:'modern_throw',identity});return;}Promise.resolve(p).then(()=>session.callback({type:'modern_resolve',identity}),()=>session.callback({type:'modern_reject',identity}));},
 legacyWrite:(payload,identity)=>{try{const value=legacyCopy(payload,'End of result');session.callback({type:'legacy_result',identity,value});}catch{session.callback({type:'legacy_throw',identity});}},
 select:payload=>{const c=cards.get(session.state().activeId);ownedSelection=true;return exactRange(c.pre,payload,'End of result');},schedule:(f,ms)=>setTimeout(f,ms),cancel:id=>clearTimeout(id)});
function edit(){if(!session.edit(input.value))render(session.state());}
input.addEventListener('compositionstart',()=>{composing=true;for(const c of cards.values()){c.button.disabled=true;c.select.disabled=true;}});
input.addEventListener('compositionend',()=>{composing=false;edit();});
input.addEventListener('input',e=>{if(!e.isComposing&&!composing)edit();});
search.addEventListener('input',()=>session.filter(search.value,session.state().category));
$('#category-select').addEventListener('change',e=>session.filter(search.value,e.target.value));
for(const el of document.querySelectorAll('[data-category]'))el.addEventListener('click',()=>session.filter(search.value,el.dataset.category));
$('#clear-search').addEventListener('click',()=>{search.value='';session.filter('',session.state().category);search.focus();});
$('#clear-filters').addEventListener('click',()=>{search.value='';session.filter('','All');search.focus();});
$('#clear-text').addEventListener('click',()=>{session.reset();input.focus();});
$('#use-example').addEventListener('click',()=>{session.edit('Hello 123');input.focus();});
$('#more-styles').addEventListener('click',()=>session.more());
$('#edit-text').addEventListener('click',()=>{input.scrollIntoView({block:'center',behavior:'instant'});input.focus({preventScroll:true});});
window.addEventListener('pagehide',()=>{document.documentElement.dataset.fancyReady='false';retireSelection();session.destroy();},{once:true});
window.addEventListener('pageshow',e=>{
 if(e.persisted){location.reload();return;}
 // History may restore form values after pageshow without an input event.
 // Reconcile in the next task, using only the fresh in-memory session.
 setTimeout(()=>{search.value=session.state().query;render(session.state());document.documentElement.dataset.fancyReady='true';},0);
});
session.render();
