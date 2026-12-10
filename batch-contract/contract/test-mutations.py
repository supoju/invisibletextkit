"""Real-file mutation tests for the contract validator, not product-source QA."""
from pathlib import Path
import json,subprocess,sys,hashlib,copy,datetime
P=Path(__file__).resolve().parent
M=P/'evidence/mutation-candidates';M.mkdir(parents=True,exist_ok=True)
load=lambda n:json.loads((P/n).read_text())
core=load('fixtures/core.json');diff=load('fixtures/diff.json');routes=load('route-contract.json');contract=load('data-contract.json')
original={n:hashlib.sha256((P/n).read_bytes()).hexdigest() for n in ['fixtures/core.json','fixtures/diff.json','route-contract.json','data-contract.json']}
mutations=[]
def add(id,kind,data,mutator):
 d=copy.deepcopy(data);mutator(d);mutations.append((id,kind,d))
def case(d,id):return next(c for c in d['cases'] if c['id']==id)
add('tail-separator','core',core,lambda d:case(d,'R-THREE')['expected'].__setitem__('text','Hi Hi Hi '))
add('trailing-newline','core',core,lambda d:case(d,'C-KEEP-TAIL')['expected'].__setitem__('text','A'))
add('erase-nbsp','core',core,lambda d:case(d,'C-BLANK-NBSP')['expected'].__setitem__('text',''))
add('wrong-byte-count','core',core,lambda d:case(d,'R-EMOJI')['expected'].__setitem__('utf8_bytes',23))
add('unknown-output-key','core',core,lambda d:case(d,'R-ONE')['expected'].__setitem__('extra',True))
add('count-coercion','core',core,lambda d:case(d,'R-N4')['expected'].update(ok=True,text='x',utf16_units=1,utf8_bytes=1,changed=False))
add('diff-longline-no-summary','diff',diff,lambda d:case(d,'D-LONG-PLUS1')['expected'].__setitem__('mode','inline'))
add('diff-node-overflow','diff',diff,lambda d:case(d,'D-REMOVE')['expected']['segments'].extend([{'kind':'inserted','text':'x'}]*6))
add('noindex-off','routes',routes,lambda d:d.__setitem__('noindex',False))
add('fake-translation','routes',routes,lambda d:d['new_routes'][0].__setitem__('locale','es'))
add('route-count','routes',routes,lambda d:d.__setitem__('total_canonical_routes',28))
add('output-byte-budget','contract',contract,lambda d:d['repeater'].__setitem__('output_utf8_max',999999))
add('cleaner-byte-budget','contract',contract,lambda d:d['cleaner'].__setitem__('input_utf8_max',999999))
add('deploy-allowed','contract',contract,lambda d:d['permissions'].__setitem__('deploy',True))
add('timeout-unlock','contract',contract,lambda d:d['copy'].__setitem__('timeout_unlock',True))
add('clipboard-read','contract',contract,lambda d:d['copy'].__setitem__('clipboard_read',True))
results=[]
for id,kind,data in mutations:
 f=M/(id+'.json');f.write_text(json.dumps(data,ensure_ascii=True))
 r=subprocess.run([sys.executable,str(P/'validate-contract.py'),'--'+kind,str(f)],cwd=P,capture_output=True,text=True,timeout=60)
 row={'id':id,'kind':kind,'exit_code':r.returncode,'output':r.stdout.strip(),'stderr':r.stderr[:300],'candidate_sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'rejected':r.returncode==1 and r.stdout.startswith('REJECT_CONTRACT ')}
 results.append(row);f.unlink()
 if not row['rejected']:raise AssertionError(row)
for n,h in original.items():assert hashlib.sha256((P/n).read_bytes()).hexdigest()==h
r=subprocess.run([sys.executable,str(P/'validate-contract.py')],cwd=P,capture_output=True,text=True,timeout=60);assert r.returncode==0,r.stdout
report={'status':'PASS_CONTRACT_MUTATIONS_ONLY','count':len(results),'results':results,'restored_green':json.loads(r.stdout),'originals_unchanged':True,'product_source_mutations':'NOT_RUN','timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat()}
(P/'mutation-result.json').write_text(json.dumps(report,indent=2));print(json.dumps({k:v for k,v in report.items() if k!='results'}))
