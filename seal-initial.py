from pathlib import Path
import json,hashlib
P=Path(__file__).resolve().parent
# Preserve original Worker and config. Versioned entrypoints only.
s=(P/'worker.mjs').read_text().replace("from './route-data.mjs'","from './routes-fancy.mjs'")
s=s.replace("const assets=new Set([","const assets=new Set(['fancy-unicode-license.txt',"+''.join(repr('fancy/'+p.name)+',' for p in sorted((P/'fancy-src').iterdir()) if p.suffix in ['.mjs','.css'])+"'fancy/copy.mjs',")
s=s.replace("targetFile==='robots.txt'","targetFile.endsWith('.txt')")
(P/'worker-fancy.mjs').write_text(s)
conf=json.loads((P/'wrangler.jsonc').read_text());conf['main']='worker-fancy.mjs';conf['build']['command']='PYTHONDONTWRITEBYTECODE=1 python3 build-fancy.py preview';(P/'wrangler-fancy.jsonc').write_text(json.dumps(conf,indent=2))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
files=[p for name in ['fancy-src','fancy-contract'] for p in (P/name).rglob('*') if p.is_file()]+[P/n for n in ['build-fancy.py','worker-fancy.mjs','wrangler-fancy.jsonc']]
assert not (P/'fancy-lock.json').exists(),'Initial seal only, explicit delta required for later edits'
(P/'fancy-lock.json').write_text(json.dumps({str(p.relative_to(P)):sha(p) for p in files},indent=2));print('INITIAL_FANCY_SEAL',len(files))
