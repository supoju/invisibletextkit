"""Build the accepted site, then apply the public release content overlays."""
from pathlib import Path
import hashlib,html,json,re,runpy,subprocess

P=Path(__file__).resolve().parent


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
 # Keep localized support routes and the inherited physical asset path.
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
 # Spell out invisible characters so distinct inputs and outputs look distinct.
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
 runpy.run_path(str(P/'build-power.py'))['build']()
 dist=P/'dist'
 apply_pt_release(dist)
 apply_cleaner_release(dist)
 manifest_path=P/'build-manifest-zalgo.json'
 manifest=json.loads(manifest_path.read_text(encoding='utf-8'))
 assets={f.relative_to(dist).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in dist.rglob('*') if f.is_file()}
 assert assets.keys()==manifest['files'].keys(),'RELEASE_ASSET_SET_CHANGED'
 manifest['files']=assets
 manifest_path.write_text(json.dumps(manifest,indent=2),encoding='utf-8')


if __name__=='__main__':build()
