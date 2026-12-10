"""Author literal copy lifecycle traces. Not browser/product observations."""
from pathlib import Path
import json
P=Path(__file__).resolve().parent
# Expected tuple: status, locked, modern calls, legacy calls, operation id, alive.
def step(event,status,lock,m,l,op=0,alive=True,**data):
 if isinstance(data.get('identity'),int):data['identity']={'operation_id':data['identity'],'generation_revision':1,'result_id':'snapshot-1'}
 return {'event':{'type':event,**data},'expected':{'status':status,'locked':lock,'modern_calls':m,'legacy_calls':l,'operation_id':op,'alive':alive}}
traces=[
 {'id':'COPY-REPEAT-ONE-ACTION','steps':[
 step('edit','dirty',False,0,0),step('generate_copy','pending',True,1,0,1,payload='Hi Hi Hi',trusted=True),step('modern_resolve','success',False,1,0,1,identity=1),step('success_timer','success',False,1,0,1,identity=1),step('edit','dirty',False,1,0,1),step('copy','dirty',False,1,0,1,trusted=True)]},
 {'id':'COPY-CLEAN-REVIEW-FAIL-SELECT','steps':[
 step('clean','ready',False,0,0,payload='A B\nC D\n'),step('copy','pending',True,1,0,1,trusted=True),step('modern_reject','pending',True,1,1,1,identity=1),step('legacy_result','failure',False,1,1,1,identity=1,value=False),step('select','selected',False,1,1,1,trusted=True,exact=True)]},
 {'id':'COPY-PENDING-LOCK-HANG','steps':[
 step('generate_copy','pending',True,1,0,1,payload='new',trusted=True),step('edit','pending',True,1,0,1),step('reset','pending',True,1,0,1),step('undo','pending',True,1,0,1),step('generate_copy','pending',True,1,0,1,payload='wrong',trusted=True),step('select','pending',True,1,0,1,trusted=True,exact=True),step('hang','hang',True,1,0,1,identity=1),step('copy','hang',True,1,0,1,trusted=True),step('modern_resolve','success',False,1,0,1,identity=1)]},
 {'id':'COPY-STRICT-LEGACY-NUMBER','steps':[
 step('generate_copy','pending',True,0,1,1,payload='A\r\n',trusted=True,modern=False),step('legacy_result','failure',False,0,1,1,identity=1,value=1)]},
 {'id':'COPY-STRICT-LEGACY-STRING','steps':[
 step('generate_copy','pending',True,0,1,1,payload='A\n',trusted=True,modern=False),step('legacy_result','failure',False,0,1,1,identity=1,value='true')]},
 {'id':'COPY-LEGACY-TRUE','steps':[
 step('generate_copy','pending',True,0,1,1,payload='A\r\n',trusted=True,modern=False),step('legacy_result','success',False,0,1,1,identity=1,value=True)]},
 {'id':'COPY-THROW-FALLBACK','steps':[
 step('generate_copy','pending',True,1,0,1,payload='new',trusted=True),step('modern_throw','pending',True,1,1,1,identity=1),step('legacy_throw','failure',False,1,1,1,identity=1),step('select','selection_unavailable',False,1,1,1,trusted=True,exact=False)]},
 {'id':'COPY-STALE-TIMER-REJECT','steps':[
 step('generate_copy','pending',True,1,0,1,payload='A',trusted=True),step('modern_resolve','success',False,1,0,1,identity=1),step('copy','pending',True,2,0,2,trusted=True),step('success_timer','pending',True,2,0,2,identity=1),step('modern_reject','pending',True,2,0,2,identity=1),step('modern_resolve','success',False,2,0,2,identity=2)]},
 {'id':'COPY-UNLOAD-STALE','steps':[
 step('generate_copy','pending',True,1,0,1,payload='A',trusted=True),step('unload','destroyed',False,1,0,1,False),step('modern_reject','destroyed',False,1,0,1,False,identity=1),step('modern_resolve','destroyed',False,1,0,1,False,identity=1),step('pageshow_persisted','destroyed',False,1,0,1,False)]},
 {'id':'COPY-UNTRUSTED-NO-WRITE','steps':[
 step('generate_copy','initial',False,0,0,payload='wrong',trusted=False),step('clean','ready',False,0,0,payload='A'),step('copy','ready',False,0,0,trusted=False)]},
 {'id':'COPY-EMPTY-RESULT','steps':[step('clean','ready_empty',False,0,0,payload=''),step('copy','ready_empty',False,0,0,trusted=True),step('select','ready_empty',False,0,0,trusted=True,exact=True)]},
 {'id':'COPY-DIRTY-RESET','steps':[step('clean','ready',False,0,0,payload='A'),step('edit','dirty',False,0,0),step('select','dirty',False,0,0,trusted=True,exact=True),step('reset','initial',False,0,0)]}
]
for name,data in [('copy-journeys.json',{'version':'batch1-v1','scope':'LITERAL_NORMATIVE_TRACES_NOT_PRODUCT_QA','traces':traces}),('schemas/copy-step.schema.json',{'$schema':'https://json-schema.org/draft/2020-12/schema','type':'object','additionalProperties':False,'required':['status','locked','modern_calls','legacy_calls','operation_id','alive'],'properties':{'status':{'enum':['initial','dirty','ready','ready_empty','pending','hang','success','failure','selected','selection_unavailable','destroyed']},'locked':{'type':'boolean'},'modern_calls':{'type':'integer','minimum':0},'legacy_calls':{'type':'integer','minimum':0},'operation_id':{'type':'integer','minimum':0},'alive':{'type':'boolean'}}})]:
 f=P/name
 if f.exists():raise SystemExit('REFUSE_OVERWRITE')
 f.write_text(json.dumps(data,ensure_ascii=True,indent=2))
print('AUTHORED_COPY_TRACES',len(traces),sum(len(t['steps']) for t in traces))
