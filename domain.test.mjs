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

const {runInNewContext}=await import('node:vm');
const {analyticsTags}=JSON.parse(fs.readFileSync(new URL('./lib/site-config.json',import.meta.url),'utf8'));
const analyticsPath='/_site/analytics.js';
const loaderSource=fs.readFileSync(new URL('./lib/analytics-loader.mjs',import.meta.url),'utf8');
const analyticsEnv={ASSETS:{fetch:async req=>new URL(req.url).pathname===analyticsPath
 ?new Response(req.method==='HEAD'?null:loaderSource):env.ASSETS.fetch(req)}};

function runLoader(source,siteConfig){
 const scripts=[];
 const window={};
 const document={
  currentScript:{dataset:{siteConfig}},
  createElement(tag){
   assert.equal(tag,'script');
   return {attributes:{},setAttribute(name,value){this.attributes[name]=value;}};
  },
  head:{appendChild(script){scripts.push(script);}}
 };
 runInNewContext(source,{window,document});
 runInNewContext(source,{window,document});
 return {scripts,window};
}

function csp(response){
 return new Map(response.headers.get('Content-Security-Policy').split(';').map(part=>{
  const [name,...values]=part.trim().split(/\s+/);
  return [name,values];
 }));
}

test('analytics delivery requires both the production build and the formal public host',async()=>{
 const original=process.env.NEXT_PUBLIC_BUILD_ENV;
 const get=(host,path='/')=>worker.fetch(new Request('https://'+host+path),analyticsEnv);
 try{
  process.env.NEXT_PUBLIC_BUILD_ENV='preview';
  const baseline=await get(DOMAIN);
  const basePolicy=csp(baseline);
  assert.ok(!(await baseline.text()).includes(analyticsPath));
  assert.equal((await get(DOMAIN,analyticsPath)).status,404);

  process.env.NEXT_PUBLIC_BUILD_ENV='production';
  for(const host of [DEV,'localhost']){
   const preview=await get(host);
   assert.ok(!(await preview.text()).includes(analyticsPath));
   assert.deepEqual(csp(preview),basePolicy);
   assert.equal((await get(host,analyticsPath)).status,404);
  }
  assert.ok(!(await (await get(DOMAIN,'/not-found')).text()).includes(analyticsPath));
  const formal=await get(DOMAIN);
  const html=await formal.text();
  assert.equal(html.split(analyticsPath).length,2);
  const data=html.match(/data-site-config="([^"]+)"/)[1].replaceAll('&quot;','"').replaceAll('&lt;','<').replaceAll('&amp;','&');
  assert.deepEqual(JSON.parse(data),{analyticsTags});
  const scriptResponse=await get(DOMAIN,analyticsPath);
  assert.equal(scriptResponse.status,200);
  assert.match(scriptResponse.headers.get('Content-Type'),/^text\/javascript/);
  const {scripts,window}=runLoader(await scriptResponse.text(),data);
  assert.deepEqual(scripts.map(script=>script.src),[
   'https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(analyticsTags.ga4),analyticsTags.plausible.src
  ]);
  assert.equal(window.dataLayer[0][0],'js');
  assert.deepEqual(Array.from(window.dataLayer[1]),['config',analyticsTags.ga4]);
  assert.ok(scripts.every(script=>script.async));
  assert.deepEqual(scripts[1].attributes,{'data-domain':analyticsTags.plausible.domain});

  const policy=csp(formal);
  const plausibleHost=new URL(analyticsTags.plausible.src).origin;
  for(const host of ['https://www.googletagmanager.com',plausibleHost])assert.ok(policy.get('script-src-elem').includes(host));
  for(const host of ['https://*.google-analytics.com',plausibleHost])assert.ok(policy.get('connect-src').includes(host));
  for(const [name,values] of basePolicy){
   if(!['script-src-elem','connect-src','img-src'].includes(name))assert.deepEqual(policy.get(name),values);
  }
  assert.ok(!formal.headers.get('Content-Security-Policy').includes('clarity.ms'));
  assert.ok(!formal.headers.get('Content-Security-Policy').includes('cloudflareinsights.com'));
 }finally{
  if(original===undefined)delete process.env.NEXT_PUBLIC_BUILD_ENV;
  else process.env.NEXT_PUBLIC_BUILD_ENV=original;
 }
});

test('loader uses only configured vendors and initializes their queues and attributes',()=>{
 assert.equal(runLoader(loaderSource,JSON.stringify({analyticsTags:{}})).scripts.length,0);
 const {scripts,window}=runLoader(loaderSource,JSON.stringify({analyticsTags:{clarity:'clarity-test',gtm:'GTM-TEST',cloudflare:'beacon-test'}}));
 assert.deepEqual(scripts.map(script=>script.src),[
  'https://www.clarity.ms/tag/clarity-test',
  'https://www.googletagmanager.com/gtm.js?id=GTM-TEST',
  'https://static.cloudflareinsights.com/beacon.min.js'
 ]);
 window.clarity('event','test');
 assert.deepEqual(Array.from(window.clarity.q[0]),['event','test']);
 assert.equal(window.dataLayer.length,1);
 assert.equal(window.dataLayer[0].event,'gtm.js');
 assert.equal(typeof window.dataLayer[0]['gtm.start'],'number');
 assert.deepEqual(JSON.parse(scripts[2].attributes['data-cf-beacon']),{token:'beacon-test'});
 assert.equal(window.gtag,undefined);
});
