import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import worker,{DEV,DOMAIN} from './worker-domain.mjs';import {routes} from './routes-zalgo.mjs';
const env={ASSETS:{fetch:async req=>{try{return new Response(fs.readFileSync(new URL('./dist/'+new URL(req.url).pathname.slice(1),import.meta.url)),{status:200})}catch{return new Response('missing',{status:404})}}}};
for(const r of routes)test('index and head '+r.path,async()=>{for(const method of ['GET','HEAD']){const out=await worker.fetch(new Request('https://'+DOMAIN+r.path,{method}),env);assert.equal(out.status,200);assert.equal(out.headers.get('x-robots-tag'),'index, follow');const text=await out.text();if(method==='GET'){assert.ok(text.includes('<meta name="robots" content="index, follow">'));assert.ok(!text.includes('noindex'));assert.ok(!text.includes('https://'+DEV));}else assert.equal(text,'');}});
test('robots and sitemap public GET/HEAD',async()=>{for(const path of ['/robots.txt','/sitemap.xml'])for(const method of ['GET','HEAD']){const out=await worker.fetch(new Request('https://'+DOMAIN+path,{method}),env);assert.equal(out.status,200);const t=await out.text();if(method==='HEAD')assert.equal(t,'');else if(path==='/robots.txt'){assert.ok(t.includes('Allow: /'));assert.ok(!t.includes('Disallow'));assert.ok(t.includes('Sitemap: https://'+DOMAIN+'/sitemap.xml'));}else {const loc=[...t.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);assert.deepEqual(loc,routes.map(r=>'https://'+DOMAIN+r.path));assert.equal(new Set(loc).size,routes.length);}}});
test('dev still noindex and blocked crawling',async()=>{for(const path of ['/','/zalgo-text-generator','/robots.txt']){const out=await worker.fetch(new Request('https://'+DEV+path),env);assert.match(out.headers.get('x-robots-tag'),/noindex/);const t=await out.text();assert.ok(path==='/robots.txt'?t.includes('Disallow: /'):t.includes('noindex'));}});
test('invalid URLs remain noindex 404',async()=>{for(const path of ['/not-a-page','/ja/not-a-page','/sitemap-bogus.xml']){const out=await worker.fetch(new Request('https://'+DOMAIN+path),env);assert.equal(out.status,404);assert.match(out.headers.get('x-robots-tag'),/noindex/);}});

function cspDirectives(response){
 const csp=response.headers.get('Content-Security-Policy');
 assert.ok(csp);
 return Object.fromEntries(csp.split(';').map(d=>d.trim()).filter(Boolean).map(d=>{
  const [name,...sources]=d.split(/\s+/);
  return [name,sources];
 }));
}

test('only canonical production pages get configured analytics CSP permissions',async()=>{
 const previewEnv={...env,SITE_EVENTS_PREVIEW:'1'};
 const previewUrl='https://'+DEV+'/';
 const formalUrl='https://'+DOMAIN+'/';
 const baseline=cspDirectives(await worker.fetch(new Request(previewUrl),env));
 const firstPartyOnly={...baseline,'connect-src':['https://'+DEV+'/api/_site/events']};
 assert.deepEqual(cspDirectives(await worker.fetch(new Request(previewUrl),previewEnv)),firstPartyOnly);
 const collect=['https://www.google-analytics.com/g/collect','https://region1.google-analytics.com/g/collect'];
 const expected={...baseline,
  'script-src':[...baseline['script-src'],'https://www.googletagmanager.com/gtag/js','https://www.googletagmanager.com/gtag/destination','https://plausible.shipsolo.io/js/script.js'],
  'img-src':[...baseline['img-src'],...collect],
  'connect-src':['https://'+DOMAIN+'/api/_site/events',...collect,'https://plausible.shipsolo.io/api/event']
 };
 for(const method of ['GET','HEAD']){
  const formal=await worker.fetch(new Request(formalUrl,{method}),env);
  assert.equal(formal.status,200);
  assert.deepEqual(cspDirectives(formal),expected);
 }
 assert.deepEqual(cspDirectives(await worker.fetch(new Request(formalUrl),previewEnv)),baseline);
 assert.deepEqual(cspDirectives(await worker.fetch(new Request(formalUrl+'not-a-page'),env)),baseline);
 const redirect=await worker.fetch(new Request('https://www.'+DOMAIN+'/'),env);
 assert.equal(redirect.status,308);
 assert.equal(redirect.headers.get('Content-Security-Policy'),null);
});
