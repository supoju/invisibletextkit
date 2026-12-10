// Real Chrome, only loopback; synthetic clipboard ports do not access OS.
import fs from 'node:fs';import path from 'node:path';import cp from 'node:child_process';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';
const P=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),E=path.join(P,'evidence','fancy','old-regression','recovery'),origin=process.env.PREVIEW_ORIGIN;
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);fs.mkdirSync(E,{recursive:true});
let chrome,ws,profile,seq=0,scriptId;const pending=new Map(),events=[],checks=[],screenshots=[],performanceSamples=[],geometry=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function cmd(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.delete(id))reject(Error('CDP timeout '+method));},15000).unref();});}
async function ev(expression){expression=expression.replace(/\n/g,'\\n');const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
function check(name,value){assert.ok(value,name);checks.push(name);}
async function until(expression){for(let i=0;i<200;i++){try{if(await ev(expression))return;}catch{}await sleep(30);}throw Error('Readiness '+expression);}
async function click(selector){await ev(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);const r=await ev(`(()=>{const el=document.querySelector(${JSON.stringify(selector)}),r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:el.contains(document.elementFromPoint(x,y))};})()`);assert.ok(r.hit,'hit '+selector);for(const type of ['mousePressed','mouseReleased'])await cmd('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,x:r.x,y:r.y});}
async function type(selector,value){await click(selector);await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});if(value)await cmd('Input.insertText',{text:value});assert.equal(await ev(`document.querySelector(${JSON.stringify(selector)}).value`),value,'native input exact');}
async function enter(selector){await ev(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'});document.querySelector(${JSON.stringify(selector)}).focus()`);for(const type of ['keyDown','keyUp'])await cmd('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r',unmodifiedText:'\r'}:{})});}
async function select(value){await click('#repeat-separator');await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'Home',code:'Home',windowsVirtualKeyCode:36});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:'Home',code:'Home',windowsVirtualKeyCode:36});for(let i=0;i<['none','space','newline','custom'].indexOf(value);i++)for(const type of ['keyDown','keyUp'])await cmd('Input.dispatchKeyEvent',{type,key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});for(const type of ['keyDown','keyUp'])await cmd('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});assert.equal(await ev('document.querySelector("#repeat-separator").value'),value);}
async function screenshot(name,selector=null){if(selector)await ev(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'})`);else await ev('scrollTo(0,0)');const r=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(E,name+'.png'),Buffer.from(r.data,'base64'));screenshots.push(name+'.png');}
function injection(options){return `(()=>{const options=${JSON.stringify(options)};const q=window.__qa={token:crypto.randomUUID(),calls:[],reads:0,timers:[],long:[],shows:[]};window.addEventListener('pageshow',e=>q.shows.push(e.persisted));new PerformanceObserver(l=>q.long.push(...l.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});const clipboard={read(){q.reads++;throw Error('forbidden')},readText(){q.reads++;throw Error('forbidden')}};if(options.modern!=='missing')clipboard.writeText=text=>{q.calls.push({method:'modern',text,activation:navigator.userActivation.isActive,at:performance.now()});if(options.modern==='throw')throw Error('synthetic');if(options.modern==='reject')return Promise.reject(Error('synthetic'));if(options.modern==='hang')return new Promise((resolve,reject)=>{q.resolve=resolve;q.reject=reject});return Promise.resolve()};Object.defineProperty(navigator,'clipboard',{value:clipboard,configurable:true});document.execCommand=command=>{q.calls.push({method:'legacy',text:getSelection().toString(),command});if(options.legacy==='throw')throw Error('synthetic');return options.legacy};const st=setTimeout.bind(window);window.setTimeout=(fn,delay,...args)=>{if(delay===10000){const t={fn,delay,id:100000+q.timers.length};q.timers.push(t);return t.id}return st(fn,delay,...args)};document.addEventListener('submit',e=>{q.submitAt=performance.now();q.submitTrusted=e.isTrusted;},true);document.addEventListener('submit',()=>{q.computeEnd=performance.now()})})();`;}
async function navigate(tool='repeater',width=390,options={modern:'resolve',legacy:false},js=true){await cmd('Emulation.setDeviceMetricsOverride',{width,height:width===1365?900:844,deviceScaleFactor:1,mobile:width<700});await cmd('Emulation.setScriptExecutionDisabled',{value:!js});if(scriptId)await cmd('Page.removeScriptToEvaluateOnNewDocument',{identifier:scriptId});scriptId=(await cmd('Page.addScriptToEvaluateOnNewDocument',{source:injection(options)})).identifier;const old=await ev('window.__qa?.token').catch(()=>null);await cmd('Page.navigate',{url:origin+'/text-'+tool});await until(`location.pathname==='/text-${tool}'&&document.readyState==='complete'${js?`&&document.documentElement.dataset.textReady==='true'&&__qa.token!==${JSON.stringify(old)}`:''}`);}
const state=s=>until(`document.querySelector('#text-status').dataset.state===${JSON.stringify(s)}`);
try{
 profile=fs.mkdtempSync(path.join(P,'.batch1-chrome-'));chrome=cp.spawn('/usr/bin/google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--no-first-run','--no-default-browser-check','--disable-sync','--disable-extensions','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;for(let i=0;i<120;i++){try{port=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{}await sleep(50);}assert.ok(port);fs.writeFileSync(path.join(E,'session.json'),JSON.stringify({purpose:'batch1 local UI synthetic clipboard QA',profile,cdpHost:'127.0.0.1',port,pid:chrome.pid}));
 const version=await(await fetch('http://127.0.0.1:'+port+'/json/version')).json(),tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();ws=new WebSocket(tabs.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r));ws.addEventListener('message',e=>{const x=JSON.parse(e.data);if(x.id){const p=pending.get(x.id);if(p){pending.delete(x.id);x.error?p.reject(Error(JSON.stringify(x.error))):p.resolve(x.result);}}else events.push(x);});for(const m of ['Page.enable','Runtime.enable','Network.enable','Log.enable'])await cmd(m);
// Author regression for QA-P1-02; actual CDP gestures, synthetic clipboard only.
async function retired(label){
 check(label,await ev(`(()=>{const m=document.querySelector('#manual-payload'),r=document.querySelector('#raw-result'),s=getSelection();return m.hidden&&r.childNodes.length===0&&(!s||(!r.contains(s.anchorNode)&&!r.contains(s.focusNode)));})()`));
}
async function currentSelection(payload,label){
 await click('#text-select');await state('selected');
 check(label,await ev(`(()=>{const m=document.querySelector('#manual-payload'),r=document.querySelector('#raw-result');return !m.hidden&&r.firstChild.textContent===${JSON.stringify(payload)}&&getSelection().toString()===${JSON.stringify(payload)}&&!getSelection().containsNode(r.lastChild,false);})()`));
}
for(const width of [1365,390,320])for(const entry of ['failure','select']){
 await navigate('cleaner',width,{modern:'reject',legacy:false});
 await type('#clean-input','  A  B \n');await click('#ascii_line_edge_trim');await click('#text-primary');await state('ready');
 check('first literal '+width+entry,await ev(`document.querySelector('#text-result').value==='A  B\n'`));
 await click('#collapse_ascii_space');await click('#text-primary');await state('ready');
 if(entry==='failure'){await click('#text-copy');await state('failure');}
 else await currentSelection('A B\n','selected before undo '+width);
 check('recovery opened '+width+entry,await ev(`!document.querySelector('#manual-payload').hidden&&document.querySelector('#raw-result').firstChild.textContent==='A B\n'`));
 await click('#text-undo');await state('ready');
 check('Undo restored snapshot/options '+width+entry,await ev(`document.querySelector('#text-result').value==='A  B\n'&&!document.querySelector('#collapse_ascii_space').checked&&document.querySelector('#text-undo').disabled`));
 await retired('Undo retires previous raw DOM and selection '+width+entry);
 if(entry==='failure')await screenshot('undo-after-failure-'+width,'.text-output');
 await currentSelection('A  B\n','restored precise Range '+width+entry);
 // New identity even for byte-identical output must retire recovery.
 await click('#text-primary');await state('ready');await retired('recompute same bytes retires recovery '+width+entry);
 await currentSelection('A  B\n','same-text new identity selectable '+width+entry);
 await click('#collapse_ascii_space');await retired('dirty option retires recovery '+width+entry);
 check('dirty disallows stale actions '+width+entry,await ev(`['#text-copy','#text-select','#text-undo'].every(x=>document.querySelector(x).disabled)`));
 await click('#text-primary');await state('ready');await currentSelection('A B\n','recomputed current payload '+width+entry);
 await type('#clean-input','new 👩🏽‍💻\n');await retired('input edit retires recovery '+width+entry);
 await click('#text-primary');await state('ready');await currentSelection('new 👩🏽‍💻\n','new revision Range '+width+entry);
 await click('#text-undo');await retired('Undo initial clears raw '+width+entry);
 check('Undo initial retains original '+width+entry,await ev(`document.querySelector('#text-result').value===''&&document.querySelector('#clean-input').value==='new 👩🏽‍💻\n'`));
 await click('#text-primary');await currentSelection('new 👩🏽‍💻\n','select before Reset '+width+entry);
 await click('#text-reset');await retired('Reset retires raw '+width+entry);
 check('Reset clears all '+width+entry,await ev(`document.querySelector('#clean-input').value===''&&document.querySelector('#text-result').value===''&&[...document.querySelectorAll('[data-option]')].every(x=>!x.checked)`));
}
// Pure Range CRLF remains literal; textarea capture is tested separately above.
await navigate('cleaner',390,{modern:'reject',legacy:false});
for(const payload of ['A\n','A\r\n','\n','\r\n','  ','👩🏽‍💻\n']){
 const r=await ev(`(async()=>{const {exactRange}=await import('/text-range.mjs');const p=document.querySelector('#raw-result');document.querySelector('#manual-payload').hidden=false;const text=${JSON.stringify(payload)};const ok=exactRange(p,text,'End of result');return {ok,text:getSelection().toString(),markerSelected:getSelection().containsNode(p.lastChild,false)};})()`);
 check('literal Range '+JSON.stringify(payload),r.ok&&r.text===payload&&!r.markerSelected);
}
check('no external requests/errors',events.every(x=>x.method!=='Network.requestWillBeSent'||x.params.request.url.startsWith(origin))&&!events.some(x=>x.method==='Runtime.exceptionThrown'));
fs.writeFileSync(path.join(E,'results.json'),JSON.stringify({status:'AUTHOR_REWORK_PASS',checks,screenshots,osClipboardUsed:false,browser:version.Browser},null,2));
console.log('RECOVERY_CHROME_PASS',checks.length,screenshots.length);
}catch(error){fs.writeFileSync(path.join(E,'browser-failure.json'),JSON.stringify({error:error.stack,checks,geometry,performanceSamples,events:events.filter(x=>x.method==='Runtime.exceptionThrown'||x.method==='Log.entryAdded')},null,2));console.error(error);process.exitCode=1;}
finally{if(ws)ws.close();if(chrome&&chrome.exitCode===null&&chrome.signalCode===null){chrome.kill('SIGTERM');await new Promise(r=>{chrome.once('exit',r);setTimeout(r,2500).unref()});if(chrome.exitCode===null&&chrome.signalCode===null)chrome.kill('SIGKILL');}if(profile)for(let i=0;i<15;i++){try{fs.rmSync(profile,{recursive:true,force:true});break;}catch{}await sleep(100);}fs.writeFileSync(path.join(E,'cleanup.json'),JSON.stringify({chromePid:chrome?.pid,exited:chrome?.exitCode!==null||chrome?.signalCode!==null,profileRemoved:!profile||!fs.existsSync(profile),sharedBrowserUntouched:true}));}
