// Shared lifecycle of arbitrary-text snapshots. Browser primitives are boundary ports.
export function createTextCopyController(ports){
 let s={status:'initial',locked:false,alive:true,operation_id:0,generation_revision:0,snapshot:null,identity:null,phase:null};
 let timer=null;
 const cancel=()=>{if(timer!==null)ports.cancel(timer);timer=null;};
 const valid=id=>!!id&&!!s.identity&&id.operation_id===s.operation_id&&id.generation_revision===s.generation_revision&&id.result_id===s.snapshot?.result_id&&id.operation_id===s.identity.operation_id&&id.generation_revision===s.identity.generation_revision&&id.result_id===s.identity.result_id;
 const current=()=>s.snapshot&&!['initial','dirty','invalid','destroyed'].includes(s.status);
 function render(){if(s.alive)ports.render({...s});}
 function end(ok){cancel();s.locked=false;s.phase=null;s.status=ok?'success':'failure';render();}
 function legacy(){s.phase='legacy';ports.legacyWrite(s.snapshot.text,{...s.identity});}
 function start(e){
  if(!e.trusted||!current()||!s.snapshot.text)return;
  cancel();s.operation_id++;s.identity=Object.freeze({operation_id:s.operation_id,generation_revision:s.generation_revision,result_id:s.snapshot.result_id});s.status='pending';s.locked=true;s.phase=e.modern===false?'legacy':'modern';render();
  const id={...s.identity};timer=ports.schedule(()=>dispatch({type:'hang',identity:id}),10000);
  if(e.modern===false)legacy();else ports.modernWrite(s.snapshot.text,id);
 }
 function dispatch(e){
  if(!s.alive)return false;
  if(e.type==='unload'){cancel();s.alive=false;s.locked=false;s.phase=null;s.status='destroyed';return true;}
  if(['modern_resolve','modern_reject','modern_throw','legacy_result','legacy_throw','hang','success_timer'].includes(e.type)){
   if(!valid(e.identity))return false;
   if(e.type==='success_timer'){return true;}
   if(!s.locked)return false;
   if(e.type==='hang'){s.status='hang';render();return true;}
   if(e.type.startsWith('modern_')&&s.phase==='modern'){
    if(e.type==='modern_resolve')end(true);else legacy();return true;
   }
   if(s.phase==='legacy'&&['legacy_result','legacy_throw'].includes(e.type)){end(e.type==='legacy_result'&&e.value===true);return true;}
   return false;
  }
  if(s.locked)return false;
  if(e.type==='edit'){cancel();s.identity=null;s.status='dirty';render();return true;}
  if(e.type==='invalid'){cancel();s.identity=null;s.status='invalid';render();return true;}
  if(e.type==='reset'||e.type==='undo_clear'){cancel();s.identity=null;s.snapshot=null;s.status='initial';render();return true;}
  if(e.type==='clean'||e.type==='generate_copy'){
   if(e.type==='generate_copy'&&!e.trusted)return false;
   if(typeof e.payload!=='string')return false;
   cancel();s.identity=null;s.generation_revision++;
   s.snapshot=Object.freeze({text:e.payload,result_id:'snapshot-'+s.generation_revision,generation_revision:s.generation_revision});
   s.status=e.payload?'ready':'ready_empty';if(e.type==='generate_copy'&&e.payload)start(e);else render();return true;
  }
  if(e.type==='copy'){start(e);return true;}
  if(e.type==='select'&&e.trusted&&current()&&s.snapshot.text){
   let exact=false;try{exact=ports.select(s.snapshot.text)===true;}catch{}
   s.status=exact?'selected':'selection_unavailable';render();return true;
  }
  return false;
 }
 return {dispatch,state:()=>structuredClone(s),destroy:()=>dispatch({type:'unload'})};
}
