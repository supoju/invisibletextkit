"""Power-v1 overlay. Original source/locks/tests remain immutable baselines."""
from pathlib import Path
import sys,runpy,json,hashlib,html,shutil,subprocess,re
P=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def content_date(path,pattern):
 # A shallow boundary can make an unchanged file look newly added. Omit the
 # date if provenance is unavailable rather than substituting the build day.
 try:
  git=lambda *args:subprocess.check_output(['git','-C',str(P),*args],text=True,stderr=subprocess.DEVNULL).strip()
  if git('rev-parse','--is-shallow-repository')=='false':
   date=git('log','-1','--format=%as','-G',pattern,'--',path)
   if re.fullmatch(r'\d{4}-\d{2}-\d{2}',date):return date
 except (OSError,subprocess.CalledProcessError):
  pass
 return None

def apply_pt_release(dist):
 overlay=json.loads((P/'pt-br-release-overlay.json').read_text(encoding='utf-8'))
 routes=json.loads((P/'routes-zalgo.json').read_text(encoding='utf-8'))
 home,=(r for r in routes if r['locale']=='pt-BR' and r['page']=='home')
 assert home['path']==overlay['inheritedPath']
 assert not any(r['path']==overlay['canonicalPath'] for r in routes)
 legacy,canonical=home['path'],overlay['canonicalPath']
 esc=lambda value:html.escape(value,quote=True)
 copy=json.loads((P/'content/pt-BR.json').read_text(encoding='utf-8'))
 old_heading='>'+esc(copy['blocks']['home.h1'])+'</h1>'
 home_file=dist/home['file']
 entries={dist/name for name in overlay['entryPages']}
 assert home_file.is_file() and all(f.is_file() for f in entries)
 entry='<p><a href="'+esc(canonical)+'" lang="pt-BR" hreflang="pt-BR">'+esc(copy['name'])+' — caractere invisível</a></p>'
 links='<p>'+ ' · '.join('<a href="'+esc(path)+'" hreflang="en">'+esc(label)+'</a>' for path,label in overlay['returnLinks'])+'</p>'
 date=content_date('pt-br-release-overlay.json','"(heading|returnLinks)"')
 if date:links+='<p>Atualizado em <time datetime="'+date+'">'+date+'</time>.</p>'
 # Rewrite only the home path in HTML URLs; localized support routes, tools
 # and the inherited physical asset path remain unchanged.
 home_url=re.compile(re.escape(legacy)+r'(?=["#?])')
 for f in dist.rglob('*.html'):
  original=f.read_text(encoding='utf-8')
  page=home_url.sub(canonical,original)
  if f==home_file:
   assert page.count(old_heading)==1
   page=page.replace(old_heading,'>'+esc(overlay['heading'])+'</h1>',1)
  if f==home_file or f in entries:
   assert page.count('</footer>')==1, f
   page=page.replace('</footer>',(links if f==home_file else entry)+'</footer>',1)
  if page!=original:f.write_text(page,encoding='utf-8')

def apply_cleaner_release(dist):
 path='text-cleaner-release-overlay.json'
 copy=json.loads((P/path).read_text(encoding='utf-8'))
 target=dist/'text-cleaner.html'
 page=target.read_text(encoding='utf-8')
 esc=lambda value:html.escape(value,quote=True)
 def replace(pattern,value):
  nonlocal page
  page,n=re.subn(pattern,lambda match:value,page)
  assert n==1,pattern
 for tag,key in [('<title>','title'),('<p class="intro">','intro')]:
  end='</title>' if key=='title' else '</p>'
  replace(re.escape(tag)+r'[^<]*'+end,tag+esc(copy[key])+end)
 for attr,key in [('name="description"','description'),('property="og:title"','title'),('property="og:description"','description')]:
  start='<meta '+attr+' content="'
  replace(re.escape(start)+r'[^"]*">',start+esc(copy[key])+'">')
 # Show characters explicitly so HTML whitespace and invisible glyphs cannot
 # make distinct input and output strings look identical by accident.
 tokens=str.maketrans({' ':r'\u0020','\t':r'\t','\n':r'\n','\u00a0':r'\u00A0','\u200b':r'\u200B'})
 examples='<h2>What the cleaner removes and keeps</h2><p>The examples use escapes to show otherwise hard-to-see characters: <code>\\u0020</code> is an ordinary space, <code>\\t</code> is a tab (U+0009), <code>\\n</code> is a line break (LF, U+000A), <code>\\u00A0</code> is a non-breaking space, and <code>\\u200B</code> is a zero-width space. For the same results, use the actual characters, not the backslash labels, and enable only the listed options.</p>'
 for row in copy['examples']:
  examples+='<h3>'+esc(row['heading'])+'</h3><p>Options: '+esc(row['operation'])+'</p>'
  for key in ['input','output']:
   examples+='<p>'+key.title()+': <code>'+esc(row[key].translate(tokens))+'</code></p>'
  examples+='<p>'+esc(row['explanation'])+'</p>'
 faq='<h2>Questions about cleaning text</h2>'+''.join('<h3>'+esc(q)+'</h3><p>'+esc(a)+'</p>' for q,a in copy['faq'])
 faq+='<p><a href="/#inspect">Check pasted text for invisible characters on the homepage</a>. The check runs in your browser.</p>'
 date=content_date(path,'.')
 if date:faq+='<p>Updated <time datetime="'+date+'">'+date+'</time>.</p>'
 replace(r'(?s)<h2>Example</h2>.*?<h2>Questions about cleaning text</h2>.*?(?=<h2>Related tools</h2>)',examples+faq)
 target.write_text(page,encoding='utf-8')

def build():
 if sys.argv[1:] not in [[],['preview']]:raise ValueError('REJECT_ARGS')
 lock=P/'power-lock.json'
 if lock.exists():
  frozen=json.loads(lock.read_text());actual={f.relative_to(P).as_posix() for root in ['power-src','power-contract','power-tests'] for f in (P/root).rglob('*') if f.is_file() and '__pycache__' not in f.parts}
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
 apply_pt_release(D)
 apply_cleaner_release(D)
 assets={f.relative_to(D).as_posix():sha(f) for f in D.rglob('*') if f.is_file()}
 assert len(assets)==66
 (P/'build-manifest-zalgo.json').write_text(json.dumps({'status':'CANDIDATE_FOR_DEFAULT_QA','power_version':'power-v2','noindex':True,'deployed':False,'files':assets},indent=2))
 print('POWER_BUILD_OK 28 routes',len(assets),'assets; LOCAL_ONLY')
if __name__=='__main__':build()
