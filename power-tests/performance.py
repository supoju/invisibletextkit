"""Native trusted Ozone clipboard/key routes, no Selection instrumentation in timings."""
from pathlib import Path
import os,json,time,shutil
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parents[1];E=P/'evidence/power';E.mkdir(exist_ok=True,parents=True);O=os.environ['PREVIEW_ORIGIN'];samples=[];checks=[];complete=False

def ck(n,v,d=None):checks.append({'name':n,'pass':bool(v),'detail':d})
def frame(p):p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
def reset(p):frame(p);p.evaluate('events=[];longs=[];actionStart=null;protocolStart=performance.now()')
def measure(p,w,rate,kind,action):
 reset(p);start=time.monotonic();action();terminal=(time.monotonic()-start)*1000;frame(p)
 r=p.evaluate('({frame_proxy_ms:performance.now()-actionStart,protocol_window_ms:performance.now()-protocolStart,events,longs,inputUnits:document.querySelector("#zalgo-input").value.length,outputUnits:document.querySelector("#zalgo-output").textContent.length,error:document.querySelector("#zalgo-status").textContent})');r.update(width=w,rate=rate,kind=kind,terminal_ms=terminal);samples.append(r)
 ck(f'{w}-{rate}-{kind}-trusted',r['frame_proxy_ms']>=0 and any(x['trusted'] for x in r['events']),r)
 ck(f'{w}-{rate}-{kind}-budget',r['frame_proxy_ms']<(1500 if rate==4 else 500),r)
 return r
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--ozone-platform=headless'])
  try:
   for w,rate in [(1440,1),(390,1),(390,4),(320,1),(320,4)]:
    c=b.new_context(viewport={'width':w,'height':844},permissions=['clipboard-read','clipboard-write']);p=c.new_page();p.goto(O+'/zalgo-text-generator',wait_until='networkidle');p.wait_for_function("()=>document.documentElement.dataset.zalgoReady==='true'");cdp=c.new_cdp_session(p);cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate})
    p.evaluate("""()=>{window.events=[];window.longs=[];window.actionStart=null;new PerformanceObserver(l=>longs.push(...l.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask'});for(const type of ['paste','beforeinput','input','click'])document.addEventListener(type,e=>{if(e.target.id==='zalgo-input'||(type==='click'&&['zalgo-shuffle','zalgo-copy'].includes(e.target.id))){actionStart??=performance.now();events.push({type,inputType:e.inputType,trusted:e.isTrusted,t:performance.now()})}},true)}""")
    payload='A'*1979+' 👩🏽‍💻 é 中文';units=lambda s:len(s.encode('utf-16-le'))//2;payload='A'*(1999-units(' 👩🏽‍💻 é 中文'))+' 👩🏽‍💻 é 中文'
    def paste(value):
     p.evaluate('(v)=>navigator.clipboard.writeText(v)',value);p.locator('#zalgo-input').click();p.keyboard.press('Control+A')
    paste(payload);r=measure(p,w,rate,'light-native-paste1999',lambda:p.keyboard.press('Control+V'));ck('native-paste-true',any(e['type']=='paste' and e['trusted'] for e in r['events']) and p.input_value('#zalgo-input')==payload)
    r=measure(p,w,rate,'light-single-key2000',lambda:p.keyboard.type('z'));ck('light-max-copy',r['inputUnits']==2000 and p.locator('#zalgo-copy').is_enabled())
    for sel,kind in [('#zalgo-shuffle','light-shuffle'),('#zalgo-copy','light-copy')]:
     p.locator(sel).scroll_into_view_if_needed();measure(p,w,rate,kind,lambda:p.locator(sel).click())
     if kind.endswith('copy'):p.wait_for_function("()=>document.querySelector('#zalgo-output').dataset.copyState==='success'");ck('light-native-exact',p.evaluate('navigator.clipboard.readText()')==p.locator('#zalgo-output').text_content())
    previous=p.input_value('#zalgo-input');paste('A'*50000);measure(p,w,rate,'hard-native-paste-reject',lambda:p.keyboard.press('Control+V'));ck('huge-no-truncate',p.input_value('#zalgo-input')==previous and 'too large' in p.locator('#zalgo-status').inner_text())
    p.locator('#zalgo-clear').click();p.locator('[data-level="4"]').click();paste('A'*53);r=measure(p,w,rate,'extreme-native-paste53',lambda:p.keyboard.press('Control+V'));ck('extreme53-success',r['outputUnits']>14000 and p.locator('#zalgo-copy').is_enabled())
    r=measure(p,w,rate,'extreme-key54',lambda:p.keyboard.type('z'));ck('extreme54-success',r['inputUnits']==54 and r['outputUnits']>14000 and p.locator('#zalgo-copy').is_enabled())
    for sel,kind in [('#zalgo-shuffle','extreme-shuffle'),('#zalgo-copy','extreme-copy')]:
     p.locator(sel).scroll_into_view_if_needed();measure(p,w,rate,kind,lambda:p.locator(sel).click())
     if kind.endswith('copy'):p.wait_for_function("()=>document.querySelector('#zalgo-output').dataset.copyState==='success'");ck('extreme-native-exact',p.evaluate('navigator.clipboard.readText()')==p.locator('#zalgo-output').text_content())
    p.locator('#zalgo-input').click();p.keyboard.press('Control+End');r=measure(p,w,rate,'extreme-key55-preflight-reject',lambda:p.keyboard.type('q'));ck('extreme55-preserved-reject',r['inputUnits']==55 and r['outputUnits']==0 and p.locator('#zalgo-copy').is_disabled() and 'lower intensity' in r['error'])
    if w in [390,320]:p.locator('[data-level="3"]').click();p.locator('.zalgo-actions').scroll_into_view_if_needed();p.screenshot(path=str(E/f'{w}-{rate}-native-actions.png'))
    c.close()
   complete=True
  finally:b.close()
finally:
 result={'status':'PASS' if complete and all(x['pass'] for x in checks) else 'FAIL','count':len(checks),'failed':sum(not x['pass'] for x in checks),'samples':samples,'checks':checks,'measurement':'trusted action capture to double-rAF; protocol/terminal separately; no getSelection instrumentation, no large CDP insertText; native Ozone clipboard only, VNC untouched; 1x500/4x1500 experimental budgets, NOT field INP'};(E/'performance.json').write_text(json.dumps(result,ensure_ascii=True,indent=2));print('POWER_PERFORMANCE',result['status'],len(samples),'samples',result['failed'],'failed',flush=True)
raise SystemExit(0 if result['status']=='PASS' else 1)
