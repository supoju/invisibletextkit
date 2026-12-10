"""Reproducible full local gate; never deploys/pushes or reads credentials."""
from pathlib import Path
import subprocess,os,json,ast,datetime
P=Path(__file__).resolve().parents[1];E=P/'evidence'
ENV={**os.environ,'PYTHONDONTWRITEBYTECODE':'1','WRANGLER_WRITE_LOGS':'false','WRANGLER_SEND_METRICS':'false','CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV':'false'}
def main():
    records=[]
    for f in P.rglob('*.py'):
        if not any(x.startswith('.') for x in f.relative_to(P).parts):ast.parse(f.read_text(),filename=str(f))
    for f in [*list((P/'app/src').glob('*.mjs')),*list((P/'tests').glob('*.mjs')),P/'worker.mjs']:
        r=subprocess.run(['node','--check',str(f)],cwd=P,env=ENV,capture_output=True,text=True,timeout=30);assert r.returncode==0,(str(f),r.stderr)
    commands=[('build',['python3','build.py']),('static',['python3','tests/static_gate.py']),('mutations',['python3','app/tests/mutations.py']),('restored-static',['python3','tests/static_gate.py']),('runtime',['python3','tests/runtime.py']),('seo',['python3','tests/seo_metrics.py']),('dry-run',['wrangler','deploy','--dry-run','--outdir','dry-run'])]
    for label,args in commands:
        started=datetime.datetime.now(datetime.timezone.utc).isoformat();r=subprocess.run(args,cwd=P,env=ENV,capture_output=True,text=True,timeout=900)
        (E/('final-'+label+'.log')).write_text(r.stdout+r.stderr)
        records.append({'label':label,'argv':args,'cwd':str(P),'startedAt':started,'exit':r.returncode,'log':'evidence/final-'+label+'.log'})
        (E/'commands.json').write_text(json.dumps(records,indent=2))
        print(label,r.returncode,r.stdout[-1500:],flush=True)
        assert r.returncode==0,(label,r.stdout,r.stderr)
    (E/'gate-result.json').write_text(json.dumps({'status':'AUTHOR_LOCAL_GATE_PASS_PENDING_INDEPENDENT_REVIEW','commands':records,'deployed':False,'pushed':False,'productionGo':False},indent=2))
if __name__=='__main__':main()
