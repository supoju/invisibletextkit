"""Native headless Ozone paste and single key. No functional Selection reads in timings."""
from pathlib import Path
import os,json,time,subprocess,shutil
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parents[1];E=P/'evidence/zalgo';T=P/'.zp';T.mkdir(exist_ok=True);os.environ['TMPDIR']='/proc/self/cwd/.zp';O=os.environ['PREVIEW_ORIGIN'];samples=[];checks=[];completed=False
def ck(n,v,d=None):checks.append({'name':n,'pass':bool(v),'detail':d})
def frame(p):p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
def reset(p):p.evaluate('events=[];longs=[];selectionReads=0;actionStart=null;protocolStart=performance.now()')
def capture(p,w,rate,kind,terminal):
 frame(p);r=p.evaluate('({frame_proxy_ms:performance.now()-actionStart,protocol_window_ms:performance.now()-protocolStart,events,longs,selectionReads,inputUnits:document.querySelector("#zalgo-input").value.length,outputUnits:document.querySelector("#zalgo-output").textContent.length})');r.update(width=w,rate=rate,kind=kind,terminal_ms=terminal);samples.append(r)
 ck(f'{w}-{rate}-{kind}-start',r['frame_proxy_ms']>=0 and bool(r['events']),r);ck(f'{w}-{rate}-{kind}-no-selection-read',r['selectionReads']==0,r)
 ck(f'{w}-{rate}-{kind}-frozen-frame-budget',r['frame_proxy_ms']<(1500 if rate==4 else 500),r)
 return r
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--ozone-platform=headless'])
  try:
   for w,rate in [(1440,1),(390,1),(390,4),(320,1),(320,4)]:
    c=b.new_context(viewport={'width':w,'height':844},permissions=['clipboard-read','clipboard-write']);p=c.new_page();p.goto(O+'/zalgo-text-generator',wait_until='networkidle');p.wait_for_function("()=>document.documentElement.dataset.zalgoReady==='true'");cdp=c.new_cdp_session(p);cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate})
    # Strongest output, not the easy low-intensity default.
    p.locator('#zalgo-intensity').focus();p.keyboard.press('End')
    p.evaluate("""() => {window.events=[];window.longs=[];window.selectionReads=0;window.actionStart=null;const original=window.getSelection;window.getSelection=function(){selectionReads++;return original.call(this)};new PerformanceObserver(l=>longs.push(...l.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true});for(const type of ['paste','beforeinput','input','click'])document.addEventListener(type,e=>{if((e.target.id==='zalgo-input')||(type==='click'&&['zalgo-shuffle','zalgo-copy'].includes(e.target.id))){actionStart??=performance.now();events.push({type,inputType:e.inputType,trusted:e.isTrusted,t:performance.now()})}},true)}""")
    suffix=' 👩🏽‍💻 é 中文';units=lambda t:len(t.encode('utf-16-le'))//2;payload='A'*(1999-units(suffix))+suffix
    p.evaluate('(x)=>navigator.clipboard.writeText(x)',payload);p.locator('#zalgo-input').click();reset(p);start=time.monotonic();p.keyboard.press('Control+V');elapsed=(time.monotonic()-start)*1000;r=capture(p,w,rate,'native-paste-1999',elapsed)
    ck(f'{w}-{rate}-native-paste-trusted',any(e['type']=='paste' and e['trusted'] for e in r['events']) and any(e.get('inputType')=='insertFromPaste' and e['trusted'] for e in r['events']),r);ck(f'{w}-{rate}-native-paste-input',p.input_value('#zalgo-input')==payload)
    reset(p);start=time.monotonic();p.keyboard.type('z');r=capture(p,w,rate,'single-key-2000',(time.monotonic()-start)*1000);ck(f'{w}-{rate}-single-key-boundary',r['inputUnits']==2000 and p.locator('#zalgo-copy').is_enabled())
    # Genuine trusted click starts a separately measured re-generation segment.
    for sel,kind in [('#zalgo-shuffle','shuffle'),('#zalgo-copy','copy')]:
     p.locator(sel).scroll_into_view_if_needed();frame(p);reset(p);start=time.monotonic();p.locator(sel).click();r=capture(p,w,rate,kind,(time.monotonic()-start)*1000);ck(f'{w}-{rate}-{kind}-trusted',any(e['type']=='click' and e['trusted'] for e in r['events']),r)
     if kind=='copy':
      p.wait_for_function("()=>document.querySelector('#zalgo-output').dataset.copyState==='success'");received=p.evaluate('navigator.clipboard.readText()');ck(f'{w}-{rate}-native-copy-current',received==p.locator('#zalgo-output').text_content())
    # Hard admission control: real paste far beyond budget never enters DOM.
    previous=p.input_value('#zalgo-input');p.evaluate("navigator.clipboard.writeText('A'.repeat(50000))");p.locator('#zalgo-input').click();p.keyboard.press('Control+A');reset(p);start=time.monotonic();p.keyboard.press('Control+V');r=capture(p,w,rate,'native-paste-rejected-50000',(time.monotonic()-start)*1000)
    ck(f'{w}-{rate}-huge-paste-preserves-prior',p.input_value('#zalgo-input')==previous);ck(f'{w}-{rate}-huge-paste-guidance','too large' in p.locator('#zalgo-status').inner_text())
    if w in [390,320]:
     p.locator('#zalgo-output').scroll_into_view_if_needed();f=E/'screenshots'/f'{w}-{rate}-native-high.png';p.screenshot(path=str(f))
     p.locator('.zalgo-actions').scroll_into_view_if_needed();p.screenshot(path=str(E/'screenshots'/f'{w}-{rate}-native-high-actions.png'))
     ck(f'{w}-{rate}-max-output-actions-below-paint',p.evaluate("document.querySelector('#zalgo-output').getBoundingClientRect().bottom<=document.querySelector('.zalgo-actions').getBoundingClientRect().top"))
    p.locator('#zalgo-copy').click();p.wait_for_function("()=>document.querySelector('#zalgo-output').dataset.copyState==='success'");ck(f'{w}-{rate}-copy-recovers-after-rejected-paste',p.locator('#zalgo-status').inner_text()=='Copied.')
    c.close()
   completed=True
  finally:b.close()
finally:
 result={'status':'PASS' if completed and len(samples)==25 and checks and all(x['pass'] for x in checks) else 'FAIL','completed':completed,'count':len(checks),'failed':sum(not x['pass'] for x in checks),'checks':checks,'samples':samples,'measurement':'action capture timestamp to double rAF plus post-protocol read; protocol and terminal separate; LongTask raw. Not field INP. Selection count intercept never reads selection in this context.','clipboard':'native headless Ozone ephemeral backend only; synthetic text; never VNC/X11 or user clipboard'};(E/'performance.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));shutil.rmtree(T,ignore_errors=True)
 print('ZALGO_PERF',result['status'],len(samples),'samples',result['failed'],'failed',flush=True)
raise SystemExit(0 if result['status']=='PASS' else 1)
