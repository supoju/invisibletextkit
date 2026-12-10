"""V4 artifact ledger and reproducible ZIP; never deploys or modifies historical files."""
from pathlib import Path
import json,hashlib,zipfile,sys,datetime
P=Path(__file__).resolve().parent;M=P/'manifest';E=P/'evidence'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def load(p):return json.loads((P/p).read_text())
def files():
    excluded={'manifest/files.json','manifest/package.json'}
    return sorted(f for f in P.rglob('*') if f.is_file() and not any(x.startswith('.') for x in f.relative_to(P).parts) and f.suffix not in ['.zip','.pyc'] and str(f.relative_to(P)) not in excluded)
def historical():
    before=load('evidence/upstream-before.json');missing=[k for k in before if not (P.parent/k).is_file()]
    if missing:return {'status':'SOURCE_TREE_NOT_PRESENT','files':len(before),'note':'Use evidence/candidate-audit.json for original historical audit; run --historical-verify only beside original source directories.'}
    changed=[k for k,v in before.items() if sha(P.parent/k)!=v];assert not changed,changed
    return {'status':'PASS','files':len(before),'changed':changed}
def finalize():
    assert historical()['status']=='PASS'
    a=load('evidence/candidate-audit.json');iso=load('evidence/isolated-full-suite.json');gate=load('evidence/gate-result.json');b=load('evidence/browser-results.json');s=load('evidence/static-results.json');seo=load('evidence/seo-metrics.json')
    assert all(x['exit']==0 for x in gate['commands']) and iso['status']=='FULL_COLD_ISOLATION_PASS'
    assert not b['errors'] and not b['external'] and b['osClipboardUsed'] is False
    assert all(x['red'] and x['exit_code']!=0 for x in load('app/evidence/mutations.json'))
    assert (E/'visual-review.md').is_file() and (P/'report.md').is_file() and (P/'handoff.md').is_file()
    for n in b['screenshots']:assert (E/n).is_file(),n
    build=load('build-manifest.json');actual={str(f.relative_to(P/'dist')):sha(f) for f in (P/'dist').rglob('*') if f.is_file()};assert actual==build['files']
    for file in ['content/freeze-lock.json','content/implementation-lock.json']:
        for n,h in load(file).items():assert sha(P/n)==h,n
    M.mkdir(exist_ok=True)
    (M/'integrity.json').write_text(json.dumps({'historical':historical(),'clean_isolation':iso['status'],'assets_equal':len(actual),'cleanup':a['cleanup'],'no_remote_mutation':True},ensure_ascii=False,indent=2))
    records={x['path']:x for x in load('evidence/input-snapshot.json')}
    ledger=[]
    for f in files():
        rel=str(f.relative_to(P))
        if not (rel.startswith(('app/src/','dist/','content/','contracts/','notices/')) or rel=='app/style.css'):continue
        historical_record=records.get(rel);unchanged=historical_record and historical_record['sha256']==sha(f)
        source=historical_record['source'] if unchanged else 'content-lab V4 original implementation / localized copy / explicit migration'
        if rel.startswith('dist/'):
            source='build.py + content/{locale}.json + routes.json'
            if f.name in ['core.mjs','controller.mjs','ui.mjs']:source='app/src/'+f.name
            if f.name=='style.css':source='app/style.css'
        boundary='Owner-authorized candidate; not an automatic open-source or redistribution license'
        if 'license' in f.name.lower() or rel.startswith(('notices/','contracts/unicode','contracts/UNICODE')):boundary='Unicode source/notice retained; historical Unicode14 applicability UNKNOWN, not legal clearance'
        ledger.append({'path':rel,'bytes':f.stat().st_size,'sha256':sha(f),'source':source,'unchanged_inherited':bool(unchanged),'rights_boundary':boundary,'external_runtime_request':False})
    (M/'assets.json').write_text(json.dumps(ledger,ensure_ascii=False,indent=2))
    result={'task':'t_9357b1f2','implementer':'content-lab','status':'NEEDS_REVIEW','local_gate':'AUTHOR_LOCAL_V4_PASS_ONLY','qa_go':False,'production_go':False,'commercial_go':False,'deployed':False,'pushed':False,'commit':None,'candidate':str(P),'origin':build['origin'],'remote_baseline_version_from_handoff':'a7c17999-ae2b-468a-8772-26d004f7aa87','remote_readback_this_task':False,'routes':24,'locales':['en','pt-BR','id','es','hi','ja'],'locale_blocks_per_language':{l:len(load('content/'+l+'.json')['blocks']) for l in ['en','pt-BR','id','es','hi','ja']},'new_or_changed_copy_blocks_per_language':47,'dist_files':len(actual),'unit_tests':s['unit_tests'],'schema_outputs':s['complete_schema_outputs'],'schema_negatives':load('evidence/schema-negatives.json')['negative_count'],'worker_tests':s['worker_tests'],'build_guard_negatives':len(s['guard_negatives']),'source_mutations_red':len(load('app/evidence/mutations.json')),'http_requests':a['http'],'chrome_assertion_groups':len(b['checks']),'screenshots_original':len(b['screenshots']),'screenshots_derived':3,'visual_review':'evidence/visual-review.md','english_word_counts':seo['word_counts'],'mobile_cta':a['mobile_geometry'],'full_cold_isolation':{'status':iso['status'],'assets_equal':iso['assets_equal'],'unit_tests':iso['unit_tests'],'schema_outputs':iso['schema_outputs'],'http':iso['http'],'chrome':iso['chrome']},'unchanged_historical_files':a['upstream_historical_files_unchanged'],'js_gzip_bytes':s['js_gzip_bytes'],'css_bytes':s['css_bytes'],'os_clipboard_used':False,'analytics':False,'oauth':False,'unicode_historical_status':'UNKNOWN_UNCHANGED','P0':[],'P1':[],'P2':['Model translations; no native-speaker proofreading','Firefox/WebKit/physical devices/screen reader not tested','OS clipboard and receiving platforms not tested','Unicode14 historical applicability UNKNOWN; full notice unchanged','Operator legal identity/email delivery/CF account retention/residency not independently verified','Local workerd date override 2026-06-24; target dry-run date 2026-12-04 unchanged','Independent review and dev deployment/online smoke pending'],'finishedAtUTC':datetime.datetime.now(datetime.timezone.utc).isoformat()}
    for n in ['result.json','manifest/result.json']:(P/n).write_text(json.dumps(result,ensure_ascii=False,indent=2))
    listing={str(f.relative_to(P)):{'bytes':f.stat().st_size,'sha256':sha(f)} for f in files()}
    (M/'files.json').write_text(json.dumps(listing,ensure_ascii=False,indent=2))
    package=P/'optimization-v4-candidate.zip'
    with zipfile.ZipFile(package,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for f in files()+[M/'files.json']:z.write(f,'optimization-v4/'+str(f.relative_to(P)))
    with zipfile.ZipFile(package) as z:assert z.testzip() is None
    (M/'package.json').write_text(json.dumps({'filename':package.name,'bytes':package.stat().st_size,'sha256':sha(package),'entries':len(listing)+1,'excludes':['hidden tool/runtime caches','ZIP itself','manifest/package.json'],'crc':'PASS'},indent=2))
    print('V4_PACKAGE',len(listing),'files',len(listing)+1,'ZIP entries',package.stat().st_size,'bytes');print(json.dumps(result,ensure_ascii=False,indent=2))
def verify(archive=True):
    listing=load('manifest/files.json');actual={str(f.relative_to(P)) for f in files()};assert actual==set(listing),(sorted(actual-set(listing)),sorted(set(listing)-actual))
    for n,r in listing.items():assert sha(P/n)==r['sha256'],n
    if not archive:print('V4_EXTRACTED_FILES_VERIFY_PASS',len(listing),'files');return
    pkg=load('manifest/package.json');assert sha(P/pkg['filename'])==pkg['sha256']
    with zipfile.ZipFile(P/pkg['filename']) as z:
        assert z.testzip() is None and len(z.namelist())==pkg['entries']
        for n,r in listing.items():assert hashlib.sha256(z.read('optimization-v4/'+n)).hexdigest()==r['sha256'],n
        assert z.read('optimization-v4/manifest/files.json')==(M/'files.json').read_bytes()
    print('V4_FINAL_VERIFY_PASS',len(listing),'manifested files',pkg['entries'],'ZIP entries; candidate only, not deployed')
if __name__=='__main__':
    if '--historical-verify' in sys.argv:assert historical()['status']=='PASS';print(historical())
    elif '--verify-files' in sys.argv:verify(False)
    elif '--verify' in sys.argv:verify()
    else:finalize();verify()
