"""Read-only provenance guard; writes only inside this contract folder."""
from pathlib import Path
import hashlib,json,sys,datetime,os
P=Path(__file__).resolve().parent; ROOT=Path(os.environ.get('BATCH1_UPSTREAM_ROOT',str(P.parents[1]))).resolve()
scopes=['optimization-v4','tool-expansion-research/content-lab']
files=[]
for name in scopes:
 for f in (ROOT/name).rglob('*'):
  if f.is_file() and not any(x in f.parts for x in ['.wrangler','__pycache__']):files.append(f)
for n in ['project-control.md','cf-dev-authorization.md','optimization-v4-task.md','tool-expansion-batch1/task.md']:
 f=ROOT/n
 if f.is_file():files.append(f)
current={str(f.relative_to(ROOT)):{'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'bytes':f.stat().st_size} for f in sorted(set(files))}
f=P/'upstream-lock.json'
if '--verify' in sys.argv:
 old=json.loads(f.read_text())
 assert current==old,'UPSTREAM_CHANGED'
 print('UPSTREAM_UNCHANGED',len(current))
else:
 if f.exists():raise SystemExit('REFUSE_OVERWRITE_LOCK')
 f.write_text(json.dumps(current,indent=2));print('UPSTREAM_LOCKED',len(current))
