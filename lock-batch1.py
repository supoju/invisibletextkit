"""Explicit development lock revision, never invoked by build/test. Review diff first."""
from pathlib import Path
import json,hashlib,sys
P=Path(__file__).resolve().parent
assert sys.argv[1:]==['--accept-reviewed-batch1'], 'Explicit reviewed delta required'
files=['build.py','build-v4.py','worker.mjs','wrangler.jsonc','app/text-style.css']+[str(p.relative_to(P)) for p in (P/'app/src').glob('text-*.mjs')]+[str(p.relative_to(P)) for p in (P/'batch-contract/contract').rglob('*') if p.is_file()]
lock={n:hashlib.sha256((P/n).read_bytes()).hexdigest() for n in sorted(files)}
(P/'batch1-lock.json').write_text(json.dumps(lock,indent=2));print('EXPLICIT_BATCH1_LOCK',len(lock),'files; V4 locks unchanged')
