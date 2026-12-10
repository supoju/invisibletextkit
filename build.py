"""Versioned 24+2 local derivative. Old V4 locks/build remain unchanged."""
from pathlib import Path
import runpy,json,html,hashlib,shutil,re,sys
P=Path(__file__).resolve().parent
ORIGIN='https://invisible-character-dev-preview.syaoyong.workers.dev'
NEW=['text-engine.mjs','text-controller.mjs','text-session.mjs','text-ui.mjs','text-range.mjs','text-budget.mjs','text-input-guard.mjs']
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def build(mode='preview'):
 if mode!='preview':raise ValueError('REJECT_MODE')
 # Explicit new immutable implementation closure, separate from V4 provenance locks.
 lock=json.loads((P/'repair-round1-lock.json').read_text())
 for name,digest in lock.items():
  if sha(P/name)!=digest:raise ValueError('BATCH1_SOURCE_CHANGED '+name)
 runpy.run_path(str(P/'build-v4.py'))['build']('preview')
 D=P/'dist';v4=json.loads((P/'routes.json').read_text());routes=v4+[{'path':'/text-'+n,'file':'text-'+n+'.html','locale':'en','page':'text-'+n} for n in ['repeater','cleaner']]
 (P/'routes-batch1.json').write_text(json.dumps(routes,indent=2))
 original=json.loads((P/'batch-contract/contract/route-contract.json').read_text())
 assert v4==original['original_routes'] and len(routes)==26
 vocab=json.loads((P/'practical-contract/copy-manifest.json').read_text())['sections']
 esc=lambda x:html.escape(x,quote=True)
 def links(locale='en'):
  suffix='' if locale=='en' else ' (English)'
  return ''.join('<a href="/text-'+n+'">Text '+n.title()+suffix+'</a>' for n in ['repeater','cleaner'])
 for r in v4:
  f=D/r['file'];h=f.read_text();h=h.replace('<nav class="footer-nav">','<nav class="footer-nav">'+links(r['locale']))
  # Small desktop links; mobile disclosure avoids pushing V4 primary action down.
  other=esc(json.loads((P/'content'/ (r['locale']+'.json')).read_text())['blocks']['nav.other'])
  h=h.replace('<a href="'+next(x['path'] for x in v4 if x['locale']==r['locale'] and x['page']=='home')+'#other-tools">'+other+'</a>', '<details class="tool-menu"><summary>'+other+'</summary><div>'+links(r['locale'])+'</div></details>')
  h=h.replace('<link rel="stylesheet" href="/style.css">','<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/text-style.css">')
  if r['page']=='home':h=h.replace('<ul class="coming">','<div class="tool-links">'+links(r['locale'])+'</div><ul class="coming">')
  f.write_text(h)
 en=(D/'index.html').read_text();footer=en[en.index('<footer'):en.index('</footer>')+9]
 states={x['label']:x['text'] for x in vocab['Shared visible state blocks']}
 (D/'text-copy.mjs').write_text('export const messages='+json.dumps(states,ensure_ascii=False)+';\n')
 for name in ['repeater','cleaner']:
  route='/text-'+name;blocks=vocab[route];b={x['label']:x['text'] for x in blocks if x['label'] not in ['H2','Q','A']}
  def text(k):return esc(b[k])
  def label(k,target):return '<label for="'+target+'">'+text(k)+'</label>'
  def btn(k,id,kind='button'):return '<button disabled type="'+kind+'" id="'+id+'"'+(' class="primary"' if kind=='submit' else '')+'>'+text(k)+'</button>'
  def para(k,cls=''):return '<p'+(' class="'+cls+'"' if cls else '')+'>'+text(k)+'</p>'
  head='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>'+text('Title')+'</title><meta name="description" content="'+text('Meta')+'"><link rel="canonical" href="'+ORIGIN+route+'"><meta property="og:url" content="'+ORIGIN+route+'"><meta property="og:title" content="'+text('Title')+'"><meta property="og:description" content="'+text('Meta')+'"><link rel="icon" href="data:,"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/text-style.css"><script type="module" src="/text-ui.mjs"></script></head><body data-tool="'+name+'">'
  nav='<header class="wrap"><nav class="nav"><a href="/">Invisible Character</a>'+links()+'<a href="#how-it-works">How to use</a></nav></header>'
  main='<main class="wrap"><h1>'+text('H1')+'</h1>'+para('Intro','intro')+'<div class="text-workbench"><section class="text-input"><form id="'+name+'-form" novalidate>'
  iid='repeat-input' if name=='repeater' else 'clean-input'
  main+=label('Input label',iid)+'<p class="help" id="capacity-help">Use up to 100 lines and 5,000 characters per batch.</p><textarea disabled id="'+iid+'" rows="3" placeholder="'+text('Input placeholder')+'" aria-describedby="capacity-help text-status"></textarea>'
  if name=='repeater':
   main+='<div class="repeat-settings"><div>'+label('Count label','repeat-count')+'<input disabled id="repeat-count" type="text" inputmode="numeric" value="3" aria-describedby="count-help"></div><div>'+label('Separator label','repeat-separator')+'<select disabled id="repeat-separator">'+''.join('<option value="'+v+'">'+t+'</option>' for v,t in [('none','None'),('space','Space'),('newline','New line'),('custom','Custom')])+'</select></div></div><p class="help" id="count-help">'+text('Count help')+'</p><div id="custom-field" hidden>'+label('Custom label','repeat-custom')+'<input disabled id="repeat-custom" type="text" placeholder="'+text('Custom placeholder')+'"></div>'
  else:
   main+='<fieldset><legend>'+text('Options heading')+'</legend>'
   for key,short in [('ascii_line_edge_trim','trim'),('collapse_ascii_space','collapse'),('remove_blank_lines','remove'),('normalize_line_breaks','normalize')]:
    main+='<label class="option" for="'+key+'"><input disabled type="checkbox" id="'+key+'" data-option="'+key+'" aria-describedby="'+key+'-help"><span>'+text('Option '+short+' label')+'</span></label>'
   main+='</fieldset>'
  main+='<div class="text-actions">'+btn('Primary CTA','text-primary','submit')+'</div><p id="text-status" role="status" aria-live="polite" aria-atomic="true">'+esc(states['initial.'+name])+'</p><noscript>'+esc(states['nojs'])+'</noscript></form></section><section class="text-output" aria-label="'+text('Result label')+'">'
  if name=='cleaner':main+='<h2>'+text('Compare heading')+'</h2>'
  main+=label('Result label','text-result')+'<textarea disabled readonly id="text-result" rows="5"></textarea><p id="partial-hint" class="help" hidden>'+esc(states['preview.partial'])+'</p><div class="text-actions">'+btn('Secondary CTA' if name=='repeater' else 'Copy CTA','text-copy')+btn('Manual CTA','text-select')
  if name=='cleaner':main+=btn('Undo CTA','text-undo')
  main+=btn('Reset CTA','text-reset')+'</div><div id="manual-payload" hidden><pre id="raw-result" tabindex="-1"></pre></div>'
  if name=='cleaner':main+='<div id="changes" hidden><h3>'+text('Diff heading')+'</h3><p id="diff-summary" hidden>'+text('Diff summary')+'</p><pre id="diff-segments"></pre></div>'
  main+='</section></div><details id="text-details"><summary>'+text('Technical summary')+'</summary><p>Per input and result: up to 5,000 UTF-16 units, 10,000 UTF-8 bytes and 100 logical lines, including a final empty line. Emoji may use more than one unit. Pasted line endings follow the browser input field.</p><p id="text-measures"></p>'
  if name=='cleaner':
   for key,short in [('ascii_line_edge_trim','trim'),('collapse_ascii_space','collapse'),('remove_blank_lines','remove'),('normalize_line_breaks','normalize')]:main+='<p id="'+key+'-help">'+text('Option '+short+' help')+'</p>'
  main+='</details><p class="help privacy-short">'+esc(states['privacy.short']).replace('Privacy page','<a href="/privacy">Privacy page</a>')+'</p><article id="tool-article">'
  # Preserve every ordered frozen help/example/FAQ item, not just deduped dict keys.
  active=False;first=True
  for block in blocks:
   k,v=block['label'],block['text']
   if k=='H2':
    active=True
    if v=='Related tools':main+='<h2>'+esc(v)+'</h2><p><a href="/text-'+('cleaner' if name=='repeater' else 'repeater')+'">'+esc(b['Links'].split(' / ')[0])+'</a><a href="/">'+esc(b['Links'].split(' / ')[1])+'</a></p>';active=False;continue
    main+='<h2'+(' id="how-it-works"' if first else '')+'>'+esc(v)+'</h2>';first=False
   elif active:
    tag='h3' if k=='Q' else 'pre' if k.startswith('Example') else 'p'
    main+='<'+tag+'>'+esc(v)+'</'+tag+'>'
  main+='</article></main>'
  (D/(route[1:]+'.html')).write_text(head+nav+main+footer+'</body></html>')
 for name in NEW:shutil.copyfile(P/'app/src'/name,D/name)
 shutil.copyfile(P/'app/text-style.css',D/'text-style.css')
 old=(P/'route-data.mjs').read_text();old=re.sub(r'export const routes = .*?;\n','export const routes = '+json.dumps(routes)+';\n',old,count=1);(P/'route-data.mjs').write_text(old)
 assets={str(f.relative_to(D)):sha(f) for f in D.rglob('*') if f.is_file()}
 (P/'build-manifest.json').write_text(json.dumps({'status':'CANDIDATE_FOR_QA','deployed':False,'origin':ORIGIN,'noindex':True,'files':assets},indent=2));print('BATCH1_BUILD_OK',len(routes),'routes',len(assets),'assets; NOT_DEPLOYED')
if __name__=='__main__':
 if len(sys.argv)>2:raise SystemExit('REJECT_ARGS')
 build(sys.argv[1] if len(sys.argv)>1 else 'preview')
