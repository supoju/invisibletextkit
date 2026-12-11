import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import worker,{DEV,DOMAIN} from './worker-domain.mjs';import {routes as inheritedRoutes} from './routes-zalgo.mjs';
const routes=inheritedRoutes.map(r=>r.path==='/pt-BR/'?{...r,path:'/pt-br'}:r);
const env={ASSETS:{fetch:async req=>{try{return new Response(fs.readFileSync(new URL('./dist/'+new URL(req.url).pathname.slice(1),import.meta.url)),{status:200})}catch{return new Response('missing',{status:404})}}}};
for(const r of routes)test('index and head '+r.path,async()=>{for(const method of ['GET','HEAD']){const out=await worker.fetch(new Request('https://'+DOMAIN+r.path,{method}),env);assert.equal(out.status,200);assert.equal(out.headers.get('x-robots-tag'),'index, follow');const text=await out.text();if(method==='GET'){assert.ok(text.includes('<meta name="robots" content="index, follow">'));assert.ok(!text.includes('noindex'));assert.ok(!text.includes('https://'+DEV));}else assert.equal(text,'');}});
test('robots and sitemap public GET/HEAD',async()=>{for(const path of ['/robots.txt','/sitemap.xml'])for(const method of ['GET','HEAD']){const out=await worker.fetch(new Request('https://'+DOMAIN+path,{method}),env);assert.equal(out.status,200);const t=await out.text();if(method==='HEAD')assert.equal(t,'');else if(path==='/robots.txt'){assert.ok(t.includes('Allow: /'));assert.ok(!t.includes('Disallow'));assert.ok(t.includes('Sitemap: https://'+DOMAIN+'/sitemap.xml'));}else {const loc=[...t.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);assert.deepEqual(loc,routes.map(r=>'https://'+DOMAIN+r.path));assert.equal(new Set(loc).size,routes.length);assert.ok(loc.includes('https://'+DOMAIN+'/pt-br'));assert.ok(!loc.includes('https://'+DOMAIN+'/pt-br/')&&!loc.includes('https://'+DOMAIN+'/pt-BR/'));}}});
test('dev still noindex and blocked crawling',async()=>{for(const path of ['/','/text-cleaner','/zalgo-text-generator','/robots.txt']){const out=await worker.fetch(new Request('https://'+DEV+path),env);assert.match(out.headers.get('x-robots-tag'),/noindex/);const t=await out.text();assert.ok(path==='/robots.txt'?t.includes('Disallow: /'):t.includes('noindex'));}});
test('invalid URLs remain noindex 404',async()=>{for(const path of ['/not-a-page','/ja/not-a-page','/sitemap-bogus.xml']){const out=await worker.fetch(new Request('https://'+DOMAIN+path),env);assert.equal(out.status,404);assert.match(out.headers.get('x-robots-tag'),/noindex/);}});

test('cleaner publishes exact examples and links to the existing paste check',async()=>{
 const {clean,defaultOptions}=await import('./dist/text-engine.mjs');
 const copy=JSON.parse(fs.readFileSync(new URL('./text-cleaner-release-overlay.json',import.meta.url),'utf8'));
 const get=path=>worker.fetch(new Request('https://'+DOMAIN+path),env);
 const cleaner=await get('/text-cleaner');
 assert.equal(cleaner.status,200);
 const page=await cleaner.text();
 assert.ok(page.includes('<title>'+copy.title+'</title>'));
 assert.ok(page.includes('<meta name="description" content="'+copy.description+'">'));
 assert.ok(page.includes('<p class="intro">'+copy.intro+'</p>'));
 for(const [question,answer] of copy.faq)assert.ok(page.includes('<h3>'+question+'</h3><p>'+answer+'</p>'),question);
 const escapes={' ':'\\u0020','\t':'\\t','\n':'\\n','\u00a0':'\\u00A0','\u200b':'\\u200B'};
 const show=text=>Array.from(text,char=>escapes[char]??char).join('');
 for(const {heading,operation,options:enabled,input,output} of copy.examples){
  const options=defaultOptions();
  for(const key of enabled){
   assert.ok(Object.hasOwn(options,key),key);
   assert.ok(page.includes('data-option="'+key+'"'),key);
   options[key]=true;
  }
  const result=clean({tool:'cleaner',input,options});
  assert.equal(result.ok,true,heading);
  assert.equal(result.text,output,heading);
  assert.ok(page.includes('<h3>'+heading+'</h3><p>Options: '+operation+'</p><p>Input: <code>'+show(input)+'</code></p><p>Output: <code>'+show(result.text)+'</code></p>'),heading);
 }
 const link=page.match(/<a href="(\/#inspect)">Check pasted text for invisible characters on the homepage<\/a>/);
 assert.ok(link);
 const target=new URL(link[1],'https://'+DOMAIN);
 const home=await get(target.pathname);
 assert.equal(home.status,200);
 const homePage=await home.text();
 assert.ok(homePage.includes('id="'+target.hash.slice(1)+'"'));
 assert.match(homePage,/<textarea\b[^>]*\bid="inspection"/);
});
