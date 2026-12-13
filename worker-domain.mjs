// Authorized domain adapter. Underlying accepted tool implementation is unchanged.
import accepted from './worker-zalgo.mjs';
import {routes} from './routes-zalgo.mjs';
import siteConfig from './site-settings.json' with {type:'json'};
const publicPaths=new Set(routes.map(r=>r.path));
export const DOMAIN='invisibletextkit.com';
export const DEV='invisible-character-dev-preview.syaoyong.workers.dev';
const held={'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const eventPath='/api/_site/events';
// The inherited Worker only serves its frozen asset inventory.
const measurementAssets=new Set(['/site-measurement.mjs','/site-events.mjs','/site-analytics.mjs']);
const mode=siteConfig.runtimePrivacy?.analytics??'aggregate';
const bodyLimit=4096, retentionMs=90*24*60*60*1000;
const workerOnly=new Set(['purchase','refund','checkout_started','checkout_completed']);
const sessionProps=new Set(['sid','attempt_id','ref','sfr','checkout_ref','checkout_reference','landing','returning']);
const hex16=/^[0-9a-f]{16}$/;
const shortCode=/^[a-z][a-z0-9_-]{0,39}$/;
const isRecord=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const isNumber=value=>typeof value==='number'&&Number.isFinite(value);

// Keep rate-limit state in memory, not in the anonymous event record.
let minute=-1;
const visits=new Map();
function withinRateLimit(request,now){
 const bucket=Math.floor(now/60000);
 if(bucket!==minute){visits.clear();minute=bucket;}
 const qa=request.headers.get('x-shipsite-qa-visit');
 const key=qa&&/^[a-zA-Z0-9_.:-]{1,80}$/.test(qa)?'qa:'+qa:'ip:'+(request.headers.get('cf-connecting-ip')??'unknown');
 const count=visits.get(key)??0;
 if(count>=120||(!count&&visits.size>=10000))return false;
 visits.set(key,count+1);
 return true;
}

async function readEvent(request){
 const length=request.headers.get('content-length');
 if(length!==null&&Number(length)>bodyLimit)return {status:413};
 if(!request.body)return {status:400};
 const reader=request.body.getReader(), bytes=new Uint8Array(bodyLimit);
 let size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   if(size+value.byteLength>bodyLimit){
    void reader.cancel().catch(()=>{});
    return {status:413};
   }
   bytes.set(value,size);size+=value.byteLength;
  }
  return {value:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,size)))};
 }catch{return {status:400};}
 finally{reader.releaseLock();}
}

function toolJobProps(input){
 const rules={
  next:v=>['play','download','adjust','retry','another','leave'].includes(v),
  outcome:v=>['ok','error','stopped'].includes(v),
  lane:v=>['device','cloud'].includes(v),
  reason:v=>typeof v==='string'&&shortCode.test(v),
  ms:v=>isNumber(v)&&v>=0,
  dur_s:v=>isNumber(v)&&v>=0,
  kbps:v=>isNumber(v)&&v>=0,
  fmt:v=>typeof v==='string'&&v.length<=64&&/^[a-z0-9]+(?:\+[a-z0-9]+)*$/.test(v),
  use:v=>typeof v==='string'&&shortCode.test(v),
  probe:v=>v===1,
 };
 const props=Object.create(null);
 let extras=0;
 for(const [key,value] of Object.entries(input)){
  if(Object.hasOwn(rules,key)){
   if(rules[key](value))props[key]=value;
  }else if(extras<4&&isNumber(value)&&/^[a-z][a-z0-9_]{0,39}$/.test(key)&&
   !sessionProps.has(key)&&!/(?:^|_)(?:id|ref|fingerprint|email|filename|name|title|text|input|content|token)(?:_|$)/.test(key)){
   props[key]=value;extras++;
  }
 }
 return props.next&&props.outcome&&props.lane&&props.ms!==undefined&&(props.outcome!=='error'||props.reason)?props:null;
}

function validateEvent(value){
 if(!isRecord(value))return null;
 const {name,path,props:input={},sid:sentSid=''}=value;
 if(typeof name!=='string'||! /^[a-z][a-z0-9_]{1,39}$/.test(name)||workerOnly.has(name))return null;
 if(typeof path!=='string'||path.length>512||!/^\/(?:[a-zA-Z0-9._~-]+\/)*[a-zA-Z0-9._~-]*$/.test(path)||
  path.split('/').some(part=>part==='.'||part==='..'))return null;
 if(!isRecord(input)||Object.keys(input).length>16)return null;
 if(mode==='session'&&(typeof sentSid!=='string'||!hex16.test(sentSid)))return null;
 const sid=mode==='session'?sentSid:'';
 if(name==='tool_job'){
  const props=toolJobProps(input);
  return props?{name,path,props,sid}:null;
 }
 const props=Object.create(null);
 for(const [key,v] of Object.entries(input)){
  if(sessionProps.has(key)&&(!sid||key==='sid'||key==='sfr'||key==='checkout_ref'||key==='checkout_reference'))continue;
  if(!/^[a-z][a-z0-9_]{0,39}$/.test(key))return null;
  if(typeof v==='string'){
   if(!/^[a-zA-Z0-9][a-zA-Z0-9_.:+,-]{0,119}$/.test(v)||(key==='ref'&&!hex16.test(v)))return null;
  }else if(typeof v!=='boolean'&&!isNumber(v))return null;
  props[key]=v;
 }
 if(name==='task_error'&&(typeof props.reason!=='string'||!shortCode.test(props.reason)))return null;
 return {name,path,props,sid};
}

function eventReply(status){
 return new Response(null,{status,headers:status===429?{...held,'Retry-After':'60'}:held});
}

async function persistEvent(request,env,url){
 const origin=request.headers.get('origin');
 if(mode==='none'||(origin!==null&&origin!==url.origin))return eventReply(403);
 const now=Date.now();
 if(!withinRateLimit(request,now))return eventReply(429);
 const body=await readEvent(request);
 if(body.status)return eventReply(body.status);
 const event=validateEvent(body.value);
 if(!event)return eventReply(400);
 const id='evt_'+Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
 try{
  const pruned=await env.DB.prepare('DELETE FROM shipsite_events WHERE occurred_at < ?')
   .bind(new Date(now-retentionMs).toISOString()).run();
  if(!pruned.success)return eventReply(503);
  const inserted=await env.DB.prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)')
   .bind(id,event.name,event.path,JSON.stringify(event.props),new Date(now).toISOString(),event.sid).run();
  return eventReply(inserted.success?204:503);
 }catch{return eventReply(503);}
}

function measurementCsp(headers,production){
 const policy=headers.get('Content-Security-Policy');
 if(!policy||mode==='none'||!headers.get('Content-Type')?.includes('text/html'))return;
 const directives=new Map(policy.split(';').map(d=>d.trim()).filter(Boolean).map(d=>{
  const [name,...values]=d.split(/\s+/);return [name,values];
 }));
 const add=(name,hosts,fallback='default-src')=>{
  const sources=directives.get(name)??directives.get(fallback);
  if(hosts.length&&sources)directives.set(name,[...new Set([...sources.filter(v=>v!=="'none'"),...hosts])]);
 };
 const scripts=[], reports=[], pixels=[];
 const tags=production?siteConfig.analyticsTags:undefined;
 if(tags?.ga4||tags?.gtm){
  scripts.push('https://www.googletagmanager.com');
  reports.push('https://www.googletagmanager.com','https://*.google-analytics.com','https://*.analytics.google.com');
  pixels.push(...reports);
 }
 if(tags?.clarity){
  scripts.push('https://www.clarity.ms','https://scripts.clarity.ms');
  reports.push('https://*.clarity.ms','https://c.bing.com');
  pixels.push('https://*.clarity.ms','https://c.bing.com');
 }
 if(tags?.cloudflare){
  scripts.push('https://static.cloudflareinsights.com');
  reports.push('https://cloudflareinsights.com');
 }
 if(tags?.plausible?.src&&tags.plausible.domain){
  try{
   const plausible=new URL(tags.plausible.src);
   if(plausible.protocol==='https:'){scripts.push(plausible.origin);reports.push(plausible.origin);}
  }catch{/* An invalid configured URL adds no permission. */}
 }
 add('script-src',scripts);
 if(directives.has('script-src-elem'))add('script-src-elem',scripts,'script-src');
 add('connect-src',["'self'",...reports]);
 add('img-src',pixels);
 headers.set('Content-Security-Policy',[...directives].map(([name,values])=>[name,...values].join(' ')).join('; '));
}

export default {async fetch(request,env,ctx){
 const url=new URL(request.url),formal=[DOMAIN,'www.'+DOMAIN].includes(url.hostname);
 const eventPost=url.pathname===eventPath&&request.method==='POST';
 const measurementAsset=measurementAssets.has(url.pathname)&&['GET','HEAD'].includes(request.method);
 if(!formal){
  if([DEV,'127.0.0.1','localhost','[::1]'].includes(url.hostname)){
   if(eventPost)return persistEvent(request,env,url);
   if(measurementAsset)return env.ASSETS.fetch(request);
   const response=await accepted.fetch(request,env,ctx);
   if(response.status!==200||!response.headers.get('Content-Type')?.includes('text/html'))return response;
   const headers=new Headers(response.headers);
   measurementCsp(headers,false);
   return new Response(response.body,{status:response.status,headers});
  }
  return new Response('Unknown host',{status:403,headers:held});
 }
 if(url.hostname!==DOMAIN||url.protocol!=='https:')return new Response(null,{status:308,headers:{...held,Location:'https://'+DOMAIN+url.pathname+url.search}});
 if(eventPost)return persistEvent(request,env,url);
 if(measurementAsset)return env.ASSETS.fetch(request);
 if(['GET','HEAD'].includes(request.method)&&['/robots.txt','/sitemap.xml'].includes(url.pathname)){
  const sitemap=url.pathname==='/sitemap.xml';
  const body=sitemap?'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(r=>'<url><loc>https://'+DOMAIN+r.path+'</loc></url>').join('')+'</urlset>':'User-agent: *\nAllow: /\nSitemap: https://'+DOMAIN+'/sitemap.xml\n';
  return new Response(request.method==='HEAD'?null:body,{status:200,headers:{...held,'X-Robots-Tag':'index, follow','Content-Type':sitemap?'application/xml; charset=utf-8':'text/plain; charset=utf-8'}});
 }
 const internal=new URL(url);internal.hostname=DEV;internal.port='';
 const response=await accepted.fetch(new Request(internal,{method:request.method}),env,ctx);
 const headers=new Headers(response.headers);
 const indexable=response.status===200&&publicPaths.has(url.pathname);
 if(indexable)headers.set('X-Robots-Tag','index, follow');
 if(response.status===200)measurementCsp(headers,true);
 headers.set('Cache-Control','no-store, no-transform');
 const location=headers.get('Location');if(location?.startsWith('https://'+DEV))headers.set('Location',location.replace('https://'+DEV,'https://'+DOMAIN));
 // Formal origin replacement is isolated to HTML. No stale content validators survive transformed bytes.
 if(headers.get('Content-Type')?.includes('text/html')&&request.method!=='HEAD'){
  let html=(await response.text()).replaceAll('https://'+DEV,'https://'+DOMAIN);
  if(indexable)html=html.replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="index, follow">');
  for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
  return new Response(html,{status:response.status,headers});
 }
 return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers});
}};
