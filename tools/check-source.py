from pathlib import Path
import subprocess,json
P=Path(__file__).resolve().parents[1]
for f in [P/'worker-domain.mjs',P/'worker-zalgo.mjs',P/'domain.test.mjs',P/'indexing.test.mjs']:
 subprocess.run(['node','--check',str(f)],check=True)
for name in ['build-power.py','build-zalgo.py','build-fancy.py','build.py','build-v4.py']:
 f=P/name;compile(f.read_text(),str(f),'exec')
c=json.loads((P/'wrangler-domain.jsonc').read_text())
assert c['name']=='invisible-character-dev-preview' and c['main']=='worker-domain.mjs'
assert {(r['pattern'],r['custom_domain']) for r in c['routes']}=={('invisibletextkit.com',True),('www.invisibletextkit.com',True)}
assert c['workers_dev'] is True and c['assets']['run_worker_first'] is True
print('SOURCE_AND_RELEASE_CONFIG_OK')
