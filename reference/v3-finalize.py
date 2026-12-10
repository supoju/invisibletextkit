"""Finalize local evidence/asset ledger/package; no product mutation or deployment."""
from pathlib import Path
import json,hashlib,subprocess,datetime,zipfile,sys
P=Path(__file__).resolve().parent;R=P.parent;M=P/'manifest';E=P/'evidence'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def load(path):return json.loads((P/path).read_text())
def current_upstream():return {str(f.relative_to(R)):sha(f) for f in R.rglob('*') if f.is_file() and not f.is_relative_to(P)}
def files():return sorted(f for f in P.rglob('*') if f.is_file() and not any(part.startswith('.') for part in f.relative_to(P).parts) and f.suffix not in ['.zip','.pyc'] and str(f.relative_to(P)) not in ['manifest/files.json','manifest/package.json'])
def finalize():
    M.mkdir(exist_ok=True)
    before=load('evidence/upstream-before.json');after=current_upstream()
    changed=[k for k,v in before.items() if after.get(k)!=v];added=sorted(set(after)-set(before));removed=sorted(set(before)-set(after))
    assert not changed and not added and not removed,(changed,added,removed)
    ps=subprocess.run(['ps','-eo','pid,ppid,args'],capture_output=True,text=True,check=True).stdout
    browser_remnants=[]
    for line in ps.splitlines()[1:]:
        fields=line.split(None,2)
        if len(fields)==3 and fields[2].startswith('/opt/google/chrome/chrome') and str(P/'.v3-chrome-') in fields[2]:browser_remnants.append(line)
    assert not browser_remnants,browser_remnants
    cleanup=load('evidence/browser-cleanup.json');runtime=load('evidence/runtime-cleanup.json')
    assert cleanup['chromeExited'] and cleanup['profileRemoved'] and runtime['exited'] and runtime['runtimeStateRemoved']
    for pid in [cleanup['chromePid'],runtime['pid']]:assert not (Path('/proc')/str(pid)).exists(),pid
    integrity={'readonly_files':len(before),'changed':changed,'added':added,'removed':removed,'temporaryChromeProcesses':browser_remnants,'browserCleanup':cleanup,'runtimeCleanup':runtime,'status':'PASS'}
    (M/'integrity.json').write_text(json.dumps(integrity,indent=2))
    static=load('evidence/static-results.json');browser=load('evidence/browser-results.json');http=load('evidence/http-results.json');gate=load('evidence/gate-result.json');seo=load('evidence/seo-metrics.json');mutations=load('app/evidence/mutations.json')
    assert all(x['exit']==0 for x in gate['commands']);assert all(m['red'] and m['exit_code']!=0 for m in mutations)
    assert not browser['errors'] and not browser['external'] and browser['osClipboardUsed'] is False
    assert len(browser['screenshots'])==len(set(browser['screenshots']))
    for name in browser['screenshots']:assert (E/name).is_file()
    build=load('build-manifest.json');actual={str(f.relative_to(P/'dist')):sha(f) for f in (P/'dist').rglob('*') if f.is_file()};assert actual==build['files']
    snapshots={r['path']:r for r in load('evidence/input-snapshot.json')}
    supplements=[]
    for target,source in [('contracts/unicode-3164-row.txt','contracts/unicode-3164-row.txt'),('contracts/unicode-readme.txt','contracts/unicode-readme.txt'),('contracts/unicode-retrieval.json','contracts/unicode-retrieval.json'),('notices/source-review-input.md','preview/deploy-v2/isolated/preview/source-review-input.md')]:
        assert sha(P/target)==sha(R/source),target
        row={'path':target,'source':source,'sha256':sha(P/target)};supplements.append(row);snapshots[target]=row
    (E/'supplemental-inputs.json').write_text(json.dumps(supplements,indent=2))
    ledger=[]
    candidates=[*sorted((P/'dist').rglob('*')),*sorted((P/'content').glob('*.json')),*sorted((P/'app/src').glob('*.mjs')),P/'app/style.css',*sorted((P/'notices').glob('*')),*sorted((P/'contracts').glob('*'))]
    for f in candidates:
        if not f.is_file():continue
        rel=str(f.relative_to(P));source=rel;author='content-lab V3; project-owned original work';boundary='Owner-authorized internal candidate; no automatic public open-source/redistribution grant'
        if rel in snapshots:source=snapshots[rel]['source'];author='historical project author / Unicode for source facts'
        if rel=='notices/license.raw' or f.name=='UNICODE-LICENSE.txt':author='Unicode, Inc.';boundary='Current V3 notice retained verbatim; historical Unicode14 applicability UNKNOWN'
        if rel.startswith('dist/'):
            if f.name in ['core.mjs','controller.mjs','ui.mjs']:source='app/src/'+f.name
            elif f.name=='copy.mjs':source='content/{en,pt-BR,id,es,hi,ja}.json tool/inspector blocks; build.py'
            elif f.name=='style.css':source='app/style.css; original design/source/style.css tokens and authorized V3 layout'
            elif f.suffix=='.html':source='build.py + routes.json + locale content; terms also embeds notices/license.raw'
            else:source='build.py'
        ledger.append({'path':rel,'bytes':f.stat().st_size,'sha256':sha(f),'source':source,'author':author,'license_boundary':boundary,'third_party_runtime_requests':False,'withdrawal':'Remove candidate and rebuild; no remote update performed'})
    (M/'assets.json').write_text(json.dumps(ledger,ensure_ascii=False,indent=2))
    result={'task':'t_263b910e','implementer':'content-lab','status':'NEEDS_REVIEW','local_gate':'PASS_AUTHOR_CANDIDATE_ONLY','qa_go':False,'production_go':False,'deployed':False,'pushed':False,'commit':None,'origin':build['origin'],'candidate':str(P),'routes':len(load('routes.json')),'locales':list(dict.fromkeys(r['locale'] for r in load('routes.json'))),'locale_blocks_per_language':{l:len(load('content/'+l+'.json')['blocks']) for l in ['en','pt-BR','id','es','hi','ja']},'dist_files':len(actual),'unit_tests':static['unit_tests'],'schema_outputs':static['complete_schema_outputs'],'worker_tests':static['worker_tests'],'guard_negatives':len(static['guard_negatives']),'source_mutations_red':len(mutations),'isolated_rebuild_assets':static['isolated_rebuild_assets'],'http_requests':http['count'],'chrome_assertion_groups':len(browser['checks']),'screenshots_original':len(browser['screenshots']),'screenshots_derived':2,'visual_review':'evidence/visual-review.md','english_main_words':seo['word_counts']['main'],'english_article_words':seo['word_counts']['article'],'english_faq_words':seo['word_counts']['faq'],'main_cta_390':[{'locale':g['locale'],**g['first']} for g in browser['geometry'] if g['width']==390],'js_gzip_bytes':static['js_gzip_bytes'],'css_bytes':static['css_bytes'],'readonly_files_unchanged':len(before),'P0':[],'P1':[],'P2':['model translations, no native-speaker human review','Firefox/WebKit/physical phone/screen reader untested','OS clipboard and receiving platforms untested','historical Unicode14 applicability UNKNOWN','operator legal identity/email delivery and CF account retention/residency not independently verified','data favicon; no new brand asset','local workerd date override; target dry-run date unchanged','independent review and future dev deployment/online smoke pending'],'os_clipboard_used':False,'analytics':False,'oauth':False,'unicode_historical_status':'UNKNOWN_UNCHANGED','finishedAtUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'report_sha256':sha(P/'report.md'),'handoff_sha256':sha(P/'handoff.md'),'commands':'evidence/commands.json'}
    (M/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
    listing={str(f.relative_to(P)):{'bytes':f.stat().st_size,'sha256':sha(f)} for f in files()}
    (M/'files.json').write_text(json.dumps(listing,ensure_ascii=False,indent=2))
    package=P/'optimization-v3-candidate.zip'
    with zipfile.ZipFile(package,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for f in files()+[M/'files.json']:z.write(f,'optimization-v3/'+str(f.relative_to(P)))
    with zipfile.ZipFile(package) as z:assert z.testzip() is None
    (M/'package.json').write_text(json.dumps({'filename':package.name,'bytes':package.stat().st_size,'sha256':sha(package),'entries':len(listing)+1,'excludes':['.wrangler/tool caches','transient profiles','package itself','manifest/package.json'],'crc':'PASS'},indent=2))
    print(json.dumps(result,ensure_ascii=False,indent=2));print('PACKAGE',package.stat().st_size,'bytes;',len(listing),'manifested files')
def verify():
    listing=load('manifest/files.json')
    for name,record in listing.items():assert sha(P/name)==record['sha256'],name
    pkg=load('manifest/package.json');assert sha(P/pkg['filename'])==pkg['sha256']
    with zipfile.ZipFile(P/pkg['filename']) as z:
        assert z.testzip() is None;assert len(z.namelist())==pkg['entries']
        for name,record in listing.items():assert hashlib.sha256(z.read('optimization-v3/'+name)).hexdigest()==record['sha256'],name
    assert current_upstream()==load('evidence/upstream-before.json')
    print('FINAL_VERIFY_PASS',len(listing),'files;',pkg['entries'],'ZIP entries;',len(current_upstream()),'readonly unchanged')
if __name__=='__main__':
    if '--verify' in sys.argv:verify()
    else:finalize();verify()
