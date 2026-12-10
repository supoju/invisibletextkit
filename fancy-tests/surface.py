from pathlib import Path
import json,re,hashlib
P=Path(__file__).resolve().parents[1]
assert (P/'build-fancy.py').exists(),'Versioned fancy builder missing (first red)'
r=json.loads((P/'routes-fancy.json').read_text());assert len(r)==27 and sum(x['path']=='/fancy-text-generator' for x in r)==1
D=P/'dist';h=(D/'fancy-text-generator.html').read_text();assert len(re.findall(r'<h1\b',h))==1
for token in ['id="fancy-input"','id="style-search"','id="style-list"','id="more-styles"','id="edit-text"','name="robots" content="noindex, nofollow"','/fancy/ui.mjs','/fancy/style.css','Font &amp; Fancy Text Generator']:assert token in h,token
assert '<script type="application/ld+json"' not in h # inherited CSP allows external modules, not inline script
assert 'https://schema.org' in h and 'WebApplication' in h and 'FAQPage' in h
assert not (D/'sitemap.xml').exists()
for row in r[:-1]:
 text=(D/row['file']).read_text();assert 'href="/fancy-text-generator"' in text
 if row['page']=='home':
  blocks=json.loads((P/'content'/(row['locale']+'.json')).read_text())['blocks']
  for key in ['font','fancy']:assert '<li>'+blocks['other.'+key]+' <span>' not in text,'Ready tool still marked coming soon: '+row['path']
 if row['locale']!='en':assert 'Font &amp; Fancy Text (English)' in text
for n,d in json.loads((P/'build-manifest-fancy.json').read_text())['files'].items():assert hashlib.sha256((D/n).read_bytes()).hexdigest()==d
assert (P/'fancy-src/copy-controller.mjs').read_bytes()==(P/'app/src/text-controller.mjs').read_bytes()
assert (P/'fancy-src/range.mjs').read_bytes()==(P/'app/src/text-range.mjs').read_bytes()
print('FANCY_SURFACE_PASS 27 routes, metadata, external modules, microdata and full asset SHA')
