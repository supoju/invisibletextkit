"""Power-v1 overlay. Original source/locks/tests remain immutable baselines."""
from pathlib import Path
import sys,runpy,json,hashlib,html,os,shutil,subprocess
from urllib.parse import urlsplit
P=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def add_measurement(D):
 # Layer measurement onto generated copies, after the frozen product build.
 settings=json.loads((P/'site-settings.json').read_text(encoding='utf-8'))
 tags=settings['analyticsTags'];plausible=tags.get('plausible') or {}
 if plausible.get('src') and plausible.get('domain'):
  src=urlsplit(plausible['src'])
  if src.scheme!='https' or not src.hostname or src.username is not None or src.password is not None:
   raise ValueError('INVALID_PLAUSIBLE_SRC')
 attrs=html.escape(json.dumps(tags,separators=(',',':')),quote=True)
 entry='<script type="module" src="/site-analytics.mjs" data-analytics-tags="'+attrs+'"></script>'
 def patch(name,replacements):
  f=D/name;text=f.read_text(encoding='utf-8')
  for old,new in replacements:
   if text.count(old)!=1:raise ValueError('MEASUREMENT_ANCHOR '+name+': '+old)
   text=text.replace(old,new,1)
  f.write_text(text,encoding='utf-8')
 for route in json.loads((P/'routes-zalgo.json').read_text(encoding='utf-8')):
  f=D/route['file'];text=f.read_text(encoding='utf-8')
  assert text.count('</head>')==1 and text.count('<main ')==1
  # Mask tool surfaces, including rendered output, in Clarity recordings.
  text=text.replace('<main ','<main data-clarity-mask="true" ',1).replace('</head>',entry+'</head>',1)
  if route['page']=='privacy':
   text=text.replace('</main>','<section class="wrap" lang="en"><h2>Production measurement</h2><p>Our site events use aggregate measurement: every event is an anonymous count, with no visit ID or browser storage for site events. Tool input and output are not included in event reports. The production site also loads Plausible, Google Analytics and Microsoft Clarity.</p></section></main>',1)
  f.write_text(text,encoding='utf-8')
 for name in ('site-analytics.mjs','site-events-client.mjs'):shutil.copyfile(P/name,D/name)
 client='site-events-client.mjs'
 def ui(name,depth,replacements):
  patch(name,[("const $=s=>document.querySelector(s)","import {beginJob, exportResult, viewResult} from '"+depth+client+"';\nconst $=s=>document.querySelector(s)")]+replacements)
 ui('ui.mjs','./',[
  ('modernWrite:text=>navigator.clipboard.writeText(text),','modernWrite:text=>navigator.clipboard.writeText(text).then(()=>exportResult()),'),
  ("return document.execCommand('copy')===true;","const copied=document.execCommand('copy')===true;if(copied)exportResult();return copied;"),
  ('return output.selectionStart===0&&output.selectionEnd===output.value.length;', 'const selected=output.selectionStart===0&&output.selectionEnd===output.value.length;if(selected)viewResult();return selected;'),
  (' function generatorAction(type,patch={},gesture=false){',' let lastGenerationQuantity;\n function generatorAction(type,patch={},gesture=false){'),
  ("  controller.dispatch(event(type,{...patch,user_gesture:gesture,modern_available:typeof navigator.clipboard?.writeText==='function'}));", "  const action=event(type,{...patch,user_gesture:gesture,modern_available:typeof navigator.clipboard?.writeText==='function'});\n  if(!gesture||!['generate_copy','quick'].includes(type))return controller.dispatch(action);\n  const requested=type==='quick'?patch.quick_quantity:quantity(input.value);\n  const finish=beginJob(requested===lastGenerationQuantity?'retry':'adjust');\n  lastGenerationQuantity=requested;\n  const result=controller.dispatch(action);finish(result.error);\n  return result;"),
  (" inspection.addEventListener('input',()=>inspectInput());", " inspection.addEventListener('input',e=>{\n  if(!e.isTrusted||!inspection.value){inspectInput();return;}\n  const finish=beginJob('another');finish(inspectInput());\n });"),
  ("  }\n }\n inspection.disabled=false;", "  }\n  return result.error;\n }\n inspection.disabled=false;")
 ])
 ui('text-ui.mjs','./',[
  ("()=>session.copyController.dispatch({type:'modern_resolve',identity})", "()=>{if(session.copyController.dispatch({type:'modern_resolve',identity}))exportResult();}"),
  ("session.copyController.dispatch({type:'legacy_result',identity,value});", "if(session.copyController.dispatch({type:'legacy_result',identity,value})&&value)exportResult();"),
  ("return exactRange($('#raw-result'),payload,messages['result.end']);", "const selected=exactRange($('#raw-result'),payload,messages['result.end']);if(selected)viewResult();return selected;"),
  ("function action(e,type,patch={}){if(e?.isTrusted)focusTrigger=document.activeElement;session.dispatch({type,...patch,trusted:e?.isTrusted===true,modern:typeof navigator.clipboard?.writeText==='function'});}", "let nextJob='another';\nfunction action(e,type,patch={}){\n if(e?.isTrusted)focusTrigger=document.activeElement;\n const event={type,...patch,trusted:e?.isTrusted===true,modern:typeof navigator.clipboard?.writeText==='function'};\n if(type==='compute'&&event.trusted&&!session.copyController.state().locked){\n  const finish=beginJob(nextJob);nextJob='retry';\n  const ok=session.dispatch(event);\n  const reason=ok?null:session.state().message.replace(/^invalid\\./,'');\n  finish(reason||(!ok?'tool_error':null));\n  return;\n }\n if(!session.dispatch(event))return;\n if(type==='edit_input'||type==='reset')nextJob='another';\n else if(type.startsWith('edit_')&&nextJob!=='another')nextJob='adjust';\n}")
 ])
 for tool in ('fancy','zalgo'):
  common=[
   ("()=>session.callback({type:'modern_resolve',identity})", "()=>{if(session.callback({type:'modern_resolve',identity}))exportResult();}"),
   ("session.callback({type:'legacy_result',identity,value:legacyCopy(payload,'End of result')});", "const value=legacyCopy(payload,'End of result');if(session.callback({type:'legacy_result',identity,value})&&value)exportResult();")
  ]
  if tool=='fancy':
   common += [
    ("return exactRange(c.pre,payload,'End of result');", "const selected=exactRange(c.pre,payload,'End of result');if(selected)viewResult();return selected;"),
    ("function edit(){if(!session.edit(input.value))render(session.state());}", "function measuredEdit(value,trusted){\n const before=session.state();\n if(!trusted||!value||before.copy.locked)return session.edit(value);\n const finish=beginJob(value===before.input?'retry':'another');\n const ok=session.edit(value);finish(ok?session.state().error:'tool_error');return ok;\n}\nfunction edit(e){if(!measuredEdit(input.value,e.isTrusted))render(session.state());}"),
    ("'compositionend',()=>{composing=false;edit();}", "'compositionend',e=>{composing=false;edit(e);}"),
    ("if(!e.isComposing&&!composing)edit();", "if(!e.isComposing&&!composing)edit(e);"),
    ("'click',()=>{session.edit('Hello 123');input.focus();}", "'click',e=>{measuredEdit('Hello 123',e.isTrusted);input.focus();}")
   ]
  else:
   common += [
    ("return exactRange(output,payload,'End of result');", "const selected=exactRange(output,payload,'End of result');if(selected)viewResult();return selected;"),
    ("function edit(){blocked=false;if(!session.edit(input.value))render(session.state());}", "function measuredEdit(value,trusted){\n const before=session.state();\n if(!trusted||!value||before.copy.locked||validateDraft(value,true)==='DRAFT_LIMIT')return session.edit(value);\n const finish=beginJob(value===before.input?'retry':'another');\n const ok=session.edit(value);finish(ok?session.state().error:'tool_error');return ok;\n}\nfunction edit(e){blocked=false;if(!measuredEdit(input.value,e.isTrusted))render(session.state());}\nfunction adjust(e,action,requiresValid=false){\n const before=session.state();\n if(!e.isTrusted||!before.input||before.copy.locked||(requiresValid&&before.error))return action();\n const finish=beginJob('adjust');\n const ok=action();finish(ok?session.state().error:'tool_error');return ok;\n}"),
    ("'compositionend',()=>{composing=false;edit();}", "'compositionend',e=>{composing=false;edit(e);}"),
    ("if(!composing&&!e.isComposing)edit();", "if(!composing&&!e.isComposing)edit(e);"),
    ("session.options({intensity:Number(e.target.value)});", "adjust(e,()=>session.options({intensity:Number(e.target.value)}));"),
    ("'change',()=>{blocked=false;session.options({directions:[...document.querySelectorAll('[data-direction]:checked')].map(b=>b.dataset.direction)});}", "'change',e=>{blocked=false;adjust(e,()=>session.options({directions:[...document.querySelectorAll('[data-direction]:checked')].map(b=>b.dataset.direction)}));}"),
    ("'click',()=>{blocked=false;session.shuffle();}", "'click',e=>{blocked=false;adjust(e,()=>session.shuffle(),true);}"),
    ("'click',()=>{blocked=false;session.resetEffects();}", "'click',e=>{blocked=false;adjust(e,()=>session.resetEffects());}"),
    ("'click',()=>{blocked=false;session.options({intensity:Number(b.dataset.level)});}", "'click',e=>{blocked=false;adjust(e,()=>session.options({intensity:Number(b.dataset.level)}));}"),
    ("frame.classList.toggle('enlarged');e.currentTarget", "frame.classList.toggle('enlarged');if(e.isTrusted&&enlarged&&session.state().output)viewResult();e.currentTarget"),
    ("'click',()=>{blocked=false;session.edit('Hello');input.focus();}", "'click',e=>{blocked=false;measuredEdit('Hello',e.isTrusted);input.focus();}")
   ]
  ui(tool+'/ui.mjs','../',common)

def build():
 if sys.argv[1:] not in [[],['preview']]:raise ValueError('REJECT_ARGS')
 lock=P/'power-lock.json'
 if lock.exists():
  frozen=json.loads(lock.read_text());actual={f.relative_to(P).as_posix() for root in ['power-src','power-contract','power-tests'] for f in (P/root).rglob('*') if f.is_file() and '__pycache__' not in f.parts}
  assert actual=={n for n in frozen if n.startswith(('power-src/','power-contract/','power-tests/'))},'POWER_CLOSURE_CHANGED'
  for n,d in frozen.items():assert sha(P/n)==d,'POWER_CHANGED '+n
 runpy.run_path(str(P/'build-zalgo.py'))['build']()
 D=P/'dist';S=P/'power-src';C=json.loads((P/'power-contract/copy-en.json').read_text());old=json.loads((P/'zalgo-contract/copy-en.json').read_text())
 target=D/'zalgo-text-generator/index.html';h=target.read_text();e=lambda s:html.escape(s,quote=True)
 # Original metadata, routes, schema/FAQ semantics stay intact. Replace only frozen strings.
 for k in ['intensity_help','examples_title','example_high_label','guide']:
  assert e(old[k]) in h,k
  h=h.replace(e(old[k]),e(C[k]))
 h=h.replace('max="3" step="1"','max="4" step="1"')
 anchor='<details id="zalgo-advanced">';presets='<div class="zalgo-presets" aria-label="Intensity presets">'+''.join('<button type="button" disabled data-level="'+str(n)+'" aria-pressed="'+('true' if n==1 else 'false')+'">'+name+'</button>' for n,name in [(1,'Light'),(2,'Common'),(3,'Heavy'),(4,'Extreme')])+'</div>'
 assert anchor in h;h=h.replace(anchor,presets+anchor)
 start='<pre id="zalgo-output" tabindex="0" aria-labelledby="zalgo-output-label"></pre>'
 assert start in h
 h=h.replace(start,'<button type="button" disabled id="zalgo-expand" aria-expanded="false">'+e(C['taller'])+'</button><div class="zalgo-preview-frame" aria-label="Scrollable effect preview">'+start+'</div>')
 # Generate real engine examples; compare each against independent Python literal fixture.
 script="import {generate} from './power-src/engine.mjs'; console.log(JSON.stringify([1,3,4].map(intensity=>({intensity,text:generate('A',{intensity,seed:1}).text}))));"
 rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=P,text=True));literal=json.loads((P/'power-contract/literals.json').read_text())['examples']
 assert all(x['text']==literal[str(x['intensity'])] for x in rows)
 assert sum(len(x['text']) for x in rows)<=512
 a=h.index('<p>Input: <code>');b=h.index('<h2>'+e(C['guide_title'])+'</h2>',a)
 examples='<p>Input: <code>A</code></p><div class="zalgo-examples">'
 for row in rows:
  name={1:'Light',3:'Heavy',4:'Extreme'}[row['intensity']]
  examples+='<section><h3>'+name+'</h3><div class="zalgo-example-frame"><pre class="zalgo-example" data-example-level="'+str(row['intensity'])+'">'+e(row['text'])+'</pre></div></section>'
 examples+='</div>'
 h=h[:a]+examples+h[b:];target.write_text(h)
 for f in S.iterdir():
  if f.suffix not in ['.mjs','.css'] or f.name=='marks.mjs':continue
  text=f.read_text()
  if f.name=='engine.mjs':text=text.replace("import {pools,levels,stackingPools} from './marks.mjs';",(S/'marks.mjs').read_text())
  (D/'zalgo'/f.name).write_text(text)
 (D/'zalgo/copy.mjs').write_text('export const copy = '+json.dumps(C,ensure_ascii=True,separators=(',',':'))+';\n')
 production=os.environ.get('NEXT_PUBLIC_BUILD_ENV')=='production'
 if production:add_measurement(D)
 assets={f.relative_to(D).as_posix():sha(f) for f in D.rglob('*') if f.is_file()}
 assert len(assets)==66+(2 if production else 0)
 (P/'build-manifest-zalgo.json').write_text(json.dumps({'status':'CANDIDATE_FOR_DEFAULT_QA','power_version':'power-v2','noindex':True,'deployed':False,'files':assets},indent=2))
 print('POWER_BUILD_OK 28 routes',len(assets),'assets; LOCAL_ONLY')
if __name__=='__main__':
 # The inherited builders also use default text I/O for UTF-8 site content.
 if sys.platform=='win32' and not sys.flags.utf8_mode:
  raise SystemExit(subprocess.call([sys.executable,'-X','utf8',str(P/'build-power.py'),*sys.argv[1:]]))
 build()
