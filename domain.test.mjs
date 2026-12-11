import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import worker,{DEV,DOMAIN} from './worker-domain.mjs';import siteConfig from './lib/site-config.json' with {type:'json'};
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

test('shared measurement entry and CSP follow the build and serving hostname',async()=>{
 const production=fs.existsSync(new URL('./dist/site-analytics.mjs',import.meta.url));
 const plausible=new URL(siteConfig.analyticsTags.plausible.src).origin;
 for(const host of [DOMAIN,DEV])for(const path of ['/','/text-repeater','/zalgo-text-generator','/ja/','/privacy']){
  const request=new Request('https://'+host+path);
  const r=await worker.fetch(request,env);
  const html=await r.text();
  const analytics=production&&host===DOMAIN;
  assert.equal(html.includes('src="/site-analytics.mjs"'),analytics);
  assert.equal(html.includes('src="/site-events.mjs?build=production"'),analytics);
  assert.equal(html.includes('src="/site-events.mjs"'),!analytics);
  const policy=r.headers.get('Content-Security-Policy');
  const directives=new Map(policy.split(';').map(d=>d.trim().split(/\s+/)).map(([key,...values])=>[key,values]));
  const scripts=directives.get('script-src-elem')??directives.get('script-src');
  const connections=directives.get('connect-src');
  assert.ok(connections.includes("'self'"));
  assert.ok(!scripts.includes("'unsafe-inline'"));
  for(const source of [plausible,'https://www.googletagmanager.com']){
   assert.equal(scripts.includes(source),analytics);
   assert.equal(connections.includes(source),analytics);
  }
  assert.equal(connections.includes('https://*.google-analytics.com'),analytics);
  if(host===DOMAIN){
   const head=await worker.fetch(new Request(request,{method:'HEAD'}),env);
   assert.equal(head.headers.get('Content-Security-Policy'),policy);
  }
 }
 for(const host of [DOMAIN,DEV]){
  const events=await worker.fetch(new Request('https://'+host+'/site-events.mjs'),env);
  assert.equal(events.status,200);
  assert.match(await events.text(),/\/api\/_site\/events/);
  const loader=await worker.fetch(new Request('https://'+host+'/site-analytics.mjs'),env);
  if(production&&host===DOMAIN){
   assert.equal(loader.status,200);
   assert.match(loader.headers.get('Content-Type'),/javascript/);
   const code=await loader.text();
   assert.match(code,/config\.analyticsTags/);
   assert.ok(code.includes(siteConfig.analyticsTags.ga4));
  }else assert.equal(loader.status,404);
 }
});

test('site event POST persists before asset routing and rejects payment events',async()=>{
 const rows=[];
 const handlerEnv={ASSETS:{fetch(){assert.fail('event POST must not request assets')}},DB:{
  prepare(sql){return {bind:(...values)=>({sql,values})}},
  async batch(statements){rows.push(...statements);return statements.map(()=>({success:true}))}
 }};
 for(const host of [DOMAIN,DEV]){
  const post=name=>worker.fetch(new Request('https://'+host+'/api/_site/events',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,path:'/',props:{format:'text'}})
  }),handlerEnv);
  assert.equal((await post('checkout_completed')).status,400);
  assert.equal((await post('export')).status,200);
 }
 assert.equal(rows.length,4);
 for(const {sql,values} of rows.filter(row=>row.sql.startsWith('INSERT'))){
  assert.match(sql,/INSERT INTO shipsite_events/);
  assert.match(values[0],/^evt_[0-9a-f]{16}$/);
  assert.deepEqual(values.slice(1,4),['export','/','{"format":"text"}']);
  assert.equal(values[5],null);
 }
});
