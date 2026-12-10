"""One-time V4 provenance snapshot. Never writes outside candidate."""
from pathlib import Path
import json,hashlib,shutil
P=Path(__file__).resolve().parent;R=P.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def main():
    if (P/'evidence/upstream-before.json').exists():raise SystemExit('Snapshot exists; do not reset provenance')
    baseline={str(f.relative_to(R)):sha(f) for d in ['optimization-v3','app','preview','contracts','copy','design','commercial','prd','seo','research'] for f in (R/d).rglob('*') if f.is_file()}
    (P/'evidence/upstream-before.json').write_text(json.dumps(baseline,indent=2))
    records=[]
    for d in ['app','content','contracts','notices','tests','reference']:
        for f in (R/'optimization-v3'/d).rglob('*'):
            if f.is_file():records.append({'path':str(f.relative_to(R/'optimization-v3')),'source':str(f.relative_to(R)),'sha256':sha(f)})
    (P/'evidence/input-snapshot.json').write_text(json.dumps(records,indent=2))
    shutil.rmtree(P/'app/evidence');(P/'app/evidence').mkdir()
    print('V4_SNAPSHOT',len(baseline),'immutable files;',len(records),'source records')
if __name__=='__main__':main()
