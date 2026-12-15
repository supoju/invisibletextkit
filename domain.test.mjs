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

test('only exact event POST bypasses the normal method policy',async()=>{
 let writes=0;
 const bindings={...env,DB:{prepare(){writes++;throw new Error('unexpected event write');}}};
 for(const path of ['/api/_site/events/','/api/_site/events-extra','/api/_site/other']){
  const r=await worker.fetch(new Request('https://'+DOMAIN+path,{method:'POST',body:'{}'}),bindings);
  assert.equal(r.status,405);
 }
 const endpoint='https://'+DOMAIN+'/api/_site/events';
 assert.equal((await worker.fetch(new Request(endpoint,{method:'PUT',body:'{}'}),bindings)).status,405);
 assert.equal((await worker.fetch(new Request(endpoint,{method:'POST',body:'{}'}),bindings)).status,400);
 assert.equal(writes,0);
});

test('formal production CSP follows configured scripts and reporting origins without relaxing other directives',async()=>{
 const tags=JSON.parse(fs.readFileSync(new URL('./site-settings.json',import.meta.url),'utf8')).analyticsTags;
 const encoded=JSON.stringify(tags).replaceAll('&','&amp;').replaceAll('"','&quot;');
 const production='<script type="module" src="/site-analytics.mjs" data-analytics-tags="'+encoded+'"></script>';
 const preview='<script type="module" src="/site-events-preview.mjs"></script>';
 for(const entry of [production,preview]){
  const bindings={ASSETS:{fetch:async()=>new Response('<html><head>'+entry+'</head><body></body></html>')}};
  const url='https://'+DOMAIN+'/';
  const response=await worker.fetch(new Request(url),bindings);
  const head=await worker.fetch(new Request(url,{method:'HEAD'}),bindings);
  assert.equal(response.status,200);
  const csp=response.headers.get('content-security-policy');
  assert.equal(head.headers.get('content-security-policy'),csp);
  const sources=name=>csp.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+' '))?.split(/\s+/).slice(1)||[];
  const scripts=sources('script-src'),connect=sources('connect-src'),images=sources('img-src');
  assert.ok(scripts.includes("'self'")&&connect.includes("'self'"));
  assert.ok(!scripts.includes("'unsafe-inline'")&&!scripts.includes("'unsafe-eval'"));
  assert.ok(!connect.includes("'none'")&&!connect.includes('*'));
  for(const directive of ['object-src','frame-ancestors','form-action'])assert.deepEqual(sources(directive),["'none'"]);
  const enabled=entry===production;
  const plausible=new URL(tags.plausible.src);
  for(const host of [plausible.origin+plausible.pathname,'https://www.googletagmanager.com','https://www.clarity.ms','https://scripts.clarity.ms'])assert.equal(scripts.includes(host),enabled,host);
  for(const host of [plausible.origin,'https://www.googletagmanager.com','https://*.google-analytics.com','https://*.analytics.google.com','https://*.clarity.ms','https://c.bing.com'])assert.equal(connect.includes(host),enabled,host);
  for(const host of ['https://*.google-analytics.com','https://*.clarity.ms','https://c.bing.com'])assert.equal(images.includes(host),enabled,host);
  assert.equal(scripts.includes('https://static.cloudflareinsights.com'),enabled&&Boolean(tags.cloudflare));
  assert.equal(connect.includes('https://cloudflareinsights.com'),enabled&&Boolean(tags.cloudflare));
  assert.equal(response.headers.get('x-robots-tag'),'index, follow');
 }
});
