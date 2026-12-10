"""Explicit content freeze, not run implicitly by builds."""
from pathlib import Path
import hashlib,json
P=Path(__file__).resolve().parent
if __name__=='__main__':
    files=[P/'content'/f'{l}.json' for l in ['en','pt-BR','id','es','hi','ja']]+[P/'routes.json',P/'spec.md']
    values={str(f.relative_to(P)):hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
    (P/'content/freeze-lock.json').write_text(json.dumps(values,indent=2))
    sources=['app/src/core.mjs','app/src/controller.mjs','app/src/ui.mjs','app/style.css','contracts/schemas.json','contracts/qa-fixtures.json','contracts/v4-contract.json','contracts/v4-journeys.json']
    (P/'content/implementation-lock.json').write_text(json.dumps({n:hashlib.sha256((P/n).read_bytes()).hexdigest() for n in sources},indent=2))
    print('FROZEN',len(values),'inputs')
