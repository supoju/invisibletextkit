"""Exercise portable contract replay in a fresh, private directory, not a product build."""
from pathlib import Path
import tempfile,shutil,subprocess,os,json,hashlib,sys
P=Path(__file__).resolve().parent; ROOT=P.parents[1]
skip={'contract-bundle.zip','artifact-manifest.json','package-result.json','isolation-result.json'}
files=[f for f in P.rglob('*') if f.is_file() and f.name not in skip and not any(x in f.relative_to(P).parts for x in ['evidence','review-default','__pycache__'])]
before={str(f.relative_to(P)):hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
with tempfile.TemporaryDirectory(prefix='contract-isolation-',dir=P/'evidence') as d:
 D=Path(d)
 for f in files:
  target=D/f.relative_to(P);target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(f,target)
 env={**os.environ,'BATCH1_UPSTREAM_ROOT':str(ROOT),'PYTHONDONTWRITEBYTECODE':'1'}
 run=subprocess.run([sys.executable,str(D/'validate-package.py')],cwd=D,env=env,capture_output=True,text=True,timeout=240)
 assert run.returncode==0,run.stdout+run.stderr
 actual=json.loads(run.stdout);assert actual['core']['core_cases']==74 and actual['core']['diff_cases']==11 and actual['copy']['traces']==14
 isolated_path=str(D)
for name,h in before.items():assert hashlib.sha256((P/name).read_bytes()).hexdigest()==h,name
assert not Path(isolated_path).exists()
result={'status':'PASS_PORTABLE_CONTRACT_ONLY','copied_files':len(files),'source_hashes_unchanged':True,'temporary_tree_removed':True,'core_cases':actual['core']['core_cases'],'diff_cases':actual['core']['diff_cases'],'copy_traces':actual['copy']['traces'],'product_build':'NOT_RUN','product_sut':'NOT_RUN','stdout':run.stdout,'stderr':run.stderr}
(P/'isolation-result.json').write_text(json.dumps(result,indent=2));print(json.dumps({k:v for k,v in result.items() if k not in ['stdout','stderr']}))
