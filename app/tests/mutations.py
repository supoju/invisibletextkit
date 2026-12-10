#!/usr/bin/env python3
import pathlib,subprocess,shutil,json,tempfile,os
APP=pathlib.Path(__file__).resolve().parents[1]
mutations=[
 ('core.mjs','custom_not_copied',"if(e.type==='copy'||e.type==='quick'||e.type==='generate_copy'){","if(e.type==='copy'||e.type==='quick'){"),
 ('core.mjs','custom_snapshot_not_synced','s.snapshot=r.snapshot','s.snapshot=s.snapshot'),
 ('core.mjs','custom_untrusted_allowed',"['generate_copy','copy','quick','select','selection_fail'].includes(e.type)&&!e.user_gesture","['copy','quick','select','selection_fail'].includes(e.type)&&!e.user_gesture"),
 ('core.mjs','sample_marker_payload','output:String.fromCodePoint(0x3164).repeat(n)','output:String.fromCodePoint(0x3164).repeat(n)+"○"'),
 ('core.mjs','payload_newline','output:String.fromCodePoint(0x3164).repeat(n)','output:String.fromCodePoint(0x3164).repeat(n)+"\\n"'),
 ('core.mjs','payload_space','output:String.fromCodePoint(0x3164).repeat(n)','output:String.fromCodePoint(0x3164).repeat(n)+" "'),
 ('core.mjs','utf16_as_codepoint','code_point_count:points.length','code_point_count:text.length'),
 ('core.mjs','pending_handler_unlocked',"if(s.copy_lock)return done('locked');","if(false)return done('locked');"),
 ('core.mjs','hang_early_unlock',"s.hang_warning=true;status('tool.state.hang');","s.hang_warning=true;s.copy_lock=false;status('tool.state.hang');"),
 ('core.mjs','legacy_false_success',"const success=modern||e.type==='legacy_true';","const success=modern||e.type==='legacy_true'||e.type==='legacy_false';"),
 ('core.mjs','no_cancel_old_timer',"const invalidate=()=>{cancel('success_timer');","const invalidate=()=>{"),
 ('core.mjs','timer_identity_removed',"if(!timerCurrent(s.success_timer)||s.copy_state!=='success')","if(false)"),
 ('core.mjs','operation_identity_removed','a.operation_id===b.operation_id','true'),
 ('core.mjs','stale_legacy_write',"if(!current(e.identity)||!s.copy_lock||s.copy_state!=='pending')return done('stale_identity');","if(!current(e.identity)||!s.copy_lock||s.copy_state!=='pending'){if(e.type==='modern_reject')effects.push(effect('legacy_write',{identity:e.identity,payload:s.snapshot.output}));return done('stale_identity');}"),
 ('controller.mjs','adapter_truthy_legacy',"ports.legacyWrite(f.payload)===true","!!ports.legacyWrite(f.payload)"),
 ('controller.mjs','adapter_stale_write_guard_removed',"if(!canWrite(f.identity)||state.operation.phase!=='legacy')continue;","if(false)continue;"),
 ('controller.mjs','stale_callback_rerenders',"if(r.error!==null)return r;","if(false)return r;")
]
baseline=subprocess.run(['node','--test',str(APP/'tests/core.test.mjs'),str(APP/'tests/controller.test.mjs'),str(APP/'tests/lifecycle.test.mjs'),str(APP/'tests/v4.test.mjs')],capture_output=True,text=True,timeout=20)
(APP/'evidence/mutation-baseline.log').write_text(baseline.stdout+baseline.stderr)
assert baseline.returncode==0,'Baseline must be GREEN before mutation'
results=[]
for filename,label,old,new in mutations:
 with tempfile.TemporaryDirectory(prefix='.mutation-',dir=APP) as td:
  t=pathlib.Path(td);shutil.copytree(APP/'src',t/'src');shutil.copytree(APP/'tests',t/'tests',ignore=shutil.ignore_patterns('*.py'))
  for test in (t/'tests').glob('*.mjs'):
   text=test.read_text();test.write_text(text.replace('../../contracts/','../../../contracts/'))
  target=t/'src'/filename;text=target.read_text();assert text.count(old)==1,(label,text.count(old));text=text.replace(old,new)
  if label=='operation_identity_removed':
   text=text.replace('i.operation_id===s.copy_operation_id','true').replace('e.identity.operation_id===s.copy_operation_id','true')
  target.write_text(text)
  syntax=subprocess.run(['node','--check',str(target)],capture_output=True,text=True,timeout=10)
  assert syntax.returncode==0,(label,'mutation must be syntactically valid',syntax.stderr)
  r=subprocess.run(['node','--test',str(t/'tests/core.test.mjs'),str(t/'tests/controller.test.mjs'),str(t/'tests/lifecycle.test.mjs'),str(t/'tests/v4.test.mjs')],capture_output=True,text=True,timeout=20)
  (APP/'evidence'/('mutation-'+label+'.log')).write_text(r.stdout+r.stderr)
  results.append({'id':label,'file':filename,'from':old,'to':new,'exit_code':r.returncode,'red':r.returncode!=0})
  print(label,r.returncode,flush=True)
(APP/'evidence/mutations.json').write_text(json.dumps(results,indent=2))
assert all(x['red'] for x in results),'Surviving mutation'
print('ALL_SUT_MUTATIONS_RED',len(results))
