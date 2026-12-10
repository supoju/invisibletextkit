"""Small render/selection hypothesis experiment; not product acceptance."""
from pathlib import Path
import os,json,shutil
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parents[1];E=P/'evidence/fancy/repair-v2';os.environ['TMPDIR']='/proc/self/cwd/.ct';(P/'.ct').mkdir(exist_ok=True)
rows=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--no-sandbox','--ozone-platform=headless'])
 try:
  page=b.new_page();page.set_content('<main></main>')
  for display in ['block','inline','inline-block']:
   for payload in ['ℎ','ℎ\n','ℎ\n\n','\n','ℎ\n𝑋\n','ℎ é 👩🏽‍💻 中文 العربية\n\n']:
    d=page.evaluate('''([display,payload])=>{const pre=document.createElement('pre');pre.style.whiteSpace='pre-wrap';const node=document.createTextNode(payload),marker=document.createElement('span');marker.style.display=display;marker.style.userSelect='none';marker.textContent='End of result';pre.append(node,marker);document.querySelector('main').replaceChildren(pre);const r=document.createRange();r.setStart(node,0);r.setEnd(node,payload.length);const s=getSelection();s.removeAllRanges();s.addRange(r);return {payload,display,selected:s.toString(),exact:s.toString()===payload};}''',[display,payload]);rows.append(d)
 finally:b.close()
(E/'range-hypotheses.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2));print(json.dumps(rows,ensure_ascii=False,indent=2));shutil.rmtree(P/'.ct',ignore_errors=True)
