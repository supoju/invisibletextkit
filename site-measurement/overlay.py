"""Apply reviewed measurement hooks only to generated assets, after baseline validation."""
import json
import os


def replace_once(text, old, new, file):
    if text.count(old) != 1:
        raise ValueError(f'MEASUREMENT_ANCHOR_CHANGED {file}: {old}')
    return text.replace(old, new, 1)


def patch(dist, file, module, changes):
    path = dist / file
    text = path.read_text(encoding='utf-8')
    for old, new in changes:
        text = replace_once(text, old, new, file)
    header = f"import {{measurementRun,measurementCopyObserver}} from '{module}';\nconst measureCopy=measurementCopyObserver();\n"
    path.write_text(header + text, encoding='utf-8')


def apply(root, dist):
    settings = json.loads((root / 'site-settings.json').read_text(encoding='utf-8'))
    routes = json.loads((root / 'routes-zalgo.json').read_text(encoding='utf-8'))
    # Workers Builds runs the same command on main as local preview. The
    # native CI build context (or an explicit build flag) marks formal builds.
    native_main = os.environ.get('WORKERS_CI') == '1' and os.environ.get('WORKERS_CI_BRANCH') == 'main'
    production = os.environ.get('NEXT_PUBLIC_BUILD_ENV', 'production' if native_main else 'preview') == 'production'
    paths = [row['path'] for row in routes]
    source = (root / 'site-measurement/browser.mjs').read_text(encoding='utf-8')
    for key, value in [('PRODUCTION', production), ('TAGS', settings['analyticsTags']), ('PATHS', paths)]:
        source = replace_once(source, f'__MEASUREMENT_{key}__', json.dumps(value), 'browser.mjs')
    # Reuse a served asset URL: no route or JavaScript allowlist expansion.
    controller = dist / 'controller.mjs'
    controller.write_text(controller.read_text(encoding='utf-8') + '\n' + source, encoding='utf-8')
    for row in routes:
        path = dist / row['file']
        text = path.read_text(encoding='utf-8')
        tag = '<script type="module" src="/controller.mjs"></script>'
        path.write_text(replace_once(text, '</head>', tag + '</head>', row['file']), encoding='utf-8')

    patch(dist, 'ui.mjs', './controller.mjs', [
        (' function render(s,block){', ' function render(s,block){\n  measureCopy(s.copy_state);'),
        ("  controller.dispatch(event(type,{...patch,user_gesture:gesture,modern_available:typeof navigator.clipboard?.writeText==='function'}));", """  const dispatch=()=>controller.dispatch(event(type,{...patch,user_gesture:gesture,modern_available:typeof navigator.clipboard?.writeText==='function'}));
  if(!gesture||!['generate_copy','quick'].includes(type)){dispatch();return;}
  const revision=controller.getState().generation_revision;
  measurementRun(()=>{
   const result=dispatch();
   if(result.error!==null)return;
   const s=controller.getState();
   if(s.quantity_state==='invalid')return 'invalid_input';
   if(s.generation_revision!==revision||s.copy_lock)return 'ok';
  },{retryable:true});"""),
        (" inspection.addEventListener('input',()=>inspectInput());", """ inspection.addEventListener('input',e=>{
  if(!e.isTrusted||!inspection.value){inspectInput();return;}
  measurementRun(()=>{inspectInput();return inspection.getAttribute('aria-invalid')==='true'?'too_large':'ok';},{next:'adjust'});
 });"""),
    ])
    patch(dist, 'text-ui.mjs', './controller.mjs', [
        ('function render(s){', 'let measuredResult;\nfunction render(s){\n measureCopy(s.copy.status);\n measuredResult=s.message.startsWith(\'invalid.\')?(s.message.includes(\'limit\')?\'too_large\':\'invalid_input\'):s.result?\'ok\':undefined;'),
        ("$('#'+tool+'-form').addEventListener('submit',e=>{e.preventDefault();action(e,'compute');});", """$('#'+tool+'-form').addEventListener('submit',e=>{
 e.preventDefault();
 if(!e.isTrusted){action(e,'compute');return;}
 measurementRun(()=>{measuredResult=undefined;action(e,'compute');return measuredResult;},{retryable:true});
});"""),
    ])
    availability = "s.error?({INPUT_LIMIT:'too_large',DRAFT_LIMIT:'too_large',OUTPUT_LIMIT:'too_large',INVALID_UNICODE:'invalid_input',SEGMENTATION_UNAVAILABLE:'unavailable'})[s.error]||'invalid_input':s.input?'ok':undefined"
    patch(dist, 'fancy/ui.mjs', '/controller.mjs', [
        ('function render(s){', f'let measuredResult;\nfunction render(s){{\n measureCopy(s.copy.status);\n measuredResult={availability};'),
        ('function edit(){if(!session.edit(input.value))render(session.state());}', """function edit(trusted,value=input.value){
 const apply=()=>{if(!session.edit(value))render(session.state());else return measuredResult;};
 if(trusted)measurementRun(apply,{next:'adjust'});else apply();
}"""),
        ("input.addEventListener('compositionend',()=>{composing=false;edit();});", "input.addEventListener('compositionend',e=>{composing=false;edit(e.isTrusted);});"),
        ("if(!e.isComposing&&!composing)edit();", "if(!e.isComposing&&!composing)edit(e.isTrusted);"),
        ("$('#use-example').addEventListener('click',()=>{session.edit('Hello 123');input.focus();});", "$('#use-example').addEventListener('click',e=>{edit(e.isTrusted,'Hello 123');input.focus();});"),
    ])
    patch(dist, 'zalgo/ui.mjs', '/controller.mjs', [
        ('function render(s){', f'let measuredResult;\nfunction render(s){{\n measureCopy(s.copy.status);\n measuredResult={availability};'),
        ('function edit(){blocked=false;if(!session.edit(input.value))render(session.state());}', """function measuredUpdate(e,update){
 if(!e.isTrusted){update();return;}
 measurementRun(()=>{measuredResult=undefined;return update()===false?undefined:measuredResult;},{next:'adjust'});
}
function edit(e){blocked=false;measuredUpdate(e,()=>{const changed=session.edit(input.value);if(!changed)render(session.state());return changed;});}"""),
        ("input.addEventListener('compositionend',()=>{composing=false;edit();});", "input.addEventListener('compositionend',e=>{composing=false;edit(e);});"),
        ("if(!composing&&!e.isComposing)edit();", "if(!composing&&!e.isComposing)edit(e);"),
        ("session.options({intensity:Number(e.target.value)});", "measuredUpdate(e,()=>session.options({intensity:Number(e.target.value)}));"),
        ("box.addEventListener('change',()=>{blocked=false;session.options({directions:[...document.querySelectorAll('[data-direction]:checked')].map(b=>b.dataset.direction)});});", "box.addEventListener('change',e=>{blocked=false;measuredUpdate(e,()=>session.options({directions:[...document.querySelectorAll('[data-direction]:checked')].map(b=>b.dataset.direction)}));});"),
        ("$('#zalgo-shuffle').addEventListener('click',()=>{blocked=false;session.shuffle();});", "$('#zalgo-shuffle').addEventListener('click',e=>{blocked=false;measuredUpdate(e,()=>session.shuffle());});"),
        ("$('#zalgo-reset').addEventListener('click',()=>{blocked=false;session.resetEffects();});", "$('#zalgo-reset').addEventListener('click',e=>{blocked=false;measuredUpdate(e,()=>session.resetEffects());});"),
        ("b.addEventListener('click',()=>{blocked=false;session.options({intensity:Number(b.dataset.level)});});", "b.addEventListener('click',e=>{blocked=false;measuredUpdate(e,()=>session.options({intensity:Number(b.dataset.level)}));});"),
        ("$('#zalgo-example').addEventListener('click',()=>{blocked=false;session.edit('Hello');input.focus();});", "$('#zalgo-example').addEventListener('click',e=>{blocked=false;measuredUpdate(e,()=>session.edit('Hello'));input.focus();});"),
    ])
