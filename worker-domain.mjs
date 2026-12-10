// Authorized domain adapter. Underlying accepted tool implementation is unchanged.
import accepted from './worker-zalgo.mjs';
import {routes} from './routes-zalgo.mjs';
import siteConfig from './lib/site-config.json' with {type:'json'};

const analyticsPath='/_site/analytics.js';
const {analyticsTags={}}=siteConfig;
const {ga4,clarity,gtm,cloudflare,plausible}=analyticsTags;
const plausibleOrigin=plausible?.src&&plausible.domain?new URL(plausible.src).origin:null;
const hasAnalytics=Boolean(ga4||clarity||gtm||cloudflare||plausibleOrigin);
const analyticsData=JSON.stringify({analyticsTags}).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const analyticsTag=`<script defer src="${analyticsPath}" data-site-config="${analyticsData}"></script>`;

function allowAnalytics(headers){
 const policy=headers.get('Content-Security-Policy');
 if(!policy)return;
 const directives=new Map(policy.split(';').map(part=>part.trim()).filter(Boolean).map(part=>{
  const [name,...sources]=part.split(/\s+/);
  return [name.toLowerCase(),sources];
 }));
 const scripts=[],connections=[],images=[];
 if(ga4||gtm)scripts.push('https://www.googletagmanager.com');
 if(ga4){
  const hosts=['https://*.google-analytics.com','https://*.analytics.google.com','https://www.googletagmanager.com'];
  connections.push(...hosts);
  images.push(...hosts);
 }
 if(clarity){
  scripts.push('https://*.clarity.ms');
  connections.push('https://*.clarity.ms');
  images.push('https://*.clarity.ms');
 }
 if(cloudflare){
  scripts.push('https://static.cloudflareinsights.com');
  connections.push('https://cloudflareinsights.com');
 }
 if(plausibleOrigin){
  scripts.push(plausibleOrigin);
  connections.push(plausibleOrigin);
 }
 function extend(name,hosts,fallback){
  if(!hosts.length)return;
  const existing=directives.get(name)??directives.get(fallback)??directives.get('default-src');
  if(!existing)return;
  directives.set(name,[...new Set([...existing.filter(source=>source!=="'none'"),...hosts])]);
 }
 // Widen script elements only; keep script-src fallback for other contexts intact.
 extend('script-src-elem',scripts,'script-src');
 extend('connect-src',connections);
 extend('img-src',images);
 headers.set('Content-Security-Policy',[...directives].map(([name,sources])=>[name,...sources].join(' ')).join('; '));
}
const publicPaths=new Set(routes.map(r=>r.path));
export const DOMAIN='invisibletextkit.com';
export const DEV='invisible-character-dev-preview.syaoyong.workers.dev';
const held={'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export default {async fetch(request,env,ctx){
 const url=new URL(request.url),formal=[DOMAIN,'www.'+DOMAIN].includes(url.hostname);
 if(!formal){
  if([DEV,'127.0.0.1','localhost','[::1]'].includes(url.hostname)){
   if(url.pathname===analyticsPath)return new Response(null,{status:404,headers:held});
   return accepted.fetch(request,env,ctx);
  }
  return new Response('Unknown host',{status:403,headers:held});
 }
 if(url.hostname!==DOMAIN||url.protocol!=='https:')return new Response(null,{status:308,headers:{...held,Location:'https://'+DOMAIN+url.pathname+url.search}});
 if(['GET','HEAD'].includes(request.method)&&['/robots.txt','/sitemap.xml'].includes(url.pathname)){
  const sitemap=url.pathname==='/sitemap.xml';
  const body=sitemap?'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(r=>'<url><loc>https://'+DOMAIN+r.path+'</loc></url>').join('')+'</urlset>':'User-agent: *\nAllow: /\nSitemap: https://'+DOMAIN+'/sitemap.xml\n';
  return new Response(request.method==='HEAD'?null:body,{status:200,headers:{...held,'X-Robots-Tag':'index, follow','Content-Type':sitemap?'application/xml; charset=utf-8':'text/plain; charset=utf-8'}});
 }
 const production=process.env.NEXT_PUBLIC_BUILD_ENV==='production';
 const internal=new URL(url);internal.hostname=DEV;internal.port='';
 if(url.pathname===analyticsPath&&['GET','HEAD'].includes(request.method)){
  if(!production||!hasAnalytics)return new Response(null,{status:404,headers:held});
  internal.search='';
  const asset=await env.ASSETS.fetch(new Request(internal,{method:request.method}));
  if(!asset.ok){
   await asset.body?.cancel();
   return new Response(null,{status:asset.status,headers:held});
  }
  return new Response(request.method==='HEAD'?null:asset.body,{headers:{...held,'Content-Type':'text/javascript; charset=utf-8'}});
 }
 const response=await accepted.fetch(new Request(internal,{method:request.method}),env,ctx);
 const headers=new Headers(response.headers);
 const indexable=response.status===200&&publicPaths.has(url.pathname);
 if(indexable)headers.set('X-Robots-Tag','index, follow');
 headers.set('Cache-Control','no-store, no-transform');
 const location=headers.get('Location');if(location?.startsWith('https://'+DEV))headers.set('Location',location.replace('https://'+DEV,'https://'+DOMAIN));
 // Formal origin replacement is isolated to HTML. No stale content validators survive transformed bytes.
 const isHtml=headers.get('Content-Type')?.includes('text/html');
 const loadAnalytics=production&&hasAnalytics&&indexable&&isHtml;
 if(loadAnalytics)allowAnalytics(headers);
 if(isHtml&&request.method!=='HEAD'){
  let html=(await response.text()).replaceAll('https://'+DEV,'https://'+DOMAIN);
  if(indexable)html=html.replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="index, follow">');
  if(loadAnalytics)html=html.replace(/<\/head>/i,()=>analyticsTag+'</head>');
  for(const key of ['ETag','Last-Modified','Content-Length','Content-Encoding'])headers.delete(key);
  return new Response(html,{status:response.status,headers});
 }
 return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers});
}};
