"""Power-v1 overlay. Original source/locks/tests remain immutable baselines."""
from pathlib import Path
import sys,runpy,json,hashlib,html,shutil,subprocess
P=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def build():
 if sys.argv[1:] not in [[],['preview']]:raise ValueError('REJECT_ARGS')
 lock=P/'power-lock.json'
 if lock.exists():
  frozen=json.loads(lock.read_text());actual={f.relative_to(P).as_posix() for root in ['power-src','power-contract','power-tests'] for f in (P/root).rglob('*') if f.is_file() and '__pycache__' not in f.parts}
  assert actual=={n for n in frozen if n.startswith(('power-src/','power-contract/','power-tests/'))},'POWER_CLOSURE_CHANGED'
  # Verify the exact reviewed builder delta, then check its frozen baseline.
  for n,d in frozen.items():
   if n=='wrangler-power.jsonc':
    source=(P/n).read_bytes()
    reviewed=d['reviewed_text'].encode('utf-8')
    normalized=source.replace(b'\r\n',b'\n').removesuffix(b'\n')
    # Shipsite enables preview URLs in its working copy only.
    preview=reviewed.replace(b'\n  "preview_urls": false,\n',b'\n  "preview_urls": true,\n',1)
    assert (hashlib.sha256(source).hexdigest()==d['base_sha256'] or normalized==reviewed or
            (sys.argv[1:]==['preview'] and normalized==preview)),'POWER_CHANGED '+n
    continue
   if n!='build-power.py':
    assert sha(P/n)==d,'POWER_CHANGED '+n
    continue
   source=(P/n).read_bytes()
   for before,after in reversed(d['reviewed_replacements']):
    before,after=before.encode('utf-8'),after.encode('utf-8')
    assert source.count(after)==1,'POWER_DELTA_CHANGED '+n
    source=source.replace(after,before,1)
   assert hashlib.sha256(source).hexdigest()==d['base_sha256'],'POWER_CHANGED '+n
 # Run the inherited builders against their exact locked config bytes.
 originals={}
 try:
  if sys.argv[1:]==['preview']:
   import re
   local_lock=P/'zalgo-lock.json'
   locked=json.loads(local_lock.read_text()) if local_lock.exists() else {}
   locked.update(json.loads((P/'zalgo-inherited-lock.json').read_text()))
   for name in ('wrangler.jsonc','wrangler-fancy.jsonc','wrangler-zalgo.jsonc'):
    if name not in locked:continue
    config=P/name
    source=config.read_bytes()
    expected=locked[name]
    if hashlib.sha256(source).hexdigest()==expected:continue
    normalized=source.replace(b'\r\n',b'\n')
    # The historical configs use both compact and spaced key/value syntax.
    restored=(re.sub(rb'(?m)^  "preview_urls"[ \t]*:[ \t]*(?:true|false), D=P/'dist';S=P/'power-src';C=json.loads((P/'power-contract/copy-en.json').read_text());old=json.loads((P/'zalgo-contract/copy-en.json').read_text())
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
 runpy.run_path(str(P/'home-overlay.py'))['apply'](D)
 assets={f.relative_to(D).as_posix():sha(f) for f in D.rglob('*') if f.is_file()}
 assert len(assets)==66
 (P/'build-manifest-zalgo.json').write_text(json.dumps({'status':'CANDIDATE_FOR_DEFAULT_QA','power_version':'power-v2','noindex':True,'deployed':False,'files':assets},indent=2))
 print('POWER_BUILD_OK 28 routes',len(assets),'assets; LOCAL_ONLY')
if __name__=='__main__':build()
,
                     b'  "preview_urls":'+space+b'false,',normalized,count=1)
              for space in (b'',b' '))
    baseline=next((candidate for text in restored
                   for candidate in (text,text.removesuffix(b'\n'),text+b'\n')
                   if hashlib.sha256(candidate).hexdigest()==expected),None)
    if baseline is None:raise ValueError('INHERITED_CHANGED '+name)
    originals[config]=source
    config.write_bytes(baseline)
  runpy.run_path(str(P/'build-zalgo.py'))['build']()
 finally:
  for config,source in originals.items():config.write_bytes(source)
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
 runpy.run_path(str(P/'home-overlay.py'))['apply'](D)
 assets={f.relative_to(D).as_posix():sha(f) for f in D.rglob('*') if f.is_file()}
 assert len(assets)==66
 (P/'build-manifest-zalgo.json').write_text(json.dumps({'status':'CANDIDATE_FOR_DEFAULT_QA','power_version':'power-v2','noindex':True,'deployed':False,'files':assets},indent=2))
 print('POWER_BUILD_OK 28 routes',len(assets),'assets; LOCAL_ONLY')
if __name__=='__main__':build()
