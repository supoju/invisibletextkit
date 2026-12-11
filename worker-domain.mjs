// Authorized domain adapter. Underlying accepted tool implementation is unchanged.
import accepted from './worker-zalgo.mjs';
import {routes as inheritedRoutes} from './routes-zalgo.mjs';
import ptRelease from './pt-br-release-overlay.json' with {type:'json'};
const {canonicalPath,inheritedPath}=ptRelease;
const ptAliases=new Set([canonicalPath+'/',inheritedPath,inheritedPath.slice(0,-1)]);
const routes=inheritedRoutes.map(r=>r.path===inheritedPath?{...r,path:canonicalPath}:r);
const publicPaths=new Set(routes.map(r=>r.path));
export const DOMAIN='invisibletextkit.com';
export const DEV='invisible-character-dev-preview.syaoyong.workers.dev';
const held={'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export default {async fetch(request,env,ctx){
 const url=new URL(request.url),formal=[DOMAIN,'www.'+DOMAIN].includes(url.hostname);
 const preview=[DEV,'127.0.0.1','localhost','[::1]'].includes(url.hostname);
 if(!formal&&!preview)return new Response('Unknown host',{status:403,headers:held});
 if(formal&&(url.hostname!==DOMAIN||url.protocol!=='https:'))return new Response(null,{status:308,headers:{...held,Location:'https://'+DOMAIN+(ptAliases.has(url.pathname)?canonicalPath:url.pathname)+url.search}});
 const read=['GET','HEAD'].includes(request.method);
 if(read&&ptAliases.has(url.pathname))return new Response(null,{status:308,headers:{...held,Location:canonicalPath+url.search}});
 const ptHome=read&&url.pathname===canonicalPath;
 if(preview){
  if(!ptHome)return accepted.fetch(request,env,ctx);
  const internal=new URL(url);internal.pathname=inheritedPath;
  return accepted.fetch(new Request(internal,{method:request.method}),env,ctx);
 }
 if(['GET','HEAD'].includes(request.method)&&['/robots.txt','/sitemap.xml'].includes(url.pathname)){
  const sitemap=url.pathname==='/sitemap.xml';
  const body=sitemap?'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(r=>'<url><loc>https://'+DOMAIN+r.path+'</loc></url>').join('')+'</urlset>':'User-agent: *\nAllow: /\nSitemap: https://'+DOMAIN+'/sitemap.xml\n';
  return new Response(request.method==='HEAD'?null:body,{status:200,headers:{...held,'X-Robots-Tag':'index, follow','Content-Type':sitemap?'application/xml; charset=utf-8':'text/plain; charset=utf-8'}});
 }
 const internal=new URL(url);internal.hostname=DEV;internal.port='';
 if(ptHome)internal.pathname=inheritedPath;
 const response=await accepted.fetch(new Request(internal,{method:request.method}),env,ctx);
 const headers=new Headers(response.headers);
 const indexable=response.status===200&&publicPaths.has(url.pathname);
 if(indexable)headers.set('X-Robots-Tag','index, follow');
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
