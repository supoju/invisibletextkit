// Pure product engine. No DOM, network, storage or clipboard APIs.
const MAX=Number.MAX_SAFE_INTEGER;
function keys(value,fields){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==fields.length||fields.some(k=>!Object.hasOwn(value,k))) throw new TypeError('Invalid object shape');
}
const integer=(n)=>Number.isSafeInteger(n)&&n>=0;
export function quantity(raw){ if(typeof raw!=='string') throw new TypeError('Quantity must be a string'); const n=Number(raw.trim()); return /^[0-9]+$/.test(raw.trim())&&Number.isInteger(n)&&n>=1&&n<=10000?n:null; }
export function generate(request){
 keys(request,['character_id','quantity_raw','generation_revision']);
 if(request.character_id!=='hangul_filler'||!integer(request.generation_revision)) throw new TypeError('Invalid generation request');
 const n=quantity(request.quantity_raw);
 if(n===null) return {ok:false,snapshot:null,error:'invalid_quantity'};
 const snapshot=Object.freeze({result_id:`g:${request.generation_revision}`,generation_revision:request.generation_revision,character_id:'hangul_filler',quantity:n,code_point_hex:'3164',output:String.fromCodePoint(0x3164).repeat(n),code_point_count:n,utf16_count:n});
 return {ok:true,snapshot,error:null};
}
export function inspect(request){
 keys(request,['text']); const {text}=request; if(typeof text!=='string') throw new TypeError('Text must be a string');
 if(text.length>10000) return {code_point_count:null,utf16_count:null,displayed_code_points:[],truncated:false,error:'input_too_long'};
 const points=Array.from(text);
 return {code_point_count:points.length,utf16_count:text.length,displayed_code_points:points.slice(0,50).map((c,index)=>({index,code_point:`U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')}`,name:c==='\u3164'?'HANGUL FILLER':null,copy_block_id:c==='\u3164'?'inspector.row.known':'inspector.row.other'})),truncated:points.length>50,error:null};
}
// User-facing paste summary uses a closed vocabulary, never guesses visibility/safety.
export function summarizePaste(request){
 keys(request,['text']);const {text}=request;if(typeof text!=='string')throw new TypeError('Text must be a string');
 if(text.length>10000)return {kind:'too_long',known_count:null,other_count:null,sample:[],truncated:false,error:'input_too_long'};
 const points=Array.from(text),known_count=points.filter(c=>c==='\u3164').length,other_count=points.length-known_count;
 return {kind:points.length===0?'empty':known_count===0?'other':other_count===0?'known':'mixed',known_count,other_count,sample:points.slice(0,24).map(c=>c==='\u3164'?'known':'other'),truncated:points.length>24,error:null};
}
export function initialState(){ return {page_alive:true,quantity_raw:'1',quantity_state:'valid',generation_revision:0,snapshot:generate({character_id:'hangul_filler',quantity_raw:'1',generation_revision:0}).snapshot,copy_operation_id:0,copy_lock:false,copy_state:'idle',operation:null,success_timer:null,hang_timer:null,hang_warning:false,selection:'none'}; }
export function event(type,patch={}){return {type,quantity_raw:null,quick_quantity:null,identity:null,timer_id:null,user_gesture:true,modern_available:true,...patch};}
export function sameIdentity(a,b){return !!a&&!!b&&a.operation_id===b.operation_id&&a.generation_revision===b.generation_revision&&a.result_id===b.result_id;}
function validIdentity(i){ keys(i,['operation_id','generation_revision','result_id']); if(!integer(i.operation_id)||i.operation_id<1||!integer(i.generation_revision)||typeof i.result_id!=='string'||!/^g:[0-9]+$/.test(i.result_id)) throw new TypeError('Invalid identity'); }
function validateState(s){
 keys(s,['page_alive','quantity_raw','quantity_state','generation_revision','snapshot','copy_operation_id','copy_lock','copy_state','operation','success_timer','hang_timer','hang_warning','selection']);
 if(typeof s.page_alive!=='boolean'||typeof s.copy_lock!=='boolean'||typeof s.hang_warning!=='boolean'||typeof s.quantity_raw!=='string'||!integer(s.generation_revision)||!integer(s.copy_operation_id)||!['valid','dirty','invalid'].includes(s.quantity_state)||!['idle','pending','success','failure'].includes(s.copy_state)||!['none','selected','unavailable'].includes(s.selection)) throw new TypeError('Invalid state');
 keys(s.snapshot,['result_id','generation_revision','character_id','quantity','code_point_hex','output','code_point_count','utf16_count']);
 const snap=s.snapshot, rebuilt=generate({character_id:snap.character_id,quantity_raw:String(snap.quantity),generation_revision:snap.generation_revision}).snapshot;
 if(!rebuilt||Object.keys(rebuilt).some(k=>rebuilt[k]!==snap[k])) throw new TypeError('Invalid snapshot');
 if(s.operation!==null){ keys(s.operation,['identity','payload','phase']);validIdentity(s.operation.identity);if(typeof s.operation.payload!=='string'||s.operation.payload.length>10000||!/^\u3164+(?![\s\S])/.test(s.operation.payload)||!['modern','legacy'].includes(s.operation.phase))throw new TypeError('Invalid operation'); }
 for(const t of [s.success_timer,s.hang_timer]) if(t!==null){keys(t,['timer_id','kind','identity','delay_ms']);validIdentity(t.identity);if(!['success','hang'].includes(t.kind)||t.timer_id!==`${t.kind}:${t.identity.operation_id}:${t.identity.generation_revision}`||t.delay_ms!==(t.kind==='success'?2000:10000)) throw new TypeError('Invalid timer');}
}
const types=['edit','generate_copy','quick','copy','modern_resolve','modern_reject','modern_throw','legacy_true','legacy_false','legacy_throw','hang_timer','success_timer','select','selection_fail','inspect','clear','unload'];
function validateEvent(e){keys(e,['type','quantity_raw','quick_quantity','identity','timer_id','user_gesture','modern_available']);if(!types.includes(e.type)||(e.quantity_raw!==null&&typeof e.quantity_raw!=='string')||(e.quick_quantity!==null&&![1,3,5].includes(e.quick_quantity))||(e.timer_id!==null&&typeof e.timer_id!=='string')||typeof e.user_gesture!=='boolean'||typeof e.modern_available!=='boolean')throw new TypeError('Invalid event');if(e.identity!==null)validIdentity(e.identity);}
function effect(kind,fields={}){return {kind,identity:null,payload:null,timer:null,copy_block_id:null,...fields};}
export function reduceCopy(input,e){
 validateState(input); validateEvent(e);
 const s=structuredClone(input), effects=[];
 const done=(error=null)=>({state:s,effects,error});
 const status=(id)=>effects.push(effect('render_status',{copy_block_id:id}));
 const cancel=(key)=>{if(s[key]){effects.push(effect('cancel_timer',{identity:s[key].identity,timer:s[key]}));s[key]=null;}};
 const timer=(kind,identity)=>({timer_id:`${kind}:${identity.operation_id}:${identity.generation_revision}`,kind,identity:structuredClone(identity),delay_ms:kind==='success'?2000:10000});
 const schedule=(key,t)=>{s[key]=t;effects.push(effect('schedule_timer',{identity:t.identity,timer:t}));};
 const current=(i)=>s.page_alive&&sameIdentity(i,s.operation?.identity)&&i.operation_id===s.copy_operation_id&&i.generation_revision===s.generation_revision&&i.result_id===s.snapshot.result_id;
 const timerCurrent=(t)=>s.page_alive&&t&&e.timer_id===t.timer_id&&sameIdentity(e.identity,t.identity)&&e.identity.operation_id===s.copy_operation_id&&e.identity.generation_revision===s.generation_revision&&e.identity.result_id===s.snapshot.result_id;
 const invalidate=()=>{cancel('success_timer');s.copy_state='idle';s.selection='none';s.hang_warning=false;};
 if(e.type==='unload'){s.page_alive=false;return done();}
 if(!s.page_alive)return done('stale_identity');
 if(e.type==='inspect'||e.type==='clear'){status(e.type==='inspect'?'inspector.state.result':'inspector.state.cleared');return done();}
 if(['edit','generate_copy','quick','copy','select','selection_fail'].includes(e.type)){
  if(s.copy_lock)return done('locked'); // pending handler guard, before every generation mutation
  if(['generate_copy','copy','quick','select','selection_fail'].includes(e.type)&&!e.user_gesture)return done();
  if(e.type==='edit'){
   if(s.generation_revision===MAX)return done('id_exhausted');
   if(e.quantity_raw===null)throw new TypeError('Edit requires quantity');
   invalidate();s.generation_revision++;s.quantity_raw=e.quantity_raw;s.quantity_state=quantity(s.quantity_raw)===null?'invalid':'dirty';status(`tool.state.${s.quantity_state}`);return done();
  }
  if(e.type==='generate_copy'||e.type==='quick'){
   if(s.copy_operation_id===MAX)return done('id_exhausted');
   if(s.generation_revision===MAX)return done('id_exhausted');
   const raw=e.type==='quick'?String(e.quick_quantity):s.quantity_raw;
   const r=generate({character_id:'hangul_filler',quantity_raw:raw,generation_revision:s.generation_revision+1});
   if(!r.ok)return done('invalid_quantity');
   invalidate();s.quantity_raw=raw;s.generation_revision++;s.snapshot=r.snapshot;s.quantity_state='valid';

  }
  if(['select','selection_fail'].includes(e.type)){
   if(s.quantity_state!=='valid'||s.snapshot.generation_revision!==s.generation_revision)return done('invalid_quantity');
   s.selection=e.type==='select'?'selected':'unavailable';
   if(e.type==='select')effects.push(effect('focus_select'));
   status(e.type==='select'?'tool.state.selected':'tool.state.selection_unavailable');return done();
  }
  if(e.type==='copy'||e.type==='quick'||e.type==='generate_copy'){
   if(s.quantity_state!=='valid'||s.snapshot.generation_revision!==s.generation_revision)return done('invalid_quantity');
   if(s.copy_operation_id===MAX)return done('id_exhausted');
   invalidate();s.copy_operation_id++;s.copy_lock=true;s.copy_state='pending';
   const identity={operation_id:s.copy_operation_id,generation_revision:s.generation_revision,result_id:s.snapshot.result_id};
   s.operation={identity,payload:s.snapshot.output,phase:e.modern_available?'modern':'legacy'};
   schedule('hang_timer',timer('hang',identity));status('tool.state.pending');
   effects.push(effect(e.modern_available?'modern_write':'legacy_write',{identity,payload:s.operation.payload}));return done();
  }
 }
 if(e.type==='success_timer'){
  if(!timerCurrent(s.success_timer)||s.copy_state!=='success')return done('stale_identity');
  cancel('success_timer');return done(); // preserve confirmed success; no repeated announcement
 }
 if(e.type==='hang_timer'){
  if(!timerCurrent(s.hang_timer)||!s.copy_lock||s.copy_state!=='pending')return done('stale_identity');
  s.hang_warning=true;status('tool.state.hang');return done(); // no unlock, fallback or retry
 }
 if(!current(e.identity)||!s.copy_lock||s.copy_state!=='pending')return done('stale_identity');
 if(e.type==='modern_reject'||e.type==='modern_throw'){
  if(s.operation.phase!=='modern')return done('stale_identity');
  s.operation.phase='legacy';effects.push(effect('legacy_write',{identity:s.operation.identity,payload:s.operation.payload}));return done();
 }
 const modern=e.type==='modern_resolve';
 if((modern&&s.operation.phase==='modern')||(['legacy_true','legacy_false','legacy_throw'].includes(e.type)&&s.operation.phase==='legacy')){
  const success=modern||e.type==='legacy_true'; const identity=s.operation.identity;
  cancel('hang_timer');s.hang_warning=false;s.copy_state=success?'success':'failure';s.copy_lock=false;s.operation=null;
  if(success)schedule('success_timer',timer('success',identity));
  status(success?'tool.state.success':'tool.state.failure');return done();
 }
 return done('stale_identity');
}
export function checkPublicPrerequisites(mode,prerequisites,hasPrivateTbc){
 if(mode==='private')return 'ALLOW_PRIVATE_SYNTHETIC';
 if(mode!=='public'||!Array.isArray(prerequisites)||prerequisites.length!==9||!prerequisites.every(x=>x===true)||hasPrivateTbc!==false)return 'REJECT_PUBLIC';
 return 'HYPOTHETICAL_PREREQUISITES_SATISFIED_NOT_AUTHORIZATION';
}
