"""Functional probes only; isolated headless clipboard transport, not OS certification."""
from pathlib import Path
import os,json,time,shutil,subprocess
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parents[1];E=P/'evidence/power';S=E/'screenshots';S.mkdir(exist_ok=True);T=P/'.zt';T.mkdir(exist_ok=True);os.environ['TMPDIR']='/proc/self/cwd/.zt'
O=os.environ['PREVIEW_ORIGIN'];F=json.loads((P/'power-contract/browser-fixtures.json').read_text());checks=[];shots=[];errors=[];requests=[];owned=set();completed=False
STUB="""window.writes=[];window.mode='ok';window.resolvers=[];window.rejectors=[];window.legacy=[];window.legacyOK=false;window.legacyThrow=false;window.reads=0;window.token=Math.random();
Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText(t){writes.push(t);if(mode==='hold')return new Promise((r,j)=>{resolvers.push(r);rejectors.push(j)});if(mode==='bad')return Promise.reject(Error('denied'));if(mode==='throw')throw Error('throw');return Promise.resolve()},readText(){reads++;return Promise.reject(Error('never'))}}});
document.execCommand=cmd=>{if(cmd==='copy'){legacy.push(getSelection().toString());if(legacyThrow)throw Error('legacy');return legacyOK}return false};
addEventListener('pageshow',e=>console.log('ZALGO_HISTORY:'+JSON.stringify({persisted:e.persisted,token})));"""
def ck(n,v,d=None):
 checks.append({'name':n,'pass':bool(v),'detail':d})
 if not v:print('FAIL',n,d,flush=True)
def shot(p,n):
 f=S/(n+'.png');p.screenshot(path=str(f));shots.append(str(f.relative_to(P)))
def ready(p):p.wait_for_function("()=>document.documentElement.dataset.zalgoReady==='true'")
def go(p):p.goto(O+'/zalgo-text-generator',wait_until='networkidle');ready(p)
def text(p,t):p.locator('#zalgo-input').fill(t)
def raw(p):return p.locator('#zalgo-output').evaluate('(e)=>e.firstChild?.textContent||""')
def state(p):return p.locator('#zalgo-output').get_attribute('data-copy-state')
def settle(p):p.wait_for_function("()=>!document.querySelector('#zalgo-input').disabled")
def intensity(p,n):
 p.locator('#zalgo-intensity').focus();p.keyboard.press('Home')
 for _ in range(n):p.keyboard.press('ArrowRight')
def track():
 rows=[x.strip().split(None,2) for x in subprocess.run(['ps','-eo','pid=,ppid=,args='],capture_output=True,text=True).stdout.splitlines() if len(x.strip().split(None,2))==3]
 ids={int(pid) for pid,ppid,args in rows if 'chrome' in args and '--user-data-dir=/proc/self/cwd/.zt/' in args}
 while True:
  nxt=ids|{int(pid) for pid,ppid,args in rows if int(ppid) in ids}
  if nxt==ids:break
  ids=nxt
 owned.update(ids)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--ozone-platform=headless'])
  try:
   for w,h in [(1440,1000),(390,844),(320,760)]:
    c=b.new_context(viewport={'width':w,'height':h},has_touch=w<500,is_mobile=w<500);c.add_init_script(STUB);p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:requests.append(r.url));go(p);track()
    ck(f'{w}-empty',raw(p)=='' and p.locator('#zalgo-copy').is_disabled() and p.locator('#zalgo-shuffle').is_disabled());shot(p,f'{w}-empty')
    p.locator('#zalgo-example').click();ck(f'{w}-example-literal',p.input_value('#zalgo-input')=='Hello' and raw(p)==F['examples']['low']);p.evaluate('scrollTo(0,0)')
    g=p.evaluate("""() => {const r=s=>{const b=document.querySelector(s).getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,w:b.width,h:b.height}};return {width:innerWidth,scroll:document.documentElement.scrollWidth,copy:r('#zalgo-copy'),input:r('#zalgo-input'),output:r('#zalgo-output'),targets:[...document.querySelectorAll('.zalgo-workbench button,.zalgo-workbench input')].filter(e=>e.getClientRects().length).map(e=>({id:e.id,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}))}}""")
    ck(f'{w}-no-overflow',g['scroll']==w,g);ck(f'{w}-targets44',all(x['w']>=44 and x['h']>=44 for x in g['targets']),g['targets'])
    if w==390:ck('390-copy-scroll-reachable',g['copy']['h']>=44,g)
    shot(p,f'{w}-light-top')
    # literal current screen, not generation hidden in test
    if w<500:p.locator('#zalgo-copy').tap()
    else:p.locator('#zalgo-copy').click()
    settle(p);ck(f'{w}-copy-literal-current',p.evaluate('writes.at(-1)')==F['examples']['low'] and state(p)=='success')
    text(p,'A');ck(f'{w}-dirty-revokes-success',state(p)=='initial');p.locator('#zalgo-shuffle').click();ck(f'{w}-shuffle-literal',raw(p)==F['shuffle']['after'] and p.input_value('#zalgo-input')=='A');p.locator('#zalgo-copy').click();settle(p);ck(f'{w}-shuffle-copy',p.evaluate('writes.at(-1)')==F['shuffle']['after'])
    p.locator('#zalgo-reset').click();ck(f'{w}-reset-keeps-input',p.input_value('#zalgo-input')=='A' and raw(p)==F['shuffle']['before']);intensity(p,0);mixed='A'+F['preserved'];text(p,mixed);ck(f'{w}-zero-exact',raw(p)==mixed)
    p.locator('#zalgo-advanced summary').click();ck(f'{w}-advanced-inline',p.locator('#zalgo-advanced').get_attribute('open') is not None)
    for box in ['above','through','below']:p.locator('[data-direction='+box+']').uncheck()
    intensity(p,3);ck(f'{w}-all-off-identity',raw(p)==mixed)
    for direction in ['above','through','below']:
     p.locator('[data-direction='+direction+']').check();text(p,'A');expected=next(row['expected'].split('\n')[0] for row in F['cases'] if row['intensity']==3 and row['directions']==[direction] and row['seed']==1);ck(f'{w}-{direction}-literal',raw(p)==expected);p.locator('[data-direction='+direction+']').uncheck()
    p.locator('[data-direction=above]').check();text(p,'Above 123');p.evaluate('scrollTo(0,0)');shot(p,f'{w}-high-above')
    # Scroll then check true hit testing; output clipping must not cover a control.
    for selector in ['#zalgo-copy','#zalgo-shuffle','#zalgo-intensity']:
     p.locator(selector).scroll_into_view_if_needed();hit=p.locator(selector).evaluate('(e)=>{const r=e.getBoundingClientRect();const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return top===e||e.contains(top)}');ck(f'{w}-high-hit-{selector}',hit)
    p.locator('#zalgo-reset').click();text(p,'A'+F['preserved']);ck(f'{w}-complex-suffix-preserved',raw(p).endswith(F['preserved']));p.locator('#zalgo-advanced summary').click()
    for t in ['A','A\n','A\n\n','A\n\nB','A é 👩🏽‍💻 中文 العربية\n\n','\n\n']:
     intensity(p,0);text(p,t);p.evaluate("mode='bad';legacyOK=false");p.locator('#zalgo-copy').click();settle(p);ck(f'{w}-denial-{t!r}',state(p)=='failure' and 'Copied.' not in p.locator('#zalgo-status').inner_text());p.locator('#zalgo-select').click();ck(f'{w}-select-exact-{t!r}',p.evaluate('getSelection().toString()')==t and raw(p)==t and state(p)=='selected')
     p.evaluate('legacyOK=true');p.locator('#zalgo-copy').click();settle(p);ck(f'{w}-legacy-tail-{t!r}',p.evaluate('legacy.at(-1)')==t and state(p)=='success')
    # Identity 0 is valid oracle for manual copying external marked text. Also decorated tail path.
    p.locator('#zalgo-reset').click();text(p,'A\n\n');p.evaluate('legacyOK=false');p.locator('#zalgo-copy').click();settle(p);p.locator('#zalgo-select').click();ck(f'{w}-decorated-tail-selected',p.evaluate('getSelection().toString()')==F['shuffle']['before']+'\n\n');shot(p,f'{w}-manual-tail')
    p.locator('#zalgo-shuffle').click();ck(f'{w}-range-retired-on-shuffle',p.evaluate('getSelection().toString()')=='' and p.locator('.result-tail').count()==0)
    p.evaluate("mode='ok'");btn=p.locator('#zalgo-copy');btn.focus();p.keyboard.press('Enter');settle(p);ck(f'{w}-keyboard-enter',state(p)=='success');btn.focus();p.keyboard.press('Space');settle(p);ck(f'{w}-keyboard-space',state(p)=='success')
    n=p.evaluate('writes.length');p.evaluate("document.querySelector('#zalgo-copy').click()");ck(f'{w}-untrusted-no-write',p.evaluate('writes.length')==n)
    p.evaluate("mode='hold'");btn.click();ck(f'{w}-pending-global-lock',p.locator('.zalgo-workbench button:enabled,.zalgo-workbench input:enabled,.zalgo-workbench textarea:enabled').count()==0);n=p.evaluate('writes.length');p.evaluate("document.querySelector('#zalgo-copy').click();document.querySelector('#zalgo-clear').click()");ck(f'{w}-pending-no-second',p.evaluate('writes.length')==n and p.input_value('#zalgo-input')=='A\n\n');p.evaluate('resolvers.at(-1)()');settle(p);p.locator('#zalgo-clear').click();ck(f'{w}-clear-clean',raw(p)=='' and state(p)=='initial')
    text(p,'A');p.evaluate("mode='bad';legacyOK=1");btn.click();settle(p);ck(f'{w}-strict-legacy-not-truthy',state(p)=='failure');p.evaluate('legacyThrow=true');btn.click();settle(p);ck(f'{w}-legacy-throw',state(p)=='failure');p.evaluate("mode='ok';legacyThrow=false");btn.click();settle(p);ck(f'{w}-retry',state(p)=='success')
    intensity(p,1);text(p,'A'*2000);ck(f'{w}-light-long-output',len(raw(p))==8000 and btn.is_enabled());shot(p,f'{w}-max-output');p.locator('#zalgo-input').focus();p.keyboard.press('End');p.keyboard.type('z');ck(f'{w}-boundary-plus-one',p.locator('#zalgo-input').evaluate('(e)=>e.value.length')==2001 and raw(p)=='' and btn.is_disabled());p.locator('#zalgo-clear').click();text(p,'\n'*39);ck(f'{w}-line-boundary',btn.is_enabled());p.locator('#zalgo-input').focus();p.keyboard.press('Control+End');p.keyboard.press('Enter');ck(f'{w}-line-plus-one',btn.is_disabled() and p.input_value('#zalgo-input')=='\n'*40)
    p.locator('#zalgo-reset').click();p.locator('#zalgo-clear').click();text(p,F['unsupported']);ck(f'{w}-unsupported-identity',raw(p)==F['unsupported']);p.locator('#zalgo-shuffle').click();ck(f'{w}-unsupported-shuffle-stable',raw(p)==F['unsupported']);p.locator('#zalgo-clear').click();ck(f'{w}-no-clipboard-read',p.evaluate('reads')==0);ck(f'{w}-no-storage',p.evaluate('localStorage.length===0&&sessionStorage.length===0'));ck(f'{w}-no-input-url',p.url==O+'/zalgo-text-generator')
    for level in [1,2,3,4]:
     p.locator('#zalgo-reset').click();text(p,'Hello World');p.locator('[data-level="'+str(level)+'"]').click();current=raw(p);amount=p.evaluate('(s)=>(s.match(/\\p{M}/gu)||[]).length',current);ck(f'{w}-preset-{level}',p.input_value('#zalgo-intensity')==str(level) and amount>=[0,30,170,490,2810][level]);p.locator('.zalgo-preview-frame').scroll_into_view_if_needed();shot(p,f'{w}-power-{level}');p.locator('#zalgo-copy').click();settle(p);ck(f'{w}-preset-copy-{level}',p.evaluate('writes.at(-1)')==current)
    p.locator('#zalgo-expand').click();ck(f'{w}-enlarge',p.locator('.zalgo-preview-frame').evaluate('(e)=>e.clientHeight')>400);shot(p,f'{w}-power-expanded');p.locator('#zalgo-expand').click()
    text(p,'A'*56);ck(f'{w}-extreme-preflight-reject',raw(p)=='' and p.input_value('#zalgo-input')=='A'*56 and p.locator('#zalgo-copy').is_disabled() and 'lower intensity' in p.locator('#zalgo-status').inner_text());p.locator('[data-level="1"]').click();ck(f'{w}-budget-recover',len(raw(p))==224)
    ck(f'{w}-aria',p.locator('#zalgo-output').get_attribute('aria-labelledby')=='zalgo-output-label' and p.locator('#zalgo-status').get_attribute('role')=='status' and p.locator('#zalgo-input').get_attribute('aria-invalid')=='false');p.locator('.zalgo-examples').scroll_into_view_if_needed();shot(p,f'{w}-examples');ck(f'{w}-literal-visible-examples',p.locator('.zalgo-example').all_text_contents()==['A̴̤͊','Ä̸̷̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̌̂̈̈̇̇̌̂̈̇̂̂̇̈́̇̂̇̈́̇̈̌̈́̌','Ä̷̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̣̮̌̂̈̈̇̇̌̂̈̇̂̂̇̈́̇̂̇̈́̇̈̌̈́̌̌̈́̌̌̂̈́̌̇̇̌̈́̂̂̇̇̈̌̈́̈̈̂̈́̌̈̈́̌̇̌̂̈́̂̇̈́̈̂̌̇̈̈́̇̌̂̇̈̈́̂̂̇̂̇̂̈́̈́̇̈̇̈́̌̂̌̈̇̈̂̂̇̈̂̇̂̌̇̈́̈́̂̈̇̇̌̈̇̇̈̂̈̈́̈́̈́̈́̂̂̂̌̈̈̇̇̈́̂̈́̈̈́̈́̌̇̈̌̇̈́̇̈́̂̌̈̂̌̂̌̈̂̇̌̇̂̌̌̌̇̌̈̇̈́̂̇̇']);track();c.close()
   c=b.new_context(viewport={'width':390,'height':844});c.add_init_script(STUB);p=c.new_page();go(p);cdp=c.new_cdp_session(p);p.locator('#zalgo-input').click();cdp.send('Input.imeSetComposition',{'text':'é','selectionStart':2,'selectionEnd':2});ck('IME-copy-disabled',p.locator('#zalgo-copy').is_disabled());cdp.send('Input.insertText',{'text':'é'});ck('IME-commit',raw(p)=='é' and p.locator('#zalgo-copy').is_enabled());p.evaluate("mode='hold'");p.locator('#zalgo-copy').click();p.wait_for_timeout(10100);ck('real10s-hang-locked',p.locator('#zalgo-input').is_disabled() and 'Waiting for confirmation' in p.locator('#zalgo-status').inner_text());track();c.close()
   c=b.new_context(java_script_enabled=False);p=c.new_page();p.goto(O+'/zalgo-text-generator');ck('noJS-disabled',p.locator('#zalgo-input').is_disabled() and p.locator('#zalgo-copy').is_disabled());ck('noJS-guide',p.locator('noscript').is_visible() and p.locator('.zalgo-example').count()==3);shot(p,'noJS');track();c.close()
  finally:b.close()
  # Both actual navigation branches; ordinary form restoration must be reconciled after pageshow.
  for bf in [False,True]:
   b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,ignore_default_args=['--disable-back-forward-cache'] if bf else [],args=['--no-sandbox','--disable-dev-shm-usage','--ozone-platform=headless'])
   try:
    for w in [1440,390,320]:
     for pending in [False,True]:
      c=b.new_context(viewport={'width':w,'height':844});c.add_init_script(STUB);p=c.new_page();history=[];p.on('console',lambda m:history.append(json.loads(m.text.split(':',1)[1])) if m.text.startswith('ZALGO_HISTORY:') else None);go(p);text(p,'A');intensity(p,3);p.evaluate("mode='hold'" if pending else "mode='ok'");p.locator('#zalgo-copy').click()
      if not pending:settle(p)
      token=p.evaluate('token');history.clear();p.locator('.fancy-header summary').click();p.locator('.fancy-header a[href="/text-cleaner"]').click();p.go_back(wait_until='domcontentloaded');ready(p);p.wait_for_timeout(2000)
      ck(f'back-{bf}-{w}-{pending}-fresh',p.input_value('#zalgo-input')=='' and raw(p)=='' and p.input_value('#zalgo-intensity')=='1' and p.locator('#zalgo-copy').is_disabled() and p.locator('#zalgo-input').is_enabled() and p.evaluate('token')!=token)
      ck(f'back-{bf}-{w}-{pending}-branch',any(x['persisted'] and x['token']==token for x in history) if bf else not any(x['persisted'] for x in history),history.copy());text(p,'A\n\n');p.locator('#zalgo-copy').click();settle(p);ck(f'back-{bf}-{w}-{pending}-usable-copy',p.evaluate('writes.at(-1)')==F['shuffle']['before']+'\n\n');shot(p,f'back-{bf}-{w}-{pending}');track();c.close()
   finally:b.close()
 ck('no-pageerrors',not errors,errors);ck('no-outbound-requests',all(x.startswith(O+'/') for x in requests),requests);completed=True
finally:
 result={'status':'PASS' if completed and checks and all(x['pass'] for x in checks) else 'FAIL','completed':completed,'count':len(checks),'failed':sum(not x['pass'] for x in checks),'checks':checks,'screenshots':shots,'pageerrors':errors,'requests':requests,'scope':'functional clipboard stubs; genuine pointer/tap/keyboard/history in isolated headless; not OS/third-party/real phone certification'};(E/'browser-results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
 time.sleep(.3);lines=subprocess.run(['ps','-eo','pid=,args='],capture_output=True,text=True).stdout.splitlines();remaining=[x for x in lines if x.strip().split() and x.strip().split()[0].isdigit() and int(x.strip().split()[0]) in owned];(E/'browser-cleanup.json').write_text(json.dumps({'owned':sorted(owned),'remaining':remaining,'profile':'ephemeral headless Ozone','CDP':'private pipe','VNC':'untouched'}));shutil.rmtree(T,ignore_errors=True);assert not remaining,remaining
print('ZALGO_CHROME',result['status'],len(checks),'checks',result['failed'],'failed',flush=True)
raise SystemExit(0 if result['status']=='PASS' else 1)
