"""Explicit new-lock delta, never touches inherited locks; no automatic rescan."""
from pathlib import Path
import json,hashlib,sys,datetime
P=Path(__file__).resolve().parents[1];lock=P/'fancy-lock.json';v=json.loads(lock.read_text());n,reason=sys.argv[1:];assert n in v and n.startswith(('fancy-src/','fancy-contract/','build-fancy.py','worker-fancy.mjs','wrangler-fancy.jsonc'))
old=v[n];new=hashlib.sha256((P/n).read_bytes()).hexdigest();assert new!=old
p=P/'evidence/fancy/explicit-deltas.json';changes=json.loads(p.read_text()) if p.exists() else []
changes.append({'path':n,'old':old,'new':new,'reason':reason,'at':datetime.datetime.now(datetime.timezone.utc).isoformat()});p.write_text(json.dumps(changes,indent=2));v[n]=new;lock.write_text(json.dumps(v,indent=2));print('EXPLICIT_FANCY_DELTA',n)
