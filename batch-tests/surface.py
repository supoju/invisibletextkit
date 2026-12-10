from pathlib import Path
import json,re,unittest
P=Path(__file__).resolve().parents[1]
class BatchRoutes(unittest.TestCase):
 def test_new_tool_surface(self):
  for name,form,text in [('repeater','repeater-form','repeat-input'),('cleaner','cleaner-form','clean-input')]:
   f=P/'dist'/('text-'+name+'.html');self.assertTrue(f.exists(),'RED new tool HTML absent')
   h=f.read_text();self.assertIn('id="'+form+'"',h);self.assertIn('id="'+text+'"',h);self.assertIn('noindex, nofollow',h);self.assertNotIn('hreflang=',h);self.assertIn('text-ui.mjs',h)
   self.assertEqual(h.count('<h1'),1);self.assertIn('disabled',h);self.assertIn('Turn on JavaScript to use this tool.',h)
 def test_navigation_and_retained_body(self):
  for r in json.loads((P/'routes.json').read_text()):
   h=(P/'dist'/r['file']).read_text()
   self.assertIn('href="/text-repeater"',h);self.assertIn('href="/text-cleaner"',h)
   if r['locale']!='en':self.assertIn('Text Cleaner (English)',h)
  self.assertEqual(len(json.loads((P/'routes-batch1.json').read_text())),26)
if __name__=='__main__':unittest.main()
