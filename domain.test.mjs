import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import worker,{DEV,DOMAIN} from './worker-domain.mjs';
const env={ASSETS:{fetch:async req=>{const file=new URL(req.url).pathname.slice(1);try{return new Response(fs.readFileSync(new URL('./dist/'+file,import.meta.url)),{status:200})}catch{return new Response('missing',{status:404})}}}};
for(const path of ['/','/text-repeater','/text-cleaner','/fancy-text-generator','/zalgo-text-generator','/ja/','/privacy','/not-found'])test('formal page '+path,async()=>{const r=await worker.fetch(new Request('https://'+DOMAIN+path),env);assert.equal(r.status,path==='/not-found'?404:200);const t=await r.text();assert.ok(!t.includes('https://'+DEV));assert.equal(r.headers.get('x-robots-tag'),path==='/not-found'?'noindex, nofollow':'index, follow');if(path!=='/not-found'){assert.ok(t.includes('<meta name="robots" content="index, follow">'));assert.ok(!t.includes('noindex'));}assert.ok(!r.headers.has('etag'));assert.ok(t.length>100)});
test('www safe permanent redirect',async()=>{const r=await worker.fetch(new Request('https://www.'+DOMAIN+'/zalgo-text-generator?q=1'),env);assert.equal(r.status,308);assert.equal(r.headers.get('location'),'https://'+DOMAIN+'/zalgo-text-generator?q=1')});
test('HTTP upgrade',async()=>{const r=await worker.fetch(new Request('http://'+DOMAIN+'/text-cleaner'),env);assert.equal(r.status,308);assert.equal(r.headers.get('location'),'https://'+DOMAIN+'/text-cleaner')});
test('preview unchanged',async()=>{const r=await worker.fetch(new Request('https://'+DEV+'/'),env);assert.equal(r.status,200);const body=Buffer.from(await r.arrayBuffer());assert.deepEqual(body,fs.readFileSync(new URL('./dist/index.html',import.meta.url)))});
test('other host rejected',async()=>{assert.equal((await worker.fetch(new Request('https://evil.example/'),env)).status,403)});
test('method rejected',async()=>{assert.equal((await worker.fetch(new Request('https://'+DOMAIN+'/',{method:'POST',body:'never read'}),env)).status,405)});
test('HEAD body empty',async()=>{const r=await worker.fetch(new Request('https://'+DOMAIN+'/zalgo-text-generator',{method:'HEAD'}),env);assert.equal(r.status,200);assert.equal(await r.text(),'')});
test('asset exact',async()=>{const r=await worker.fetch(new Request('https://'+DOMAIN+'/zalgo/engine.mjs'),env);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),fs.readFileSync(new URL('./dist/zalgo/engine.mjs',import.meta.url)))});
test('query and slashes',async()=>{const r=await worker.fetch(new Request('https://'+DOMAIN+'/text-cleaner/?a=1'),env);assert.equal(r.status,308);assert.equal(r.headers.get('location'),'/text-cleaner?a=1')});

const eventUrl='https://'+DEV+'/api/_site/events';
const entrance={name:'page_view',path:'/text-cleaner',props:{entrance:true,utm_source:'chatgpt.com'},sid:'1234567890abcdef'};
function eventPost(data,url=eventUrl,headers={}){
 return new Request(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
}
function eventHarness(){
 const writes=[];
 const DB={prepare(sql){
  assert.match(sql,/^INSERT INTO shipsite_events \(id, name, path, props, occurred_at, sid\) VALUES \(\?, \?, \?, \?, \?, NULL\)$/);
  return {bind(...values){return {async run(){writes.push(values);}};}};
 }};
 return {writes,previewEnv:{...env,DB,SITE_EVENTS_PREVIEW:'1'},unflaggedEnv:{...env,DB}};
}

test('isolated preview persists only normalized anonymous event values',async()=>{
 const {writes,previewEnv}=eventHarness();
 const response=await worker.fetch(eventPost(entrance),previewEnv);
 assert.equal(response.status,204);
 assert.equal(writes.length,1);
 const [id,name,path,props,occurredAt]=writes[0];
 assert.equal(writes[0].length,5);
 assert.match(id,/^evt_[a-f0-9]{16}$/);
 assert.equal(name,'page_view');
 assert.equal(path,'/text-cleaner');
 assert.deepEqual(JSON.parse(props),entrance.props);
 assert.equal(new Date(occurredAt).toISOString(),occurredAt);
});

test('invalid requests and cross-environment writes never reach D1',async()=>{
 const {writes,previewEnv,unflaggedEnv}=eventHarness();
 const get=await worker.fetch(new Request(eventUrl),previewEnv);
 assert.equal(get.status,405);
 assert.equal(get.headers.get('Allow'),'POST');
 for(const data of [
  {...entrance,name:'unknown_event'},
  ...['checkout_completed','checkout_started','purchase','refund'].map(name=>({...entrance,name})),
  {...entrance,path:'/text-cleaner?q=private'},
  {...entrance,path:'//example.com'},
  {...entrance,props:{clipboard:'private'}},
  {...entrance,props:{entrance:true,referrer:'https://example.com/private'}},
  {name:'task_error',path:'/text-cleaner',props:{attempt_id:'1234567890abcdef',reason:'private input'}},
  {...entrance,props:[]},
  {...entrance,props:{clipboard:'x'.repeat(3000)}}
 ])assert.equal((await worker.fetch(eventPost(data),previewEnv)).status,400);
 const malformed=new Request(eventUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:'{'});
 assert.equal((await worker.fetch(malformed,previewEnv)).status,400);
 assert.equal((await worker.fetch(eventPost(entrance,eventUrl,{'Content-Type':'text/plain'}),previewEnv)).status,415);
 assert.equal((await worker.fetch(eventPost(entrance,eventUrl,{Origin:'https://other.example'}),previewEnv)).status,403);
 assert.equal((await worker.fetch(eventPost(entrance),unflaggedEnv)).status,503);
 assert.equal((await worker.fetch(eventPost(entrance,'https://'+DOMAIN+'/api/_site/events'),previewEnv)).status,503);
 assert.equal(writes.length,0);
});

test('QA visit throttling rejects excess writes',async()=>{
 const {writes,previewEnv}=eventHarness();
 const post=()=>worker.fetch(eventPost(entrance,eventUrl,{'x-shipsite-qa-visit':'rate-test','CF-Connecting-IP':'192.0.2.2'}),previewEnv);
 const results=await Promise.all(Array.from({length:61},post));
 assert.deepEqual(results.map(r=>r.status),[...Array(60).fill(204),429]);
 assert.equal(writes.length,60);
});
