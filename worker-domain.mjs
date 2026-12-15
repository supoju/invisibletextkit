// Authorized domain adapter. Underlying accepted tool implementation is unchanged.
import accepted from './worker-zalgo.mjs';
import {routes} from './routes-zalgo.mjs';
import settings from './site-settings.json' with {type:'json'};
const publicPaths=new Set(routes.map(r=>r.path));
export const DOMAIN='invisibletextkit.com';
export const DEV='invisible-character-dev-preview.syaoyong.workers.dev';
const held={'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const eventsPath='/api/_site/events';
// Match the shared loader's checks; settings never supply arbitrary CSP sources.
const {ga4,plausible}=settings.analyticsTags||{};
const ga4Enabled=typeof ga4==='string'&&/^G-[A-Z0-9]{4,20}$/.test(ga4);
const plausibleScript='https://plausible.shipsolo.io/js/script.js';
const plausibleEnabled=plausible?.src===plausibleScript&&plausible.domain===DOMAIN;
const ga4Collect=ga4Enabled?[
 'https://www.google-analytics.com/g/collect',
 'https://region1.google-analytics.com/g/collect'
]:[];
const formalCspSources={
 'script-src':[
  ...(ga4Enabled?['https://www.googletagmanager.com/gtag/js','https://www.googletagmanager.com/gtag/destination']:[]),
  ...(plausibleEnabled?[plausibleScript]:[])
 ],
 'img-src':ga4Collect,
 'connect-src':[
  'https://'+DOMAIN+eventsPath,
  ...ga4Collect,
  ...(plausibleEnabled?['https://plausible.shipsolo.io/api/event']:[])
 ]
};
function formalPageCsp(csp){
 const directives=new Map(csp.split(';').map(d=>d.trim()).filter(Boolean).map(d=>{
  const [name,...sources]=d.split(/\s+/);
  return [name,sources];
 }));
 for(const [name,extra] of Object.entries(formalCspSources)){
  if(!extra.length)continue;
  const baseline=directives.get(name)||directives.get('default-src')||[];
  directives.set(name,[...new Set([...baseline.filter(source=>source!=="'none'"),...extra])]);
 }
 return [...directives].map(([name,sources])=>[name,...sources].join(' ')).join('; ');
}
const maxEventBytes=2048;
const eventSchemas=new Map([
 ['page_view',{entrance:v=>v===true,referrer:v=>typeof v==='string'&&v.length<=253&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(v),utm_source:v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.-]{0,39}$/i.test(v)}],
 ['task_start',{attempt_id:isAttemptId,retry:v=>v===true}],
 ['task_complete',{attempt_id:isAttemptId}],
 ['task_error',{attempt_id:isAttemptId,reason:isReason}],
 ['export',{}],
 ['tool_job',{next:v=>['play','download','adjust','retry','another','leave'].includes(v),outcome:v=>['ok','error','stopped'].includes(v),reason:isReason,ms:isMetric,lane:v=>['device','cloud'].includes(v),dur_s:isMetric,fmt:v=>typeof v==='string'&&/^[a-z0-9]{1,8}(?:\+[a-z0-9]{1,8}){0,3}$/.test(v),kbps:isMetric}]
]);
function isAttemptId(v){return typeof v==='string'&&/^(?:[a-f0-9]{16}|[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.test(v);}
function isReason(v){return ['too_large','unsupported_format','timeout','provider_error'].includes(v);}
function isMetric(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0;}
function isObject(v){return v!==null&&typeof v==='object'&&!Array.isArray(v);}
function validateEvent(data){
 if(!isObject(data)||Object.keys(data).some(k=>!['name','path','props','sid'].includes(k)))return null;
 const {name,path,props={}}=data;
 const schema=eventSchemas.get(name);
 // Only this tool's browser events are allowed; payment events are server-only.
 if(!schema||!publicPaths.has(path)||!isObject(props))return null;
 const clean=Object.create(null);
 for(const [key,value] of Object.entries(props)){
  if(key==='probe'&&value===1){clean.probe=1;continue;}
  if(!Object.hasOwn(schema,key)){
   // No site-specific tool_job metrics are configured. Discard unknown job fields.
   if(name==='tool_job'&&key!=='probe')continue;
   return null;
  }
  if(!schema[key](value))return null;
  clean[key]=value;
 }
 if(name.startsWith('task_')&&!clean.attempt_id)return null;
 if(name==='task_error'&&!clean.reason)return null;
 if(name==='tool_job'&&(!clean.next||!clean.outcome||!clean.lane||clean.ms===undefined||(clean.outcome==='error')!==Boolean(clean.reason)))return null;
 if(name==='page_view'&&!clean.entrance&&(clean.referrer||clean.utm_source))return null;
 // This site uses the default anonymous measurement mode. Never retain a sent sid.
 return {name,path,props:JSON.stringify(clean)};
}
function eventReply(status,headers={}){return new Response(null,{status,headers:{...held,...headers}});}
async function readEvent(request){
 if(!request.body||Number(request.headers.get('Content-Length'))>maxEventBytes)return null;
 const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,text='';
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)return JSON.parse(text+decoder.decode());
   bytes+=value.byteLength;
   if(bytes>maxEventBytes)return null;
   text+=decoder.decode(value,{stream:true});
  }
 }catch{return null;}
 finally{reader.cancel().catch(()=>{});}
}
// Bounded, per-isolate throttling. The QA visit key does not bypass the IP limit.
let rateMinute=-1;
const rateCounts=new Map();
function allowEvent(request,formal){
 const minute=Math.floor(Date.now()/60000);
 if(minute!==rateMinute){rateMinute=minute;rateCounts.clear();}
 const namespace=formal?'live:':'preview:';
 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 const keys=[[namespace+'ip:'+ip,120]];
 const visit=request.headers.get('x-shipsite-qa-visit');
 if(visit&&/^[a-zA-Z0-9_-]{1,80}$/.test(visit))keys.push([namespace+'qa:'+visit,60]);
 if(keys.some(([key,limit])=>(rateCounts.get(key)||0)>=limit))return false;
 if(rateCounts.size+keys.filter(([key])=>!rateCounts.has(key)).length>4096)return false;
 for(const [key] of keys)rateCounts.set(key,(rateCounts.get(key)||0)+1);
 return true;
}
async function ingestEvent(request,env,url,formal){
 if(request.method!=='POST')return eventReply(405,{Allow:'POST'});
 const origin=request.headers.get('Origin');
 if((origin&&origin!==url.origin)||request.headers.get('Sec-Fetch-Site')==='cross-site')return eventReply(403);
 if(request.headers.get('Content-Type')?.split(';',1)[0].trim().toLowerCase()!=='application/json')return eventReply(415);
 if(!allowEvent(request,formal))return eventReply(429,{'Retry-After':'60'});
 const event=validateEvent(await readEvent(request));
 if(!event)return eventReply(400);
 // The published Worker also has a workers.dev alias. Only the isolated deployment
 // may opt in to writes there, and that deployment must not accept formal writes.
 if(!env.DB||formal===(env.SITE_EVENTS_PREVIEW==='1'))return eventReply(503);
 const id='evt_'+Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('');
 try{
  await env.DB.prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, NULL)')
   .bind(id,event.name,event.path,event.props,new Date().toISOString()).run();
  return eventReply(204);
 }catch{return eventReply(503);}
}
const legacyPreviewHosts=new Set([DEV,'127.0.0.1','localhost','[::1]']);
function isolatedPreviewHost(url,env){
 const host=env.SITE_PREVIEW_HOST;
 if(env.SITE_EVENTS_PREVIEW!=='1'||typeof host!=='string'||host.length>253)return false;
 if(url.protocol!=='https:'||url.port||url.hostname!==host)return false;
 if(host===DOMAIN||host==='www.'+DOMAIN||legacyPreviewHosts.has(host))return false;
 // A single DNS hostname from the deployment binding, never a request override or pattern.
 return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host);
}
export default {async fetch(request,env,ctx){
 const url=new URL(request.url),formal=[DOMAIN,'www.'+DOMAIN].includes(url.hostname);
 if(!formal){
  const isolated=isolatedPreviewHost(url,env);
  if(!isolated&&!legacyPreviewHosts.has(url.hostname))return new Response('Unknown host',{status:403,headers:held});
  if(url.pathname===eventsPath){
   if(!isolated&&env.SITE_PREVIEW_HOST&&env.SITE_EVENTS_PREVIEW==='1')return eventReply(503);
   return ingestEvent(request,env,url,false);
  }
  // The frozen router accepts only its original hosts. Adapt internally without
  // forwarding request headers or changing the origin used for event validation.
  let routed=request;
  if(isolated){
   const internal=new URL(url);
   internal.hostname=DEV;
   routed=new Request(internal,{method:request.method});
  }
  const preview=await accepted.fetch(routed,env,ctx);
  const htmlResponse=preview.headers.get('Content-Type')?.includes('text/html');
  if(!isolated&&(env.SITE_EVENTS_PREVIEW!=='1'||env.SITE_PREVIEW_HOST||!htmlResponse))return preview;
  const headers=new Headers(preview.headers);
  if(isolated){
   headers.set('X-Robots-Tag',held['X-Robots-Tag']);
   const location=headers.get('Location');
   if(location&&new URL(location,url).origin==='https://'+DEV)headers.set('Location',location.replace('https://'+DEV,url.origin));
  }
  const csp=headers.get('Content-Security-Policy');
  if(htmlResponse&&csp)headers.set('Content-Security-Policy',csp.replace(/(^|;\s*)connect-src 'none'(?=;|$)/,'$1connect-src '+url.origin+eventsPath));
  if(isolated&&htmlResponse&&request.method!=='HEAD'){
   const html=(await preview.text()).replaceAll('https://'+DEV,url.origin);
   for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
   return new Response(html,{status:preview.status,headers});
  }
  return new Response(request.method==='HEAD'?null:preview.body,{status:preview.status,headers});
 }
 if(url.hostname!==DOMAIN||url.protocol!=='https:')return new Response(null,{status:308,headers:{...held,Location:'https://'+DOMAIN+url.pathname+url.search}});
 if(url.pathname===eventsPath)return ingestEvent(request,env,url,true);
 if(['GET','HEAD'].includes(request.method)&&['/robots.txt','/sitemap.xml'].includes(url.pathname)){
  const sitemap=url.pathname==='/sitemap.xml';
  const body=sitemap?'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(r=>'<url><loc>https://'+DOMAIN+r.path+'</loc></url>').join('')+'</urlset>':'User-agent: *\nAllow: /\nSitemap: https://'+DOMAIN+'/sitemap.xml\n';
  return new Response(request.method==='HEAD'?null:body,{status:200,headers:{...held,'X-Robots-Tag':'index, follow','Content-Type':sitemap?'application/xml; charset=utf-8':'text/plain; charset=utf-8'}});
 }
 const internal=new URL(url);internal.hostname=DEV;internal.port='';
 const response=await accepted.fetch(new Request(internal,{method:request.method}),env,ctx);
 const headers=new Headers(response.headers);
 const indexable=response.status===200&&publicPaths.has(url.pathname);
 const htmlResponse=headers.get('Content-Type')?.includes('text/html');
 if(indexable)headers.set('X-Robots-Tag','index, follow');
 // The loader already checks its build flag and the canonical browser origin.
 // Keep vendor permissions on canonical production page responses only.
 if(indexable&&htmlResponse&&env.SITE_EVENTS_PREVIEW!=='1'){
  const csp=headers.get('Content-Security-Policy');
  if(csp)headers.set('Content-Security-Policy',formalPageCsp(csp));
 }
 headers.set('Cache-Control','no-store, no-transform');
 const location=headers.get('Location');if(location?.startsWith('https://'+DEV))headers.set('Location',location.replace('https://'+DEV,'https://'+DOMAIN));
 // Formal origin replacement is isolated to HTML. No stale content validators survive transformed bytes.
 if(htmlResponse&&request.method!=='HEAD'){
  let html=(await response.text()).replaceAll('https://'+DEV,'https://'+DOMAIN);
  if(indexable)html=html.replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="index, follow">');
  for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
  return new Response(html,{status:response.status,headers});
 }
 return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers});
}};
