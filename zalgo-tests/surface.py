from pathlib import Path
import json,re,hashlib
from html.parser import HTMLParser
P=Path(__file__).resolve().parents[1];D=P/'dist'
r=json.loads((P/'routes-zalgo.json').read_text());assert len(r)==28
h=(D/'zalgo-text-generator/index.html').read_text();copy=json.loads((P/'zalgo-contract/copy-en.json').read_text());F=json.loads((P/'zalgo-contract/fixtures.json').read_text())
assert h.count('<h1')==1 and copy['h1'] in h
for name in ['input','intensity','copy','select','shuffle','reset','clear','example','output','status']:assert 'id="zalgo-'+name+'"' in h,name
assert 'max="3"' in h and 'min="0"' in h
assert 'noindex, nofollow' in h and 'hreflang' not in h
assert 'schema.org/WebApplication' in h and 'schema.org/FAQPage' in h
for q in copy['faq']:assert q['q'] in h and q['a'].replace('’','’') in h
assert F['examples']['low'] in h and F['examples']['high'] in h
for row in r[:-1]:
 s=(D/row['file']).read_text();assert 'href="/zalgo-text-generator"' in s,row
 if row['locale']!='en':assert 'Zalgo Text (English)' in s
 if row['page']=='home':assert 'Coming soon' not in re.sub(r'<script.*?</script>','',s,flags=re.S).split('Zalgo')[0][-50:]
assert not any(x['locale']!='en' and 'zalgo' in x['path'] for x in r)
print('ZALGO_SURFACE_PASS',len(r),'routes',len(copy['faq']),'FAQ')
