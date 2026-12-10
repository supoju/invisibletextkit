import {generate,nextSeed,validateDraft} from './engine.mjs';
import {createTextCopyController} from './copy-controller.mjs';
export function createZalgoSession(ports){
 let input='',output='',intensity=1,directions=['above','through','below'],seed=1,revision=0,error=null,eligible=0,copying;
 const state=()=>({input,output,intensity,directions:[...directions],seed,revision,error,eligible,copy:copying.state()});
 const render=()=>ports.render(state());
 copying=createTextCopyController({...ports,render});
 const available=()=>copying.state().alive&&!copying.state().locked;
 function update(){
  const result=generate(input,{intensity,directions,seed});error=result.ok?null:result.error;output=result.ok?result.text:'';eligible=result.ok?result.eligible:0;revision++;
  copying.dispatch({type:'reset'});return true;
 }
 function edit(text){if(!available()||typeof text!=='string'||validateDraft(text,true)==='DRAFT_LIMIT')return false;input=text;return update();}
 function options(delta){
  if(!available()||!delta||Object.keys(delta).some(k=>!['intensity','directions'].includes(k)))return false;
  const test=generate('',{intensity:delta.intensity??intensity,directions:delta.directions??directions,seed});if(!test.ok)return false;
  intensity=delta.intensity??intensity;directions=[...(delta.directions??directions)];return update();
 }
 function copy(trusted,modern){if(!available()||!trusted||error||!input||!output)return false;copying.dispatch({type:'generate_copy',payload:output,trusted,modern});return true;}
 function select(trusted){
  if(!available()||!trusted||error||!input||!output)return false;
  if(copying.state().snapshot?.text!==output)copying.dispatch({type:'clean',payload:output});
  copying.dispatch({type:'select',trusted});return true;
 }
 return {state,render,edit,options,copy,select,shuffle:()=>{if(!available()||error||!input)return false;seed=nextSeed(seed);return update();},resetEffects:()=>{if(!available())return false;intensity=1;directions=['above','through','below'];seed=1;return update();},clear:()=>{if(!available())return false;input='';return update();},callback:e=>copying.dispatch(e),destroy:()=>copying.destroy()};
}
