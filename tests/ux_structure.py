"""V4 rendered user journey contract, not presence of strings in source."""
from pathlib import Path
from html.parser import HTMLParser
import json,unittest,re
P=Path(__file__).resolve().parents[1]
class Tree(HTMLParser):
    def __init__(self,source):super().__init__();self.nodes=[];self.stack=[];self.feed(source)
    def handle_starttag(self,t,attrs):
        a=dict(attrs);self.nodes.append((t,a,list(self.stack)))
        if t not in ['input','meta','link','br','hr','img']:self.stack.append((t,a))
    def handle_endtag(self,t):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0]==t:self.stack=self.stack[:i];break
class UX(unittest.TestCase):
    def test_every_locale_has_single_submit_and_visible_sample_manual_and_technical_details(self):
        routes=json.loads((P/'routes.json').read_text())
        for r in routes:
            if r['page']!='home':continue
            source=(P/'dist'/r['file']).read_text();tree=Tree(source)
            byid={a['id']:(t,a,parents) for t,a,parents in tree.nodes if 'id' in a}
            self.assertIn('copy-form',byid);self.assertEqual(byid['copy-form'][0],'form')
            submit=[a for t,a,parents in tree.nodes if t=='button' and a.get('type')=='submit']
            self.assertEqual(len(submit),1);self.assertEqual(submit[0]['data-copy'],'tool.generate')
            for k in ['quantity','quantity-error','result-summary','result-visual','manual-copy','generated','inspection-summary','inspection-visual','inspection-details']:
                self.assertIn(k,byid,(r,k))
            for id in ['manual-copy','inspection-details']:
                self.assertEqual(byid[id][0],'details');self.assertNotIn('open',byid[id][1])
            self.assertTrue(any(a.get('id')=='manual-copy' for t,a in byid['generated'][2]))
            self.assertTrue(any(a.get('id')=='inspection-details' for t,a in byid['code-points'][2]))
            self.assertFalse(any(t=='details' for t,a in byid['seo-content'][2]))
            self.assertIn('aria-hidden="true"',source[source.index('id="result-visual"'):][:100])
            self.assertNotIn('Generate does not copy',source)
            self.assertEqual(sum(t=='p' and a.get('aria-live')=='polite' and a.get('id')=='generator-status' for t,a,_ in tree.nodes),1)
if __name__=='__main__':unittest.main()
