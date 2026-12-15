import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import worker,{DEV,DOMAIN} from './worker-domain.mjs';import {routes as baseRoutes} from './routes-zalgo.mjs';
const guide='/narrow-no-break-space';
const routes=[...baseRoutes,{path:guide}];
const env={ASSETS:{fetch:async req=>{try{return new Response(fs.readFileSync(new URL('./dist/'+new URL(req.url).pathname.slice(1),import.meta.url)),{status:200})}catch{return new Response('missing',{status:404})}}}};
for(const r of routes)test('index and head '+r.path,async()=>{for(const method of ['GET','HEAD']){const out=await worker.fetch(new Request('https://'+DOMAIN+r.path,{method}),env);assert.equal(out.status,200);assert.equal(out.headers.get('x-robots-tag'),'index, follow');const text=await out.text();if(method==='GET'){assert.ok(text.includes('<meta name="robots" content="index, follow">'));assert.ok(!text.includes('noindex'));assert.ok(!text.includes('https://'+DEV));}else assert.equal(text,'');}});
test('robots and sitemap public GET/HEAD',async()=>{for(const path of ['/robots.txt','/sitemap.xml'])for(const method of ['GET','HEAD']){const out=await worker.fetch(new Request('https://'+DOMAIN+path,{method}),env);assert.equal(out.status,200);const t=await out.text();if(method==='HEAD')assert.equal(t,'');else if(path==='/robots.txt'){assert.ok(t.includes('Allow: /'));assert.ok(!t.includes('Disallow'));assert.ok(t.includes('Sitemap: https://'+DOMAIN+'/sitemap.xml'));}else {const loc=[...t.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);assert.deepEqual(loc,routes.map(r=>'https://'+DOMAIN+r.path));assert.equal(new Set(loc).size,routes.length);}}});
test('dev still noindex and blocked crawling',async()=>{for(const path of ['/','/zalgo-text-generator',guide,'/robots.txt']){const out=await worker.fetch(new Request('https://'+DEV+path),env);assert.match(out.headers.get('x-robots-tag'),/noindex/);const t=await out.text();assert.ok(path==='/robots.txt'?t.includes('Disallow: /'):t.includes('noindex'));}});
test('invalid URLs remain noindex 404',async()=>{for(const path of ['/not-a-page','/ja/not-a-page','/sitemap-bogus.xml',guide+'/missing']){const out=await worker.fetch(new Request('https://'+DOMAIN+path),env);assert.equal(out.status,404);assert.match(out.headers.get('x-robots-tag'),/noindex/);}});

test('narrow space guide has exact characters, readable escapes and working links',async()=>{
 const get=path=>worker.fetch(new Request('https://'+DOMAIN+path),env);
 const page=await get(guide);
 assert.equal(page.status,200);
 const html=await page.text();
 assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m=>m[1]),['https://'+DOMAIN+guide]);
 assert.match(html,/<title>Narrow No-Break Space U\+202F/i);
 const field=html.match(/<textarea id="copy-space"[^>]*>([^<]*)<\/textarea>/);
 assert.ok(field);
 assert.deepEqual(Array.from(field[1],c=>c.codePointAt(0)),[0x202F]);
 const samples=[...html.matchAll(/data-space="([0-9A-F]+)">Mass: <span>([^<]*)<\/span><\/div>/g)];
 assert.deepEqual(samples.map(m=>m[1]),['0020','00A0','202F']);
 assert.deepEqual(samples.map(m=>Array.from(m[2],c=>c.codePointAt(0))),[0x20,0xA0,0x202F].map(cp=>[0x32,0x35,cp,0x6B,0x67]));
 const codes=[...html.matchAll(/<code>([^<]*)<\/code>/g)].map(m=>m[1].replaceAll('&amp;','&'));
 for(const expected of ['U+202F','&#8239;','&#x202F;','\\u202F'])assert.ok(codes.includes(expected),expected);
 const links=new Set([...html.matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]));
 assert.ok(links.has('/')&&links.has('/text-repeater'));
 for(const path of links){
  assert.ok(baseRoutes.some(r=>r.path===path),path);
  assert.equal((await get(path)).status,200,path);
 }
 const about=await (await get('/about')).text();
 assert.ok(about.includes('<a href="'+guide+'">narrow no-break space (U+202F)</a>'));
});

test('guide preview, method and redirect boundaries',async()=>{
 for(const host of [DOMAIN,DEV]){
  const url='https://'+host+guide;
  const redirect=await worker.fetch(new Request(url+'/?test=1'),env);
  assert.equal(redirect.status,308);
  assert.equal(redirect.headers.get('location'),guide+'?test=1');
  assert.match(redirect.headers.get('x-robots-tag'),/noindex/);
  const rejected=await worker.fetch(new Request(url,{method:'POST'}),env);
  assert.equal(rejected.status,405);
  assert.match(rejected.headers.get('x-robots-tag'),/noindex/);
 }
 for(const method of ['GET','HEAD']){
  const out=await worker.fetch(new Request('https://'+DEV+guide,{method}),env);
  assert.equal(out.status,200);
  assert.equal(out.headers.get('x-robots-tag'),'noindex, nofollow');
  const html=await out.text();
  if(method==='HEAD')assert.equal(html,'');
  else {
   assert.ok(html.includes('<meta name="robots" content="noindex, nofollow">'));
   assert.ok(html.includes('<link rel="canonical" href="https://'+DEV+guide+'">'));
  }
 }
});
