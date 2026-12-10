// Loopback-only Worker adapter for source mutation browser probes, not workerd acceptance.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import worker from '../worker.mjs';
const P=path.resolve(new URL('..',import.meta.url).pathname);
const env={ASSETS:{fetch:async req=>{const p=path.join(P,'dist',new URL(req.url).pathname);try{return new Response(fs.readFileSync(p),{status:200});}catch{return new Response('',{status:404});}}}};
const s=http.createServer(async(req,res)=>{try{const r=await worker.fetch(new Request('http://127.0.0.1:'+s.address().port+req.url,{method:req.method}),env);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));}catch{res.writeHead(500);res.end();}});s.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+s.address().port));
