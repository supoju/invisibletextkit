"""Real source mutation must go RED; restore exact bytes and re-run GREEN."""
from pathlib import Path
import subprocess,json,hashlib
P=Path(__file__).resolve().parents[1];E=P/'evidence/power';f=P/'power-src/engine.mjs';original=f.read_bytes();before=hashlib.sha256(original).hexdigest();records=[]
try:
 s=original.decode();needle='const count=lo+state%(hi-lo+1);';assert s.count(needle)==1
 f.write_text(s.replace(needle,'const count=Math.min(3,lo+state%(hi-lo+1));'))
 red=subprocess.run(['node','power-tests/engine.test.mjs'],cwd=P,capture_output=True,text=True);(E/'mutation-density-red.log').write_text(red.stdout+red.stderr);records.append({'mutation':'cap per direction3','exit':red.returncode});assert red.returncode==1
finally:f.write_bytes(original)
assert hashlib.sha256(f.read_bytes()).hexdigest()==before
green=subprocess.run(['node','power-tests/engine.test.mjs'],cwd=P,capture_output=True,text=True);(E/'mutation-restored-green.log').write_text(green.stdout+green.stderr);assert green.returncode==0
(E/'mutation.json').write_text(json.dumps({'status':'PASS','before':before,'after':hashlib.sha256(f.read_bytes()).hexdigest(),'records':records,'restored_green_exit':green.returncode},indent=2));print('POWER_MUTATION_RED_RESTORED_GREEN')
