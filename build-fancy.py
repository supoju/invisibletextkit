from pathlib import Path
import json,html,re,hashlib,runpy,shutil,sys
P=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def build():
 if sys.argv[1:] not in [[],['preview']]:raise ValueError('REJECT_ARGS')
 lock=json.loads((P/'fancy-lock.json').read_text())
 for root in ['fancy-src','fancy-contract']:
  actual={str(f.relative_to(P)) for f in (P/root).rglob('*') if f.is_file()}
  if actual!={n for n in lock if n.startswith(root+'/')}:raise ValueError('FANCY_CLOSURE_CHANGED '+root)
 if sha(P/'r7-inherited-lock.json')!='5b38cc01f2e08ea5a1a8d22c432c486a153cf587132a849457b51075737ab977':raise ValueError('R7_MANIFEST_CHANGED')
 for n,d in json.loads((P/'r7-inherited-lock.json').read_text()).items():
  if not (P/n).is_file() or sha(P/n)!=d:raise ValueError('R7_INHERITED_CHANGED '+n)
 for n,d in lock.items():
  if sha(P/n)!=d:raise ValueError('FANCY_SOURCE_CHANGED '+n)
 # Old builder and ALL its old guards remain the authority for old content.
 runpy.run_path(str(P/'build.py'))['build']('preview')
 D=P/'dist';copy=json.loads((P/'fancy-contract/copy-en.json').read_text());r=json.loads((P/'fancy-contract/route-contract.json').read_text());esc=html.escape
 for row in json.loads((P/'routes-batch1.json').read_text()):
  f=D/row['file'];s=f.read_text();link='<a href="/fancy-text-generator">Font &amp; Fancy Text'+(' (English)' if row['locale']!='en' else '')+'</a>'
  s=s.replace('<nav class="footer-nav">','<nav class="footer-nav">'+link)
  if 'class="tool-menu"' in s:s=s.replace('<details class="tool-menu"><summary>','<details class="tool-menu"><summary>',1).replace('<div><a href="/text-repeater">','<div>'+link+'<a href="/text-repeater">',1)
  elif row['page'] in ['text-repeater','text-cleaner']:s=s.replace('<a href="#how-it-works">',link+'<a href="#how-it-works">',1)
  if row['page']=='home':
   s=s.replace('<div class="tool-links">','<div class="tool-links">'+link)
   blocks=json.loads((P/'content'/(row['locale']+'.json')).read_text())['blocks']
   for key in ['font','fancy']:
    marker='<li>'+esc(blocks['other.'+key])+' <span>'+esc(blocks['other.soon'])+'</span></li>'
    if marker not in s:raise ValueError('EXPECTED_COMING_ITEM_MISSING '+key)
    s=s.replace(marker,'',1)
  if row['page']=='terms':
   delta='<section lang="en" class="wrap"><h2>'+esc(copy['terms_delta_title'])+'</h2><p>'+esc(copy['terms_delta'])+' <a href="/fancy-unicode-license.txt">'+esc(copy['source_link'])+'</a>.</p></section>'
   s=s.replace('</main>',delta+'</main>',1)
  f.write_text(s)
 def t(k):return esc(copy[k],quote=True)
 def button(id,k):return '<button type="button" disabled id="'+id+'">'+t(k)+'</button>'
 h='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>'+t('title')+'</title><meta name="description" content="'+t('meta')+'"><link rel="canonical" href="'+r['canonical']+'"><meta property="og:url" content="'+r['canonical']+'"><meta property="og:title" content="'+t('title')+'"><meta property="og:description" content="'+t('meta')+'"><link rel="icon" href="data:,"><link rel="stylesheet" href="/fancy/style.css"><script type="module" src="/fancy/ui.mjs"></script></head><body class="fancy-page">'
 h+='<a class="skip-link" href="#fancy-input">Skip to text input</a><header class="fancy-header"><a href="/">Invisible Character</a><nav aria-label="Text tools"><a href="/text-repeater">Repeater</a><a href="/text-cleaner">Cleaner</a></nav></header><main itemscope itemtype="https://schema.org/WebApplication"><h1 itemprop="name">'+t('h1')+'</h1><p class="fancy-intro" itemprop="description">'+t('intro')+'</p><div class="edit-bar">'+button('edit-text','edit')+'</div>'
 h+='<section class="source-panel" aria-label="Original text"><label for="fancy-input">'+t('input_label')+'</label><textarea id="fancy-input" rows="2" disabled placeholder="'+t('placeholder')+'" aria-describedby="input-help fancy-status"></textarea><div class="source-tools"><p id="input-help">'+t('capacity')+'</p><div>'+button('use-example','example')+button('clear-text','clear')+'</div></div><p role="status" aria-live="polite" id="fancy-status">'+t('empty')+'</p><noscript>'+t('nojs')+'</noscript></section>'
 h+='<section class="discovery" aria-label="Choose a style"><div class="search-row"><div><label for="style-search">'+t('search_label')+'</label><input type="search" id="style-search" disabled placeholder="'+t('search_placeholder')+'"></div>'+button('clear-search','clear_search')+'</div><div class="workbench"><nav class="categories" aria-label="'+t('category_label')+'">'
 for category in ['All','Strong','Slanted','Script','Classic','Simple']:h+='<button type="button" disabled data-category="'+category+'" aria-pressed="'+str(category=='All').lower()+'">'+category+'</button>'
 h+='</nav><div class="narrow-category"><select id="category-select" disabled aria-label="Style categories">'+''.join('<option value="'+c+'">'+(copy['all_styles'] if c=='All' else c)+'</option>' for c in ['All','Strong','Slanted','Script','Classic','Simple'])+'</select></div><div class="results"><p id="result-count" role="status" aria-live="polite">6 of 12 styles · Example previews</p><div id="style-list"></div><p id="no-match" hidden>'+t('no_match')+'</p>'+button('clear-filters','clear_filters')+button('more-styles','show_more')+'</div></div></section>'
 h+='<p class="privacy-note">'+t('privacy')+' <a href="/privacy">Privacy</a></p><article><h2>'+t('how_title')+'</h2><p>'+t('how')+'</p><h2>'+t('example_title')+'</h2><p>'+t('example_text')+'</p><section itemscope itemtype="https://schema.org/FAQPage"><h2>'+t('faq_title')+'</h2>'
 for q in copy['faq']:h+='<details itemscope itemprop="mainEntity" itemtype="https://schema.org/Question"><summary itemprop="name">'+esc(q['q'])+'</summary><div itemscope itemprop="acceptedAnswer" itemtype="https://schema.org/Answer"><p itemprop="text">'+esc(q['a'])+'</p></div></details>'
 h+='</section><h2>'+t('source_title')+'</h2><p>'+t('source_text')+' <a href="/fancy-unicode-license.txt">'+t('source_link')+'</a>.</p><h2>'+t('related_title')+'</h2><nav class="related" aria-label="Related tools">'+''.join('<a href="'+x['href']+'">'+esc(x['text'])+'</a>' for x in copy['related'])+'</nav></article></main><footer><a href="/about">About</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/">Invisible Character</a></footer></body></html>'
 (D/r['file']).write_text(h)
 (D/'fancy').mkdir(exist_ok=True)
 for f in (P/'fancy-src').iterdir():
  if f.is_file() and f.suffix in ['.mjs','.css']:shutil.copyfile(f,D/'fancy'/f.name)
 (D/'fancy/copy.mjs').write_text('export const copy = '+json.dumps(copy,ensure_ascii=False,separators=(',',':'))+';\n')
 shutil.copyfile(P/'fancy-contract/sources/LICENSE.txt',D/'fancy-unicode-license.txt')
 routes=json.loads((P/'routes-batch1.json').read_text())+[{'path':r['path'],'file':r['file'],'locale':'en','page':'fancy-text-generator'}]
 (P/'routes-fancy.json').write_text(json.dumps(routes,indent=2))
 old=(P/'route-data.mjs').read_text();old=re.sub(r'export const routes = .*?;\n','export const routes = '+json.dumps(routes)+';\n',old,count=1);(P/'routes-fancy.mjs').write_text(old)
 assets={str(f.relative_to(D)):sha(f) for f in D.rglob('*') if f.is_file()}
 (P/'build-manifest-fancy.json').write_text(json.dumps({'status':'CANDIDATE_FOR_DEFAULT_QA','noindex':True,'deployed':False,'files':assets},indent=2));print('FANCY_BUILD_OK',len(routes),'routes',len(assets),'assets; NOT_DEPLOYED')
if __name__=='__main__':build()
