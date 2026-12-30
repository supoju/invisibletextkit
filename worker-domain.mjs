// Authorized domain adapter. Underlying accepted tool implementation is unchanged.
import accepted,{securityHeaders} from './worker-zalgo.mjs';
import {routes} from './routes-zalgo.mjs';
import {guidePath} from './narrow-no-break-space.mjs';
import {hangulFillerPath,hangulFillerFile} from './hangul-filler.mjs';
import {highlightPath,highlightFile} from './instagram-highlight-name-blank.mjs';
import {freeFirePath,freeFireFile} from './free-fire-name-space.mjs';
import {addJaHomeCopyGuide} from './ja-home-copy-guide.mjs';
import ptRelease from './pt-br-release-overlay.json' with {type:'json'};
import {handleSiteEvent} from './site-events-worker.mjs';
import siteConfig from './site-settings.json' with {type:'json'};
import {productionDomain,productionTags} from './site-production-analytics.mjs';

const measurementAssets=new Set(['/site-analytics.mjs','/site-production-analytics.mjs','/site-events-client.mjs','/site-events-preview.mjs']);
const measurementMarker='<script type="module" src="/site-analytics.mjs" data-analytics-tags=';
const previewEntry='<script type="module" src="/site-events-preview.mjs"></script>';

// The generated home document remains authoritative for measurement, including
// when the same preview artifact is served through the formal host adapter.
export function measurementEntry(source){
 return source.match(/<script type="module" src="\/site-analytics\.mjs" data-analytics-tags="[^"]*"><\/script>/)?.[0]
  ||(source.includes(previewEntry)?previewEntry:'');
}
const guideClient='/narrow-no-break-space-client.mjs';
async function guideDocument(request,env){
 const asset=path=>env.ASSETS.fetch(new Request(new URL(path,request.url)));
 try{
  const [page,home]=await Promise.all([asset(guidePath+'.html'),asset('/index.html')]);
  if(page.status!==200)throw new Error('Guide unavailable');
  const html=await page.text();
  const builtEntry=measurementEntry(html);
  const entry=home.status===200?measurementEntry(await home.text()):'';
  if(!builtEntry||!html.includes('id="copy-space"'))throw new Error('Invalid guide document');
  return new Response(html.replace(builtEntry,()=>entry),{headers:{...securityHeaders,'Content-Type':'text/html; charset=utf-8'}});
 }catch{
  return new Response('Page temporarily unavailable',{status:503,headers:{...securityHeaders,'Content-Type':'text/plain; charset=utf-8'}});
 }
}

function measurementCsp(headers,html,formal=false){
 const csp=headers.get('Content-Security-Policy');
 const entry=measurementEntry(html);
 const production=formal&&entry.startsWith(measurementMarker);
 if(!csp||!entry)return;
 const {ga4,gtm,clarity,cloudflare,plausible}=production?(productionTags(siteConfig)||{}):{};
 const script=[],connect=["'self'"],img=[];
 if(ga4||gtm){
  const manager='https://www.googletagmanager.com';
  script.push(manager);connect.push(manager);img.push(manager);
 }
 if(gtm)connect.push('https://www.google.com');
 if(ga4){
  const reporting=['https://*.google-analytics.com','https://analytics.google.com','https://*.analytics.google.com','https://region1.google-analytics.com','https://region1.analytics.google.com'];
  connect.push(...reporting);img.push(...reporting);
 }
 if(clarity){
  script.push('https://www.clarity.ms','https://scripts.clarity.ms');
  connect.push('https://*.clarity.ms','https://c.bing.com');img.push('https://*.clarity.ms','https://c.bing.com');
 }
 if(cloudflare){
  script.push('https://static.cloudflareinsights.com');connect.push('https://cloudflareinsights.com');
 }
 if(plausible?.src&&plausible?.domain){
  const source=new URL(plausible.src);
  script.push(source.origin+source.pathname);connect.push(source.origin);
 }
 const directives=csp.split(';').map(value=>value.trim()).filter(Boolean);
 const find=name=>directives.findIndex(value=>value.split(/\s+/,1)[0]===name);
 function add(name,hosts,fallback='default-src'){
  if(!hosts.length)return;
  const i=find(name);
  const original=directives[i<0?find(fallback):i]?.split(/\s+/).slice(1)||[];
  const value=[name,...new Set([...original.filter(source=>source!=="'none'"),...hosts])].join(' ');
  if(i<0)directives.push(value);else directives[i]=value;
 }
 add('script-src',script);
 if(find('script-src-elem')>=0)add('script-src-elem',script,'script-src');
 add('connect-src',connect);
 add('img-src',img);
 headers.set('Content-Security-Policy',directives.join('; '));
}

async function scriptAsset(request,env){
 const url=new URL(request.url);
 if(url.pathname===guideClient)url.search='';
 const asset=await env.ASSETS.fetch(new Request(url,{method:request.method}));
 if(!asset.ok)return new Response(null,{status:asset.status,headers:held});
 return new Response(request.method==='HEAD'?null:asset.body,{headers:{...held,'Content-Type':'text/javascript; charset=utf-8'}});
}
const {canonicalPath:ptHome,inheritedPath:ptInherited}=ptRelease;
const ptRedirects=new Set([ptHome+'/',ptInherited.slice(0,-1)]);
// Project only the public inventory. The inherited home remains a working 200.
const sitemapPaths=[...new Set([...routes.map(r=>r.path===ptInherited?ptHome:r.path),guidePath,hangulFillerPath,highlightPath,freeFirePath])];
const publicPaths=new Set([...routes.map(r=>r.path),guidePath,ptHome,hangulFillerPath,highlightPath,freeFirePath]);
export const DOMAIN=productionDomain;
export const DEV='invisible-character-dev-preview.syaoyong.workers.dev';
const held={'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
async function staticGuideDocument(url,env,file){
 try{
  const asset=await env.ASSETS.fetch(new Request(new URL('/'+file,url.origin)));
  if(asset.status!==200||!asset.body)throw new Error('Guide unavailable');
  return new Response(asset.body,{headers:{...securityHeaders,'Content-Type':'text/html; charset=utf-8'}});
 }catch{
  return new Response('Page temporarily unavailable',{status:503,headers:{...securityHeaders,'Content-Type':'text/plain; charset=utf-8'}});
 }
}
function readPage(request,env,ctx){
 const url=new URL(request.url);
 if(request.method==='GET'&&url.pathname===guidePath)return guideDocument(request,env);
 if(request.method==='GET'&&url.pathname===hangulFillerPath)return staticGuideDocument(url,env,hangulFillerFile);
 if(request.method==='GET'&&url.pathname===highlightPath)return staticGuideDocument(url,env,highlightFile);
 if(request.method==='GET'&&url.pathname===freeFirePath)return staticGuideDocument(url,env,freeFireFile);
 if(['GET','HEAD'].includes(request.method)&&url.pathname===ptHome){
  // Both host adapters use the inherited tool document and its security headers.
  url.pathname=ptInherited;
  return accepted.fetch(new Request(url,{method:request.method}),env,ctx);
 }
 return accepted.fetch(request,env,ctx);
}
export default {async fetch(request,env,ctx){
 const url=new URL(request.url),formal=[DOMAIN,'www.'+DOMAIN].includes(url.hostname);
 if(!formal&&![DEV,'127.0.0.1','localhost','[::1]'].includes(url.hostname))return new Response('Unknown host',{status:403,headers:held});
 const redirectPt=['GET','HEAD'].includes(request.method)&&ptRedirects.has(url.pathname);
 if(formal&&(url.hostname!==DOMAIN||url.protocol!=='https:'))return new Response(null,{status:308,headers:{...held,Location:'https://'+DOMAIN+(redirectPt?ptHome:url.pathname)+url.search}});
 // Dispatch the exact event endpoint before static assets using the formal Worker's D1 binding.
 if(url.pathname==='/api/_site/events')return handleSiteEvent(request,env.DB,publicPaths);
 if(redirectPt)return new Response(null,{status:308,headers:{...held,Location:ptHome+url.search}});
 if(['GET','HEAD'].includes(request.method)&&url.pathname===hangulFillerPath+'/')return new Response(null,{status:308,headers:{...held,Location:hangulFillerPath+url.search}});
 if(['GET','HEAD'].includes(request.method)&&url.pathname===highlightPath+'/')return new Response(null,{status:308,headers:{...held,Location:highlightPath+url.search}});
 if(['GET','HEAD'].includes(request.method)&&url.pathname===freeFirePath+'/')return new Response(null,{status:308,headers:{...held,Location:freeFirePath+url.search}});
 if(!formal){
   if(['GET','HEAD'].includes(request.method)&&(url.pathname===guideClient||measurementAssets.has(url.pathname)))return scriptAsset(request,env);
   if(['GET','HEAD'].includes(request.method)&&url.pathname===guidePath+'/')return new Response(null,{status:308,headers:{...held,Location:guidePath+url.search}});
   if(!publicPaths.has(url.pathname)||!['GET','HEAD'].includes(request.method))return accepted.fetch(request,env,ctx);
   const page=await readPage(new Request(url,{method:'GET'}),env,ctx);
   const headers=new Headers(page.headers);
   let body=await page.arrayBuffer();
   if(page.ok&&headers.get('Content-Type')?.includes('text/html')){
    const html=new TextDecoder().decode(body);
    if(page.status===200&&url.pathname==='/ja/'){
     const updated=addJaHomeCopyGuide(html);
     if(updated!==html){
      body=updated;
      for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
     }
    }
    measurementCsp(headers,html);
    // A production artifact can also be served on workers.dev. Browsers enforce
    // both policies, so only the local event client and endpoint remain usable.
    if(measurementEntry(html).startsWith(measurementMarker)){
     const policy=headers.get('Content-Security-Policy');
     if(policy)headers.set('Content-Security-Policy',policy+';');
     headers.append('Content-Security-Policy',"script-src 'self'; connect-src 'self'; img-src 'self' data:");
    }
   }
   return new Response(request.method==='HEAD'?null:body,{status:page.status,headers});
 }
 if(['GET','HEAD'].includes(request.method)&&(url.pathname===guideClient||measurementAssets.has(url.pathname)))return scriptAsset(request,env);
 if(['GET','HEAD'].includes(request.method)&&url.pathname===guidePath+'/')return new Response(null,{status:308,headers:{...held,Location:guidePath+url.search}});
 if(['GET','HEAD'].includes(request.method)&&['/robots.txt','/sitemap.xml'].includes(url.pathname)){
  const sitemap=url.pathname==='/sitemap.xml';
  const body=sitemap?'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+sitemapPaths.map(path=>'<url><loc>https://'+DOMAIN+path+'</loc></url>').join('')+'</urlset>':'User-agent: *\nAllow: /\nSitemap: https://'+DOMAIN+'/sitemap.xml\n';
  return new Response(request.method==='HEAD'?null:body,{status:200,headers:{...held,'X-Robots-Tag':'index, follow','Content-Type':sitemap?'application/xml; charset=utf-8':'text/plain; charset=utf-8'}});
 }
 const internal=new URL(url);internal.hostname=DEV;internal.port='';
 // Read the shared document for public HEAD as well, so its CSP matches GET.
 const readDocument=request.method==='HEAD'&&publicPaths.has(url.pathname);
 const response=await readPage(new Request(internal,{method:readDocument?'GET':request.method}),env,ctx);
 const headers=new Headers(response.headers);
 const indexable=response.status===200&&publicPaths.has(url.pathname);
 if(indexable)headers.set('X-Robots-Tag','index, follow');
 headers.set('Cache-Control','no-store, no-transform');
 const location=headers.get('Location');if(location?.startsWith('https://'+DEV))headers.set('Location',location.replace('https://'+DEV,'https://'+DOMAIN));
 // Formal origin replacement is isolated to HTML. No stale content validators survive transformed bytes.
 if(headers.get('Content-Type')?.includes('text/html')&&(request.method!=='HEAD'||readDocument)){
  let html=(await response.text()).replaceAll('https://'+DEV,'https://'+DOMAIN);
  if(indexable&&url.pathname==='/ja/'&&['GET','HEAD'].includes(request.method))html=addJaHomeCopyGuide(html);
  if(indexable)measurementCsp(headers,html,formal);
  if(indexable)html=html.replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="index, follow">');
  for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
  return new Response(request.method==='HEAD'?null:html,{status:response.status,headers});
 }
 return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers});
}};
