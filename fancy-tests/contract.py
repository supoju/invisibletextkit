from pathlib import Path
import json,hashlib,copy,re
from jsonschema import Draft202012Validator,ValidationError
P=Path(__file__).resolve().parents[1];F=P/'fancy-contract';E=P/'evidence/fancy';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
v=json.loads((F/'mapping.json').read_text());schema=json.loads((F/'mapping.schema.json').read_text());Draft202012Validator.check_schema(schema);validator=Draft202012Validator(schema);validator.validate(v)
checks=[]
def ck(n,x):assert x,n;checks.append(n)
for row in json.loads((F/'source-ledger.json').read_text()):ck('source SHA '+row['file'],sha(F/row['file'])==row['sha256'])
ck('Unicode version17 readme','17.0.0' in (F/'sources/ReadMe.txt').read_text());notice=(F/'sources/LICENSE.txt').read_text();ck('license Unicode V3','UNICODE LICENSE V3' in notice);ck('license permission','Permission is hereby granted' in notice)
rows={int(f[0],16):f for l in (F/'sources/UnicodeData.txt').read_text().splitlines() if (f:=l.split(';'))}
literal=json.loads((F/'literals.json').read_text());ck('literal frozen hash',sha(F/'literals.json')==(F/'literals.sha256').read_text().split()[0]);ck('style IDs unique',len(set(s['id'] for s in v['styles']))==12)
exceptions=[];mapped=0;preserved=0
for s in v['styles']:
 ck('62 inputs ordered '+s['id'],''.join(x['input'] for x in s['records'])==literal['input'])
 ck('independent literal '+s['id'],''.join(x['output'] for x in s['records'])==literal['outputs'][s['id']])
 for x in s['records']:
  cp=int(x['codepoint'][2:],16);row=rows[cp];ck(s['id']+' '+x['input']+' official fields',chr(cp)==x['output'] and x['name']==row[1] and x['decomposition']==row[5] and x['version']=='17.0.0')
  if x['action']=='map':
   mapped+=1;ck(s['id']+' '+x['input']+' font ASCII decomposition',row[5]=='<font> '+format(ord(x['input']),'04X'));ck(s['id']+' '+x['input']+' block or documented exception',cp>=0x1d400 or x['exception'])
  else:preserved+=1;ck(s['id']+' '+x['input']+' preserve identity',x['input']==x['output'] and x['input'].isdigit())
  if x['exception']:exceptions.append({'style':s['id'],'input':x['input'],'output':x['output'],'codepoint':x['codepoint'],'official_name':x['name']})
# Recursive no-unknown, required fields, invalid enum/version, counts and empty names.
mutations=[]
for name,fn in [('unknown-root',lambda z:z.update(unknown=True)),('unknown-style',lambda z:z['styles'][0].update(unknown=True)),('unknown-record',lambda z:z['styles'][0]['records'][0].update(unknown=True)),('missing-source',lambda z:z['styles'][0]['records'][0].pop('source')),('version-drift',lambda z:z['styles'][0]['records'][0].update(version='18.0.0')),('false-action',lambda z:z['styles'][0]['records'][0].update(action='guess')),('empty-name',lambda z:z['styles'][0]['records'][0].update(name='')),('truncated-catalog',lambda z:z['styles'].pop()),('truncated-mapping',lambda z:z['styles'][0]['records'].pop())]:
 z=copy.deepcopy(v);fn(z)
 try:validator.validate(z)
 except ValidationError:mutations.append({'name':name,'status':'EXPECTED_REJECT'})
 else:raise AssertionError(name)
ck('public notice exact', (P/'dist/fancy-unicode-license.txt').read_bytes()==(F/'sources/LICENSE.txt').read_bytes())
# Static UI safety allowlist, no telemetry/storage/URL payload channels.
for f in (P/'fancy-src').glob('*.mjs'):
 text=f.read_text()
 for pattern in [r'\bfetch\s*\(',r'XMLHttpRequest',r'sendBeacon',r'localStorage',r'sessionStorage',r'indexedDB',r'clipboard\.read',r'pushState',r'replaceState',r'innerHTML\s*=']:
  ck(f.name+' no '+pattern,not re.search(pattern,text))
result={'status':'PASS','checks':len(checks),'mapping_records':744,'mapped':mapped,'preserved_digits':preserved,'exceptions':exceptions,'schema_negatives':mutations,'all_checks':checks}
(E/'contract-validation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print('FANCY_CONTRACT_PASS',len(checks),'checks',len(mutations),'recursive schema negatives')
