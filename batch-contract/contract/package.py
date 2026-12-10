"""Freeze a bounded evidence/contract ZIP. Never includes full source-page prose."""
from pathlib import Path
import json,hashlib,zipfile,sys,datetime
P=Path(__file__).resolve().parent
sha=lambda b:hashlib.sha256(b).hexdigest()
def omitted(f):
 n=str(f.relative_to(P))
 return (n.startswith('sources/') and f.suffix=='.txt') or n in ['free-traffic-capture.json','traffic-capture.json','browser/free-checker-browserling.json','browser/hypestat-browserling.json','browser/similarweb-limit.json','browser/semrush-limit.json','browser/tranco-browserling.json','browser/tranco-textcleaner.json','browser/cleaner-copy-denied.json'] or n.startswith('browser/traffic-search')
def eligible(f):
 n=str(f.relative_to(P))
 return f.is_file() and not any(x in f.relative_to(P).parts for x in ['evidence','review-default','__pycache__']) and n not in ['artifact-manifest.json','contract-bundle.zip','package-result.json']
if '--verify' not in sys.argv:
 body=(P/'sources/editpad-exploding.txt').read_text();assert 'October 2026' in body and 'Visits 510.7K' in body
 chart=json.loads((P/'browser/tranco-chart-existing.json').read_text())
 facts={'source_capture':'public sources only; extracted factual fields plus four quoted words from Editpad analytics page','editpad':{'source_url':'https://analytics.explodingtopics.com/website/editpad.org','exact_excerpts':['October 2026','Visits 510.7K'],'scope':'domain only; devices/channel/visits geography unverified; not ilovenote','raw_text_sha256':sha(body.encode())},'tranco':{'source_url':'https://tranco-list.eu/query','retrieved_at':chart['retrieved_at'],'latest_points':[{'domain':r['label'],**r['data'][0]} for r in chart['chart']['datasets']],'scope':'public domain rank only; not visits or Google/URL rank'}}
 (P/'sources/public-facts.json').write_text(json.dumps(facts,indent=2))
 raw=[f for f in P.rglob('*') if f.is_file() and omitted(f)]
 (P/'local-only-evidence-manifest.json').write_text(json.dumps({'reason':'Public raw captures remain locally readable for reviewer; full page prose/unrelated snippets not redistributed','files':[{'path':str(f.relative_to(P)),'bytes':f.stat().st_size,'sha256':sha(f.read_bytes())} for f in sorted(raw)]},indent=2))
 files=sorted(f for f in P.rglob('*') if eligible(f) and not omitted(f))
 manifest={'version':'batch1-v1','task':'t_d569cc46','scope':'AUTHOR_CONTRACT_CANDIDATE_NOT_PRODUCT_QA','created_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'files':[{'path':str(f.relative_to(P)),'bytes':f.stat().st_size,'sha256':sha(f.read_bytes())} for f in files],'file_count':len(files),'zip_policy':'contract/ prefix, includes this manifest; ZIP and package-result external to avoid recursive hashes','raw_prose_exclusions':len(raw)}
 (P/'artifact-manifest.json').write_text(json.dumps(manifest,indent=2))
 with zipfile.ZipFile(P/'contract-bundle.zip','w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
  for f in files+[P/'artifact-manifest.json']:z.write(f,'contract/'+str(f.relative_to(P)))
manifest=json.loads((P/'artifact-manifest.json').read_text())
with zipfile.ZipFile(P/'contract-bundle.zip') as z:
 assert z.testzip() is None
 assert len(z.infolist())==manifest['file_count']+1
 assert set(z.namelist())=={'contract/'+r['path'] for r in manifest['files']}|{'contract/artifact-manifest.json'}
 for row in manifest['files']:
  b=(P/row['path']).read_bytes();assert len(b)==row['bytes'] and sha(b)==row['sha256'],row['path'];assert z.read('contract/'+row['path'])==b
 assert z.read('contract/artifact-manifest.json')==(P/'artifact-manifest.json').read_bytes()
zipbytes=(P/'contract-bundle.zip').read_bytes();result={'status':'PASS_CONTRACT_PACKAGE_INTEGRITY','files':manifest['file_count'],'zip_entries':manifest['file_count']+1,'zip_bytes':len(zipbytes),'zip_sha256':sha(zipbytes),'local_raw_prose_exclusions':manifest['raw_prose_exclusions'],'product_code_changed':False,'deployed':False,'independent_review':'PENDING_DEFAULT','zip_path':str(P/'contract-bundle.zip')}
if '--verify' not in sys.argv:(P/'package-result.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result))
