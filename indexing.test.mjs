import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import worker,{DEV,DOMAIN} from './worker-domain.mjs';import {routes as baseRoutes} from './routes-zalgo.mjs';
const guide='/narrow-no-break-space';
const hangul='/hangul-filler';
const highlight='/instagram-highlight-name-blank';
const freeFire='/free-fire-name-space';
const routes=[...baseRoutes,{path:guide},{path:hangul},{path:highlight},{path:freeFire}];
const env={ASSETS:{fetch:async req=>{try{return new Response(fs.readFileSync(new URL('./dist/'+new URL(req.url).pathname.slice(1),import.meta.url)),{status:200})}catch{return new Response('missing',{status:404})}}}};
for(const r of routes)test('index and head '+r.path,async()=>{for(const method of ['GET','HEAD']){const out=await worker.fetch(new Request('https://'+DOMAIN+r.path,{method}),env);assert.equal(out.status,200);assert.equal(out.headers.get('x-robots-tag'),'index, follow');const text=await out.text();if(method==='GET'){assert.ok(text.includes('<meta name="robots" content="index, follow">'));assert.ok(!text.includes('noindex'));assert.ok(!text.includes('https://'+DEV));}else assert.equal(text,'');}});
test('robots and sitemap public GET/HEAD',async()=>{for(const path of ['/robots.txt','/sitemap.xml'])for(const method of ['GET','HEAD']){const out=await worker.fetch(new Request('https://'+DOMAIN+path,{method}),env);assert.equal(out.status,200);const t=await out.text();if(method==='HEAD')assert.equal(t,'');else if(path==='/robots.txt'){assert.ok(t.includes('Allow: /'));assert.ok(!t.includes('Disallow'));assert.ok(t.includes('Sitemap: https://'+DOMAIN+'/sitemap.xml'));}else {const loc=[...t.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);const expected=routes.map(r=>'https://'+DOMAIN+(r.path==='/pt-BR/'?'/pt-br':r.path));assert.deepEqual(loc,expected);assert.equal(new Set(loc).size,routes.length);assert.deepEqual(loc.filter(url=>/\/pt-br\/?$/i.test(url)),['https://'+DOMAIN+'/pt-br']);assert.ok(loc.includes('https://'+DOMAIN+guide));}}});
test('dev still noindex and blocked crawling',async()=>{for(const path of ['/','/text-cleaner','/text-repeater','/pt-br','/pt-BR/','/zalgo-text-generator',guide,hangul,highlight,freeFire,'/robots.txt']){const out=await worker.fetch(new Request('https://'+DEV+path),env);assert.match(out.headers.get('x-robots-tag'),/noindex/);const t=await out.text();assert.ok(path==='/robots.txt'?t.includes('Disallow: /'):t.includes('noindex'));}});
test('invalid URLs remain noindex 404',async()=>{for(const path of ['/not-a-page','/ja/not-a-page','/sitemap-bogus.xml',guide+'/missing']){const out=await worker.fetch(new Request('https://'+DOMAIN+path),env);assert.equal(out.status,404);assert.match(out.headers.get('x-robots-tag'),/noindex/);}});

test('cleaner examples use real characters, the built engine and the actual controls',async()=>{
 const {clean,defaultOptions}=await import('./dist/text-engine.mjs');
 const copy=JSON.parse(fs.readFileSync(new URL('./text-cleaner-release-overlay.json',import.meta.url),'utf8'));
 const built=fs.readFileSync(new URL('./dist/text-cleaner.html',import.meta.url),'utf8');
 const get=(host,path)=>worker.fetch(new Request('https://'+host+path),env);
 const expected=[
  [['ascii_line_edge_trim','collapse_ascii_space'],'  A  B\tC \t','A B\tC'],
  [['remove_blank_lines'],'A\n\n \t\nB\n','A\nB\n'],
  [['normalize_line_breaks'],'A\r\nB\rC\n\nD','A\nB\nC\n\nD'],
  [['ascii_line_edge_trim','collapse_ascii_space','remove_blank_lines','normalize_line_breaks'],'A\n\u00a0\n\u200b\nB','A\n\u00a0\n\u200b\nB']
 ];
 assert.deepEqual(copy.examples.map(e=>[e.options,e.input,e.output]),expected);
 const escapes={' ':'\\u0020','\t':'\\t','\r':'\\r','\n':'\\n','\u00a0':'\\u00A0','\u200b':'\\u200B'};
 const show=text=>Array.from(text,char=>escapes[char]??char).join('');
 const controls=[...built.matchAll(/<input\b[^>]*\bdata-option="([^"]+)"[^>]*>/g)].map(m=>m[1]);
 assert.deepEqual(controls.sort(),Object.keys(defaultOptions()).sort());
 assert.ok(Object.values(defaultOptions()).every(value=>value===false));
 for(const {heading,operation,options:enabled,input,output,explanation} of copy.examples){
  const options=defaultOptions();
  for(const key of enabled){
   assert.ok(Object.hasOwn(options,key),key);
   assert.ok(controls.includes(key),key);
   options[key]=true;
  }
  const result=clean({tool:'cleaner',input,options});
  assert.equal(result.ok,true,heading);
  assert.equal(result.text,output,heading);
  const example='<h3>'+heading+'</h3><p>Options: '+operation+'</p><p>Input: <code>'+show(input)+'</code></p><p>Output: <code>'+show(result.text)+'</code></p><p>'+explanation+'</p>';
  assert.equal(built.split(example).length,2,heading);
 }
 for(const [key,input,output] of [
  ['collapse_ascii_space','A  B','A B'],
  ['ascii_line_edge_trim','\t A \t','A'],
  ['remove_blank_lines','A\n\n \t\nB','A\nB'],
  ['remove_blank_lines','A\n\u00a0\n\u200b\nB','A\n\u00a0\n\u200b\nB'],
  ['collapse_ascii_space','A\u00a0\u200bB','A\u00a0\u200bB'],
  ['normalize_line_breaks','A\r\nB\rC','A\nB\nC']
 ]){
  const options=defaultOptions();
  assert.ok(Object.hasOwn(options,key));
  options[key]=true;
  const result=clean({tool:'cleaner',input,options});
  assert.equal(result.ok,true,key);
  assert.equal(result.text,output,key);
 }
 for(const host of [DOMAIN,DEV]){
  const response=await get(host,'/text-cleaner');
  assert.equal(response.status,200);
  const page=await response.text();
  if(host===DEV)assert.equal(page,built);
  assert.ok(page.includes('<title>'+copy.title+'</title>'));
  assert.ok(page.includes('<meta name="description" content="'+copy.description+'">'));
  assert.ok(page.includes('<meta property="og:title" content="'+copy.title+'">'));
  assert.ok(page.includes('<meta property="og:description" content="'+copy.description+'">'));
  assert.ok(page.includes('<p class="intro">'+copy.intro+'</p>'));
  for(const [question,answer] of copy.faq)assert.ok(page.includes('<h3>'+question+'</h3><p>'+answer+'</p>'),question);
  for(const marker of ['id="cleaner-form"','id="clean-input"','id="text-result"','id="text-copy"','id="text-select"','id="text-status"','src="/text-ui.mjs"','Related tools','href="/text-repeater"','href="'+guide+'"'])assert.ok(page.includes(marker),marker);
  const link=page.match(/<a href="(\/#inspect)">Check pasted text for invisible characters on the homepage<\/a>/);
  assert.ok(link);
  assert.match(page,/paste it manually/i);
  assert.match(page,/does not read your clipboard automatically or upload the text/i);
  const target=new URL(link[1],'https://'+host);
  const home=await get(host,target.pathname);
  assert.equal(home.status,200);
  const root=await home.text();
  assert.equal(root.split('id="'+target.hash.slice(1)+'"').length,2);
  assert.match(root,/<textarea\b[^>]*\bid="inspection"/);
 }
});

test('preview sitemap is not published or indexable',async()=>{
 for(const method of ['GET','HEAD']){
  const response=await worker.fetch(new Request('https://'+DEV+'/sitemap.xml',{method}),env);
  assert.equal(response.status,404);
  assert.match(response.headers.get('x-robots-tag'),/noindex/);
  assert.doesNotMatch(await response.text(),/<urlset\b/);
 }
});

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
