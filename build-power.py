"""Power-v1 overlay. Original source/locks/tests remain immutable baselines."""
from pathlib import Path
import sys,runpy,json,hashlib,html,shutil,subprocess,os
P=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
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
 # Apply measurement after every HTML-producing layer, including the standalone tools.
 source=P/'app/src'
 shutil.copyfile(source/'site-events.mjs',D/'site-events.mjs')
 production=os.environ.get('NEXT_PUBLIC_BUILD_ENV')=='production'
 if production:
  config=json.loads((P/'lib/site-config.json').read_text())
  loader=(source/'site-analytics.mjs').read_text()
  config_import="import siteConfig from '../../lib/site-config.json' with { type: 'json' };"
  assert loader.count(config_import)==1
  browser_config={'analyticsTags':config.get('analyticsTags',{})}
  (D/'site-analytics.mjs').write_text(loader.replace(config_import,'const siteConfig = '+json.dumps(browser_config,ensure_ascii=True)+';',1))
 # Only the formal Worker activates this production marker. Preview HTML stays inert
 # even if the preview hostname is serving the same artifact.
 entry=('<!-- site-analytics:production -->' if production else '')+'<script type="module" src="/site-events.mjs"></script>'
 for f in D.rglob('*.html'):
  page=f.read_text()
  assert page.count('</head>')==1
  f.write_text(page.replace('</head>',entry+'</head>',1))
 assets={str(f.relative_to(D)):sha(f) for f in D.rglob('*') if f.is_file()}
 (P/'build-manifest-zalgo.json').write_text(json.dumps({'status':'CANDIDATE_FOR_DEFAULT_QA','power_version':'power-v2','noindex':True,'deployed':False,'files':assets},indent=2))
 print('POWER_BUILD_OK 28 routes',len(assets),'assets; LOCAL_ONLY')
if __name__=='__main__':build()
