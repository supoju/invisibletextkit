"""One-time import of already accepted R7 regression tests, path-only adaptation."""
from pathlib import Path
import json,hashlib,difflib
P=Path(__file__).resolve().parents[1];S=Path('/home/projects/invisible-character-planning/tool-expansion-batch1/user-journey-r7/repair-round1');T=P/'fancy-r7-regression';T.mkdir(exist_ok=True);R=P/'fancy-r7-regression/reference';R.mkdir(exist_ok=True)
files=['regression-tests/engine-v21.test.mjs','regression-tests/semantics.mjs','regression-tests/browser-v21.mjs','regression-tests/input-guard-browser.mjs','regression-tests/ownership-v21.mjs','duplicate-edit.test.mjs','render-regression.test.mjs']
rows=[]
for name in files:
 src=(S/name).read_text();out=src.replace("'../candidate/","'../").replace("'../candidate'","'..'").replace("'./candidate/","'../")
 out=out.replace("E=path.join(P,'evidence','batch1')","E=path.join(P,'evidence','fancy','r7-regression')")
 for needle in ["E=path.join(P,'evidence','input-guard')","E=path.join(P,'evidence','ownership')"]:out=out.replace(needle,needle.replace("'evidence',","'evidence','fancy',"))
 (R/Path(name).name).write_text(src);(T/Path(name).name).write_text(out)
 rows.append({'source':str(S/name),'original_sha256':hashlib.sha256(src.encode()).hexdigest(),'adapted_file':str((T/Path(name).name).relative_to(P)),'adapted_sha256':hashlib.sha256(out.encode()).hexdigest(),'delta':'path/evidence destinations only; no test removal, expected value or threshold change'})
 (T/(Path(name).name+'.diff')).write_text(''.join(difflib.unified_diff(src.splitlines(True),out.splitlines(True),fromfile='accepted-r7/'+name,tofile='fancy-r7-regression/'+Path(name).name)))
(T/'import-manifest.json').write_text(json.dumps(rows,indent=2));print('R7_REGRESSION_IMPORTED',len(rows),'path-only adaptations')
