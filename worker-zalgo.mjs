// Preview-only Worker. No body reads, request logs, outbound APIs or storage.
import {routes,edgeMessages} from './routes-zalgo.mjs';
export const securityHeaders={
 'X-Robots-Tag':'noindex, nofollow',
 'X-Content-Type-Options':'nosniff',
 'Cache-Control':'no-store',
 'Referrer-Policy':'strict-origin-when-cross-origin',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};
const HOST='invisible-character-dev-preview.syaoyong.workers.dev';
const pages=new Map(routes.map(r=>[r.path,r]));
const assets=new Set(['zalgo-unicode-license.txt','zalgo/engine.mjs','zalgo/session.mjs','zalgo/ui.mjs','zalgo/copy-controller.mjs','zalgo/range.mjs','zalgo/copy.mjs','zalgo/style.css','fancy-unicode-license.txt','fancy/copy-controller.mjs','fancy/engine.mjs','fancy/maps.mjs','fancy/range.mjs','fancy/session.mjs','fancy/style.css','fancy/ui.mjs','fancy/copy.mjs','style.css','ui.mjs','core.mjs','controller.mjs','copy.mjs','robots.txt','text-budget.mjs','text-input-guard.mjs','text-engine.mjs','text-controller.mjs','text-session.mjs','text-ui.mjs','text-range.mjs','text-copy.mjs','text-style.css']);
const locales=new Set(routes.map(r=>r.locale));
function reply(body,status,method,extra={}){return new Response(method==='HEAD'?null:body,{status,headers:{...securityHeaders,...extra}});}
export default {async fetch(request,env){
 const url=new URL(request.url),method=request.method;
 const localeKey=url.pathname.split('/')[1],messages=edgeMessages[locales.has(localeKey)?localeKey:'en'];
 if(!['127.0.0.1','localhost','[::1]',HOST].includes(url.hostname))return reply(messages.host,403,method,{'Content-Type':'text/plain; charset=utf-8'});
 if(!['GET','HEAD'].includes(method))return reply(messages.method,405,method,{'Allow':'GET, HEAD','Content-Type':'text/plain; charset=utf-8'});
 const original=url.pathname;
 const route=pages.get(original);
 if(!route){
  const alternate=original.endsWith('/')?original.slice(0,-1):original+'/';
  if(pages.has(alternate))return reply(null,308,method,{'Location':alternate+url.search});
 }
 const locale=original.split('/')[1];
 const fallback=locales.has(locale)&&locale!=='en'?locale+'/404.html':'404.html';
 const file=route?.file||(assets.has(original.slice(1))?original.slice(1):null);
 const targetFile=file||fallback,status=file?200:404;
 try{
  // Asset subrequest is reconstructed: no original query, cookies or headers.
  const asset=await env.ASSETS.fetch(new Request(new URL('/'+targetFile,url.origin),{method:'GET'}));
  if(asset.status!==200)return reply(messages.unavailable,503,method,{'Content-Type':'text/plain; charset=utf-8'});
  const type=targetFile.endsWith('.mjs')?'text/javascript; charset=utf-8':targetFile.endsWith('.css')?'text/css; charset=utf-8':targetFile.endsWith('.txt')?'text/plain; charset=utf-8':'text/html; charset=utf-8';
  return reply(asset.body,status,method,{'Content-Type':type});
 }catch{return reply(messages.unavailable,503,method,{'Content-Type':'text/plain; charset=utf-8'});}
}};
