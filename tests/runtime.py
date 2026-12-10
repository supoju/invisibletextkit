"""Start actual local Worker runtime, run HTTP and isolated Chrome, clean up."""
from pathlib import Path
import subprocess,os,signal,time,socket,urllib.request,urllib.error,json,hashlib,shutil
P=Path(__file__).resolve().parents[1];E=P/'evidence'
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None
opener=urllib.request.build_opener(NoRedirect)
def main():
    sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
    origin='http://127.0.0.1:'+str(port)
    env={**os.environ,'WRANGLER_WRITE_LOGS':'false','WRANGLER_SEND_METRICS':'false','CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV':'false','PYTHONDONTWRITEBYTECODE':'1'}
    command=['wrangler','dev','--local','--compatibility-date','2026-06-24','--ip','127.0.0.1','--port',str(port),'--inspector-port','0','--persist-to',str(P/'.runtime-state'),'--show-interactive-dev-session=false']
    checks=[]
    def get(path,method='GET',host=None):
        req=urllib.request.Request(origin+path,method=method,headers={'Host':host} if host else {})
        try:r=opener.open(req,timeout=10)
        except urllib.error.HTTPError as error:r=error
        with r:return r.status,dict(r.headers),r.read()
    with (E/'workerd.log').open('w') as log:
        proc=subprocess.Popen(command,cwd=P,env=env,stdout=log,stderr=subprocess.STDOUT,start_new_session=True)
        try:
            for i in range(180):
                if proc.poll() is not None:raise RuntimeError('workerd exited; inspect evidence/workerd.log')
                try:
                    if get('/')[0]==200:break
                except (OSError,TimeoutError):pass
                time.sleep(.4)
            else:raise RuntimeError('workerd readiness timeout')
            routes=json.loads((P/'routes.json').read_text())
            assets=json.loads((P/'build-manifest.json').read_text())['files']
            for route in routes:
                for method in ['GET','HEAD']:
                    status,h,body=get(route['path'],method)
                    assert status==200,(route,status)
                    assert h.get('X-Robots-Tag')=='noindex, nofollow' and h.get('Cache-Control')=='no-store' and h.get('X-Content-Type-Options')=='nosniff' and "connect-src 'none'" in h.get('Content-Security-Policy','')
                    assert 'Set-Cookie' not in h
                    if method=='HEAD':assert not body
                    else:assert hashlib.sha256(body).hexdigest()==assets[route['file']],route
                    checks.append({'path':route['path'],'method':method,'status':status,'headers':h})
                if route['path']!='/':
                    alt=route['path'][:-1] if route['path'].endswith('/') else route['path']+'/'
                    status,h,body=get(alt+'?probe=synthetic')
                    assert status==308 and h.get('Location')==route['path']+'?probe=synthetic',(alt,status,h)
                    checks.append({'path':alt,'method':'GET','status':status,'location':h['Location']})
            for name,mime in [('style.css','text/css'),('core.mjs','text/javascript'),('ui.mjs','text/javascript'),('controller.mjs','text/javascript'),('copy.mjs','text/javascript'),('robots.txt','text/plain')]:
                for method in ['GET','HEAD']:
                    status,h,body=get('/'+name+'?v=3',method);assert status==200 and h['Content-Type'].startswith(mime)
                    if method=='HEAD':assert not body
                    else:assert hashlib.sha256(body).hexdigest()==assets[name]
                    checks.append({'path':name,'method':method,'status':status,'type':h['Content-Type']})
            for path in ['/unknown','/pt-BR/missing','/id/missing','/es/missing','/hi/missing','/ja/missing','/sitemap.xml','/index.html','/routes.json','/app/src/core.mjs','/notices/license.raw','/auth/google/start','/font-generator','/fancy-text-generator','/zalgo-text','/%2f..%2fack.md']:
                for method in ['GET','HEAD']:
                    status,h,body=get(path,method);assert status==404 and 'noindex' in h['X-Robots-Tag']
                    if method=='HEAD':assert not body
                    else:assert b'noindex' in body and b'<h1' in body
                    checks.append({'path':path,'method':method,'status':status})
            for method in ['POST','PUT','DELETE','PATCH','OPTIONS']:
                status,h,body=get('/',method);assert status==405 and h['Allow']=='GET, HEAD';checks.append({'method':method,'status':status})
            status,h,body=get('/','GET','example.com');assert status==403;checks.append({'host':'example.com','status':status})
            (E/'http-results.json').write_text(json.dumps({'status':'PASS','origin':origin,'checks':checks,'count':len(checks),'command':command},indent=2))
            print('V3_WORKERD_HTTP_PASS',len(checks),flush=True)
            result=subprocess.run(['node','tests/browser.mjs'],cwd=P,env={**env,'PREVIEW_ORIGIN':origin},capture_output=True,text=True,timeout=600)
            (E/'browser.log').write_text(result.stdout+result.stderr)
            print(result.stdout+result.stderr,flush=True);assert result.returncode==0,'Chrome failed'
        finally:
            try:os.killpg(proc.pid,signal.SIGTERM)
            except ProcessLookupError:pass
            try:proc.wait(timeout=12)
            except subprocess.TimeoutExpired:os.killpg(proc.pid,signal.SIGKILL);proc.wait()
            shutil.rmtree(P/'.runtime-state',ignore_errors=True)
            (E/'runtime-cleanup.json').write_text(json.dumps({'pid':proc.pid,'exited':proc.poll() is not None,'origin':origin,'runtimeStateRemoved':not (P/'.runtime-state').exists()}))
if __name__=='__main__':main()
