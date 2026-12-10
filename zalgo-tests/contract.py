from pathlib import Path
import json,hashlib,copy,re
from jsonschema import Draft202012Validator,ValidationError
P=Path(__file__).resolve().parents[1];D=P/'zalgo-contract';E=P/'evidence/zalgo';E.mkdir(exist_ok=True);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();checks=[]
def ck(n,v):assert v,n;checks.append(n)
marks=json.loads((D/'marks.json').read_text());schema=json.loads((D/'marks.schema.json').read_text());Draft202012Validator.check_schema(schema);validator=Draft202012Validator(schema);validator.validate(marks)
rows={f[0]:f for line in (D/'sources/UnicodeData.txt').read_text().splitlines() if (f:=line.split(';'))}
ledger=json.loads((D/'source-ledger.json').read_text());
for item in ledger:ck('source SHA '+item['file'],sha(D/'sources'/item['file'])==item['sha256'])
ck('fixed version','17.0.0' in (D/'sources/ReadMe.txt').read_text());ck('full license','UNICODE LICENSE V3' in (D/'sources/LICENSE.txt').read_text() and 'Permission is hereby granted' in (D/'sources/LICENSE.txt').read_text());ck('notice public exact',(P/'dist/zalgo-unicode-license.txt').read_bytes()==(D/'sources/LICENSE.txt').read_bytes())
for m in marks:
 row=rows[m['codepoint']]
 for field,value in [('character',chr(int(row[0],16))),('name',row[1]),('generalCategory',row[2]),('canonicalCombiningClass',int(row[3])),('bidiClass',row[4]),('sourceSha256',ledger[0]['sha256'])]:ck(m['codepoint']+' official '+field,m[field]==value)
 ck(m['codepoint']+' direction derived',m['directionAuthority']=='project-design-not-Unicode-property')
 ck(m['codepoint']+' source+notice',m['sourceUrl']==ledger[0]['url'] and (D/m['notice']).exists())
# Independent finite design classification. These are project groups, not Unicode direction properties.
expected_pools={'above':['0300','0301','0302'],'through':['0334','0335','0336'],'below':['0316','0317','0323']}
for group,codes in expected_pools.items():ck('exact derived group '+group,[m['codepoint'] for m in marks if m['direction']==group]==codes)
ck('no duplicate marks',len({m['codepoint'] for m in marks})==9)
engine=(P/'zalgo-src/engine.mjs').read_text()
for m in marks:ck('runtime pool '+m['codepoint'],'\\u'+m['codepoint'].lower() in engine.lower())
neg=[]
for name,edit in [('unknown',lambda x:x[0].update(unknown=True)),('missing',lambda x:x[0].pop('sourceUrl')),('wrong-version',lambda x:x[0].update(sourceVersion='18.0.0')),('fake-official-direction',lambda x:x[0].update(directionAuthority='Unicode')),('bad-group',lambda x:x[0].update(direction='left')),('count',lambda x:x.pop())]:
 v=copy.deepcopy(marks);edit(v)
 try:validator.validate(v)
 except ValidationError:neg.append(name)
 else:raise AssertionError(name)
for src in (P/'zalgo-src').glob('*.mjs'):
 for pattern in [r'\bfetch\s*\(',r'XMLHttpRequest',r'sendBeacon',r'localStorage',r'sessionStorage',r'indexedDB',r'clipboard\.read',r'pushState',r'replaceState',r'innerHTML\s*=',r'\.normalize\(',r'\.trim\(']:ck(src.name+' no '+pattern,not re.search(pattern,src.read_text()))
for name in ['copy-controller.mjs','range.mjs']:ck('accepted primitive '+name,(P/'zalgo-src'/name).read_bytes()==(P/'fancy-src'/name).read_bytes())
limits=json.loads((D/'data-contract.json').read_text())['limits'];ck('render separately bounded',limits['outputUnits']+sum(len(v) for k,v in json.loads((D/'fixtures.json').read_text())['examples'].items() if k!='input')<=limits['totalRenderUnits'])
(E/'contract-validation.json').write_text(json.dumps({'status':'PASS','count':len(checks),'checks':checks,'schema_negatives':neg},indent=2));print('ZALGO_CONTRACT_PASS',len(checks),'checks',len(neg),'schema negatives')
