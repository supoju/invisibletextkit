"""Power-v1 overlay. Original source/locks/tests remain immutable baselines."""
from pathlib import Path
import sys,runpy,json,hashlib,html,shutil,subprocess
P=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()


def text_element(tag, value):
 return f'<{tag}>{html.escape(value)}</{tag}>'


def cleaner_article(copy):
 how=copy['howTo'];example=copy['example'];source=example['source']
 p=lambda value:text_element('p',value)
 parts=[p(copy['intro']),
        '<h2 id="how-it-works">'+html.escape(how['title'])+'</h2>',
        '<ol>'+''.join(text_element('li',step) for step in how['steps'])+'</ol>',
        text_element('h2',example['title']),
        '<p>Source: '+html.escape(source['author'])+', '+text_element('cite',source['work'])
        +f' (<a href="{html.escape(source["href"])}">{html.escape(source["linkText"])}</a>).</p>',
        text_element('pre',source['original']),p(example['sourceNote']),p(example['instructions']),
        text_element('h3',example['inputLabel']),text_element('pre',example['input']),
        '<ul>'+''.join(text_element('li',item) for item in example['whitespaceGuide'])+'</ul>']
 for result in example['results']:
  parts.extend([text_element('h3',result['label']),text_element('pre',result['output']),p(result['note'])])
 parts.append(p(example['preservationNote']))
 return parts,copy['faqTitle'],copy['returnLink']


def repeater_article(copy):
 example=copy['example']
 parts=['<h2 id="how-it-works">'+html.escape(copy['how_title'])+'</h2>',
        text_element('p',copy['how']),text_element('h2',example['title']),
        text_element('p',example['instructions']),
        text_element('h3',example['input_label']),text_element('pre',example['input']),
        text_element('h3',example['output_label']),text_element('pre',example['output']),
        text_element('p',example['explanation'])]
 return parts,copy['faq_title'],copy['return_link']


def overlay_text_articles(dist):
 # Keep inherited templates, tool markup and their lock checks untouched.
 for page,input_id,render in [('text-cleaner','clean-input',cleaner_article),
                              ('text-repeater','repeat-input',repeater_article)]:
  copy=json.loads((P/'content'/f'{page}-en.json').read_text(encoding='utf-8'))
  target=dist/f'{page}.html'
  original=target.read_bytes().decode('utf-8')
  before,opening,rest=original.partition('<article id="tool-article">')
  old_article,closing,after=rest.partition('</article>')
  if not opening or not closing or opening in rest or 'id="how-it-works"' not in old_article:
   raise ValueError(f'TEXT_ARTICLE_BOUNDARY_CHANGED {page}')
  parts,faq_title,link=render(copy)
  if link['href']!=f'#{input_id}' or before.count(f'id="{input_id}"')!=1:
   raise ValueError(f'TEXT_TOOL_ANCHOR_CHANGED {page}')
  # The inherited pages have no separate FAQ schema. Render the visible FAQ once.
  parts.append(text_element('h2',faq_title))
  for item in copy['faq']:
   parts.extend([text_element('h3',item['q']),text_element('p',item['a'])])
  parts.append(f'<p><a href="{html.escape(link["href"])}">{html.escape(link["text"])}</a></p>')
  # Join complete elements, never line-split or indent the payloads inside <pre>.
  target.write_bytes((before+opening+''.join(parts)+closing+after).encode('utf-8'))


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
 # Apply the article overlay before hashing the final release artifacts.
 overlay_text_articles(D)
 assets={f.relative_to(D).as_posix():sha(f) for f in D.rglob('*') if f.is_file()}
 assert len(assets)==66
 (P/'build-manifest-zalgo.json').write_text(json.dumps({'status':'CANDIDATE_FOR_DEFAULT_QA','power_version':'power-v2','noindex':True,'deployed':False,'files':assets},indent=2))
 print('POWER_BUILD_OK 28 routes',len(assets),'assets; LOCAL_ONLY')
if __name__=='__main__':build()
