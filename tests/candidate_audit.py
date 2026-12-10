"""Offline final content/source/cleanup audit and evidence summary."""
from pathlib import Path
import json,hashlib,re,subprocess,socket,datetime
P=Path(__file__).resolve().parents[1];E=P/'evidence'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
def load(p):return json.loads((P/p).read_text())
def main():
    locales=['en','pt-BR','id','es','hi','ja'];overlay=load('content/ux-freeze.json');checks=[]
    for l in locales:
        b=load('content/'+l+'.json')['blocks'];assert all(b[k]==v for k,v in overlay[l].items());assert b['tool.generate']!='Generate';assert '{quantity}' in b['tool.state.success'];checks.append(l+':47 freeze blocks and success quantity match')
    fixture=load('contracts/qa-fixtures.json');ids={c['id'] for c in fixture['copy_scenarios']}
    assert 'C-generate-never-copies' not in ids
    for o in fixture['obligations']:
        assert 'Generate alone never writes' not in o['pass_condition']
        for x in o['contract_case_ids']:
            if x.startswith('C-'):assert x in ids,x
    for l in locales:
        b=load('content/'+l+'.json')['blocks'];assert all('Generate does not copy' not in v for v in b.values())
    # Build output always contains only the frozen 36 regular files, regardless of CLI entry wording.
    build=load('build-manifest.json');actual={str(f.relative_to(P/'dist')):sha(f) for f in (P/'dist').rglob('*') if f.is_file()};assert actual==build['files']
    before=load('evidence/upstream-before.json');changed=[k for k,v in before.items() if not (P.parent/k).is_file() or sha(P.parent/k)!=v];assert not changed,changed
    session=load('evidence/browser-session.json');bc=load('evidence/browser-cleanup.json');rt=load('evidence/runtime-cleanup.json');assert bc['chromeExited'] and bc['profileRemoved'] and rt['exited'] and rt['runtimeStateRemoved']
    for pid in [bc['chromePid'],rt['pid']]:assert not (Path('/proc')/str(pid)).exists(),pid
    proc=subprocess.run(['ps','-eo','pid,ppid,args'],text=True,capture_output=True,check=True).stdout
    remnants=[line for line in proc.splitlines() if str(P/'.v4-chrome-') in line or 'workerd' in line and str(P) in line];assert not remnants,remnants
    port=session['cdpPort']
    with socket.socket() as s:s.settimeout(.3);assert s.connect_ex(('127.0.0.1',port))!=0
    mem=Path('/proc/meminfo').read_text();available=int(re.search(r'^MemAvailable:\s+(\d+)',mem,re.M).group(1))
    browser=load('evidence/browser-results.json');static=load('evidence/static-results.json');schema=load('evidence/schema-negatives.json');mutations=load('app/evidence/mutations.json')
    result={'status':'AUTHOR_AUDIT_PASS_REVIEW_REQUIRED','verifiedAtUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'checks':checks,'upstream_historical_files_unchanged':len(before),'historical_changed':changed,'asset_hashes_verified':len(actual),'unit_tests':static['unit_tests'],'schema_outputs':static['complete_schema_outputs'],'schema_negatives':schema['negative_count'],'worker_tests':static['worker_tests'],'mutations_red':len(mutations),'http':load('evidence/http-results.json')['count'],'chrome_checks':len(browser['checks']),'screenshots':len(browser['screenshots']),'mobile_geometry':[{'locale':g['locale'],'quick':g['first'],'custom':g['custom']} for g in browser['geometry'] if g['width']==390],'real10000_timing':browser['actionPerformanceSamples'],'cleanup':{'chrome':bc,'workerd':rt,'session':session,'candidate_process_remnants':remnants,'candidate_cdp_port_closed':port,'mem_available_kib':available},'deployed':False,'pushed':False,'qa_go':False}
    (E/'candidate-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
