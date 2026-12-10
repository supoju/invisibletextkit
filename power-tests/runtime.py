"""Actual local Worker + fresh isolated Chrome. No OS clipboard or credentials."""
from pathlib import Path
import subprocess,os,signal,time,socket,urllib.request,urllib.error,json,hashlib,shutil,sys
P=Path(__file__).resolve().parents[1];E=P/'evidence/power';E.mkdir(parents=True,exist_ok=True)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):return None
opener=urllib.request.build_opener(NoRedirect)
def main():
 sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close();origin='http://127.0.0.1:'+str(port)
 env={**os.environ,'WRANGLER_WRITE_LOGS':'false','WRANGLER_SEND_METRICS':'false','CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV':'false','PYTHONDONTWRITEBYTECODE':'1'}
 cmd=['wrangler','dev','--config','wrangler-power.jsonc','--local','--compatibility-date','2026-06-24','--ip','127.0.0.1','--port',str(port),'--inspector-port','0','--persist-to',str(P/'.power-runtime'),'--show-interactive-dev-session=false']
 checks=[]
 def get(path,method='GET',host=None):
  req=urllib.request.Request(origin+path,method=method,headers={'Host':host} if host else {})
  try:r=opener.open(req,timeout=15)
  except urllib.error.HTTPError as ex:r=ex
  with r:return r.status,dict(r.headers),r.read()
 with (E/'workerd.log').open('w') as log:
  proc=subprocess.Popen(cmd,cwd=P,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
  try:
   for _ in range(180):
    if proc.poll() is not None:raise RuntimeError('workerd exited; see workerd.log')
    try:
     if get('/')[0]==200:break
    except (OSError,TimeoutError):pass
    time.sleep(.3)
   else:raise RuntimeError('workerd readiness timeout')
   routes=json.loads((P/'routes-zalgo.json').read_text());assets=json.loads((P/'build-manifest-zalgo.json').read_text())['files']
   for row in routes:
    for method in ['GET','HEAD']:
     status,h,body=get(row['path'],method);assert status==200,(row,status)
     assert h.get('X-Robots-Tag')=='noindex, nofollow' and h.get('Cache-Control')=='no-store' and h.get('X-Content-Type-Options')=='nosniff' and "connect-src 'none'" in h.get('Content-Security-Policy','') and 'Set-Cookie' not in h
     if method=='HEAD':assert not body
     else:assert hashlib.sha256(body).hexdigest()==assets[row['file']]
     checks.append({'path':row['path'],'method':method,'status':status})
    if row['path']!='/':
     alt=row['path'][:-1] if row['path'].endswith('/') else row['path']+'/'
     status,h,body=get(alt+'?probe=synthetic');assert status==308 and h['Location']==row['path']+'?probe=synthetic';checks.append({'path':alt,'status':status,'location':h['Location']})
   # ALL 57 assets including custom locale 404 pages: those unknown file paths intentionally return 404.
   for name,digest in assets.items():
    if name.endswith('.html'):continue
    status,h,body=get('/'+name+'?asset=synthetic');assert status==200,(name,status)
    mime='text/javascript' if name.endswith('.mjs') else 'text/css' if name.endswith('.css') else 'text/plain';assert h['Content-Type'].startswith(mime),(name,h)
    assert hashlib.sha256(body).hexdigest()==digest,name;checks.append({'asset':name,'sha256':digest,'mime':h['Content-Type']})
   for path in ['/font-generator','/zalgo-text','/sitemap.xml','/fancy-contract/mapping.json','/fancy-src/ui.mjs','/unknown','/es/fancy-text-generator','/fancy/nope.mjs']:
    status,h,body=get(path);assert status==404 and b'noindex' in body;checks.append({'path':path,'status':status})
   for method in ['POST','PUT','DELETE','PATCH','OPTIONS']:
    status,h,_=get('/fancy-text-generator',method);assert status==405 and h['Allow']=='GET, HEAD';checks.append({'method':method,'status':status})
   assert get('/','GET','example.com')[0]==403
   (E/'http.json').write_text(json.dumps({'status':'PASS','origin':origin,'checks':checks,'count':len(checks),'command':cmd},indent=2));print('ZALGO_HTTP_PASS',len(checks),flush=True)
   args=sys.argv[1:] or ['power-tests/browser.py']
   # Python is selected by caller, e.g. an existing read-only Playwright environment.
   result=subprocess.run([sys.executable,*args],cwd=P,env={**env,'PREVIEW_ORIGIN':origin},capture_output=True,text=True,timeout=900)
   (E/'browser.log').write_text(result.stdout+result.stderr);print(result.stdout+result.stderr,flush=True);assert result.returncode==0,'Chrome checks failed'
  finally:
   try:os.killpg(proc.pid,signal.SIGTERM)
   except ProcessLookupError:pass
   try:proc.wait(timeout=15)
   except subprocess.TimeoutExpired:os.killpg(proc.pid,signal.SIGKILL);proc.wait()
   shutil.rmtree(P/'.power-runtime',ignore_errors=True)
   (E/'runtime-cleanup.json').write_text(json.dumps({'pid':proc.pid,'exited':proc.poll() is not None,'runtime_state_removed':not (P/'.power-runtime').exists(),'origin':origin}))
if __name__=='__main__':main()
