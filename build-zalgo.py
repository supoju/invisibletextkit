from pathlib import Path
import json,html,runpy,sys,re,hashlib,shutil
P=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def build():
 if sys.argv[1:] not in [[],['preview']]:raise ValueError('REJECT_ARGS')
 for n,d in json.loads((P/'zalgo-inherited-lock.json').read_text()).items():
  if sha(P/n)!=d:raise ValueError('INHERITED_CHANGED '+n)
 if (P/'zalgo-lock.json').exists():
  lock=json.loads((P/'zalgo-lock.json').read_text())
  actual={str(p.relative_to(P)) for root in ['zalgo-src','zalgo-contract','zalgo-tests'] for p in (P/root).rglob('*') if p.is_file() and '__pycache__' not in p.parts}
  expected={n for n in lock if n.startswith(('zalgo-src/','zalgo-contract/','zalgo-tests/'))}
  if actual!=expected:raise ValueError('ZALGO_CLOSURE_CHANGED')
  for n,d in lock.items():
   if sha(P/n)!=d:raise ValueError('ZALGO_CHANGED '+n)
 runpy.run_path(str(P/'build-fancy.py'))['build']()
 D=P/'dist';c=json.loads((P/'zalgo-contract/copy-en.json').read_text());r=json.loads((P/'zalgo-contract/route-contract.json').read_text());F=json.loads((P/'zalgo-contract/fixtures.json').read_text());e=html.escape
 rows=json.loads((P/'routes-fancy.json').read_text())
 for row in rows:
  f=D/row['file'];s=f.read_text();label='Zalgo Text'+(' (English)' if row['locale']!='en' else '');link='<a href="/zalgo-text-generator">'+label+'</a>'
  if 'class="footer-nav"' in s:s=s.replace('<nav class="footer-nav">','<nav class="footer-nav">'+link,1)
  elif '<footer>' in s:s=s.replace('<footer>','<footer>'+link,1)
  else:raise ValueError('FOOTER_MISSING '+row['path'])
  if 'class="tool-menu"' in s:s=s.replace('<div><a href="/text-repeater">','<div>'+link+'<a href="/text-repeater">',1)
  if row['page'] in ['text-repeater','text-cleaner']:s=s.replace('<a href="#how-it-works">',link+'<a href="#how-it-works">',1)
  if row['page']=='fancy-text-generator':
   s=s.replace('<nav class="related" aria-label="Related tools">','<nav class="related" aria-label="Related tools">'+link,1)
  if row['page']=='home':
   blocks=json.loads((P/'content'/(row['locale']+'.json')).read_text())['blocks']
   marker='<li>'+e(blocks['other.zalgo'])+' <span>'+e(blocks['other.soon'])+'</span></li>'
   if marker not in s:raise ValueError('ZALGO_COMING_MARKER_MISSING '+row['locale'])
   s=s.replace(marker,'',1).replace('<div class="tool-links">','<div class="tool-links">'+link,1)
  if row['page']=='terms':
   s=s.replace('</main>','<section lang="en" class="wrap"><h2>'+e(c['terms_delta_title'])+'</h2><p>'+e(c['terms_delta'])+' <a href="/zalgo-unicode-license.txt">'+e(c['source_link'])+'</a>.</p></section></main>',1)
  f.write_text(s)
 def t(k):return e(c[k],quote=True)
 def button(id,key):return '<button type="button" disabled id="zalgo-'+id+'">'+t(key)+'</button>'
 h='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>'+t('title')+'</title><meta name="description" content="'+t('meta')+'"><link rel="canonical" href="'+r['canonical']+'"><meta property="og:url" content="'+r['canonical']+'"><meta property="og:title" content="'+t('title')+'"><meta property="og:description" content="'+t('meta')+'"><link rel="icon" href="data:,"><link rel="stylesheet" href="/fancy/style.css"><link rel="stylesheet" href="/zalgo/style.css"><script type="module" src="/zalgo/ui.mjs"></script></head><body class="zalgo-page">'
 h+='<a class="skip-link" href="#zalgo-input">Skip to text input</a><header class="fancy-header"><a href="/">Invisible Character</a><nav aria-label="Text tools"><details class="zalgo-tools"><summary>Other Tools</summary><div><a href="/fancy-text-generator">Font &amp; Fancy Text</a><a href="/text-repeater">Repeater</a><a href="/text-cleaner">Cleaner</a></div></details></nav></header><main itemscope itemtype="https://schema.org/WebApplication"><h1 itemprop="name">'+t('h1')+'</h1><p class="fancy-intro" itemprop="description">'+t('intro')+'</p><div class="zalgo-workbench"><section class="zalgo-input-card" aria-label="Original text and effects"><div class="zalgo-source-head"><label for="zalgo-input">'+t('input_label')+'</label>'+button('clear','clear')+'</div><textarea id="zalgo-input" rows="3" disabled aria-describedby="zalgo-help zalgo-status" placeholder="'+t('placeholder')+'"></textarea><p id="zalgo-help">'+t('capacity')+'</p><div class="zalgo-secondary">'+button('example','example')+button('reset','reset')+'</div><div class="zalgo-intensity-head"><label for="zalgo-intensity">'+t('intensity')+'</label><output id="zalgo-level" for="zalgo-intensity">1 · Light</output></div><input id="zalgo-intensity" disabled type="range" min="0" max="3" step="1" value="1" aria-describedby="zalgo-intensity-help"><p id="zalgo-intensity-help">'+t('intensity_help')+'</p><details id="zalgo-advanced"><summary>'+t('advanced')+'</summary><p>'+t('directions_help')+'</p><fieldset><legend>Effect directions</legend>'
 for direction in ['above','through','below']:h+='<label><input type="checkbox" disabled checked data-direction="'+direction+'">'+t(direction)+'</label>'
 h+='</fieldset></details></section><section class="zalgo-output-card" aria-label="Generated text"><h2 id="zalgo-output-label">'+t('output_label')+'</h2><pre id="zalgo-output" tabindex="0" aria-labelledby="zalgo-output-label"></pre><div class="zalgo-actions">'+button('copy','copy')+button('select','select')+button('shuffle','shuffle')+'</div><p id="zalgo-status" role="status" aria-live="polite">'+t('empty')+'</p><noscript>'+t('nojs')+'</noscript></section></div><p class="privacy-note">'+t('privacy')+' <a href="/privacy">Privacy</a></p><article><h2>'+t('how_title')+'</h2><ol>'+''.join('<li>'+e(x)+'</li>' for x in c['steps'])+'</ol><h2>'+t('examples_title')+'</h2><p>Input: <code>'+e(F['examples']['input'])+'</code></p><div class="zalgo-examples">'
 for key,label in [('low','example_low_label'),('high','example_high_label')]:h+='<section><h3>'+t(label)+'</h3><pre class="zalgo-example">'+e(F['examples'][key])+'</pre></section>'
 h+='</div><h2>'+t('guide_title')+'</h2><p>'+t('guide')+'</p><section itemscope itemtype="https://schema.org/FAQPage"><h2>'+t('faq_title')+'</h2>'
 for q in c['faq']:h+='<details itemscope itemprop="mainEntity" itemtype="https://schema.org/Question"><summary itemprop="name">'+e(q['q'])+'</summary><div itemscope itemprop="acceptedAnswer" itemtype="https://schema.org/Answer"><p itemprop="text">'+e(q['a'])+'</p></div></details>'
 h+='</section><h2>'+t('source_title')+'</h2><p>'+t('source_text')+' <a href="/zalgo-unicode-license.txt">'+t('source_link')+'</a>.</p><h2>'+t('related_title')+'</h2><nav class="related" aria-label="Related tools">'+''.join('<a href="'+x['href']+'">'+e(x['text'])+'</a>' for x in c['related'])+'</nav></article></main><footer><a href="/about">About</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/fancy-text-generator">Font &amp; Fancy Text</a></footer></body></html>'
 target=D/r['file'];target.parent.mkdir(exist_ok=True);target.write_text(h)
 (D/'zalgo').mkdir(exist_ok=True)
 for f in (P/'zalgo-src').iterdir():
  if f.suffix in ['.mjs','.css']:shutil.copyfile(f,D/'zalgo'/f.name)
 (D/'zalgo/copy.mjs').write_text('export const copy = '+json.dumps(c,ensure_ascii=False,separators=(',',':'))+';\n')
 shutil.copyfile(P/'zalgo-contract/sources/LICENSE.txt',D/'zalgo-unicode-license.txt')
 rows.append({k:r[k] for k in ['path','file','locale','page']})
 (P/'routes-zalgo.json').write_text(json.dumps(rows,indent=2))
 routejs=(P/'routes-fancy.mjs').read_text();routejs=re.sub(r'export const routes = .*?;\n','export const routes = '+json.dumps(rows)+';\n',routejs,count=1);(P/'routes-zalgo.mjs').write_text(routejs)
 assets={str(f.relative_to(D)):sha(f) for f in D.rglob('*') if f.is_file()}
 (P/'build-manifest-zalgo.json').write_text(json.dumps({'status':'CANDIDATE_FOR_DEFAULT_QA','noindex':True,'deployed':False,'files':assets},indent=2));print('ZALGO_BUILD_OK',len(rows),'routes',len(assets),'assets; NOT_DEPLOYED')
if __name__=='__main__':build()
