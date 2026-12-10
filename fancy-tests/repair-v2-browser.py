"""Two independent review P1 regressions. Exact raw strings; no trim or altered oracle."""
from pathlib import Path
import os,json,sys,time,shutil
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parents[1];E=P/'evidence/fancy/repair-v2';E.mkdir(parents=True,exist_ok=True)
os.environ['TMPDIR']='/proc/self/cwd/.ct';(P/'.ct').mkdir(exist_ok=True)
O=os.environ['PREVIEW_ORIGIN'];rows=[];shots=[];errors=[];L=json.loads((P/'fancy-contract/literals.json').read_text())
STUB="""window.writes=[];window.mode='ok';window.resolvers=[];window.legacy=[];window.legacyOK=true;window.token=Math.random();window.events=[];
Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText(t){writes.push(t);if(mode==='hold')return new Promise(r=>resolvers.push(r));if(mode==='bad')return Promise.reject(Error());return Promise.resolve()}}});
document.execCommand=cmd=>{if(cmd==='copy')legacy.push(getSelection().toString());return legacyOK};
addEventListener('pageshow',e=>{events.push({persisted:e.persisted,t:performance.now()});console.log('FANCY_REPAIR_HISTORY:'+JSON.stringify({persisted:e.persisted,token}));});"""
def ck(name,value,detail=None):rows.append({'name':name,'pass':bool(value),'detail':detail})
def ready(page):page.wait_for_function("document.documentElement.dataset.fancyReady==='true'")
def shot(page,name):
 f=E/(name+'.png');page.screenshot(path=str(f));shots.append(str(f.relative_to(P)))
with sync_playwright() as pw:
 for bfcache in [False,True]:
  b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,ignore_default_args=['--disable-back-forward-cache'] if bfcache else [],args=['--no-sandbox','--ozone-platform=headless','--disable-dev-shm-usage'])
  try:
   for width in [1440,390,320]:
    c=b.new_context(viewport={'width':width,'height':844});c.add_init_script(STUB);page=c.new_page();history=[];page.on('console',lambda m:history.append(json.loads(m.text.split(':',1)[1])) if m.text.startswith('FANCY_REPAIR_HISTORY:') else None);page.on('pageerror',lambda e:errors.append(str(e)));page.goto(O+'/fancy-text-generator');ready(page)
    for text,expected in [('h','ℎ'),('h\n','ℎ\n'),('h\n\n','ℎ\n\n'),('h\n\nX','ℎ\n\n𝑋'),('h\nX\n','ℎ\n𝑋\n'),('h é 👩🏽‍💻 中文 العربية\n\n','ℎ é 👩🏽‍💻 中文 العربية\n\n'),('\n','\n')]:
     page.locator('#fancy-input').fill(text);page.locator('[data-select=italic]').click()
     d=page.evaluate("({raw:document.querySelector('#preview-italic').firstChild.textContent,selected:getSelection().toString(),status:document.querySelector('[data-style=italic]').dataset.copyState})")
     ck(f'{bfcache}-{width}-manual-{text!r}',d['raw']==expected and d['selected']==expected and d['status']=='selected',d)
     if text=='h\n\n':shot(page,f'tail-{bfcache}-{width}')
     page.evaluate("mode='bad';legacyOK=true");page.locator('[data-copy=italic]').click();page.wait_for_function("!document.querySelector('#fancy-input').disabled")
     d=page.evaluate("({last:legacy.at(-1),status:document.querySelector('[data-style=italic]').dataset.copyState})")
     ck(f'{bfcache}-{width}-legacy-{text!r}',d.get('last')==expected and d['status']=='success',d)
     page.evaluate('legacyOK=false');page.locator('[data-copy=italic]').click();page.wait_for_function("!document.querySelector('#fancy-input').disabled");ck(f'{bfcache}-{width}-legacy-reject-{text!r}',page.locator('[data-style=italic]').get_attribute('data-copy-state')=='failure')
     page.locator('[data-select=italic]').click();ck(f'{bfcache}-{width}-denial-manual-{text!r}',page.evaluate('getSelection().toString()')==expected)
    page.locator('#more-styles').click()
    for sid,oracle in L['outputs'].items():
     text=L['input']+L['preserved']+'\n\n';expected=oracle+L['preserved']+'\n\n';page.locator('#fancy-input').fill(text)
     page.evaluate("mode='ok'");page.locator('[data-copy='+sid+']').click();page.wait_for_function("!document.querySelector('#fancy-input').disabled");ck(f'{bfcache}-{width}-{sid}-modern-tail',page.evaluate('writes.at(-1)')==expected)
     page.evaluate("mode='bad';legacyOK=true");page.locator('[data-copy='+sid+']').click();page.wait_for_function("!document.querySelector('#fancy-input').disabled");ck(f'{bfcache}-{width}-{sid}-legacy-tail',page.evaluate('legacy.at(-1)')==expected and page.locator('[data-style='+sid+']').get_attribute('data-copy-state')=='success')
     page.locator('[data-select='+sid+']').click();ck(f'{bfcache}-{width}-{sid}-manual-tail',page.evaluate('getSelection().toString()')==expected)
    # Navigation by actual same-tab link, with/without pending clipboard.
    for pending in [False,True]:
     page.goto(O+'/fancy-text-generator');ready(page);page.locator('#fancy-input').fill('Next');page.evaluate("mode='hold'" if pending else "mode='ok'");page.locator('[data-copy=bold]').click()
     if not pending:page.wait_for_function("document.querySelector('[data-style=bold]').dataset.copyState==='success'")
     token=page.evaluate('token');history.clear();page.locator('header a[href="/text-cleaner"]').click();page.go_back(wait_until='domcontentloaded');ready(page);page.wait_for_timeout(300)
     d=page.evaluate("({value:document.querySelector('#fancy-input').value,disabled:document.querySelector('#fancy-input').disabled,copyDisabled:document.querySelector('[data-copy=bold]').disabled,preview:document.querySelector('#preview-bold').textContent,state:document.querySelector('[data-style=bold]').dataset.copyState,token,events,writes})")
     d['history_events']=history.copy();ck(f'{bfcache}-{width}-{pending}-history-reset',d['value']=='' and not d['disabled'] and d['copyDisabled'] and d['preview']=='𝐇𝐞𝐥𝐥𝐨 𝟏𝟐𝟑' and d['state']=='ready' and d['token']!=token,d)
     ck(f'{bfcache}-{width}-{pending}-actual-history-branch',any(x['persisted'] and x['token']==token for x in history) if bfcache else not any(x['persisted'] for x in history),history.copy())
     shot(page,f'back-{bfcache}-{width}-{pending}')
     page.wait_for_timeout(800);ck(f'{bfcache}-{width}-{pending}-stable-reset',page.input_value('#fancy-input')=='')
     page.locator('#fancy-input').fill('After');page.locator('[data-copy=italic]').click();page.wait_for_function("!document.querySelector('#fancy-input').disabled")
     ck(f'{bfcache}-{width}-{pending}-new-copy',page.evaluate("writes.at(-1)")=='𝐴𝑓𝑡𝑒𝑟' and page.locator('[data-style=italic]').get_attribute('data-copy-state')=='success')
    c.close()
  finally:b.close()
ck('no-pageerrors',not errors,errors)
r={'status':'PASS' if all(x['pass'] for x in rows) else 'FAIL','checks':rows,'count':len(rows),'failed':sum(not x['pass'] for x in rows),'screenshots':shots,'scope':'Real isolated Chrome pointer clicks + actual history; clipboard transport controlled stub, not OS certification'}
(E/'browser-results.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps({'status':r['status'],'count':r['count'],'failed':r['failed'],'failures':[x for x in rows if not x['pass']]},ensure_ascii=False,indent=2))
shutil.rmtree(P/'.ct',ignore_errors=True)
sys.exit(0 if r['status']=='PASS' else 1)
