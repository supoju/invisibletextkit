"""Power-v1 overlay. Original source/locks/tests remain immutable baselines."""
from pathlib import Path
import sys,runpy,json,hashlib,html,shutil,subprocess,os,re
from urllib.parse import urlsplit
P=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()

def build_measurement(dist):
 production=os.environ.get('NEXT_PUBLIC_BUILD_ENV')=='production'
 site_config=json.loads((P/'site-settings.json').read_text(encoding='utf-8'))
 tags=site_config.get('analyticsTags',{}) if production else {}
 tags=tags if isinstance(tags,dict) else {}
 active={k:tags[k].strip() for k in ('ga4','clarity','gtm','cloudflare')
         if isinstance(tags.get(k),str) and tags[k].strip()}
 csp={}
 def allow(directive,*sources):
  csp.setdefault(directive,set()).update(sources)
 if 'ga4' in active or 'gtm' in active:
  tag_host='https://www.googletagmanager.com'
  for directive in ('script-src','connect-src','img-src'):allow(directive,tag_host)
 if 'ga4' in active:
  google=('https://www.google-analytics.com','https://region1.google-analytics.com',
          'https://analytics.google.com','https://region1.analytics.google.com')
  for directive in ('connect-src','img-src'):allow(directive,*google)
 if 'clarity' in active:
  allow('script-src','https://www.clarity.ms','https://scripts.clarity.ms')
  allow('connect-src','https://*.clarity.ms')
  allow('img-src','https://*.clarity.ms','https://c.bing.com')
 if 'cloudflare' in active:
  allow('script-src','https://static.cloudflareinsights.com')
  allow('connect-src','https://cloudflareinsights.com')
 plausible=tags.get('plausible')
 if isinstance(plausible,dict) and all(isinstance(plausible.get(k),str) and plausible[k].strip() for k in ('src','domain')):
  src=plausible['src'].strip()
  url=urlsplit(src)
  if url.scheme!='https' or not re.fullmatch(r'[a-zA-Z0-9.-]+(?::[0-9]+)?',url.netloc):
   raise ValueError('Plausible src must use an HTTPS host')
  origin='https://'+url.netloc.lower()
  active['plausible']={'src':src,'domain':plausible['domain'].strip()}
  allow('script-src',origin)
  allow('connect-src',origin)

 imports=[]
 if active:
  source=(P/'app/src/site-analytics.mjs').read_text(encoding='utf-8')
  config=json.dumps({'analyticsTags':active},separators=(',',':'))
  (dist/'site-analytics.mjs').write_text(source+'\ninitializeAnalytics("production", '+config+');\n',encoding='utf-8')
  imports.append('import "./site-analytics.mjs";\n')
 # The event instrumentation task can supply a browser module for the same entrypoint.
 # Its side effects run after vendor bootstrapping, including on builds with no vendors.
 events=P/'app/src/site-events.mjs'
 if events.is_file():
  shutil.copyfile(events,dist/'site-events.mjs')
  imports.append('import "./site-events.mjs";\n')
 (dist/'site-measurement.mjs').write_text(''.join(imports),encoding='utf-8')
 tag='<script type="module" src="/site-measurement.mjs"></script>'
 for page in dist.rglob('*.html'):
  text=page.read_text(encoding='utf-8')
  assert text.count('</head>')==1,page
  page.write_text(text.replace('</head>',tag+'</head>',1),encoding='utf-8')

 # This generated module is already shared by the build and formal-domain Worker.
 # Values are additive CSP sources, not a replacement policy.
 with (P/'routes-zalgo.mjs').open('a',encoding='utf-8') as routes:
  routes.write('\nexport const productionAnalyticsCsp = '+json.dumps({k:sorted(v) for k,v in csp.items()})+';\n')

def build():
 if sys.argv[1:] not in [[],['preview']]:raise ValueError('REJECT_ARGS')
 lock=P/'power-lock.json'
 if lock.exists():
  frozen=json.loads(lock.read_text());actual={str(f.relative_to(P)) for root in ['power-src','power-contract','power-tests'] for f in (P/root).rglob('*') if f.is_file() and '__pycache__' not in f.parts}
  assert actual=={n for n in frozen if n.startswith(('power-src/','power-contract/','power-tests/'))},'POWER_CLOSURE_CHANGED'
  for n,d in frozen.items():assert sha(P/n)==d,'POWER_CHANGED '+n
 runpy.run_path(str(P/'build-zalgo.py'))['build']()
 D=P/'dist';S=P/'power-src';C=json.loads((P/'power-contract/copy-en.json').read_text());old=json.loads((P/'zalgo-contract/copy-en.json').read_text())
 target=D/'zalgo-text-generator/index.html';h=target.read_text();e=lambda s:html.escape(s,quote=True)
 # Original metadata, routes, schema/FAQ semantics stay intact. Replace only frozen strings.
 for k in ['intensity_help','examples_title','example_high_label','guide']:
  assert e(old[k]) in h,k
  h=h.replace(e(old[k]),e(C[k]))
 h=h.replace('max="3" step="1"','max="4" step="1"')
 anchor='<details id="zalgo-advanced">';presets='<div class="zalgo-presets" aria-label="Intensity presets">'+''.join('<button type="button" disabled data-level="'+str(n)+'" aria-pressed="'+('true' if n==1 else 'false')+'">'+name+'</button>' for n,name in [(1,'Light'),(2,'Common'),(3,'Heavy'),(4,'Extreme')])+'</div>'
 assert anchor in h;h=h.replace(anchor,presets+anchor)
 start='<pre id="zalgo-output" tabindex="0" aria-labelledby="zalgo-output-label"></pre>'
 assert start in h
 h=h.replace(start,'<button type="button" disabled id="zalgo-expand" aria-expanded="false">'+e(C['taller'])+'</button><div class="zalgo-preview-frame" aria-label="Scrollable effect preview">'+start+'</div>')
 # Generate real engine examples; compare each against independent Python literal fixture.
 script="import {generate} from './power-src/engine.mjs'; console.log(JSON.stringify([1,3,4].map(intensity=>({intensity,text:generate('A',{intensity,seed:1}).text}))));"
 rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=P,text=True));literal=json.loads((P/'power-contract/literals.json').read_text())['examples']
 assert all(x['text']==literal[str(x['intensity'])] for x in rows)
 assert sum(len(x['text']) for x in rows)<=512
 a=h.index('<p>Input: <code>');b=h.index('<h2>'+e(C['guide_title'])+'</h2>',a)
 examples='<p>Input: <code>A</code></p><div class="zalgo-examples">'
 for row in rows:
  name={1:'Light',3:'Heavy',4:'Extreme'}[row['intensity']]
  examples+='<section><h3>'+name+'</h3><div class="zalgo-example-frame"><pre class="zalgo-example" data-example-level="'+str(row['intensity'])+'">'+e(row['text'])+'</pre></div></section>'
 examples+='</div>'
 h=h[:a]+examples+h[b:];target.write_text(h)
 for f in S.iterdir():
  if f.suffix not in ['.mjs','.css'] or f.name=='marks.mjs':continue
  text=f.read_text()
  if f.name=='engine.mjs':text=text.replace("import {pools,levels,stackingPools} from './marks.mjs';",(S/'marks.mjs').read_text())
  (D/'zalgo'/f.name).write_text(text)
 (D/'zalgo/copy.mjs').write_text('export const copy = '+json.dumps(C,ensure_ascii=True,separators=(',',':'))+';\n')
 assert sum(f.is_file() for f in D.rglob('*'))==66
 build_measurement(D)
 assets={str(f.relative_to(D)):sha(f) for f in D.rglob('*') if f.is_file()}
 (P/'build-manifest-zalgo.json').write_text(json.dumps({'status':'CANDIDATE_FOR_DEFAULT_QA','power_version':'power-v2','noindex':True,'deployed':False,'files':assets},indent=2))
 print('POWER_BUILD_OK 28 routes',len(assets),'assets; LOCAL_ONLY')
if __name__=='__main__':build()
