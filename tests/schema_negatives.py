"""Closed V4 schema positive and negative validation, no remote references."""
from pathlib import Path
import json,copy
from jsonschema import Draft202012Validator
P=Path(__file__).resolve().parents[1]
def main():
    schema=json.loads((P/'contracts/schemas.json').read_text());Draft202012Validator.check_schema(schema)
    def validator(k):return Draft202012Validator({'$ref':'#/$defs/'+k,'$defs':schema['$defs']})
    outputs=json.loads((P/'app/evidence/runtime-outputs.json').read_text())+json.loads((P/'app/evidence/v4-outputs.json').read_text())+json.loads((P/'app/evidence/v4-reductions.json').read_text())
    negatives=[]
    for kind in ['GenerateResult','InspectResult','CopyReduction','PasteSummary']:
        value=next(v for k,v in outputs if k==kind);validator(kind).validate(value)
        for field in value:
            bad=copy.deepcopy(value);del bad[field];assert not validator(kind).is_valid(bad),(kind,field);negatives.append(kind+':missing:'+field)
        bad={**value,'unexpected':1};assert not validator(kind).is_valid(bad);negatives.append(kind+':extra')
    event={'type':'generate_copy','quantity_raw':None,'quick_quantity':None,'identity':None,'timer_id':None,'user_gesture':True,'modern_available':True};validator('CopyEvent').validate(event)
    for bad in [{**event,'type':'generate'},{**event,'user_gesture':'true'},{**event,'type':'paste'}]:assert not validator('CopyEvent').is_valid(bad);negatives.append('CopyEvent:'+str(bad))
    known={'kind':'known','known_count':77,'other_count':0,'sample':['known']*24,'truncated':True,'error':None}
    validator('PasteSummary').validate(known)
    for patch in [{'kind':'safe'},{'known_count':10001},{'known_count':None},{'other_count':1},{'sample':['known']*25},{'sample':['other']},{'error':'input_too_long'},{'sample':['U+3164']}]:
        assert not validator('PasteSummary').is_valid({**known,**patch}),patch;negatives.append('PasteSummary:'+str(patch))
    for kind,patch in [('empty',{'known_count':1}),('other',{'other_count':0}),('mixed',{'known_count':0}),('too_long',{'known_count':0})]:
        base=next(v for k,v in outputs if k=='PasteSummary' and v['kind']==kind);assert not validator('PasteSummary').is_valid({**base,**patch});negatives.append(kind+':correlation')
    path=P/'evidence/schema-negatives.json'
    if path.parent.exists():path.write_text(json.dumps({'status':'PASS','positive_outputs':len(outputs),'negative_count':len(negatives),'negative_checks':negatives},indent=2))
    print('V4_SCHEMA_PASS',len(outputs),'positive',len(negatives),'negative')
if __name__=='__main__':main()
