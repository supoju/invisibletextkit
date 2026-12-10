import {styles,filterStyles,transformAll} from './engine.mjs';
import {createTextCopyController} from './copy-controller.mjs';
export function createFancySession(ports){
 let input='',revision=0,query='',category='All',expanded=false,results=[],error=null,activeId=null,copying;
 const state=()=>({input,revision,query,category,expanded,results:results.map(x=>({...x})),error,activeId,visible:filterStyles(query,category).slice(0,query.trim()||category!=='All'||expanded?12:6),matched:filterStyles(query,category).length,copy:copying.state()});
 const render=()=>ports.render(state());
 copying=createTextCopyController({...ports,render});
 const available=()=>copying.state().alive&&!copying.state().locked;
 function edit(value){
  if(!available()||typeof value!=='string')return false;
  input=value;revision++;activeId=null;
  const result=transformAll(input);error=result.ok?null:result.error;results=result.ok&&input?result.results:[];
  copying.dispatch({type:'edit'});return true;
 }
 function filter(q,c){if(!available()||typeof q!=='string'||!['All','Strong','Slanted','Script','Classic','Simple'].includes(c))return false;query=q;category=c;expanded=false;activeId=null;revision++;copying.dispatch({type:'edit'});return true;}
 function reset(){if(!available())return false;input='';revision++;results=[];error=null;activeId=null;copying.dispatch({type:'reset'});return true;}
 function copy(id,trusted,modern){
  if(!available()||!trusted||error||!input||!state().visible.some(s=>s.id===id))return false;
  const result=results.find(x=>x.id===id);if(!result?.text)return false;activeId=id;
  copying.dispatch({type:'generate_copy',payload:result.text,trusted,modern});return true;
 }
 function select(id,trusted){
  if(!available()||!trusted||error||!input)return false;
  const result=results.find(x=>x.id===id);if(!result?.text)return false;
  if(activeId!==id||copying.state().snapshot?.text!==result.text){activeId=id;copying.dispatch({type:'clean',payload:result.text});}
  copying.dispatch({type:'select',trusted});return true;
 }
 return {state,render,edit,filter,reset,copy,select,more:()=>{if(!available())return false;expanded=true;render();return true;},callback:e=>copying.dispatch(e),destroy:()=>copying.destroy()};
}
