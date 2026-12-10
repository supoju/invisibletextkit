from pathlib import Path
import subprocess,os
P=Path(__file__).resolve().parents[1]
for args in [['public'],['production'],['preview','--origin','https://example.com'],['preview','unexpected']]:
 r=subprocess.run(['python3','build.py',*args],cwd=P,env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1'},capture_output=True,text=True)
 assert r.returncode!=0 and 'REJECT_' in r.stdout+r.stderr,(args,r.returncode,r.stdout,r.stderr)
print('PASS_MODE_ORIGIN_FAIL_CLOSED')
