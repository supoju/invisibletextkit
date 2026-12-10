import {repeat,clean,describeDiff,defaultOptions,optionKeys} from './text-engine.mjs';
import {createTextCopyController} from './text-controller.mjs';
export function createTextSession(tool,ports){
 if(!['repeater','cleaner'].includes(tool))throw new TypeError('Unknown tool');
 let input='',count='3',separatorKind='none',custom='',options=defaultOptions(),input_revision=0,result=null,previous=null,message='initial.'+tool;
 let copying,undoAvailable=false;
 const state=()=>({tool,input,count,separatorKind,custom,options:{...options},input_revision,undoAvailable,result:result?structuredClone(result):null,previous:previous?structuredClone(previous):null,message,copy:copying.state()});
 const render=()=>ports.render(state());
 copying=createTextCopyController({...ports,render:s=>{
  const keys={pending:'pending',hang:'hang',failure:'failure',selected:'selected',selection_unavailable:'selection_unavailable',dirty:'dirty'};
  if(keys[s.status])message=keys[s.status];
  if(s.status==='success')message=tool==='cleaner'?'success.cleaner':Number(count)===1?'success.repeater.one':'success.repeater.many';
  render();
 }});
 const markDirty=()=>copying.dispatch({type:'edit'});
 function dispatch(e){
  const copyState=copying.state();
  if(!copyState.alive)return false;
  if(e.type==='unload')return copying.destroy();
  if(copyState.locked){render();return false;}
  if(e.type==='reject_input'){copying.dispatch({type:'invalid'});message='invalid.input_limit';render();return false;}
  if(e.type==='edit_input'){if(typeof e.value!=='string')return false;if(e.value===input&&copyState.status==='dirty')return true;input=e.value;input_revision++;previous=null;undoAvailable=false;markDirty();return true;}
  if(e.type==='edit_count'){count=String(e.value);markDirty();return true;}
  if(e.type==='edit_separator'){if(!['none','space','newline','custom'].includes(e.value))return false;separatorKind=e.value;markDirty();return true;}
  if(e.type==='edit_custom'){custom=String(e.value);markDirty();return true;}
  if(e.type==='edit_option'){if(!optionKeys.includes(e.key)||typeof e.value!=='boolean')return false;options={...options,[e.key]:e.value};markDirty();return true;}
  if(['compute','copy','select','undo','reset'].includes(e.type)&&!e.trusted)return false;
  if(e.type==='compute'){
   const request=tool==='cleaner'?{tool,input,options:{...options}}:{tool,input,count,separator:{none:'',space:' ',newline:'\n',custom}[separatorKind]};
   const value=tool==='cleaner'?clean(request):repeat(request);
   if(!value.ok){copying.dispatch({type:'invalid'});message=({EMPTY_INPUT:'invalid.input_empty',INVALID_COUNT:'invalid.count',INVALID_UNICODE:'invalid.invalid_unicode',INPUT_LIMIT:'invalid.input_limit',SEPARATOR_LIMIT:'invalid.separator',OUTPUT_LIMIT:'invalid.output_limit',INVALID_REQUEST:'invalid.options'})[value.error];render();return false;}
   previous=tool==='cleaner'&&result?.input_revision===input_revision?result:null;
   result=Object.freeze({...value,input,options:Object.freeze({...options}),input_revision,diff:tool==='cleaner'?describeDiff(input,value.text):null});
   undoAvailable=tool==='cleaner';
   message=input===''?'empty.cleaner':value.text===''?'ready.empty':!value.changed?'ready.no_change':'ready.cleaner';
   copying.dispatch({type:tool==='cleaner'?'clean':'generate_copy',payload:result.text,trusted:e.trusted,modern:e.modern});return true;
  }
  if(e.type==='undo'){
   if(tool!=='cleaner'||!result||!undoAvailable||['dirty','invalid'].includes(copying.state().status))return false;
   undoAvailable=false;
   if(previous&&previous.input_revision===input_revision){result=previous;previous=null;options={...result.options};copying.dispatch({type:'clean',payload:result.text});message='undo';}
   else{result=null;previous=null;copying.dispatch({type:'undo_clear'});message='undo.initial';}
   render();return true;
  }
  if(e.type==='reset'){input='';count='3';separatorKind='none';custom='';options=defaultOptions();input_revision++;result=null;previous=null;undoAvailable=false;copying.dispatch({type:'reset'});message='reset';render();return true;}
  if(['copy','select'].includes(e.type))return copying.dispatch(e);
  return false;
 }
 return {dispatch,state,copyController:copying,render,destroy:()=>copying.destroy()};
}
