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

test('event route validates and persists events with the migrated schema',async t=>{
 const {DatabaseSync}=await import('node:sqlite');
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 sql.exec(fs.readFileSync(new URL('./migrations/0001_shipsite_events.sql',import.meta.url),'utf8'));
 sql.exec("INSERT INTO shipsite_events VALUES ('evt_0000000000000000','page_view','/','{}','2000-01-01T00:00:00.000Z','')");
 const eventEnv={DB:{prepare(query){return {bind(...values){return {async run(){sql.prepare(query).run(...values);return {success:true};}};}};}}};
 const payload={name:'page_view',path:'/',props:{entrance:true,probe:1},sid:''};
 const post=(body,host=DOMAIN,headers={},bindings=eventEnv)=>worker.fetch(new Request('https://'+host+'/api/_site/events',{
  method:'POST',headers:{'x-shipsite-qa-visit':'domain-event-contract',...headers},body:typeof body==='string'?body:JSON.stringify(body),
 }),bindings);
 assert.equal((await post(payload)).status,204);
 assert.equal((await post({...payload,name:'task_start',path:'/text-cleaner',sid:'abcdef0123456789',props:{retry:true,attempt_id:'attempt',ref:'abcdef0123456789'}},DEV)).status,204);
 assert.equal((await post({...payload,name:'tool_job',props:{next:'download',outcome:'ok',ms:12,lane:'device',probe:1,filename:'private.txt',nested:{value:'private'}}})).status,204);
 for(const name of ['purchase','refund','checkout_started','checkout_completed','Invalid'])assert.equal((await post({...payload,name})).status,400);
 assert.equal((await post({...payload,path:'//other.example/'})).status,400);
 assert.equal((await post({...payload,props:{referrer:'me@example.com'}})).status,400);
 assert.equal((await post('{')).status,400);
 assert.equal((await post(' '.repeat(4097))).status,413);
 assert.equal((await post(payload,'other.example')).status,403);
 assert.equal((await post(payload,DOMAIN,{origin:'https://other.example'})).status,403);
 assert.equal((await post(payload,DOMAIN,{},{})).status,503);
 const rows=sql.prepare('SELECT id, name, path, props, occurred_at, sid FROM shipsite_events ORDER BY rowid').all();
 assert.deepEqual(rows.map(row=>row.name),['page_view','task_start','tool_job']);
 assert.deepEqual(rows.map(row=>row.path),['/','/text-cleaner','/']);
 assert.deepEqual(rows.map(row=>JSON.parse(row.props)),[
  {entrance:true,probe:1},{retry:true},{next:'download',outcome:'ok',ms:12,lane:'device',probe:1},
 ]);
 for(const row of rows){
  assert.match(row.id,/^evt_[a-f0-9]{16}$/);
  assert.equal(new Date(row.occurred_at).toISOString(),row.occurred_at);
  assert.equal(row.sid,'');
 }
});

test('only the formal site CSP permits configured analytics vendors',async()=>{
 const get=async host=>(await worker.fetch(new Request('https://'+host+'/'),env)).headers.get('content-security-policy');
 const production=await get(DOMAIN),preview=await get(DEV);
 for(const policy of [production,preview])assert.match(policy,/connect-src[^;]*'self'/);
 for(const host of ['plausible.shipsolo.io','www.googletagmanager.com','www.clarity.ms']){
  assert.ok(production.includes('https://'+host));
  assert.ok(!preview.includes('https://'+host));
 }
});
