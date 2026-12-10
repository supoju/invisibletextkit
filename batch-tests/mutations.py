from pathlib import Path
import subprocess,tempfile,shutil,json,hashlib,os
P=Path(__file__).resolve().parents[1];E=P/'evidence/batch1';E.mkdir(exist_ok=True)
ENV={**os.environ,'PYTHONDONTWRITEBYTECODE':'1'}
mutations=[
 ('repeat-tail','text-engine.mjs',".join(r.separator);",".join(r.separator)+r.separator;",['node','batch-tests/engine.test.mjs','repeat']),
 ('repeat-normalize','text-engine.mjs',"fill(r.input)","fill(r.input.normalize('NFC'))",['node','batch-tests/engine.test.mjs','repeat']),
 ('repeat-trim','text-engine.mjs',"fill(r.input)","fill(r.input.trim())",['node','batch-tests/engine.test.mjs','repeat']),
 ('output-byte-budget','text-engine.mjs',"size>200000","size>900000",['node','batch-tests/engine.test.mjs','repeat']),
 ('clean-tail-delimiter','text-engine.mjs',"return result(out.join(''),r.input);","return result(out.join('').replace(/\\r\\n/g,'\\n').replace(/\\n$/,''),r.input);",['node','batch-tests/engine.test.mjs','clean']),
 ('generic-whitespace','text-engine.mjs',"text.replace(/^[ \\t]+|[ \\t]+$/g,'')","text.trim()",['node','batch-tests/engine.test.mjs','clean']),
 ('drop-zwj-nbsp','text-engine.mjs',"let text=r.input.slice(start,end);","let text=r.input.slice(start,end).replace(/[\\u200d\\u00a0]/g,'');",['node','batch-tests/engine.test.mjs','clean']),
 ('diff-long-line','text-engine.mjs',"!long(input)&&!long(output)","true",['node','batch-tests/engine.test.mjs','diff']),
 ('legacy-truthy','text-controller.mjs',"e.value===true","!!e.value",['node','batch-tests/copy.test.mjs']),
 ('timer-clears-success','text-controller.mjs',"if(e.type==='success_timer'){return true;}","if(e.type==='success_timer'){s.status='ready';return true;}",['node','batch-tests/copy.test.mjs']),
 ('hang-unlocks','text-controller.mjs',"if(e.type==='hang'){s.status='hang';","if(e.type==='hang'){s.locked=false;s.status='hang';",['node','batch-tests/copy.test.mjs']),
 ('stale-identity','text-controller.mjs',"if(!valid(e.identity))return false;","if(false)return false;",['node','batch-tests/copy.test.mjs']),
 ('cross-revision-undo','text-session.mjs',"input=e.value;input_revision++;","input=e.value;",['node','batch-tests/session.test.mjs']),
 ('noindex-worker','worker.mjs',"'X-Robots-Tag':'noindex, nofollow'","'X-Robots-Tag':'index, follow'",['node','--test','tests/worker.test.mjs']),
 ('textarea-payload','text-ui.mjs',"navigator.clipboard.writeText(payload)","navigator.clipboard.writeText(out.value)",['browser'])]
rows=[]
for label,file,old,new,args in mutations:
 with tempfile.TemporaryDirectory(prefix='mutation-',dir=E) as td:
  t=Path(td)
  for directory in ['app/src','batch-tests','batch-contract','tests','content','contracts','dist']:
   shutil.copytree(P/directory,t/directory,ignore=shutil.ignore_patterns('__pycache__','evidence'))
  for n in ['worker.mjs','route-data.mjs']:shutil.copyfile(P/n,t/n)
  target=t/file if file=='worker.mjs' else t/'app/src'/file
  original=target.read_text();assert old in original,(label,'mutation target missing');changed=original.replace(old,new,1);target.write_text(changed)
  server=None
  try:
   if args==['browser']:
    shutil.copyfile(target,t/'dist'/file)
    server=subprocess.Popen(['node','batch-tests/adapter-server.mjs'],cwd=t,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    origin=server.stdout.readline().strip();assert origin.startswith('http://127.0.0.1:')
    r=subprocess.run(['node','batch-tests/browser.mjs'],cwd=t,env={**ENV,'PREVIEW_ORIGIN':origin},capture_output=True,text=True,timeout=300)
   else:r=subprocess.run(args,cwd=t,env=ENV,capture_output=True,text=True,timeout=60)
   (E/('mutation-'+label+'.log')).write_text(r.stdout+r.stderr)
   assert r.returncode!=0,(label,'SURVIVED')
   assert 'AssertionError' in r.stdout+r.stderr or 'Readiness' in r.stdout+r.stderr,(label,'not behavior red',r.stdout+r.stderr)
   rows.append({'id':label,'source':str(target.relative_to(t)),'original_sha256':hashlib.sha256(original.encode()).hexdigest(),'mutant_sha256':hashlib.sha256(changed.encode()).hexdigest(),'exit':r.returncode,'status':'RED_REAL_SOURCE_MUTANT','log':'mutation-'+label+'.log'})
  finally:
   if server:server.terminate();server.wait(timeout=10)
 print(label,'RED',flush=True)
(E/'mutations.json').write_text(json.dumps({'status':'ALL_REAL_SOURCE_MUTANTS_RED','mutations':rows,'original_sources_untouched':True,'browser_boundary':'textarea mutant actual Chrome via loopback Worker adapter, not workerd'},indent=2))
print('MUTATIONS_RED',len(rows))
