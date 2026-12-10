"""Extend inherited local runtime harness, preserve original test as provenance."""
from pathlib import Path
import os
P=Path(__file__).resolve().parents[1]
s=(P/'tests/runtime.py').read_text()
s=s.replace("P/'routes.json'","P/'routes-batch1.json'")
s=s.replace("('robots.txt','text/plain')", "('robots.txt','text/plain'),('text-style.css','text/css'),('text-ui.mjs','text/javascript'),('text-range.mjs','text/javascript'),('text-engine.mjs','text/javascript'),('text-session.mjs','text/javascript'),('text-controller.mjs','text/javascript'),('text-copy.mjs','text/javascript')")
s=s.replace("'/%2f..%2fack.md'", "'/%2f..%2fack.md','/es/text-cleaner','/text-repeater/100','/tools'")
s=s.replace("['node','tests/browser.mjs']", "['node',os.environ.get('BATCH_BROWSER','batch-tests/browser.mjs')]")
exec(compile(s,str(P/'batch-tests/runtime.py'),'exec'),{'__file__':str(P/'batch-tests/runtime.py'),'__name__':'__main__','os':os})
