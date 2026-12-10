"""Run old accepted browser suites against CURRENT fancy Workerd, not a stale mock host."""
from pathlib import Path
import subprocess,os,json,sys,shutil,time
P=Path(__file__).resolve().parents[1];E=P/'evidence/fancy/old-regression';E.mkdir(exist_ok=True);tmp=P/'.rt';tmp.mkdir(exist_ok=True)
# Short alias to task-owned directory, not shared /tmp/VNC.
env={**os.environ,'TMPDIR':'/proc/self/cwd/.rt','PYTHONDONTWRITEBYTECODE':'1'};rows=[]
try:
 for label,args in [
 ('old24-browser',['node','tests/browser.mjs']),
 ('r7-both-tools',['node','fancy-r7-regression/browser-v21.mjs']),
 ('r7-input-ime',['node','fancy-r7-regression/input-guard-browser.mjs']),
 ('r7-ownership',['node','fancy-r7-regression/ownership-v21.mjs'])]:
  r=subprocess.run(args,cwd=P,env=env,capture_output=True,text=True,timeout=600);(E/(label+'.log')).write_text(r.stdout+r.stderr);rows.append({'label':label,'args':args,'exit':r.returncode});(E/'commands.json').write_text(json.dumps(rows,indent=2));print(label,r.returncode,(r.stdout+r.stderr)[-900:],flush=True);assert r.returncode==0,label
 # Historical recovery driver, exactly the old driver prefix with accepted recovery journeys.
 s=(P/'batch-tests/browser.mjs').read_text();start=s.index(' for(const width of [1365,390,320])');end=s.index('}catch(error)');prefix=s[:start]
 prefix=prefix.replace("E=path.join(P,'evidence','batch1')","E=path.join(P,'evidence','fancy','old-regression','recovery')")
 dest=P/'fancy-r7-regression/recovery.mjs';dest.write_text(prefix+(P/'batch-tests/recovery-journeys.js').read_text()+s[end:]);(E/'recovery').mkdir(exist_ok=True)
 r=subprocess.run(['node',str(dest)],cwd=P,env=env,capture_output=True,text=True,timeout=600);(E/'recovery.log').write_text(r.stdout+r.stderr);rows.append({'label':'r7-recovery','exit':r.returncode});print('r7-recovery',r.returncode,(r.stdout+r.stderr)[-900:],flush=True);assert r.returncode==0
 (E/'commands.json').write_text(json.dumps(rows,indent=2))
finally:
 time.sleep(.2);procs=subprocess.run(['ps','-eo','pid,args'],capture_output=True,text=True).stdout;residual=[s for s in procs.splitlines() if ('/proc/self/cwd/.rt' in s or str(P/'.batch1-chrome-') in s or str(P/'.v4-chrome-') in s) and ('chrome' in s)]
 (E/'cleanup.json').write_text(json.dumps({'residual':residual,'closed':not residual,'tmp':str(tmp),'vnc_used':False},indent=2));shutil.rmtree(tmp,ignore_errors=True);assert not residual,residual
print('OLD_R7_BROWSER_REGRESSION_PASS',len(rows))
