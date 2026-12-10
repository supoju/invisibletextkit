from pathlib import Path
import json,hashlib,subprocess,copy
import jsonschema
P=Path(__file__).resolve().parents[1];E=P/'evidence/power';E.mkdir(exist_ok=True,parents=True);D=P/'power-contract';checks=[]
def ck(n,v):checks.append({'name':n,'pass':bool(v)});assert v,n
rows=json.loads((D/'marks.json').read_text());schema=json.loads((D/'marks.schema.json').read_text());jsonschema.validate(rows,schema);ck('schema92',len(rows)==92 and len({x['codepoint'] for x in rows})==92)
ucd=P/'zalgo-contract/sources/UnicodeData.txt';ck('officialhash',hashlib.sha256(ucd.read_bytes()).hexdigest()=='2e1efc1dcb59c575eedf5ccae60f95229f706ee6d031835247d843c11d96470c');official={r[0]:r for r in [l.split(';') for l in ucd.read_text().splitlines()]}
for row in rows:
 r=official[row['codepoint']];ck('official-'+r[0],row['name']==r[1] and row['generalCategory']==r[2] and row['canonicalCombiningClass']==int(r[3]) and row['bidiClass']==r[4] and row['character']==chr(int(r[0],16)))
 ck('provenance-'+r[0],(D/row['sourceFile']).resolve()==ucd.resolve() and (D/row['notice']).is_file() and row['sourceVersion']=='17.0.0' and row['directionAuthority']=='project-design-not-Unicode-property')
for mutation in [lambda d:d[0].update(unknown=True),lambda d:d[0].update(sourceVersion='latest'),lambda d:d[0].update(directionAuthority='Unicode'),lambda d:d.pop()]:
 bad=copy.deepcopy(rows);mutation(bad)
 try:jsonschema.validate(bad,schema);rejected=False
 except jsonschema.ValidationError:rejected=True
 ck('schema-negative',rejected)
js="import {pools,stackingPools,levels} from './power-src/marks.mjs';import {limits} from './power-src/engine.mjs'; console.log(JSON.stringify({pools,stackingPools,levels,limits}));"
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=P,text=True));contract=json.loads((D/'data-contract.json').read_text());ck('limits-exact',data['limits']==contract['limits']);ck('levels-exact',data['levels']==contract['levels'])
for d in ['above','through','below']:
 ck('pools-'+d,data['pools'][d]==''.join(x['character'] for x in rows if x['direction']==d));ck('stack-subset-'+d,set(data['stackingPools'][d])<=set(data['pools'][d]))
assets=json.loads((P/'build-manifest-zalgo.json').read_text())['files'];ck('28routes',len(json.loads((P/'routes-zalgo.json').read_text()))==28);ck('66assets',len(assets)==66)
h=(P/'dist/zalgo-text-generator/index.html').read_text();ck('render-budget512',sum(len(x) for x in json.loads((D/'literals.json').read_text())['examples'].values())<=512);ck('previewframe',h.count('class="zalgo-preview-frame"')==1);ck('presets4',h.count('data-level=')==4);ck('oneh1',h.count('<h1 ')==1);ck('noindex', 'noindex, nofollow' in h);ck('metaschema','WebApplication' in h and 'FAQPage' in h and h.count('itemtype="https://schema.org/Question"')==6);ck('same-font',(P/'power-src/style.css').read_text().startswith((P/'zalgo-src/style.css').read_text()) and 'font-family:' not in (P/'power-src/style.css').read_text()[len((P/'zalgo-src/style.css').read_text()):])
# Entire accepted inherited source set, not just the protected few files.
for name in ['zalgo-inherited-lock.json','zalgo-lock.json']:
 lock=json.loads((P/name).read_text());ck('unchanged-'+name,all(hashlib.sha256((P/n).read_bytes()).hexdigest()==v for n,v in lock.items()))
(E/'contract.json').write_text(json.dumps({'status':'PASS','count':len(checks),'checks':checks},indent=2));print('POWER_CONTRACT_PASS',len(checks))
