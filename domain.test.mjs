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

for(const host of [DOMAIN,DEV])test('Portuguese canonical tool and inherited compatibility on '+host,async()=>{
 const origin='https://'+host;
 const get=(path,method='GET')=>worker.fetch(new Request(origin+path,{method}),env);
 const robots=host===DOMAIN?'index, follow':'noindex, nofollow';
 const canonical=origin+'/pt-br';
 const query='?from=tool%2Fcopy&n=3&n=5';
 const built=fs.readFileSync(new URL('./dist/pt-BR/index.html',import.meta.url),'utf8');
 const home=fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8');
 const entries=html=>html.match(/<script type="module" src="\/site-(?:analytics|events-preview)\.mjs"[^>]*><\/script>/g)||[];
 assert.equal(entries(home).length,1);
 assert.deepEqual(entries(built),entries(home));
 const manifest=JSON.parse(fs.readFileSync(new URL('./build-manifest-zalgo.json',import.meta.url),'utf8'));
 const {createHash}=await import('node:crypto');
 assert.equal(manifest.files['pt-BR/index.html'],createHash('sha256').update(built).digest('hex'));
 const reference=await get('/pt-BR/');
 const policy=reference.headers.get('content-security-policy');
 assert.ok(policy);
 const inherited=await reference.text();
 for(const method of ['GET','HEAD']){
  for(const alias of ['/pt-br/','/pt-BR']){
   const redirect=await get(alias+query,method);
   assert.equal(redirect.status,308,alias);
   assert.equal(redirect.headers.get('location'),'/pt-br'+query);
   assert.equal(await redirect.text(),'');
  }
  for(const path of ['/pt-br','/pt-BR/']){
   const response=await get(path+query,method);
   assert.equal(response.status,200,path);
   assert.equal(response.headers.get('x-robots-tag'),robots);
   assert.equal(response.headers.get('content-security-policy'),policy);
   const html=await response.text();
   if(method==='HEAD'){assert.equal(html,'');continue;}
   assert.equal(html,inherited);
   if(host===DEV)assert.equal(html,built);
   assert.deepEqual(entries(html),entries(home));
   assert.ok(html.includes(`<meta name="robots" content="${robots}">`));
   assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(match=>match[1]),[canonical]);
   assert.ok(html.includes(`<meta property="og:url" content="${canonical}">`));
   assert.ok(html.includes(`<link rel="alternate" hreflang="pt-BR" href="${canonical}">`));
   assert.ok(html.includes(`<link rel="alternate" hreflang="en" href="${origin}/">`));
   assert.match(html,/<html lang="pt-BR"[^>]*>/);
   assert.match(html,/<title>Caractere Invisível.*Copiar e Colar.*<\/title>/);
   assert.match(html,/<h1\b[^>]*>Caractere invisível para copiar e colar<\/h1>/);
   assert.match(html,/<form\b[^>]*id="copy-form"/);
   assert.match(html,/<textarea\b[^>]*id="inspection"/);
   assert.ok(html.includes('src="/ui.mjs"'));
   if(host===DOMAIN)assert.ok(!html.includes('https://'+DEV));
  }
 }
 for(const path of ['/','/#inspect','/text-cleaner','/text-repeater']){
  assert.ok(inherited.includes(`href="${path}" hreflang="en">`),path);
  const linked=await get(path);
  assert.equal(linked.status,200,path);
  if(path==='/#inspect'){
   const root=await linked.text();
   assert.match(root,/id="inspect"/);
   assert.match(root,/<textarea\b[^>]*id="inspection"/);
  }
 }
 for(const path of ['/pt-BR/about','/pt-BR/privacy','/pt-BR/terms','/ui.mjs']){
  assert.equal((await get(path)).status,200,path);
 }
 for(const path of ['/pt-br','/pt-br/','/pt-BR/'])assert.equal((await get(path,'POST')).status,405,path);
 if(host===DEV){
  const robotsFile=await get('/robots.txt');
  assert.equal(robotsFile.status,200);
  assert.match(await robotsFile.text(),/Disallow: \//);
 }
});

for(const host of [DOMAIN,DEV])test('built English entries lead to the real Portuguese tool on '+host,async()=>{
 const origin='https://'+host;
 const get=path=>worker.fetch(new Request(origin+path),env);
 const target=await get('/pt-br');
 assert.equal(target.status,200);
 const pt=await target.text();
 assert.match(pt,/<html lang="pt-BR"/);
 assert.match(pt,/<form\b[^>]*id="copy-form"/);
 assert.match(pt,/<textarea\b[^>]*id="inspection"/);
 const entry='<a href="/pt-br" lang="pt-BR" hreflang="pt-BR">Português (Brasil) — caractere invisível</a>';
 for(const [path,file] of [['/','index.html'],['/text-repeater','text-repeater.html'],['/text-cleaner','text-cleaner.html']]){
  const built=fs.readFileSync(new URL('./dist/'+file,import.meta.url),'utf8');
  const response=await get(path);
  assert.equal(response.status,200,path);
  assert.equal(response.headers.get('x-robots-tag'),host===DOMAIN?'index, follow':'noindex, nofollow');
  const page=await response.text();
  if(host===DEV)assert.equal(page,built,path);
  for(const [html,hostname] of [[built,DEV],[page,host]]){
   const main=html.slice(html.indexOf('<main'),html.indexOf('</main>'));
   assert.equal(main.split(entry).length,2,path);
   assert.doesNotMatch(html,/href="(?:https:\/\/[^/]+)?\/pt-BR\/?(?=["?#])|href="(?:https:\/\/[^/]+)?\/pt-br\/(?=["?#])/);
   assert.ok(html.includes('href="/narrow-no-break-space"'));
   if(path==='/'){
    assert.ok(html.includes('<a lang="pt-BR" hreflang="pt-BR" href="/pt-br">'));
    const alternates=[...html.matchAll(/<link rel="alternate" hreflang="pt-BR" href="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(alternates,['https://'+hostname+'/pt-br']);
   }
  }
  assert.ok(pt.includes('href="'+path+'" hreflang="en">'),path);
 }
 for(const path of ['/pt-BR/about','/pt-BR/privacy','/pt-BR/terms']){
  const response=await get(path);
  assert.equal(response.status,200,path);
  const html=await response.text();
  assert.match(html,/<html lang="pt-BR"/);
  assert.ok(html.includes('<link rel="canonical" href="'+origin+path+'">'),path);
 }
});

test('Portuguese routing preserves host boundaries and canonical upgrades',async()=>{
 for(const path of ['/pt-br','/pt-br/','/pt-BR/']){
  const denied=await worker.fetch(new Request('https://evil.example'+path),env);
  assert.equal(denied.status,403);
  assert.equal(denied.headers.get('x-robots-tag'),'noindex, nofollow');
 }
 for(const prefix of ['http://'+DOMAIN,'https://www.'+DOMAIN]){
  const redirect=await worker.fetch(new Request(prefix+'/pt-br/?from=test'),env);
  assert.equal(redirect.status,308);
  assert.equal(redirect.headers.get('location'),'https://'+DOMAIN+'/pt-br?from=test');
 }
 const missing={ASSETS:{fetch:async()=>new Response(null,{status:404})}};
 for(const host of [DOMAIN,DEV]){
  const unavailable=await worker.fetch(new Request('https://'+host+'/pt-br'),missing);
  assert.equal(unavailable.status,503);
  assert.match(unavailable.headers.get('x-robots-tag'),/noindex/);
 }
});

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

test('preview enforces same-origin measurement even when serving a production artifact',async()=>{
 const tags=JSON.parse(fs.readFileSync(new URL('./site-settings.json',import.meta.url),'utf8')).analyticsTags;
 const encoded=JSON.stringify(tags).replaceAll('&','&amp;').replaceAll('"','&quot;');
 const entry='<script type="module" src="/site-analytics.mjs" data-analytics-tags="'+encoded+'"></script>';
 const bindings={ASSETS:{fetch:async()=>new Response('<html><head>'+entry+'</head><body></body></html>')}};
 for(const host of [DEV,'localhost','127.0.0.1']){
  let policy;
  for(const method of ['GET','HEAD']){
   const response=await worker.fetch(new Request('https://'+host+'/',{method}),bindings);
   assert.equal(response.status,200);
   const csp=response.headers.get('content-security-policy');
   if(method==='GET')policy=csp;
   else assert.equal(csp,policy);
   const policies=csp.split(',').map(value=>value.trim().split(';').map(d=>d.trim()).filter(Boolean));
   // CSP policies are intersected, not unioned. One restrictive policy must
   // independently prohibit every external script, fetch and tracking pixel.
   assert.ok(policies.some(directives=>directives.includes("script-src 'self'")&&
    directives.includes("connect-src 'self'")&&directives.includes("img-src 'self' data:")&&
    !directives.some(d=>d.startsWith('script-src-elem '))),host);
   assert.match(response.headers.get('x-robots-tag'),/noindex/);
  }
 }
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
  assert.equal(csp.split(',').length,1,'formal pages must not inherit the preview restriction');
  for(const host of ['https://region1.google-analytics.com','https://region1.analytics.google.com']){
   assert.equal(connect.includes(host),enabled,host);
   assert.equal(images.includes(host),enabled,host);
   assert.ok(!scripts.includes(host),host);
  }
  for(const sources of [scripts,connect,images]){
   assert.ok(!sources.includes('*')&&!sources.includes('https:'));
  }
  const plausible=new URL(tags.plausible.src);
  for(const host of [plausible.origin+plausible.pathname,'https://www.googletagmanager.com','https://www.clarity.ms','https://scripts.clarity.ms'])assert.equal(scripts.includes(host),enabled,host);
  for(const host of [plausible.origin,'https://www.googletagmanager.com','https://*.google-analytics.com','https://*.analytics.google.com','https://*.clarity.ms','https://c.bing.com'])assert.equal(connect.includes(host),enabled,host);
  for(const host of ['https://*.google-analytics.com','https://*.clarity.ms','https://c.bing.com'])assert.equal(images.includes(host),enabled,host);
  assert.ok(!scripts.includes(plausible.origin),'Plausible script permission is limited to its configured path');
  assert.ok(!images.includes(plausible.origin));
  assert.equal(scripts.includes('https://static.cloudflareinsights.com'),enabled&&Boolean(tags.cloudflare));
  assert.equal(connect.includes('https://cloudflareinsights.com'),enabled&&Boolean(tags.cloudflare));
  assert.equal(response.headers.get('x-robots-tag'),'index, follow');
 }
});
