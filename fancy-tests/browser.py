"""Fresh headless Ozone Chrome; clipboard stubs separated from native headless paste."""
from pathlib import Path
import os,json,time,subprocess,shutil
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parents[1];E=P/'evidence/fancy';S=E/'screenshots';S.mkdir(exist_ok=True);T=P/'.ct';T.mkdir(exist_ok=True)
# Short /proc alias points to this candidate-only directory; avoids AF_UNIX 108-byte cap.
os.environ['TMPDIR']='/proc/self/cwd/.ct';O=os.environ['PREVIEW_ORIGIN'];L=json.loads((P/'fancy-contract/literals.json').read_text())
checks=[];shots=[];errors=[];performance=[];requests=[];tracked_pids=set()
def track_chrome():
 raw=subprocess.run(['ps','-eo','pid=,ppid=,args='],capture_output=True,text=True).stdout
 rows=[l.strip().split(None,2) for l in raw.splitlines() if len(l.strip().split(None,2))==3]
 owned={int(pid) for pid,ppid,args in rows if '--user-data-dir=/proc/self/cwd/.ct/' in args and ('chrome' in args)}
 while True:
  expanded=owned|{int(pid) for pid,ppid,args in rows if int(ppid) in owned}
  if expanded==owned:break
  owned=expanded
 tracked_pids.update(owned)
 return owned
def check(name,value,detail=None):
 checks.append({'name':name,'pass':bool(value),'detail':detail});assert value,(name,detail)
def shot(page,name):
 p=S/(name+'.png');page.screenshot(path=str(p));shots.append(str(p.relative_to(P)))
STUB="""() => {window.copyWrites=[];window.copyMode='resolve';window.copyResolvers=[];window.legacyValue=false;window.legacyWrites=[];window.legacyThrows=false;window.pasteReads=0;
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText(payload){window.copyWrites.push(payload);if(window.copyMode==='reject')return Promise.reject(new Error('controlled denial'));if(window.copyMode==='throw')throw new Error('controlled throw');if(window.copyMode==='pending')return new Promise((resolve,reject)=>window.copyResolvers.push({resolve,reject}));return Promise.resolve();},readText(){window.pasteReads++;return Promise.reject(new Error('never read native clipboard'));}}});
 document.execCommand=(cmd)=>{if(cmd==='copy'){window.legacyWrites.push(window.getSelection()?.toString());if(window.legacyThrows)throw new Error('controlled legacy exception');return window.legacyValue;}return false;};
 window.documentToken=Math.random().toString(36);window.addEventListener('pageshow',e=>window.restoredPersisted=e.persisted);
}"""
def go(page,path='/fancy-text-generator'):
 page.goto(O+path,wait_until='networkidle');page.wait_for_function("document.documentElement.dataset.fancyReady==='true'")
def type_text(page,text):
 page.locator('#fancy-input').click();page.keyboard.press('Control+A');page.keyboard.insert_text(text)
def visible(page):return page.locator('.style-card:visible').count()
def state(page,id):return page.locator('[data-style="'+id+'"]').get_attribute('data-copy-state')
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,ignore_default_args=['--disable-back-forward-cache'],args=['--no-sandbox','--disable-dev-shm-usage','--ozone-platform=headless'])
  try:
   for width,height in [(1440,1000),(390,844),(320,760)]:
    ctx=browser.new_context(viewport={'width':width,'height':height},is_mobile=width<500,has_touch=width<500);ctx.add_init_script('('+STUB+')()')
    track_chrome();page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append({'url':r.url,'method':r.method}))
    go(page);check(f'{width}-empty-six',visible(page)==6);check(f'{width}-empty-disabled',page.locator('[data-copy=bold]').is_disabled());shot(page,f'{width}-empty')
    payload=L['input']+L['preserved'];type_text(page,payload);check(f'{width}-input-preserved',page.input_value('#fancy-input')==payload)
    page.evaluate('scrollTo(0,0)');geometry=page.evaluate("""() => {const r=s=>{const b=document.querySelector(s).getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:b.width,height:b.height}};return {width:innerWidth,scroll:document.documentElement.scrollWidth,input:r('#fancy-input'),copy:r('[data-copy=bold]'),card:r('[data-style=bold]'),edit:r('#edit-text'),intro:r('.fancy-intro'),targets:[...document.querySelectorAll('button')].filter(x=>!x.hidden&&x.getClientRects().length).map(x=>({text:x.innerText,w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height}))}}""")
    if width<500:check(f'{width}-edit-does-not-cover-intro',geometry['edit']['y']>=geometry['intro']['bottom'],geometry)
    check(f'{width}-no-horizontal-overflow',geometry['scroll']==width,geometry)
    check(f'{width}-input-in-viewport',geometry['input']['bottom']<=height,geometry['input'])
    if width==390:check('390-first-copy-in-fold',geometry['copy']['bottom']<=height,geometry['copy'])
    if width==320:
     check('320-first-copy-in-fold',geometry['copy']['bottom']<=height,geometry['copy'])
     check('320-first-preview-line-in-fold',page.locator('[data-style=bold] pre').evaluate('(e)=>e.getBoundingClientRect().top+32<=innerHeight'))
    check(f'{width}-all-touch-targets',all(t['h']>=44 and t['w']>=44 for t in geometry['targets']),geometry['targets'])
    shot(page,f'{width}-mixed-top')
    page.locator('#more-styles').click();check(f'{width}-show-more-twelve',visible(page)==12)
    # All styles, every ASCII mapping + unchanged complex suffix. Real pointer/tap actions.
    for sid,expected in L['outputs'].items():
     card=page.locator('[data-style="'+sid+'"]');card.scroll_into_view_if_needed();check(f'{width}-{sid}-oracle',card.locator('pre').inner_text()==expected+L['preserved'])
     if width<500:card.locator('[data-copy]').tap()
     else:card.locator('[data-copy]').click()
     page.wait_for_function('(id)=>document.querySelector(`[data-style="${id}"]`).dataset.copyState==="success"',arg=sid)
     check(f'{width}-{sid}-copy-snapshot',page.evaluate('window.copyWrites.at(-1)')==expected+L['preserved'])
     if width==390:
      path=S/('390-style-'+sid+'.png');card.screenshot(path=str(path));shots.append(str(path.relative_to(P)))
    check(f'{width}-no-readtext',page.evaluate('window.pasteReads')==0)
    page.locator('#style-search').fill('fraktur');check(f'{width}-search-all-not-first-six',visible(page)==2)
    if width==320:page.locator('#category-select').select_option('Script')
    else:page.locator('[data-category=Script]').click()
    check(f'{width}-category-search-intersection',visible(page)==0 and page.locator('#no-match').is_visible())
    page.locator('#clear-search').click();check(f'{width}-clear-search-in-category',visible(page)==2)
    page.locator('#clear-filters').click();check(f'{width}-clear-filters-six',visible(page)==6);check(f'{width}-filter-keeps-input',page.input_value('#fancy-input')==payload)
    page.locator('#style-search').fill('zz-no-match');shot(page,f'{width}-no-match');page.locator('#clear-filters').click()
    page.locator('#more-styles').click();page.locator('[data-style=sans-italic]').scroll_into_view_if_needed()
    if width<500:page.locator('#edit-text').click()
    else:page.locator('#fancy-input').click()
    check(f'{width}-edit-reachable',page.locator('#fancy-input').evaluate('(e)=>document.activeElement===e'))
    page.keyboard.press('Control+A');page.keyboard.insert_text('h é 👩🏽‍💻');page.locator('[data-copy=italic]').click();page.wait_for_timeout(30);check(f'{width}-reedit-copy','ℎ é 👩🏽‍💻'==page.evaluate('window.copyWrites.at(-1)'))
    page.evaluate("window.copyMode='reject'; window.legacyValue=false");page.locator('[data-copy=italic]').click();page.wait_for_function("document.querySelector('[data-style=italic]').dataset.copyState==='failure'")
    check(f'{width}-denied-no-fake-success','Copied.' not in page.locator('#status-italic').inner_text());shot(page,f'{width}-copy-denied')
    page.locator('[data-select=italic]').click();check(f'{width}-select-exact',page.evaluate('window.getSelection().toString()')=='ℎ é 👩🏽‍💻');check(f'{width}-selected-not-copied',state(page,'italic')=='selected')
    page.evaluate("window.copyMode='resolve'");page.locator('[data-copy=bold]').click();page.wait_for_function("document.querySelector('[data-style=bold]').dataset.copyState==='success'")
    check(f'{width}-new-copy-retires-manual-surface',page.locator('#preview-italic .result-tail').count()==0 and page.evaluate('window.getSelection().toString()')=='')
    page.locator('[data-select=italic]').click()
    page.locator('#clear-text').click();check(f'{width}-clear-retires-owned-range',page.evaluate('window.getSelection().toString()')=='');check(f'{width}-clear-empty',page.input_value('#fancy-input')=='' and page.locator('[data-copy=italic]').is_disabled())
    type_text(page,'New');page.evaluate("window.copyMode='resolve'");button=page.locator('[data-copy=bold]');button.focus();page.keyboard.press('Enter');page.wait_for_timeout(30);check(f'{width}-keyboard-enter',page.evaluate('window.copyWrites.at(-1)')=='𝐍𝐞𝐰');button.focus();page.keyboard.press('Space');page.wait_for_timeout(30);check(f'{width}-keyboard-space',page.evaluate('window.copyWrites.at(-1)')=='𝐍𝐞𝐰')
    page.evaluate("window.copyMode='pending'");button.click();check(f'{width}-pending-global-lock',page.locator('#fancy-input').is_disabled() and page.locator('#clear-text').is_disabled() and page.locator('#style-search').is_disabled() and page.locator('[data-copy=italic]').is_disabled())
    n=page.evaluate('window.copyWrites.length');page.evaluate("document.querySelector('[data-copy=bold]').click()");check(f'{width}-pending-serial-no-second-write',page.evaluate('window.copyWrites.length')==n)
    page.evaluate('window.copyResolvers.at(-1).resolve()');page.wait_for_function("!document.querySelector('#fancy-input').disabled");page.locator('#clear-text').click();page.wait_for_timeout(30);check(f'{width}-reset-no-stale-success',state(page,'bold')=='ready')
    # Explicit legacy success, throw, reject recovery in the real UI.
    type_text(page,'h');page.evaluate("window.copyMode='reject';window.legacyValue=true");page.locator('[data-copy=italic]').click();page.wait_for_function("document.querySelector('[data-style=italic]').dataset.copyState==='success'");check(f'{width}-legacy-exact',page.evaluate('window.legacyWrites.at(-1)')=='ℎ')
    page.evaluate('window.legacyThrows=true');page.locator('[data-copy=italic]').click();page.wait_for_function("document.querySelector('[data-style=italic]').dataset.copyState==='failure'");check(f'{width}-legacy-throw-failure',state(page,'italic')=='failure')
    page.evaluate("window.copyMode='resolve';window.legacyThrows=false");page.locator('[data-copy=italic]').click();page.wait_for_function("document.querySelector('[data-style=italic]').dataset.copyState==='success'");check(f'{width}-retry-success',state(page,'italic')=='success')
    type_text(page,'a'*2000);check(f'{width}-boundary-2000',page.locator('[data-copy=bold]').is_enabled());page.keyboard.insert_text('a');check(f'{width}-boundary-plus-one',page.input_value('#fancy-input')=='a'*2001 and page.locator('[data-copy=bold]').is_disabled() and page.locator('#fancy-input').get_attribute('aria-invalid')=='true');shot(page,f'{width}-limit')
    page.locator('#clear-text').click();page.locator('#use-example').click();check(f'{width}-example-explicit',page.input_value('#fancy-input')=='Hello 123' and page.locator('[data-copy=bold]').is_enabled())
    check(f'{width}-aria-labels',page.locator('[data-copy=bold]').get_attribute('aria-label')=='Copy Bold style' and page.locator('#fancy-input').get_attribute('aria-describedby')=='input-help fancy-status')
    # Actual document navigation/back; no remount pretending to be BFCache.
    token=page.evaluate('window.documentToken');page.goto(O+'/text-cleaner');page.go_back(wait_until='domcontentloaded');page.wait_for_function("document.documentElement.dataset.fancyReady==='true' && document.querySelector('#fancy-input').value===''")
    check(f'{width}-back-new-working-document',page.evaluate('window.documentToken')!=token and page.locator('#fancy-input').is_enabled());type_text(page,'Back');page.locator('[data-copy=bold]').click();page.wait_for_function("document.querySelector('[data-style=bold]').dataset.copyState==='success'");check(f'{width}-back-copy-works',page.evaluate('window.copyWrites.at(-1)')=='𝐁𝐚𝐜𝐤')
    check(f'{width}-storage-empty',page.evaluate('localStorage.length===0 && sessionStorage.length===0'));check(f'{width}-url-no-user-text',page.url==O+'/fancy-text-generator')
    track_chrome();ctx.close()
   # Actual IME composition, wall-clock hang, and unload/back lifecycle.
   ctx=browser.new_context(viewport={'width':390,'height':844});ctx.add_init_script('('+STUB+')()');page=ctx.new_page();go(page);cdp=ctx.new_cdp_session(page);page.locator('#fancy-input').click()
   cdp.send('Input.imeSetComposition',{'text':'é','selectionStart':2,'selectionEnd':2});check('composition-copy-disabled',page.locator('[data-copy=bold]').is_disabled());cdp.send('Input.insertText',{'text':'é'});check('composition-commit-cluster-preserved',page.input_value('#fancy-input')=='é' and page.locator('#preview-bold').inner_text()=='é')
   page.evaluate("window.copyMode='pending'");page.locator('[data-copy=bold]').click();page.wait_for_timeout(10100);check('wallclock-hang-retains-lock',page.locator('#fancy-input').is_disabled() and 'Waiting for confirmation' in page.locator('#status-bold').inner_text());page.goto(O+'/about');page.go_back(wait_until='domcontentloaded');page.wait_for_function("document.documentElement.dataset.fancyReady==='true' && document.querySelector('#fancy-input').value===''");check('pending-unload-back-no-stale-write',page.evaluate('window.copyWrites.length')==0 and page.locator('#fancy-input').is_enabled());track_chrome();ctx.close()
   ctx=browser.new_context(viewport={'width':390,'height':844},java_script_enabled=False);page=ctx.new_page();page.goto(O+'/fancy-text-generator');check('nojs-safe-disabled',page.locator('#fancy-input').is_disabled() and page.locator('#use-example').is_disabled());check('nojs-help-visible',page.locator('noscript').is_visible());track_chrome();ctx.close()
   # Regression: original home + both tools, real gestures on deployed adapter.
   ctx=browser.new_context(viewport={'width':390,'height':844});ctx.add_init_script('('+STUB+')()');page=ctx.new_page()
   page.goto(O+'/');page.wait_for_function("document.documentElement.dataset.ready==='true' || document.querySelector('#generate') || document.querySelector('button')")
   check('home-original-title','Invisible' in page.title());check('home-new-real-link',page.locator('a[href="/fancy-text-generator"]').count()>=1)
   page.goto(O+'/text-repeater');page.wait_for_function("document.documentElement.dataset.textReady==='true'");page.locator('#repeat-input').click();page.keyboard.insert_text('Ab');page.locator('#text-primary').click();page.wait_for_timeout(30);check('repeater-original-task',page.input_value('#text-result')=='AbAbAb' and page.evaluate('window.copyWrites.at(-1)')=='AbAbAb')
   page.goto(O+'/text-cleaner');page.wait_for_function("document.documentElement.dataset.textReady==='true'");page.locator('#clean-input').click();page.keyboard.insert_text('A  B\n\nC');page.locator('#collapse_ascii_space').check();page.locator('#text-primary').click();check('cleaner-original-task',page.input_value('#text-result')=='A B\n\nC');page.locator('#text-copy').click();page.wait_for_timeout(30);check('cleaner-copy-original',page.evaluate('window.copyWrites.at(-1)')=='A B\n\nC');page.locator('#text-undo').click();check('cleaner-undo-original',page.input_value('#text-result')=='' and page.input_value('#clean-input')=='A  B\n\nC');track_chrome();ctx.close()
   # Native paste uses separate headless Ozone backend, no VNC/X11 clipboard.
   for width,rate in [(1440,1),(390,1),(390,4),(320,4)]:
    ctx=browser.new_context(viewport={'width':width,'height':844},permissions=['clipboard-read','clipboard-write']);page=ctx.new_page();go(page);cdp=ctx.new_cdp_session(page);cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate})
    page.evaluate("""() => {window.perfLong=[];window.events=[];window.selectionReads=0;const orig=window.getSelection;window.getSelection=function(){window.selectionReads++;return orig.call(this)};new PerformanceObserver(l=>window.perfLong.push(...l.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true});for(const t of ['beforeinput','input','paste'])document.querySelector('#fancy-input').addEventListener(t,e=>window.events.push({type:t,inputType:e.inputType,trusted:e.isTrusted,time:performance.now()}));}""")
    suffix=' 👩🏽‍💻 é 中文';payload='A'*(1999-len(suffix.encode('utf-16-le'))//2)+suffix;page.evaluate('(x)=>navigator.clipboard.writeText(x)',payload);page.locator('#fancy-input').click();page.keyboard.press('Control+A')
    page.evaluate('window.events=[];window.perfLong=[];window.selectionReads=0;window.start=performance.now()');page.keyboard.press('Control+V');page.wait_for_function('(x)=>document.querySelector("#fancy-input").value===x',arg=payload);page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    sample=page.evaluate('({elapsed:performance.now()-window.start,events:window.events,long:window.perfLong,selectionReads:window.selectionReads,nodes:document.querySelectorAll("*").length})');sample.update(width=width,rate=rate,kind='native-isolated-headless-paste',units=len(payload.encode('utf-16-le'))//2);performance.append(sample)
    check(f'perf-{width}-{rate}-native-paste-event',any(e['type']=='paste' and e['trusted'] for e in sample['events']) and any(e.get('inputType')=='insertFromPaste' and e['trusted'] for e in sample['events']),sample)
    check(f'perf-{width}-{rate}-no-selection-probe-in-hotpath',sample['selectionReads']==0,sample)
    check(f'perf-{width}-{rate}-paste-frame-budget',sample['elapsed']<(1500 if rate==4 else 500),sample)
    page.evaluate('window.start=performance.now();window.events=[];window.perfLong=[]');page.keyboard.type('z');page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');sample=page.evaluate('({elapsed:performance.now()-start,events,long:perfLong,selectionReads})');sample.update(width=width,rate=rate,kind='single-key',units=2000);performance.append(sample)
    check(f'perf-{width}-{rate}-single-key-boundary',page.locator('#fancy-input').evaluate('(e)=>e.value.length===2000') and page.locator('[data-copy=bold]').is_enabled())
    check(f'perf-{width}-{rate}-single-key-budget',sample['elapsed']<(1500 if rate==4 else 500),sample)
    page.evaluate("""() => {window.perfCopy=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:p=>{window.perfCopy.push(p);return Promise.resolve()}}});document.addEventListener('click',e=>{if(e.target.closest('#more-styles,[data-copy]')){window.clickStart=performance.now();window.clickTrusted=e.isTrusted;}},true);}""")
    for selector,kind in [('#more-styles','show-more-click'),('[data-copy=bold]','copy-click')]:
     page.locator(selector).scroll_into_view_if_needed();page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');page.evaluate('window.perfLong=[];window.clickStart=null;window.selectionReads=0');page.locator(selector).click();page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
     sample=page.evaluate('({elapsed:performance.now()-window.clickStart,trusted:window.clickTrusted,long:window.perfLong,selectionReads:window.selectionReads,payloadUnits:window.perfCopy.at(-1)?.length||0})');sample.update(width=width,rate=rate,kind=kind);performance.append(sample);check(f'perf-{width}-{rate}-{kind}-trusted',sample['trusted']);check(f'perf-{width}-{rate}-{kind}-budget',sample['elapsed']<(1500 if rate==4 else 500),sample)
    check(f'perf-{width}-{rate}-expanded-native',visible(page)==12);check(f'perf-{width}-{rate}-copy-exact',page.evaluate('window.perfCopy.at(-1)')==('𝐀'*(1999-len(suffix.encode('utf-16-le'))//2)+suffix+'𝐳'));shot(page,f'{width}-{rate}-native-paste');track_chrome();ctx.close()
   check('no-console-pageerrors',not errors,errors);check('no-outbound-product-requests',all(x['url'].startswith(O+'/') for x in requests),requests)
  finally:browser.close()
finally:
 result={'status':'PASS' if all(x['pass'] for x in checks) else 'FAIL','checks':checks,'count':len(checks),'screenshots':shots,'performance':performance,'pageerrors':errors,'requests':requests,'clipboard_scope':'functional stubs + separate native headless Ozone paste; no VNC/real user clipboard or third-party platform certification'}
 (E/'browser-results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
 time.sleep(.3);proc=subprocess.run(['ps','-eo','pid,args'],capture_output=True,text=True).stdout;residual=[l for l in proc.splitlines() if ((str(T) in l or '/proc/self/cwd/.ct/' in l) and 'chrome' in l) or (l.strip().split() and l.strip().split()[0].isdigit() and int(l.strip().split()[0]) in tracked_pids)];(E/'browser-cleanup.json').write_text(json.dumps({'temporary_directory':str(T),'residual_chrome_processes':residual,'closed':not residual,'purpose':'Font/Fancy local QA','profile':'ephemeral headless Chrome','cdp_port':'Playwright private pipe, no 9223/9224'},indent=2));assert not residual,residual
 shutil.rmtree(T,ignore_errors=True)
print('FANCY_CHROME_PASS',len(checks),'checks',len(shots),'screenshots',len(performance),'performance samples')
