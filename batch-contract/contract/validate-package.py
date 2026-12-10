"""Offline closeout checks. Records evidence; never builds/deploys the product."""
from pathlib import Path
import json,subprocess,sys,re,hashlib,datetime,os,sqlite3
P=Path(__file__).resolve().parent
load=lambda n:json.loads((P/n).read_text())
required=['ack.md','competitor-report.md','traffic-evidence.json','prd.md','page-copy.md','route-contract.json','data-contract.json','design-contract.json','qa-plan.md','handoff.md','schemas/input.schema.json','schemas/result.schema.json','schemas/diff.schema.json','schemas/copy-event.schema.json','schemas/copy-step.schema.json','fixtures/core.json','fixtures/cleaner-matrix.json','fixtures/diff.json','copy-journeys.json','copy-identity-probes.json','adapter-runner.mjs','upstream-lock.json']
for n in required:assert (P/n).is_file(),n
logs=[]
commands=[[sys.executable,'validate-contract.py','--record'],[sys.executable,'validate-copy.py','--record'],[sys.executable,'test-mutations.py'],['node','--check','adapter-runner.mjs'],['node','adapter-runner.mjs','--check-fixtures'],[sys.executable,'guard.py','--verify']]
for cmd in commands:
 r=subprocess.run(cmd,cwd=P,env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1'},text=True,capture_output=True,timeout=180)
 logs.append({'command':cmd,'exit_code':r.returncode,'stdout':r.stdout,'stderr':r.stderr})
 assert r.returncode==0,logs[-1]
# Frozen ordered source blocks, not guessed browser-visible word totals.
sections={};current=None
for line in (P/'page-copy.md').read_text().splitlines():
 if line.startswith('## '):
  heading=line[3:];current=heading if heading in ['/text-repeater','/text-cleaner','Shared visible state blocks'] else None
  if current:sections[current]=[]
 elif current and re.match(r'^[A-Za-z][A-Za-z0-9 ._-]*:',line):
  key,value=line.split(':',1);sections[current].append({'label':key,'text':value.strip()})
assert len([r for r in sections['/text-repeater'] if r['label']=='Q'])==3
assert len([r for r in sections['/text-cleaner'] if r['label']=='Q'])==4
for section,blocks in sections.items():
 for block in blocks:
  assert not re.search(r'no guarantees|not guaranteed|use at your own risk|100% safe|unlimited|upgrade|refund|CONTRACT_READY|UNKNOWN',block['text'],re.I),(section,block)
manifest={'version':'batch1-v1','source':'page-copy.md','sha256':hashlib.sha256((P/'page-copy.md').read_bytes()).hexdigest(),'measurement':'Frozen ordered text blocks, not actual rendered page words; metadata and all mutually exclusive states included in block totals','sections':sections,'block_count':sum(map(len,sections.values())),'word_counts':{k:len(re.findall(r"[A-Za-z]+(?:[-’'][A-Za-z]+)*",' '.join(b['text'] for b in v))) for k,v in sections.items()}}
(P/'copy-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
routes=load('route-contract.json');design=load('design-contract.json');traffic=load('traffic-evidence.json');chart=load('browser/tranco-chart-existing.json')
assert len(traffic['primary_samples'])==2
for domain in ['browserling.com','textcleaner.net']:
 row=next(x for x in traffic['records'] if x['id']=='rank-'+domain);data=next(x for x in chart['chart']['datasets'] if x['label']==domain)['data'][0]
 assert row['metrics']['tranco_rank']==data['y'] and row['period']['rank_date']==data['x']
 assert row['metrics']['monthly_visits'] is None and row['scope']['tool_url_traffic'] is None
assert traffic['redirect']['http_final_url']==traffic['redirect']['browser_final_url']=='https://www.ilovenote.net/tool/text-repeater'
assert design['tokens']['paper']=='#f7f6f0' and routes['noindex'] is True
fresh=load('browser/fresh-summary.json');assert len(fresh)==4
assert {(x['tool'],x['viewport'][0]) for x in fresh}=={('cleaner',1365),('cleaner',390),('repeater',1365),('repeater',390)}
for x in fresh:
 assert x['fresh_document'] and x['initial']['input']==x['fixture'] and x['undo']==x['fixture']
 assert x['pointer']['hit']==('clean' if x['tool']=='cleaner' else 'text-repeat-submit')
 if x['tool']=='cleaner':assert x['recovery']['label']=='Copied' and x['recovery']['legacy']==['copy'] and x['recovery']['writes']==[]
 assert (P/f"browser/fresh-{x['tool']}-{x['viewport'][0]}-first.png").exists()
assert load('browser/dom-selection-sentinel-feasibility.json')['rows'] and all(x['exact'] for x in load('browser/dom-selection-sentinel-feasibility.json')['rows'])
cleanup=load('browser/cleanup.json');assert cleanup['known_ids_in_target_list']==[] and cleanup['original_ilovenote_url_present'] is False
# Read only the active board; do not infer from a different default DB.
db=os.environ.get('HERMES_KANBAN_DB');board=[]
if db:
 conn=sqlite3.connect('file:'+db+'?mode=ro',uri=True);conn.row_factory=sqlite3.Row
 board=[dict(r) for r in conn.execute("select id,title,assignee,status from tasks where status in ('running','review','ready')")];conn.close()
 assert all(r['id']=='t_d569cc46' for r in board),'Another writer active; inspect before review'
result={'status':'AUTHOR_CONTRACT_PACKAGE_PASS_ONLY','timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat(),'commands':logs,'core':{k:v for k,v in load('validation-result.json').items() if k!='check_names'},'copy':{k:v for k,v in load('copy-validation-result.json').items() if k!='results'},'mutations':{k:v for k,v in load('mutation-result.json').items() if k not in ['results','restored_green']},'frozen_copy_blocks':manifest['block_count'],'planned_copy_word_counts':manifest['word_counts'],'browser_competitor_fresh_journeys':len(fresh),'same_domain_rank_samples':len(traffic['primary_samples']),'upstream_files_unchanged':len(load('upstream-lock.json')),'active_board_readback':board,'product_sut':'NOT_RUN','product_ui_or_performance':'NOT_RUN','deployed':False,'independent_verdict':'PENDING_DEFAULT_CONTRACT_READY_OR_NEEDS_REPAIR'}
(P/'package-validation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
print(json.dumps({k:v for k,v in result.items() if k not in ['commands','active_board_readback']},ensure_ascii=True))
