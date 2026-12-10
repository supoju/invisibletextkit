"""Full gate from a clean isolated tree with NO historical directories or dist."""
from pathlib import Path
import json,subprocess,os,tempfile,hashlib,shutil
P=Path(__file__).resolve().parents[1];E=P/'evidence'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
def main():
    with tempfile.TemporaryDirectory(prefix='v4-clean-suite-',dir=E) as td:
        t=Path(td)
        for f in ['build.py','routes.json','spec.md','wrangler.jsonc','worker.mjs']:shutil.copyfile(P/f,t/f)
        for d in ['app','content','contracts','notices','tests']:shutil.copytree(P/d,t/d,ignore=shutil.ignore_patterns('evidence','__pycache__'))
        (t/'evidence').mkdir();shutil.copyfile(E/'input-snapshot.json',t/'evidence/input-snapshot.json')
        assert not (t/'dist').exists()
        env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1','WRANGLER_SEND_METRICS':'false','WRANGLER_WRITE_LOGS':'false','CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV':'false'}
        r=subprocess.run(['python3','tests/run_all.py'],cwd=t,env=env,capture_output=True,text=True,timeout=1200)
        (E/'isolated-full-suite.log').write_text(r.stdout+r.stderr);assert r.returncode==0,(r.stdout,r.stderr)
        actual={str(f.relative_to(t/'dist')):sha(f) for f in (t/'dist').rglob('*') if f.is_file()};expected=json.loads((P/'build-manifest.json').read_text())['files'];assert actual==expected
        b=json.loads((t/'evidence/browser-results.json').read_text());s=json.loads((t/'evidence/static-results.json').read_text());h=json.loads((t/'evidence/http-results.json').read_text());c=json.loads((t/'evidence/browser-cleanup.json').read_text());rt=json.loads((t/'evidence/runtime-cleanup.json').read_text())
        assert c['chromeExited'] and c['profileRemoved'] and rt['exited'] and rt['runtimeStateRemoved']
        out={'status':'FULL_COLD_ISOLATION_PASS','no_dist_before':True,'no_historical_directories_copied':True,'assets_equal':len(actual),'commands':json.loads((t/'evidence/gate-result.json').read_text())['commands'],'unit_tests':s['unit_tests'],'schema_outputs':s['complete_schema_outputs'],'http':h['count'],'chrome':len(b['checks']),'screenshots_generated':len(b['screenshots']),'cleanup':{'browser':c,'runtime':rt}}
        for name in ['gate-result.json','static-results.json','browser-results.json','browser-session.json','browser-cleanup.json','runtime-cleanup.json','http-results.json']:
            target=E/'isolated-evidence';target.mkdir(exist_ok=True);shutil.copyfile(t/'evidence'/name,target/name)
        (E/'isolated-full-suite.json').write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
if __name__=='__main__':main()
