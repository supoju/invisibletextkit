"""V3 acceptance test written before the implementation. No upstream writes."""
from pathlib import Path
from html.parser import HTMLParser
import json,unittest,re
P=Path(__file__).resolve().parents[1]
LOCALES=['en','pt-BR','id','es','hi','ja']; ORIGIN='https://invisible-character-dev-preview.syaoyong.workers.dev'
class Page(HTMLParser):
    def __init__(self,text):
        super().__init__();self.tags=[];self.feed(text)
    def handle_starttag(self,tag,attrs):self.tags.append((tag,dict(attrs)))
class Acceptance(unittest.TestCase):
    def test_route_and_locale_contract(self):
        routes=json.loads((P/'routes.json').read_text())
        self.assertEqual(len(routes),24);self.assertEqual(len(set(x['path'] for x in routes)),24)
        contents={l:json.loads((P/'content'/f'{l}.json').read_text()) for l in LOCALES}
        for l,c in contents.items():
            self.assertEqual(set(c),set(contents['en']));self.assertEqual(set(c['blocks']),set(contents['en']['blocks']))
            self.assertEqual(c['locale'],l)
            for k,v in c['blocks'].items():
                self.assertIsInstance(v,str);self.assertTrue(v.strip(),(l,k))
                self.assertEqual(sorted(re.findall(r'\{[a-z0-9_]+\}',v)),sorted(re.findall(r'\{[a-z0-9_]+\}',contents['en']['blocks'][k])),(l,k))
                if l!='en' and len(v)>25:self.assertNotEqual(v,contents['en']['blocks'][k],(l,k))
        for r in routes:
            text=(P/'dist'/r['file']).read_text();pg=Page(text)
            one=lambda tag,key,value:[a for t,a in pg.tags if t==tag and a.get(key)==value]
            self.assertEqual(one('html','lang',r['locale']).__len__(),1)
            canon=one('link','rel','canonical');self.assertEqual([x['href'] for x in canon],[ORIGIN+r['path']])
            alt=one('link','rel','alternate');self.assertEqual({a['hreflang'] for a in alt},set(LOCALES+['x-default']))
            for a in alt:
                other=next(x for x in routes if x['locale']==('en' if a['hreflang']=='x-default' else a['hreflang']) and x['page']==r['page'])
                self.assertEqual(a['href'],ORIGIN+other['path'])
            self.assertEqual(sum(t=='h1' for t,a in pg.tags),1)
            self.assertTrue(any(t=='meta' and a.get('name')=='robots' and 'noindex' in a.get('content','') for t,a in pg.tags))
            self.assertNotRegex(text,r'Optional Google|Google login|Google sign-in|PRIVATE TBC|future optional login')
            for t,a in pg.tags:
                if t=='a' and a.get('href','').startswith('/'):
                    path,_,fragment=a['href'].partition('#');self.assertIn(path,[x['path'] for x in routes]+['/text-repeater','/text-cleaner','/fancy-text-generator','/fancy-unicode-license.txt','/zalgo-text-generator','/zalgo-unicode-license.txt'],(r,a))
                    if fragment:
                        dest=next(x for x in routes if x['path']==path)
                        ids={attrs.get('id') for tag,attrs in Page((P/'dist'/dest['file']).read_text()).tags}
                        self.assertIn(fragment,ids,(r,a))
            self.assertIn('syaoyong@gmail.com',text)
            if r['page']=='home':
                self.assertLess(text.index('data-copy="tool.quick.one"'),text.index('data-copy="tool.quantity.label"'))
                self.assertIn('id="other-tools"',text)
                for tool in ['font-generator']:self.assertNotIn('href="/'+tool,text)
            if r['page']=='terms':
                import html
                notice=re.search(r'<pre[^>]*>(.*?)</pre>',text,re.S).group(1)
                self.assertEqual(html.unescape(notice),(P/'notices/license.raw').read_text())
        self.assertFalse((P/'dist/sitemap.xml').exists())
if __name__=='__main__':unittest.main()
