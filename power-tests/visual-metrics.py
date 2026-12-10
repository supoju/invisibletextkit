"""Same-font pixel extent regression. REAL engine payloads, no synthetic effect text."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json,subprocess
P=Path(__file__).resolve().parents[1];E=P/'evidence/power';E.mkdir(parents=True,exist_ok=True)
engine=os.environ.get('VISUAL_ENGINE','./power-src/engine.mjs')
script="import {generate} from "+json.dumps(engine)+";console.log(JSON.stringify([1,2,3,4].flatMap(intensity=>[1,42,4294967295].map(seed=>({intensity,seed,...generate('Hello World',{intensity,seed})})))));"
rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=P,text=True));checks=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--no-sandbox','--ozone-platform=headless'])
 try:
  page=b.new_page();result=page.evaluate('''rows=>{let ctx=document.createElement('canvas').getContext('2d');ctx.font='16px system-ui';return rows.map(r=>{let m=ctx.measureText(r.text);return {...r,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent,pixelHeight:m.actualBoundingBoxAscent+m.actualBoundingBoxDescent}})}''',rows)
  for row in result:
   threshold={1:35,2:40,3:120,4:800}[row['intensity']];passed=row['pixelHeight']<=threshold if row['intensity']==1 else row['pixelHeight']>=threshold
   checks.append({'level':row['intensity'],'seed':row['seed'],'height':row['pixelHeight'],'threshold':threshold,'pass':passed})
 finally:b.close()
receipt={'status':'PASS' if all(x['pass'] for x in checks) else 'FAIL','checks':checks,'count':len(checks),'failed':sum(not x['pass'] for x in checks),'rows':result,'engine':engine,'scope':'Chrome canvas actualBoundingBox 16px system-ui same font as native product; additional real product screenshots mandatory'}
name=os.environ.get('VISUAL_RECEIPT','visual-metrics.json');(E/name).write_text(json.dumps(receipt,ensure_ascii=True,indent=2));print(json.dumps({k:v for k,v in receipt.items() if k!='rows'}));raise SystemExit(0 if receipt['status']=='PASS' else 1)
