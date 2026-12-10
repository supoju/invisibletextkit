from pathlib import Path
import json,subprocess,hashlib
P=Path(__file__).resolve().parents[1];E=P/'evidence/zalgo';E.mkdir(exist_ok=True)
cases=[('zero-must-be-identity','zalgo-src/engine.mjs','i<intensity','i<=intensity','zalgo-tests/engine.test.mjs'),('protect-whole-grapheme','zalgo-src/engine.mjs','/^[A-Za-z0-9]$/','/[A-Za-z0-9]/','zalgo-tests/engine.test.mjs'),('pending-must-block-clear','zalgo-src/session.mjs',"if(!available())return false;input='';return update();","input='';return update();",'zalgo-tests/session.test.mjs')]
records=[]
for name,path,old,new,test in cases:
 p=P/path;original=p.read_bytes();assert p.read_text().count(old)==1
 try:
  p.write_text(p.read_text().replace(old,new));syntax=subprocess.run(['node','--check',str(p)],capture_output=True,text=True);assert syntax.returncode==0
  red=subprocess.run(['node',test],cwd=P,capture_output=True,text=True);(E/(name+'-red.log')).write_text(red.stdout+red.stderr);assert red.returncode!=0,name
 finally:p.write_bytes(original)
 green=subprocess.run(['node',test],cwd=P,capture_output=True,text=True);(E/(name+'-green.log')).write_text(green.stdout+green.stderr);assert green.returncode==0,name
 records.append({'name':name,'path':path,'red':red.returncode,'green':green.returncode,'restored_sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'syntax_valid_mutation':True})
(E/'mutations.json').write_text(json.dumps(records,indent=2));print('ZALGO_MUTATIONS_PASS',len(records),'RED->GREEN')
