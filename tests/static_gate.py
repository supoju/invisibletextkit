"""Schema, isolated rebuild, exact content/asset and fail-closed build probes."""
from pathlib import Path
import json,subprocess,os,tempfile,shutil,hashlib,gzip,re
from jsonschema import Draft202012Validator
P=Path(__file__).resolve().parents[1];E=P/'evidence';ENV={**os.environ,'PYTHONDONTWRITEBYTECODE':'1'}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def run(args,cwd=P,success=True):
    r=subprocess.run(args,cwd=cwd,env=ENV,capture_output=True,text=True,timeout=120)
    if success:assert r.returncode==0,(args,r.stdout,r.stderr)
    return r

def copy_inputs(target):
    for name in ['build.py','routes.json','spec.md','wrangler.jsonc','worker.mjs']:shutil.copyfile(P/name,target/name)
    for name in ['app','content','notices','contracts','tests']:shutil.copytree(P/name,target/name,ignore=shutil.ignore_patterns('evidence','__pycache__'))
    (target/'evidence').mkdir();shutil.copyfile(E/'input-snapshot.json',target/'evidence/input-snapshot.json')

def main():
    unit=run(['node','--test','app/tests/core.test.mjs','app/tests/controller.test.mjs','app/tests/lifecycle.test.mjs','app/tests/v4.test.mjs'])
    (E/'unit.log').write_text(unit.stdout+unit.stderr);unit_count=int(re.search(r'^# tests (\d+)$',unit.stdout,re.M).group(1))
    schema=json.loads((P/'contracts/schemas.json').read_text());Draft202012Validator.check_schema(schema)
    outputs=json.loads((P/'app/evidence/runtime-outputs.json').read_text())+json.loads((P/'app/evidence/v4-outputs.json').read_text())+json.loads((P/'app/evidence/v4-reductions.json').read_text())
    for kind,value in outputs:Draft202012Validator({'$ref':'#/$defs/'+kind,'$defs':schema['$defs']}).validate(value)
    run(['python3','tests/ux_structure.py'])
    run(['python3','tests/schema_negatives.py'])
    result={'unit_tests':unit_count,'complete_schema_outputs':len(outputs),'guard_negatives':[]}
    accept=run(['python3','tests/acceptance.py']);(E/'acceptance.log').write_text(accept.stdout+accept.stderr)
    edge=run(['node','--test','tests/worker.test.mjs']);(E/'worker-unit.log').write_text(edge.stdout+edge.stderr);result['worker_tests']=int(re.search(r'^# tests (\d+)$',edge.stdout,re.M).group(1))
    for args in [['public'],['production'],['private'],['preview','--origin','https://example.com'],['preview','--origin','https://invisible-character-dev-preview.other.workers.dev']]:
        r=run(['python3','build.py',*args],success=False);assert r.returncode!=0 and 'REJECT_' in r.stderr,(args,r.stderr);result['guard_negatives'].append({'args':args,'exit':r.returncode,'error':r.stderr.strip()})
    with tempfile.TemporaryDirectory(prefix='isolated-build-',dir=E) as td:
        t=Path(td);copy_inputs(t);r=run(['python3','build.py'],t);(E/'isolated-build.log').write_text(r.stdout+r.stderr)
        actual={str(f.relative_to(t/'dist')):sha(f) for f in (t/'dist').rglob('*') if f.is_file()}
        expected=json.loads((P/'build-manifest.json').read_text())['files'];assert actual==expected
        run(['python3','tests/acceptance.py'],t)
        r=run(['node','--test','app/tests/core.test.mjs','app/tests/controller.test.mjs','app/tests/lifecycle.test.mjs','app/tests/v4.test.mjs','tests/worker.test.mjs'],t);(E/'isolated-tests.log').write_text(r.stdout+r.stderr)
        result['isolated_rebuild_assets']=len(actual);result['isolated_unit_tests']=int(re.search(r'^# tests (\d+)$',r.stdout,re.M).group(1))
        for label,filename,mutate in [
            ('extra_route','wrangler.jsonc',lambda s:s.replace('"routes":[]','"routes":["example.com/*"]')),
            ('logs_enabled','wrangler.jsonc',lambda s:s.replace('"invocation_logs":false','"invocation_logs":true')),
            ('locale_changed','content/ja.json',lambda s:s.replace('空白文字',' changed ',1)),
            ('notice_changed','notices/license.raw',lambda s:s+'changed'),
            ('engine_changed','app/src/core.mjs',lambda s:s.replace('0x3164','0x0020',1)),
            ('locale_missing','content/id.json',lambda s:s.replace('"home.h1"','"missing.h1"',1)),
            ('registry_changed','routes.json',lambda s:s.replace('"/about"','"/fake"',1))
        ]:
            target=t/filename;original=target.read_text();changed=mutate(original);assert changed!=original;target.write_text(changed)
            r=run(['python3','build.py'],t,False);target.write_text(original)
            assert r.returncode!=0 and 'REJECT_' in r.stderr,(label,r.stdout,r.stderr)
            result['guard_negatives'].append({'id':label,'exit':r.returncode,'error':r.stderr.strip()})
        run(['python3','build.py'],t)
    js=b''.join((P/'dist'/name).read_bytes() for name in ['ui.mjs','core.mjs','controller.mjs','copy.mjs']);result['js_gzip_bytes']=len(gzip.compress(js));result['css_bytes']=(P/'dist/style.css').stat().st_size
    assert result['js_gzip_bytes']<50000 and result['css_bytes']<30000
    snapshot=json.loads((E/'input-snapshot.json').read_text());result['unchanged_inherited']=[r['path'] for r in snapshot if r['path'] in ['app/src/controller.mjs','notices/license.raw'] and sha(P/r['path'])==r['sha256']];assert len(result['unchanged_inherited'])==2
    result['status']='PASS_AUTHOR_CANDIDATE';(E/'static-results.json').write_text(json.dumps(result,indent=2));print('V3_STATIC_PASS',json.dumps(result,ensure_ascii=False))
if __name__=='__main__':main()
