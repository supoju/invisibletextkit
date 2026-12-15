// Authorized domain adapter. Underlying accepted tool implementation is unchanged.
import accepted,{securityHeaders} from './worker-zalgo.mjs';
import {routes} from './routes-zalgo.mjs';
import {guidePath,renderGuide,addGuideLink} from './narrow-no-break-space.mjs';
import {handleSiteEvent} from './site-events-worker.mjs';
import siteConfig from './site-settings.json' with {type:'json'};

const measurementAssets=new Set(['/site-analytics.mjs','/site-events-client.mjs','/site-events-preview.mjs']);
const measurementMarker='<script type="module" src="/site-analytics.mjs" data-analytics-tags=';
const previewEntry='<script type="module" src="/site-events-preview.mjs"></script>';

// The generated home document carries the build decision. The guide is the
// only public page rendered dynamically instead of coming from that build.
async function guideDocument(request,env){
 const html=renderGuide('https://'+DEV);
 const home=await env.ASSETS.fetch(new Request(new URL('/index.html',request.url)));
 if(!home.ok)return html;
 const source=await home.text();
 const entry=source.match(/<script type="module" src="\/site-analytics\.mjs" data-analytics-tags="[^"]*"><\/script>/)?.[0]
  ||(source.includes(previewEntry)?previewEntry:'');
 if(!entry)return html;
 return html.replace(/<main(?=[\s>])/,'<main data-clarity-mask="true"').replace('</head>',()=>entry+'</head>');
}

function measurementCsp(headers,html){
 const csp=headers.get('Content-Security-Policy');
 const production=html.includes(measurementMarker);
 if(!csp||(!production&&!html.includes(previewEntry)))return;
 const {ga4,gtm,clarity,cloudflare,plausible}=production?(siteConfig.analyticsTags||{}):{};
 const script=[],connect=["'self'"],img=[];
 if(ga4||gtm)script.push('https://www.googletagmanager.com');
 if(ga4){
  const reporting=['https://*.google-analytics.com','https://*.analytics.google.com','https://www.googletagmanager.com'];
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

async function measurementAsset(request,env){
 const asset=await env.ASSETS.fetch(new Request(request.url,{method:request.method}));
 if(!asset.ok)return new Response(null,{status:asset.status,headers:held});
 return new Response(request.method==='HEAD'?null:asset.body,{headers:{...held,'Content-Type':'text/javascript; charset=utf-8'}});
}
const publicPaths=new Set([...routes.map(r=>r.path),guidePath]);
export const DOMAIN='invisibletextkit.com';
export const DEV='invisible-character-dev-preview.syaoyong.workers.dev';
const held={'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
async function readPage(request,env,ctx){
 const url=new URL(request.url);
 if(request.method==='GET'&&url.pathname===guidePath){
  return new Response(await guideDocument(request,env),{headers:{...securityHeaders,'Content-Type':'text/html; charset=utf-8'}});
 }
 const response=await accepted.fetch(request,env,ctx);
 if(request.method!=='GET'||url.pathname!=='/about'||response.status!==200||!response.headers.get('Content-Type')?.includes('text/html'))return response;
 const headers=new Headers(response.headers);
 for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
 return new Response(addGuideLink(await response.text()),{headers});
}
export default {async fetch(request,env,ctx){
 const url=new URL(request.url),formal=[DOMAIN,'www.'+DOMAIN].includes(url.hostname);
 if(!formal){
  if([DEV,'127.0.0.1','localhost','[::1]'].includes(url.hostname)){
   if(request.method==='POST'&&url.pathname==='/api/_site/events')return handleSiteEvent(request,env.DB);
   if(['GET','HEAD'].includes(request.method)&&measurementAssets.has(url.pathname))return measurementAsset(request,env);
   if(['GET','HEAD'].includes(request.method)&&url.pathname===guidePath+'/')return new Response(null,{status:308,headers:{...held,Location:guidePath+url.search}});
   if(!publicPaths.has(url.pathname)||!['GET','HEAD'].includes(request.method))return accepted.fetch(request,env,ctx);
   const page=await readPage(new Request(url,{method:'GET'}),env,ctx);
   const headers=new Headers(page.headers),body=await page.arrayBuffer();
   if(page.ok&&headers.get('Content-Type')?.includes('text/html'))measurementCsp(headers,new TextDecoder().decode(body));
   return new Response(request.method==='HEAD'?null:body,{status:page.status,headers});
  }
  return new Response('Unknown host',{status:403,headers:held});
 }
 if(url.hostname!==DOMAIN||url.protocol!=='https:')return new Response(null,{status:308,headers:{...held,Location:'https://'+DOMAIN+url.pathname+url.search}});
 if(request.method==='POST'&&url.pathname==='/api/_site/events')return handleSiteEvent(request,env.DB);
 if(['GET','HEAD'].includes(request.method)&&measurementAssets.has(url.pathname))return measurementAsset(request,env);
 if(['GET','HEAD'].includes(request.method)&&url.pathname===guidePath+'/')return new Response(null,{status:308,headers:{...held,Location:guidePath+url.search}});
 if(['GET','HEAD'].includes(request.method)&&['/robots.txt','/sitemap.xml'].includes(url.pathname)){
  const sitemap=url.pathname==='/sitemap.xml';
  const body=sitemap?'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...publicPaths].map(path=>'<url><loc>https://'+DOMAIN+path+'</loc></url>').join('')+'</urlset>':'User-agent: *\nAllow: /\nSitemap: https://'+DOMAIN+'/sitemap.xml\n';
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
  if(indexable)measurementCsp(headers,html);
  if(indexable)html=html.replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="index, follow">');
  for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
  return new Response(request.method==='HEAD'?null:html,{status:response.status,headers});
 }
 return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers});
}};
