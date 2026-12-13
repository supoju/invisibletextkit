"""Build the accepted site, then apply the public release content overlays."""
from datetime import date
from pathlib import Path
import hashlib,html,json,re,runpy,shutil,sys,tempfile

P=Path(__file__).resolve().parent


# Frozen standalone configs are build inputs, not Shipsite's upload config.
# Keep their original formatting: the inherited builders verify exact bytes.
_BASE_PREVIEW_CONFIG='''{
  "name":"invisible-character-dev-preview",
  "main":"worker.mjs",
  "compatibility_date":"2026-12-04",
  "workers_dev":true,
  "preview_urls":false,
  "routes":[],
  "assets":{"directory":"./dist","binding":"ASSETS","run_worker_first":true,"html_handling":"none","not_found_handling":"none"},
  "observability":{"enabled":false,"logs":{"enabled":false,"invocation_logs":false}},
  "logpush":false,
  "build":{"command":"PYTHONDONTWRITEBYTECODE=1 python3 build.py preview"}
}'''
_ZALGO_PREVIEW_CONFIG='''{
  "name": "invisible-character-dev-preview",
  "main": "worker-zalgo.mjs",
  "compatibility_date": "2026-12-04",
  "workers_dev": true,
  "preview_urls": false,
  "routes": [],
  "assets": {"directory":"./dist","binding":"ASSETS","run_worker_first":true,"html_handling":"none","not_found_handling":"none"},
  "observability":{"enabled":false,"logs":{"enabled":false,"invocation_logs":false}},
  "logpush":false,
  "build":{"command":"PYTHONDONTWRITEBYTECODE=1 python3 build-zalgo.py preview"}
}'''


def frozen_config_inputs():
 fancy=json.loads(_BASE_PREVIEW_CONFIG)
 fancy['main']='worker-fancy.mjs'
 fancy['build']['command']='PYTHONDONTWRITEBYTECODE=1 python3 build-fancy.py preview'
 configs={
  'wrangler.jsonc':_BASE_PREVIEW_CONFIG,
  'wrangler-fancy.jsonc':json.dumps(fancy,indent=2),
  'wrangler-zalgo.jsonc':_ZALGO_PREVIEW_CONFIG,
  'wrangler-power.jsonc':_ZALGO_PREVIEW_CONFIG.replace('build-zalgo.py','build-power.py'),
 }
 locks=[json.loads(p.read_text(encoding='utf-8')) for p in P.glob('*-lock.json')]
 replacements={}
 for name,text in configs.items():
  expected={lock[name] for lock in locks if isinstance(lock,dict) and isinstance(lock.get(name),str)}
  if not expected or hashlib.sha256((P/name).read_bytes()).hexdigest() in expected:
   continue
  for candidate in (text.encode('utf-8'),(text+'\n').encode('utf-8')):
   if hashlib.sha256(candidate).hexdigest() in expected:
    replacements[name]=candidate
    break
  else:raise ValueError('FROZEN_CONFIG_UNAVAILABLE '+name)
 return replacements


def build_accepted_site():
 replacements=frozen_config_inputs()
 if not replacements:
  runpy.run_path(str(P/'build-power.py'))['build']()
  return
 # Never write the historical bytes over the deploy agent's working configs.
 with tempfile.TemporaryDirectory(prefix='invisibletextkit-build-') as temp:
  stage=Path(temp)/'site'
  shutil.copytree(P,stage,ignore=shutil.ignore_patterns('.git','node_modules','.wrangler','dist','__pycache__'))
  if (P/'node_modules').is_dir():
   (stage/'node_modules').symlink_to(P/'node_modules',target_is_directory=True)
  for name,data in replacements.items():
   (stage/name).write_bytes(data)
  runpy.run_path(str(stage/'build-power.py'))['build']()
  dist=P/'dist'
  if dist.exists():shutil.rmtree(dist)
  shutil.move(str(stage/'dist'),str(dist))
  for pattern in ('build-manifest*.json','routes-*.json','routes-*.mjs','route-data.mjs'):
   for generated in stage.glob(pattern):
    target=P/generated.name
    if not target.exists() or target.read_bytes()!=generated.read_bytes():
     shutil.copyfile(generated,target)


def content_date(copy):
 # Record the verified editorial date in the overlay, not the build timestamp.
 value=copy.get('modifiedDate')
 if value is None:return None
 if not isinstance(value,str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',value):
  raise ValueError('modifiedDate must be YYYY-MM-DD')
 return date.fromisoformat(value).isoformat()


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
 date=content_date(overlay)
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
 date=content_date(copy)
 if date:faq+='<p>Updated <time datetime="'+date+'">'+date+'</time>.</p>'
 replace(r'(?s)<h2>Example</h2>.*?<h2>Questions about cleaning text</h2>.*?(?=<h2>Related tools</h2>)',examples+faq)
 target.write_text(page,encoding='utf-8')


def build():
 if sys.argv[1:] not in [[],['preview']]:raise ValueError('REJECT_ARGS')
 build_accepted_site()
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
