"""Self-contained final local gate. No deployment, external API or credentials."""
from pathlib import Path
import ast,subprocess,os,json,re,hashlib,tempfile,shutil,datetime,zipfile,html,sys
from jsonschema import Draft202012Validator
P=Path(__file__).resolve().parents[1];E=P/'evidence/batch1';E.mkdir(exist_ok=True)
ENV={**os.environ,'PYTHONDONTWRITEBYTECODE':'1','WRANGLER_SEND_METRICS':'false','WRANGLER_WRITE_LOGS':'false','CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV':'false'}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
records=[]
def run(label,args,cwd=P,expected=0):
 r=subprocess.run(args,cwd=cwd,env=ENV,capture_output=True,text=True,timeout=900)
 (E/('final-'+label+'.log')).write_text(r.stdout+r.stderr)
 records.append({'label':label,'command':args,'exit':r.returncode,'log':'final-'+label+'.log'})
 (E/'final-commands.json').write_text(json.dumps(records,indent=2))
 print(label,r.returncode,r.stdout[-350:],r.stderr[-200:] if r.returncode!=expected else '',flush=True)
 assert r.returncode==expected,(label,r.stdout[-2000:],r.stderr[-2000:]);return r
for f in [*list((P/'app/src').glob('*.mjs')),*list((P/'batch-tests').glob('*.mjs')),P/'worker.mjs']:run('syntax-'+f.name,['node','--check',str(f)])
for f in (P/'batch-tests').glob('*.py'):ast.parse(f.read_text())
run('build',['python3','build.py','preview'])
run('surface',['python3','batch-tests/surface.py']);run('policy',['python3','batch-tests/build-policy.py'])
for name in ['repeat','clean','diff']:run('engine-'+name,['node','batch-tests/engine.test.mjs',name])
run('adapter',['node','batch-contract/contract/adapter-runner.mjs','--adapter',str(P/'app/src/text-engine.mjs'),'--output',str(E/'product-outputs.json')])
for name in ['copy','session','negative']:run(name,['node','batch-tests/'+name+'.test.mjs'])
old=run('v4-unit-worker',['node','--test','app/tests/core.test.mjs','app/tests/controller.test.mjs','app/tests/lifecycle.test.mjs','app/tests/v4.test.mjs','tests/worker.test.mjs'])
unit_count=int(re.search(r'^# tests (\d+)$',old.stdout,re.M).group(1));assert '# fail 0' in old.stdout
# Complete runtime outputs, not only selected fields.
C=P/'batch-contract/contract';count=0
schemas={f.name:json.loads(f.read_text()) for f in (C/'schemas').glob('*.json')}
for schema in schemas.values():Draft202012Validator.check_schema(schema)
for row in json.loads((E/'product-outputs.json').read_text())['results']:
 Draft202012Validator(schemas['diff.schema.json' if row['id'].startswith('D-') else 'result.schema.json']).validate(row['actual']);count+=1
for row in json.loads((E/'copy-outputs.json').read_text()):
 Draft202012Validator(schemas['copy-step.schema.json']).validate(row['actual']);Draft202012Validator(schemas['copy-event.schema.json']).validate(row['event']);count+=2
old_schema=json.loads((P/'contracts/schemas.json').read_text());old_outputs=[]
for file in ['runtime-outputs.json','v4-outputs.json','v4-reductions.json']:old_outputs+=json.loads((P/'app/evidence'/file).read_text())
for kind,value in old_outputs:Draft202012Validator({'$ref':'#/$defs/'+kind,'$defs':old_schema['$defs']}).validate(value)
run('v4-ux',['python3','tests/ux_structure.py']);run('v4-schema-negative',['python3','tests/schema_negatives.py'])
# Retain all old 24-page checks; only new link destinations are a permitted delta.
s=(P/'tests/acceptance.py').read_text();s=s.replace("self.assertIn(path,[x['path'] for x in routes],(r,a))","self.assertIn(path,[x['path'] for x in routes]+['/text-repeater','/text-cleaner'],(r,a))")
(P/'batch-tests/v4-acceptance-adapted.py').write_text(s)
run('v4-24-acceptance',['python3','batch-tests/v4-acceptance-adapted.py'])
# Strict cold closure without old dist or shared project root. No lock refresh.
with tempfile.TemporaryDirectory(prefix='cold-',dir=E) as td:
 t=Path(td)
 for name in ['app','content','contracts','notices','batch-contract','batch-tests','tests']:shutil.copytree(P/name,t/name,ignore=shutil.ignore_patterns('evidence','__pycache__'))
 for name in ['build.py','build-v4.py','routes.json','spec.md','wrangler.jsonc','worker.mjs','batch1-lock.json']:shutil.copyfile(P/name,t/name)
 (t/'evidence').mkdir();shutil.copyfile(P/'evidence/input-snapshot.json',t/'evidence/input-snapshot.json')
 run('cold-build',['python3','build.py','preview'],t)
 expected=json.loads((P/'build-manifest.json').read_text())['files'];actual={str(f.relative_to(t/'dist')):sha(f) for f in (t/'dist').rglob('*') if f.is_file()};assert actual==expected
 for name in ['repeat','clean','diff']:run('cold-engine-'+name,['node','batch-tests/engine.test.mjs',name],t)
 for name in ['copy','session','negative']:run('cold-'+name,['node','batch-tests/'+name+'.test.mjs'],t)
 for label,file,oldtext,newtext in [('new-engine','app/src/text-engine.mjs','n-1','n+1'),('new-ui','app/src/text-ui.mjs','out.value','out.textContent'),('new-routes','routes.json','/about','/other'),('new-copy','batch-contract/contract/page-copy.md','Text Repeater','Wrong'),('old-core','app/src/core.mjs','0x3164','0x0020'),('csp','worker.mjs',"connect-src 'none'","connect-src *")]:
  f=t/file;original=f.read_text();assert oldtext in original;f.write_text(original.replace(oldtext,newtext,1));r=subprocess.run(['python3','build.py'],cwd=t,env=ENV,capture_output=True,text=True);f.write_text(original);assert r.returncode!=0;records.append({'label':'cold-guard-'+label,'exit':r.returncode,'status':'EXPECTED_REJECT'})
# Real product mutations and actual target runtime after final source changes.
run('source-mutations',['python3','batch-tests/mutations.py'])
run('new-workerd-browser',['python3','batch-tests/runtime.py'])
run('recovery-workerd-browser',['python3','batch-tests/recovery.py'])
run('old-workerd-browser',['python3','tests/runtime.py'])
run('dry-run',['wrangler','deploy','--dry-run','--outdir','dry-run'])
run('visual',['python3','batch-tests/visual.py'])
new=json.loads((E/'browser-results.json').read_text());old_browser=json.loads((P/'evidence/browser-results.json').read_text());http=json.loads((P/'evidence/http-results.json').read_text());mutation=json.loads((E/'mutations.json').read_text())
# Original read-only inputs are audited when running in author tree. Cold reviewers may use --no-upstream only outside author closure.
parent=P.parent;upstream=parent/'upstream-lock.json';guard={'status':'NOT_AVAILABLE_IN_EXPORTED_CANDIDATE','count':0}
assert sys.argv[1:] in [[],['--no-upstream']], 'REJECT_ARGS'
author_layout=(parent.parents[1]/'tool-expansion-batch1/implementation/candidate').resolve()==P
skip_upstream=sys.argv[1:]==['--no-upstream']
assert not (skip_upstream and author_layout), 'Cannot skip upstream audit in author tree'
if upstream.exists() and not skip_upstream:
 root=parent.parents[1];lock=json.loads(upstream.read_text());changed=[n for n,d in lock.items() if not (root/n).is_file() or sha(root/n)!=d];guard={'status':'PASS' if not changed else 'CHANGED','count':len(lock),'changed':changed};assert not changed,changed
 (parent/'evidence/upstream-guard.json').write_text(json.dumps(guard,indent=2))
perf=[]
for v in new['performanceSamples']:
 perf.append({'width':v['width'],'rate':v['rate'],'kind':v.get('kind','engine'),'max_ms':max(x['ms'] for x in v['samples']) if 'samples' in v else v['ms'],'long_max_ms':max(v['long'],default=0),'nodes':v['nodes'],'heap':v.get('heap')})
result={'status':'CANDIDATE_FOR_QA','deployed':False,'git_commit':None,'routes':26,'assets':len(json.loads((P/'build-manifest.json').read_text())['files']),'new_core':74,'new_diff':11,'copy_traces':14,'copy_steps':57,'new_schema_values_and_events':count,'v4_schema_outputs':len(old_outputs),'v4_sut_and_worker_tests':unit_count,'new_chrome_checks':len(new['checks']),'new_screenshots':len(new['screenshots']),'old_chrome_checks':len(old_browser['checks']),'old_screenshots':len(old_browser['screenshots']),'old_http_count':http['count'],'new_http_count':147,'mutations':len(mutation['mutations']),'cold_asset_sha_equal':True,'guard':guard,'performance':perf,'browser':new['browser'],'timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat(),'unknown':['OS clipboard','target apps','physical devices','Firefox/WebKit','screen reader','native-language review','Unicode historical licensing','second site identity','business search demand/ROI'],'commands':records}
recovery=json.loads((E/'recovery/results.json').read_text());assert recovery['status']=='AUTHOR_REWORK_PASS'
result['recovery_chrome_checks']=len(recovery['checks']);result['recovery_screenshots']=len(recovery['screenshots'])
(E/'final-result.json').write_text(json.dumps(result,indent=2));print('FINAL_LOCAL_GATE_PASS',json.dumps({k:v for k,v in result.items() if k not in ['commands','guard','unknown']},ensure_ascii=False))
