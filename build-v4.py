"""Self-contained V3 static preview builder. No network, login or deploy."""
from pathlib import Path
import argparse,json,hashlib,html,shutil,re
P=Path(__file__).resolve().parent
LOCALES=['en','pt-BR','id','es','hi','ja']
ORIGIN='https://invisible-character-dev-preview.syaoyong.workers.dev'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def load_content():
    lock=json.loads((P/'content/freeze-lock.json').read_text())
    expected={f'content/{l}.json' for l in LOCALES}|{'routes.json','spec.md'}
    if set(lock)!=expected:raise ValueError('REJECT_FREEZE_KEYS')
    for name,digest in lock.items():
        if sha(P/name)!=digest:raise ValueError('REJECT_FREEZE_CHANGED: '+name)
    data={l:json.loads((P/'content'/f'{l}.json').read_text()) for l in LOCALES}
    base=data['en']['blocks']
    for l,c in data.items():
        if c['locale']!=l or set(c['blocks'])!=set(base):raise ValueError('REJECT_LOCALE_KEYS: '+l)
        for k,v in c['blocks'].items():
            if not isinstance(v,str) or not v.strip() or sorted(re.findall(r'\{[a-z0-9_]+\}',v))!=sorted(re.findall(r'\{[a-z0-9_]+\}',base[k])):raise ValueError('REJECT_COPY: '+l+'/'+k)
    return data

def build(mode='preview',origin=ORIGIN):
    if mode!='preview':raise ValueError('REJECT_MODE')
    if origin!=ORIGIN:raise ValueError('REJECT_ORIGIN')
    config=json.loads((P/'wrangler.jsonc').read_text())
    expected={'name':'invisible-character-dev-preview','main':'worker.mjs','compatibility_date':'2026-12-04','workers_dev':True,'preview_urls':False,'routes':[],'assets':{'directory':'./dist','binding':'ASSETS','run_worker_first':True,'html_handling':'none','not_found_handling':'none'},'observability':{'enabled':False,'logs':{'enabled':False,'invocation_logs':False}},'logpush':False,'build':{'command':'PYTHONDONTWRITEBYTECODE=1 python3 build.py preview'}}
    # The preview release command fills database_id before building. Keep the
    # historical settings check and admit only the repository's preview binding.
    databases=config.pop('d1_databases',[])
    if len(databases)!=1 or not isinstance(databases[0],dict):raise ValueError('REJECT_CONFIG')
    database=databases[0]
    database_id=database.pop('database_id',None)
    if database_id is not None and (not isinstance(database_id,str) or not re.fullmatch(r'[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}',database_id,re.I)):raise ValueError('REJECT_CONFIG')
    if database!={'binding':'DB','database_name':'invisibletextkit-events-preview','migrations_dir':'migrations'} or config!=expected:raise ValueError('REJECT_CONFIG')
    data=load_content();routes=json.loads((P/'routes.json').read_text())
    implementation=json.loads((P/'content/implementation-lock.json').read_text())
    expected_sources={'app/src/core.mjs','app/src/controller.mjs','app/src/ui.mjs','app/style.css','contracts/schemas.json','contracts/qa-fixtures.json','contracts/v4-contract.json','contracts/v4-journeys.json'}
    if set(implementation)!=expected_sources:raise ValueError('REJECT_IMPLEMENTATION_KEYS')
    for name,digest in implementation.items():
        if sha(P/name)!=digest:raise ValueError('REJECT_IMPLEMENTATION_CHANGED: '+name)
    if len(routes)!=24 or len({r['path'] for r in routes})!=24:raise ValueError('REJECT_ROUTES')
    snapshots=json.loads((P/'evidence/input-snapshot.json').read_text())
    for record in snapshots:
        if record['path'] in ['notices/license.raw'] and sha(P/record['path'])!=record['sha256']:raise ValueError('REJECT_INHERITED_SOURCE')
    dist=P/'dist'
    if dist.exists():shutil.rmtree(dist)
    dist.mkdir()
    escape=lambda v:html.escape(v,quote=True)
    def path(l,page):return next(r['path'] for r in routes if r['locale']==l and r['page']==page)
    def page(l,page):
        b=data[l]['blocks'];home=path(l,'home');is404=page=='404';role='home' if is404 else page
        def text(k):return escape(b[k])
        def tag(k,t='p',attrs=''):
            v=text(k)
            if t=='p' and '\n\n' in v:return '<div data-copy="'+k+'" '+attrs+'>'+'\n\n'.join('<p>'+part+'</p>' for part in v.split('\n\n'))+'</div>'
            return '<'+t+' data-copy="'+k+'" '+attrs+'>'+v+'</'+t+'>'
        def button(k,cls='',kind='button'):return tag(k,'button','type="'+kind+'" disabled class="'+cls+'"')
        def section(heading,body,anchor):return '<section id="'+anchor+'">'+tag(heading,'h2')+tag(body)+'</section>'
        title='error.title' if is404 else page+'.title';desc='error.text' if is404 else page+'.description';h1='error.h1' if is404 else page+'.h1'
        canonical='' if is404 else '<link rel="canonical" href="'+origin+path(l,page)+'"><meta property="og:url" content="'+origin+path(l,page)+'">'
        alternatives='' if is404 else ''.join('<link rel="alternate" hreflang="'+alt+'" href="'+origin+path('en' if alt=='x-default' else alt,page)+'">' for alt in LOCALES+['x-default'])
        head='<!doctype html><html lang="'+l+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>'+text(title)+'</title><meta name="description" content="'+text(desc)+'"><meta property="og:title" content="'+text(title)+'"><meta property="og:description" content="'+text(desc)+'">'+canonical+alternatives+'<link rel="icon" href="data:,"><link rel="stylesheet" href="/style.css"><script type="module" src="/ui.mjs"></script></head><body>'
        nav='<header class="wrap"><nav class="nav"><a href="'+home+'">'+text('nav.home')+'</a><a href="'+home+'#how-it-works">'+text('nav.how')+'</a><a href="'+home+'#other-tools">'+text('nav.other')+'</a><details class="languages"><summary>'+text('nav.language')+'</summary><div>'+''.join('<a lang="'+alt+'" hreflang="'+alt+'" href="'+path(alt,role)+'"'+(' aria-current="page"' if alt==l else '')+'>'+escape(data[alt]['name'])+'</a>' for alt in LOCALES)+'</div></details></nav></header>'
        main='<main class="wrap">'+tag(h1,'h1')
        if is404:main+=tag('error.text')
        elif page=='home':
            main+=tag('home.intro','p','class="intro" id="first-paragraph"')+'<div class="workbench"><section id="copy" class="generator" aria-label="'+text('tool.quick.label')+'">'
            main+=tag('tool.quick.label','p','class="eyebrow"')+'<div class="quick">'+''.join(button(k,'primary' if k.endswith('.one') else '') for k in ['tool.quick.one','tool.quick.three','tool.quick.five'])+'</div>'+tag('tool.quick.help','p','class="help"')
            main+='<form id="copy-form" novalidate class="custom">'+tag('tool.quantity.label','label','for="quantity"')+'<div class="quantity-row"><input id="quantity" type="text" inputmode="numeric" value="1" disabled aria-describedby="quantity-help quantity-error">'+button('tool.generate','primary','submit')+'</div>'+tag('tool.quantity.help','p','id="quantity-help" class="help"')+tag('tool.state.invalid','p','id="quantity-error" class="error" hidden')+'</form>'
            main+=tag('tool.state.initial','p','class="status js-state" id="generator-status" role="status" aria-live="polite" aria-atomic="true"')+'<div class="result-card">'+tag('tool.result.summary','p','id="result-summary" class="result-total"')+'<div id="result-visual" aria-hidden="true" class="sample"><span>○</span></div>'+tag('tool.result.help','p','id="result-help" class="help"')+tag('tool.result.sample','p','class="help" id="result-sample-help" hidden')+'<div id="repeat-copy" hidden>'+button('tool.copy','secondary')+'</div></div>'
            main+='<details id="manual-copy">'+tag('tool.manual','summary')+tag('tool.result.label','label','for="generated"')+'<textarea id="generated" readonly rows="2" aria-describedby="result-summary result-help">\u3164</textarea>'+button('tool.select')+'</details><details id="generator-help">'+tag('tool.help','summary')+tag('tool.quantity.format')+tag('tool.copy.help')+'</details>'+tag('preview','p','class="preview"')+'<noscript>'+tag('home.nojs')+'</noscript></section>'
            main+='<section class="inspector" id="inspect" aria-labelledby="inspector-heading">'+tag('inspector.h3','h2','id="inspector-heading"')+tag('inspector.label','label','for="inspection"')+'<textarea id="inspection" disabled rows="3" placeholder="'+text('inspector.placeholder')+'" aria-describedby="inspection-help inspection-summary"></textarea>'+tag('inspector.help','p','id="inspection-help" class="help"')+tag('inspector.summary.empty','p','id="inspection-summary" class="status js-state" role="status" aria-live="polite" aria-atomic="true"')+'<div id="inspection-visual" class="sample" aria-hidden="true" hidden></div>'+tag('inspector.visual.help','p','class="help" id="inspection-visual-help" hidden')+button('inspector.clear')
            main+='<details id="inspection-details">'+tag('inspector.details','summary')+tag('inspector.technical.help','p','class="help"')+tag('inspector.state.empty','p','id="inspection-status" class="js-state"')+tag('inspector.list.heading','h3','id="code-list-heading" hidden')+tag('inspector.list.complete','p','id="code-list-help" hidden')+'<ol id="code-points" hidden></ol>'+tag('inspector.clear.help','p','class="help"')+'</details></section></div>'
            main+='<article id="seo-content">'+section('definition.h2','definition.text','definition')+section('how.h2','how.text','how-it-works')+'<section id="characters">'+tag('compare.h2','h2')+'<ul>'+''.join(tag(k,'li') for k in ['compare.character','compare.space','compare.empty'])+'</ul></section>'+section('use.h2','use.text','permitted-use')+section('trouble.h2','trouble.text','troubleshooting')+'<section id="faq">'+tag('faq.h2','h2')+''.join(tag(f'faq.{i}.q','h3')+tag(f'faq.{i}.a') for i in range(1,6))+'</section></article>'
            main+='<section id="other-tools">'+tag('other.h2','h2')+'<ul class="coming">'+''.join('<li>'+text('other.'+name)+' <span>'+text('other.soon')+'</span></li>' for name in ['font','fancy','zalgo'])+'</ul></section>'
        else:
            main+='<article class="support">'+tag('preview','p','class="preview"')
            pairs={'about':[('about.scope','scope'),('about.limits','limits')],'privacy':[('privacy.text','text'),('privacy.clipboard','clipboard'),('privacy.host','requests'),('privacy.control','controls')],'terms':[('terms.use','purpose'),('terms.copy','copy-operations'),('terms.rights','rights')]}
            for key,anchor in pairs[page]:main+=section(key+'.h2',key,anchor)
            if page=='privacy':main+='<p><a href="https://www.cloudflare.com/privacypolicy/" rel="noreferrer">'+text('privacy.provider')+'</a></p>'
            if page=='terms':
                main+='<section id="unicode-notice">'+tag('notice.h2','h2')+tag('notice.text')+'<p><a href="https://www.unicode.org/copyright.html" rel="noreferrer">'+text('notice.terms')+'</a> · <a href="https://www.unicode.org/Public/14.0.0/ucd/ReadMe.txt" rel="noreferrer">'+text('notice.readme')+'</a></p><pre lang="en">'+escape((P/'notices/license.raw').read_text())+'</pre></section>'
            main+='</article>'
        main+='</main>'
        footer='<footer class="wrap"><nav class="footer-nav">'+''.join('<a href="'+path(l,k)+'">'+text('nav.'+k)+'</a>' for k in ['home','about','privacy','terms'])+'</nav>'+tag('footer')+'<p><a href="'+path(l,'terms')+'#unicode-notice">'+text('footer.notice')+'</a></p><details class="operator"><summary>'+text('operator.h2')+'</summary>'+tag('operator.text')+'</details></footer>'
        if page!='home':footer='<p class="wrap"><a class="return" href="'+home+'#copy">'+text('return')+'</a></p>'+footer
        output=head+nav+main+footer+'</body></html>'
        # Only initial state quantities are rendered into HTML; dynamic values use UI format().
        return output.replace('{quantity}','1').replace('{total_count}','0')
    for r in routes:
        target=dist/r['file'];target.parent.mkdir(parents=True,exist_ok=True);target.write_text(page(r['locale'],r['page']))
    for l in LOCALES:
        target=dist/('404.html' if l=='en' else l+'/404.html');target.write_text(page(l,'404'))
    for name in ['core.mjs','controller.mjs','ui.mjs']:shutil.copyfile(P/'app/src'/name,dist/name)
    # One same-origin vocabulary bundle, no fallback locale and no external dictionary fetch.
    (dist/'copy.mjs').write_text('const dictionaries = '+json.dumps({l:{k:v for k,v in data[l]['blocks'].items() if k.startswith(('tool.','inspector.'))} for l in LOCALES},ensure_ascii=False)+';\nexport const blocks = dictionaries[document.documentElement.lang];\nif (!blocks) throw new TypeError("Unsupported locale");\n')
    shutil.copyfile(P/'app/style.css',dist/'style.css')
    (dist/'robots.txt').write_text('User-agent: *\nDisallow: /\n')
    (P/'route-data.mjs').write_text('export const routes = '+json.dumps(routes)+';\nexport const edgeMessages = '+json.dumps({l:{k.removeprefix('edge.'):v for k,v in data[l]['blocks'].items() if k.startswith('edge.')} for l in LOCALES},ensure_ascii=False)+';\n')
    assets={str(f.relative_to(dist)):sha(f) for f in dist.rglob('*') if f.is_file()}
    (P/'build-manifest.json').write_text(json.dumps({'status':'CANDIDATE_FOR_REVIEW','deployed':False,'origin':origin,'noindex':True,'files':assets},indent=2))
    print('V4_BUILD_OK',len(routes),'routes',len(assets),'assets; NOT_DEPLOYED')
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('mode',nargs='?',default='preview');parser.add_argument('--origin',default=ORIGIN);a=parser.parse_args()
    try:build(a.mode,a.origin)
    except (ValueError,KeyError,AssertionError) as e:raise SystemExit(str(e))
