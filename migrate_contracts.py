"""Explicit V3->V4 fixture/schema migration, no SUT-derived expected values."""
from pathlib import Path
import json,copy
P=Path(__file__).resolve().parent

def write(name,v):(P/name).write_text(json.dumps(v,ensure_ascii=True,indent=2)+'\n')
def main():
    fixture=json.loads((P/'reference/v3-qa-fixtures.json').read_text())
    log=[]
    for scenario in fixture['copy_scenarios']:
        for step in scenario['steps']:
            e=step['event'];x=step['expected']
            if e['type']=='generate':
                e['type']='generate_copy';log.append(scenario['id'])
                if x['quantity_state']=='valid' and not x['copy_lock']:
                    x.update(operation_id=x['operation_id']+1,copy_lock=True,copy_state='pending',phase='modern',hang_timer=f"hang:{x['operation_id']+1}:{x['revision']}",ui_block_id='tool.state.pending')
                    x['writes'].append(f"modern:{x['operation_id']}:{x['snapshot_quantity']}")
            if e['type']=='success_timer' and x['ui_block_id']=='tool.state.generated':x.update(copy_state='success',ui_block_id='tool.state.success')
        if scenario['id']=='C-generate-never-copies':scenario['id']='C-generate-and-copies-same-event'
    # Also migrate QA cross-references so they point at the actual V4 scenario.
    def rename(v):
        if isinstance(v,dict):return {k:rename(x) for k,x in v.items()}
        if isinstance(v,list):return [rename(x) for x in v]
        return 'C-generate-and-copies-same-event' if v=='C-generate-never-copies' else v
    fixture=rename(fixture)
    for obligation in fixture['obligations']:
        if obligation['id']=='Q02':
            obligation['pass_condition']='Invalid input is rejected without clamping; dirty/invalid disables old Copy until corrected. Input edits never write. Trusted Generate and copy creates the fresh snapshot and writes exactly once in the same gesture.'
        obligation['contract_scope']='V4 executable candidate fixtures plus product tests; see report/evidence for author results. Final independent release decision is not asserted by this fixture.'
    write('contracts/qa-fixtures.json',fixture)
    schema=json.loads((P/'reference/v3-schemas.json').read_text());defs=schema['$defs']
    # Only reusable executable types; old literal policy/evidence definitions are historical.
    roots=['GenerateRequest','GenerateResult','InspectRequest','InspectResult','CopyState','CopyEvent','CopyReduction','CopySummary','CopyScenario']
    selected={}
    def refs(v):
        if isinstance(v,dict):
            if '$ref' in v:yield v['$ref'].split('/')[-1]
            for x in v.values():yield from refs(x)
        if isinstance(v,list):
            for x in v:yield from refs(x)
    def add(k):
        if k in selected:return
        selected[k]=copy.deepcopy(defs[k])
        for r in refs(selected[k]):add(r)
    for k in roots:add(k)
    enum=selected['CopyEvent']['properties']['type']['enum'];enum[enum.index('generate')]='generate_copy'
    bounded={'type':'integer','minimum':0,'maximum':10000}
    summary={'type':'object','properties':{'kind':{'enum':['empty','known','mixed','other','too_long']},'known_count':{'anyOf':[bounded,{'type':'null'}]},'other_count':{'anyOf':[bounded,{'type':'null'}]},'sample':{'type':'array','items':{'enum':['known','other']},'maxItems':24},'truncated':{'type':'boolean'},'error':{'enum':[None,'input_too_long']}},'required':['kind','known_count','other_count','sample','truncated','error'],'additionalProperties':False,'allOf':[]}
    def condition(kind,properties):summary['allOf'].append({'if':{'properties':{'kind':{'const':kind}}},'then':{'properties':properties}})
    condition('too_long',{'known_count':{'type':'null'},'other_count':{'type':'null'},'sample':{'maxItems':0},'truncated':{'const':False},'error':{'const':'input_too_long'}})
    summary['allOf'].append({'if':{'properties':{'kind':{'not':{'const':'too_long'}}}},'then':{'properties':{'known_count':bounded,'other_count':bounded,'error':{'type':'null'}}}})
    condition('empty',{'known_count':{'const':0},'other_count':{'const':0},'sample':{'maxItems':0},'truncated':{'const':False}})
    condition('known',{'known_count':{**bounded,'minimum':1},'other_count':{'const':0},'sample':{'minItems':1,'items':{'const':'known'}}})
    condition('other',{'known_count':{'const':0},'other_count':{**bounded,'minimum':1},'sample':{'minItems':1,'items':{'const':'other'}}})
    condition('mixed',{'known_count':{**bounded,'minimum':1},'other_count':{**bounded,'minimum':1},'sample':{'minItems':1}})
    selected['PasteSummary']=summary
    write('contracts/schemas.json',{'$schema':'https://json-schema.org/draft/2020-12/schema','$id':'urn:invisible-character:v4:4.0.0','title':'V4 executable contracts, closed shapes; cross-field semantics in SUT tests','$defs':selected})
    write('contracts/migration.json',{'version':4,'expected_values_source':'Explicit owner-approved contract; no SUT evaluation','generate_scenarios_changed':log,'success_timer_preserves_success':True,'historical_literal_policy':'reference/v3-schemas.json and reference/v3-qa-fixtures.json only','new_journey_tests':'app/tests/v4.test.mjs'})
    print('V4_CONTRACTS',len(selected),'types;',len(log),'explicit generate scenario changes')
if __name__=='__main__':main()
