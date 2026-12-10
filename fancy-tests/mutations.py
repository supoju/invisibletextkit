"""Actual source mutations, restored exactly; guard mutations never refresh any lock."""
from pathlib import Path
import subprocess,json,hashlib,os
P=Path(__file__).resolve().parents[1];E=P/'evidence/fancy';env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1'};records=[]
def run(args):return subprocess.run(args,cwd=P,env=env,capture_output=True,text=True,timeout=120)
for name,file,old,new,test in [
 ('unsupported-cluster-loss','fancy-src/engine.mjs','style.map[segment]??segment',"style.map[segment]??''",'fancy-tests/engine.test.mjs'),
 ('false-copy-confirmation','fancy-src/copy-controller.mjs','e.value===true','!!e.value','fancy-tests/session.test.mjs'),
 ('pending-unlock','fancy-src/copy-controller.mjs',"if(e.type==='hang'){s.status='hang';", "if(e.type==='hang'){s.locked=false;s.status='hang';",'fancy-tests/session.test.mjs')]:
 f=P/file;original=f.read_bytes();text=original.decode();assert old in text
 try:
  f.write_text(text.replace(old,new,1));syntax=run(['node','--check',file]);assert syntax.returncode==0,syntax.stderr
  red=run(['node',test]);(E/('mutation-'+name+'-red.log')).write_text(red.stdout+red.stderr);assert red.returncode!=0,name
 finally:f.write_bytes(original)
 green=run(['node',test]);(E/('mutation-'+name+'-green.log')).write_text(green.stdout+green.stderr);assert green.returncode==0,green.stderr
 records.append({'name':name,'file':file,'mutant_syntax_exit':syntax.returncode,'red_exit':red.returncode,'restored_green_exit':green.returncode,'restored_sha256':hashlib.sha256(original).hexdigest()})
for name,file,old,new in [
 ('new-engine','fancy-src/engine.mjs','inputUnits:2000','inputUnits:2001'),
 ('new-ui','fancy-src/ui.mjs',"dataset.fancyReady='true'","dataset.fancyReady='false'"),
 ('new-schema','fancy-contract/mapping.schema.json','"additionalProperties": false','"additionalProperties": true'),
 ('new-mapping','fancy-src/maps.mjs','ℎ','h'),
 ('new-origin','fancy-contract/route-contract.json','/fancy-text-generator','/wrong-tool'),
 ('new-csp','worker-fancy.mjs',"connect-src 'none'",'connect-src *'),
 ('new-config','wrangler-fancy.jsonc','"enabled": false','"enabled": true'),
 ('old-build','build.py','REJECT_MODE','REJECT_MODE_BROKEN'),
 ('old-test','app/tests/core.test.mjs','import','// broken\nimport'),
 ('old-source','app/src/core.mjs','0x3164','0x0020'),
 ('old-lock','repair-round1-lock.json','6a3fc','7a3fc')]:
 f=P/file;original=f.read_bytes();text=original.decode();assert old in text,(name,old)
 try:
  f.write_text(text.replace(old,new,1));r=run(['python3','build-fancy.py','preview']);(E/('guard-'+name+'.log')).write_text(r.stdout+r.stderr);assert r.returncode!=0 and ('CHANGED' in r.stderr),(name,r.stdout,r.stderr)
 finally:f.write_bytes(original)
 records.append({'name':'guard-'+name,'file':file,'exit':r.returncode,'status':'EXPECTED_REJECT'})
f=P/'fancy-src/unlisted.mjs'
try:
 f.write_text('export const unlisted=true;');r=run(['python3','build-fancy.py']);assert r.returncode!=0 and 'FANCY_CLOSURE_CHANGED' in r.stderr;records.append({'name':'guard-unlisted-module','exit':r.returncode,'status':'EXPECTED_REJECT'})
finally:f.unlink(missing_ok=True)
for args in [['production'],['public'],['preview','--origin','https://example.com'],['preview','unexpected']]:
 r=run(['python3','build-fancy.py',*args]);assert r.returncode!=0 and 'REJECT_ARGS' in r.stderr;records.append({'name':'mode-or-origin','args':args,'exit':r.returncode,'status':'EXPECTED_REJECT'})
r=run(['python3','build-fancy.py','preview']);assert r.returncode==0,r.stdout+r.stderr
(E/'mutations.json').write_text(json.dumps({'status':'PASS','records':records,'count':len(records),'final_build':r.stdout,'old_locks_refreshed':False},indent=2));print('FANCY_MUTATIONS_PASS',len(records),'including 3 syntax-valid source mutants RED→restored GREEN')
