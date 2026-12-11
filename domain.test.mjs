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
for(const host of [DOMAIN,DEV])test('Brazilian Portuguese home and aliases on '+host,async()=>{
 for(const method of ['GET','HEAD']){
  for(const alias of ['/pt-br/','/pt-BR/','/pt-BR']){
   const redirect=await worker.fetch(new Request(`https://${host}${alias}?from=test`,{method}),env);
   assert.equal(redirect.status,308);
   assert.equal(redirect.headers.get('location'),'/pt-br?from=test');
  }
  const result=await worker.fetch(new Request(`https://${host}/pt-br`,{method}),env);
  assert.equal(result.status,200);
  const robots=host===DOMAIN?'index, follow':'noindex, nofollow';
  assert.equal(result.headers.get('x-robots-tag'),robots);
  const body=await result.text();
  if(method==='HEAD'){assert.equal(body,'');continue;}
  assert.ok(body.includes(`<meta name="robots" content="${robots}">`));
  assert.ok(body.includes(`<link rel="canonical" href="https://${host}/pt-br">`));
  assert.ok(body.includes(`<meta property="og:url" content="https://${host}/pt-br">`));
  assert.ok(body.includes(`<link rel="alternate" hreflang="pt-BR" href="https://${host}/pt-br">`));
  assert.ok(body.includes(`<link rel="alternate" hreflang="en" href="https://${host}/">`));
  assert.match(body,/<html lang="pt-BR">/);
  assert.match(body,/<title>Caractere Invisível.*Copiar e Colar.*<\/title>/);
  assert.match(body,/<h1\b[^>]*>Caractere invisível para copiar e colar<\/h1>/);
  for(const marker of ['id="copy-form"','id="inspection"','src="/ui.mjs"'])assert.ok(body.includes(marker),marker);
  for(const target of ['/','/#inspect','/text-cleaner','/text-repeater']){
   assert.ok(body.includes(`href="${target}" hreflang="en">`),target);
   const linked=await worker.fetch(new Request(new URL(target,`https://${host}`)),env);
   assert.equal(linked.status,200,target);
   if(target==='/#inspect')assert.match(await linked.text(),/id="inspect"/);
  }
 }
});
test('existing pages link to the canonical Portuguese home',async()=>{
 for(const path of ['/','/text-repeater','/text-cleaner']){
  const result=await worker.fetch(new Request(`https://${DOMAIN}${path}`),env);
  assert.equal(result.status,200);
  const body=await result.text();
  assert.match(body,/<a href="\/pt-br" lang="pt-BR" hreflang="pt-BR">Português \(Brasil\)/,path);
  assert.doesNotMatch(body,/\/pt-BR\/(?=["#?])/);
  if(path==='/'){
   assert.ok(body.includes('<a lang="pt-BR" hreflang="pt-BR" href="/pt-br">'));
   assert.ok(body.includes(`<link rel="alternate" hreflang="pt-BR" href="https://${DOMAIN}/pt-br">`));
  }
 }
});
