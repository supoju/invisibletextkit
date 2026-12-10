from pathlib import Path
import urllib.request,json,re,html,datetime,hashlib
P=Path(__file__).resolve().parent
rows=[]
for domain in ['textcleaner.net','browserling.com','i2text.com','ilovenote.net']:
 url='https://analytics.explodingtopics.com/website/'+domain
 row={'domain':domain,'url':url,'retrieved_at':datetime.datetime.now(datetime.timezone.utc).isoformat()}
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'ContentLabResearch/1.0'}),timeout=40) as r: raw=r.read(2500000).decode();row['status']=r.status;row['final_url']=r.url
  text=re.sub(r'<(script|style)\b[^>]*>.*?</\1>','',raw,flags=re.S|re.I);text=re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',text))).strip()
  f='sources/exploding-'+domain+'.txt';(P/f).write_text(text)
  row.update(file=f,sha256=hashlib.sha256(text.encode()).hexdigest(),text=text)
 except Exception as e:row['error']=str(e)
 rows.append(row)
(P/'free-traffic-capture.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2));print(json.dumps(rows,ensure_ascii=False,indent=2))
