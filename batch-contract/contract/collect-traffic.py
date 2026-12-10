"""Public, bounded first-party traffic-page capture; no login or bypass."""
from pathlib import Path
import urllib.request, urllib.error, json, hashlib, datetime, re
ROOT=Path(__file__).resolve().parent
OUT=ROOT/'sources'; OUT.mkdir(exist_ok=True)
urls={
 'textcleaner':'https://www.semrush.com/website/textcleaner.net/overview/',
 'browserling':'https://www.semrush.com/website/browserling.com/overview/',
 'i2text':'https://www.semrush.com/website/i2text.com/overview/',
 'editpad-redirect':'https://www.editpad.org/tool/text-repeater',
 'editpad-exploding':'https://analytics.explodingtopics.com/website/editpad.org',
}
results=[]
for key,url in urls.items():
 row={'id':key,'source_url':url,'retrieved_at':datetime.datetime.now(datetime.timezone.utc).isoformat()}
 try:
  req=urllib.request.Request(url,headers={'User-Agent':'ContentLabResearch/1.0 (public competitor evidence)'})
  with urllib.request.urlopen(req,timeout=40) as r:
   data=r.read(3000000); row.update(status=r.status,final_url=r.url)
  text=data.decode('utf-8','replace')
  # Preserve public page text, not scripts/cookies or account UI.
  text=re.sub(r'<(script|style)\b[^>]*>.*?</\1>','',text,flags=re.S|re.I)
  text=re.sub(r'<[^>]+>',' ',text)
  import html
  text=re.sub(r'\s+',' ',html.unescape(text)).strip()
  (OUT/(key+'.txt')).write_text(text)
  row.update(file='sources/'+key+'.txt',sha256=hashlib.sha256(text.encode()).hexdigest(),bytes=len(text.encode()),excerpts=[text[max(0,m.start()-70):m.start()+200] for m in re.finditer(r'Last updated|All Devices|Global Rank|Country Rank|Visits|received|February|3\.6M',text)][:18])
 except Exception as e: row.update(error=str(e),level='ACCESS_LIMITATION')
 results.append(row)
(ROOT/'traffic-capture.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
print(json.dumps(results,ensure_ascii=False,indent=2))
