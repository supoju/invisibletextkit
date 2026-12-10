"""Reuse the existing CDP driver, not its journeys; run on real local workerd."""
from pathlib import Path
import subprocess,os
P=Path(__file__).resolve().parents[1];E=P/'evidence/batch1/recovery';E.mkdir(parents=True,exist_ok=True)
s=(P/'batch-tests/browser.mjs').read_text()
start=s.index(' for(const width of [1365,390,320])')
end=s.index('}catch(error)')
prefix=s[:start].replace("E=path.join(P,'evidence','batch1')","E=path.join(P,'evidence','batch1','recovery')")
prefix=prefix.replace("path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')","path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..')")
harness=E/'harness.mjs';harness.write_text(prefix+(P/'batch-tests/recovery-journeys.js').read_text()+s[end:])
r=subprocess.run(['python3','batch-tests/runtime.py'],cwd=P,env={**os.environ,'BATCH_BROWSER':str(harness),'PYTHONDONTWRITEBYTECODE':'1'},capture_output=True,text=True)
(E/'runtime.log').write_text(r.stdout+r.stderr);print(r.stdout+r.stderr);raise SystemExit(r.returncode)
