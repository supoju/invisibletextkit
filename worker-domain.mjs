// Authorized domain adapter. Underlying accepted tool implementation is unchanged.
import accepted from './worker-zalgo.mjs';
import {routes} from './routes-zalgo.mjs';
import {securityHeaders} from './worker.mjs';
import siteConfig from './lib/site-config.json' with {type:'json'};
import {handleSiteEvents} from './site-events-handler.mjs';
const publicPaths=new Set(routes.map(r=>r.path));
export const DOMAIN='invisibletextkit.com';
export const DEV='invisible-character-dev-preview.syaoyong.workers.dev';
const MEASUREMENT_PREVIEW='invisible-character-measurement-preview.syaoyong.workers.dev';
const held={'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const eventModule='/site-events.mjs',analyticsModule='/site-analytics.mjs';
const productionEntry='<!-- site-analytics:production --><script type="module" src="'+eventModule+'"></script>';
const formalEntry='<script type="module" src="'+analyticsModule+'"></script><script type="module" src="'+eventModule+'?build=production"></script>';
const cspName='Content-Security-Policy';

function measurementCsp(headers,production){
 const directives=new Map((headers.get(cspName)??securityHeaders[cspName]).split(';').map(part=>part.trim()).filter(Boolean).map(part=>{
  const [name,...sources]=part.split(/\s+/);return [name,sources];
 }));
 function allow(name,...sources){
  const inherited=directives.get(name)??directives.get('default-src')??[];
  directives.set(name,[...new Set([...inherited.filter(value=>value!=="'none'"),...sources])]);
 }
 const script=directives.has('script-src-elem')?'script-src-elem':'script-src';
 allow('connect-src',"'self'");
 if(production){
  const {ga4,clarity,gtm,cloudflare,plausible}=siteConfig.analyticsTags??{};
  const googleTags='https://www.googletagmanager.com';
  if(ga4||gtm){
   allow(script,googleTags);
   allow('connect-src',googleTags);
   allow('img-src',googleTags);
  }
  if(ga4){
   allow('connect-src','https://*.google-analytics.com','https://*.analytics.google.com');
   allow('img-src','https://*.google-analytics.com','https://*.analytics.google.com');
  }
  if(clarity){
   allow(script,'https://www.clarity.ms','https://*.clarity.ms');
   allow('connect-src','https://*.clarity.ms');
   allow('img-src','https://*.clarity.ms');
  }
  if(cloudflare){
   allow(script,'https://static.cloudflareinsights.com');
   allow('connect-src','https://cloudflareinsights.com');
  }
  if(plausible?.src&&plausible.domain){
   try{
    const src=new URL(plausible.src);
    if(src.protocol==='https:'){
     allow(script,src.origin);
     allow('connect-src',src.origin);
    }
   }catch{}
  }
 }
 headers.set(cspName,[...directives].map(([name,sources])=>[name,...sources].join(' ')).join('; '));
}

function fetchMeasurementAsset(env,url,path,method){
 return env.ASSETS.fetch(new Request(new URL(path,url.origin),{method}));
}

export default {async fetch(request,env,ctx){
 const url=new URL(request.url),formal=[DOMAIN,'www.'+DOMAIN].includes(url.hostname);
 if(!formal&&![DEV,MEASUREMENT_PREVIEW,'127.0.0.1','localhost','[::1]'].includes(url.hostname))return new Response('Unknown host',{status:403,headers:held});
 if(formal&&(url.hostname!==DOMAIN||url.protocol!=='https:'))return new Response(null,{status:308,headers:{...held,Location:'https://'+DOMAIN+url.pathname+url.search}});
 if(request.method==='POST'&&url.pathname==='/api/_site/events'){
  return handleSiteEvents(request,env,{analyticsMode:siteConfig.runtimePrivacy?.analytics});
 }
 if(['GET','HEAD'].includes(request.method)&&(url.pathname===eventModule||(formal&&url.pathname===analyticsModule))){
  const asset=await fetchMeasurementAsset(env,url,url.pathname,request.method);
  if(asset.status===200){
   if(request.method==='HEAD')await asset.body?.cancel();
   return new Response(request.method==='HEAD'?null:asset.body,{headers:{...securityHeaders,...(formal?{'Cache-Control':'no-store, no-transform'}:{}),'Content-Type':'text/javascript; charset=utf-8'}});
  }
  await asset.body?.cancel();
 }
 if(!formal){
  const internal=new URL(url);
  if(internal.hostname===MEASUREMENT_PREVIEW)internal.hostname=DEV;
  const response=await accepted.fetch(internal.hostname===url.hostname?request:new Request(internal,request),env,ctx);
  if(!response.headers.get('Content-Type')?.includes('text/html'))return response;
  const headers=new Headers(response.headers);
  measurementCsp(headers,false);
  return new Response(response.body,{status:response.status,headers});
 }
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
 headers.set('Cache-Control','no-store, no-transform');
 const location=headers.get('Location');if(location?.startsWith('https://'+DEV))headers.set('Location',location.replace('https://'+DEV,'https://'+DOMAIN));
 // Formal origin replacement is isolated to HTML. No stale content validators survive transformed bytes.
 if(headers.get('Content-Type')?.includes('text/html')){
  if(request.method!=='HEAD'){
   let html=(await response.text()).replaceAll('https://'+DEV,'https://'+DOMAIN);
   const production=html.includes(productionEntry);
   if(production)html=html.replace(productionEntry,formalEntry);
   measurementCsp(headers,production);
   if(indexable)html=html.replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="index, follow">');
   for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
   return new Response(html,{status:response.status,headers});
  }
  // The accepted Worker returns no HTML for HEAD. The loader asset is present
  // only in the same builds that put the activation marker in the HTML.
  const asset=await fetchMeasurementAsset(env,url,analyticsModule,'HEAD');
  await asset.body?.cancel();
  measurementCsp(headers,asset.status===200);
 }
 return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers});
}};
