import {initialState,reduceCopy,event,sameIdentity} from './core.mjs';
// Dependency-injected only at module boundary; product binds actual browser primitives.
export function createCopyController(ports){
 let state=initialState(); let block='tool.state.initial'; const timers=new Map();
 const canWrite=(identity)=>state.page_alive&&state.copy_lock&&sameIdentity(identity,state.operation?.identity)&&identity.operation_id===state.copy_operation_id&&identity.generation_revision===state.generation_revision&&identity.result_id===state.snapshot.result_id;
 function dispatch(e){
  const r=reduceCopy(state,e);
  // Rejected continuations cannot even re-render the current operation.
  if(r.error!==null)return r;
  state=r.state;
  for(const f of r.effects)if(f.kind==='render_status'&&!f.copy_block_id.startsWith('inspector.'))block=f.copy_block_id;
  if(state.page_alive)ports.render(state,block);
  performCopyEffects(r.effects);return r;
 }
 function performCopyEffects(effects){
  for(const f of effects){
   if(f.kind==='cancel_timer'){const handle=timers.get(f.timer.timer_id);if(handle!==undefined)ports.cancel(handle);timers.delete(f.timer.timer_id);}
   if(f.kind==='schedule_timer'){
    const t=f.timer; const handle=ports.schedule(()=>{dispatch(event(`${t.kind}_timer`,{identity:t.identity,timer_id:t.timer_id}));},t.delay_ms);timers.set(t.timer_id,handle);
   }
   if(f.kind==='modern_write'){
    if(!canWrite(f.identity)||state.operation.phase!=='modern')continue;
    let promise;
    try{promise=ports.modernWrite(f.payload);}catch{dispatch(event('modern_throw',{identity:f.identity}));continue;}
    Promise.resolve(promise).then(()=>dispatch(event('modern_resolve',{identity:f.identity})),()=>dispatch(event('modern_reject',{identity:f.identity})));
   }
   if(f.kind==='legacy_write'){
    if(!canWrite(f.identity)||state.operation.phase!=='legacy')continue;
    try{const ok=ports.legacyWrite(f.payload)===true;dispatch(event(ok?'legacy_true':'legacy_false',{identity:f.identity}));}
    catch{dispatch(event('legacy_throw',{identity:f.identity}));}
   }
   if(f.kind==='focus_select'){
    try{if(ports.select(state.snapshot.output)!==true)dispatch(event('selection_fail'));}
    catch{dispatch(event('selection_fail'));}
   }
  }
 }
 return {dispatch,performCopyEffects,getState:()=>structuredClone(state),getBlock:()=>block,destroy(){dispatch(event('unload'));for(const handle of timers.values())ports.cancel(handle);timers.clear();}};
}
