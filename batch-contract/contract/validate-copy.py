"""Small independent contract state model; not the product controller."""
from pathlib import Path
import json,copy,sys
from jsonschema import Draft202012Validator
P=Path(__file__).resolve().parent

def replay(trace):
 s=dict(status='initial',locked=False,modern_calls=0,legacy_calls=0,operation_id=0,alive=True)
 current=False;payload='';phase=None;writes=[];reload=False;snapshot_revision=0
 for row in trace['steps']:
  e=row['event'];t=e['type'];identity=e.get('identity')
  if t=='pageshow_persisted':reload=True
  elif t=='unload':s.update(status='destroyed',locked=False,alive=False);phase=None
  elif not s['alive']:pass
  elif t in ['modern_resolve','modern_reject','modern_throw','legacy_result','legacy_throw','hang','success_timer']:
   if identity!={'operation_id':s['operation_id'],'generation_revision':snapshot_revision,'result_id':'snapshot-'+str(snapshot_revision)}:pass
   elif t=='success_timer':pass # matching timer preserves success; stale cannot touch pending B
   elif not s['locked']:pass
   elif t=='hang':s['status']='hang'
   elif t=='modern_resolve' and phase=='modern':s.update(status='success',locked=False);phase=None
   elif t in ['modern_reject','modern_throw'] and phase=='modern':
    phase='legacy';s['legacy_calls']+=1;writes.append({'kind':'legacy','payload':payload,'identity':identity})
   elif t in ['legacy_result','legacy_throw'] and phase=='legacy':s.update(status='success' if t=='legacy_result' and e.get('value') is True else 'failure',locked=False);phase=None
  elif s['locked']:pass
  elif t=='edit':current=False;s['status']='dirty'
  elif t=='reset':current=False;payload='';s['status']='initial'
  elif t=='clean':payload=e['payload'];current=True;snapshot_revision+=1;s['status']='ready' if payload else 'ready_empty'
  elif t in ['generate_copy','copy']:
   if not e.get('trusted'):pass
   elif t=='copy' and (not current or not payload):pass
   else:
    if t=='generate_copy':payload=e['payload'];current=True;snapshot_revision+=1
    if payload:
     s.update(operation_id=s['operation_id']+1,status='pending',locked=True)
     phase='modern' if e.get('modern',True) else 'legacy'
     s['modern_calls' if phase=='modern' else 'legacy_calls']+=1
     writes.append({'kind':phase,'payload':payload,'operation_id':s['operation_id']})
  elif t=='select' and e.get('trusted') and current and payload:s['status']='selected' if e.get('exact') is True else 'selection_unavailable'
  if s!=row['expected']:raise AssertionError(trace['id']+' '+t+' actual='+json.dumps(s)+' expected='+json.dumps(row['expected']))
 return {'id':trace['id'],'steps':len(trace['steps']),'captured_effects':writes,'reload_required':reload}

def main():
 data=json.loads((P/'copy-journeys.json').read_text());schema=Draft202012Validator(json.loads((P/'schemas/copy-step.schema.json').read_text()));event_schema=Draft202012Validator(json.loads((P/'schemas/copy-event.schema.json').read_text()));results=[]
 for trace in data['traces']+json.loads((P/'copy-identity-probes.json').read_text())['traces']:
  for row in trace['steps']:schema.validate(row['expected']);event_schema.validate(row['event'])
  results.append(replay(trace))
 negatives=[]
 for id,event,key,value in [('COPY-PENDING-LOCK-HANG','hang','locked',False),('COPY-STRICT-LEGACY-NUMBER','legacy_result','status','success'),('COPY-STALE-TIMER-REJECT','success_timer','status','ready'),('COPY-UNTRUSTED-NO-WRITE','generate_copy','modern_calls',1)]:
  trace=copy.deepcopy(next(t for t in data['traces'] if t['id']==id));next(x for x in trace['steps'] if x['event']['type']==event)['expected'][key]=value
  try:replay(trace)
  except AssertionError:negatives.append(id)
  else:raise AssertionError('MUTATION_ACCEPTED '+id)
 report={'status':'PASS_COPY_CONTRACT_MODEL_ONLY','traces':len(results),'steps':sum(r['steps'] for r in results),'negative_trace_mutations':len(negatives),'results':results,'product_controller':'NOT_RUN','browser_os_clipboard':'NOT_RUN'}
 if '--record' in sys.argv:(P/'copy-validation-result.json').write_text(json.dumps(report,ensure_ascii=True,indent=2))
 print(json.dumps({k:v for k,v in report.items() if k!='results'}))
if __name__=='__main__':main()
