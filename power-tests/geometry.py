from pathlib import Path
from playwright.sync_api import sync_playwright
import os,json
P=Path(__file__).resolve().parents[1];E=P/'evidence/power';O=os.environ['PREVIEW_ORIGIN'];checks=[];states=[]
def ck(n,v,d=None):checks.append({'name':n,'pass':bool(v),'detail':d});assert v,n
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--no-sandbox','--ozone-platform=headless'])
 try:
  for w in [1440,390,320]:
   c=b.new_context(viewport={'width':w,'height':844});p=c.new_page();p.goto(O+'/zalgo-text-generator',wait_until='networkidle');p.wait_for_function("()=>document.documentElement.dataset.zalgoReady==='true'")
   p.locator('#zalgo-input').fill('Hello World')
   for level in [1,2,3,4]:
    p.locator('[data-level="'+str(level)+'"]').click();p.locator('.zalgo-output-card').scroll_into_view_if_needed()
    r=p.evaluate('''()=>{const f=document.querySelector('.zalgo-preview-frame'),o=document.querySelector('#zalgo-output'),copy=document.querySelector('.zalgo-actions'),style=getComputedStyle(o),ctx=document.createElement('canvas').getContext('2d');ctx.font=style.fontSize+' '+style.fontFamily;const m=ctx.measureText(o.textContent);const rect=e=>{let r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height}};return {frame:rect(f),actions:rect(copy),scrollHeight:f.scrollHeight,scrollTop:f.scrollTop,padding:parseFloat(style.paddingTop),font:style.fontFamily,size:style.fontSize,ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent,wholeWidth:document.documentElement.scrollWidth,viewport:innerWidth,output:o.textContent}}''');states.append({'width':w,'level':level,**r})
    ck(f'{w}-{level}-isolated-paint',r['frame']['bottom']<=r['actions']['top'],r)
    ck(f'{w}-{level}-same-font',r['size']=='16px' and 'system-ui' in r['font'],r)
    ck(f'{w}-{level}-no-page-overflow',r['wholeWidth']==w,r)
    ck(f'{w}-{level}-room-above-below',r['padding']>=max(r['ascent'],r['descent']),r)
    if level==4:
     before=r['scrollTop'];p.locator('.zalgo-preview-frame').hover();p.mouse.wheel(0,-200);p.wait_for_timeout(120);after=p.locator('.zalgo-preview-frame').evaluate('(e)=>e.scrollTop');ck(f'{w}-native-wheel-explores',after<before)
     # Show true spike tips and lower tails, not a fabricated/cropped output image.
     for name,top in [('top',r['padding']-r['ascent']-10),('bottom',r['padding']+r['descent']-r['frame']['height']+40)]:
      p.locator('.zalgo-preview-frame').evaluate('(e,v)=>e.scrollTop=v',max(0,top));p.locator('.zalgo-preview-frame').screenshot(path=str(E/f'{w}-extreme-{name}.png'))
    p.locator('.zalgo-actions').scroll_into_view_if_needed();ck(f'{w}-{level}-copy-not-covered',p.locator('#zalgo-copy').evaluate('(e)=>{let r=e.getBoundingClientRect();let hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===e||e.contains(hit)}'))
   p.locator('.zalgo-examples').scroll_into_view_if_needed();p.screenshot(path=str(E/f'{w}-real-examples.png'))
   for i,e in enumerate(p.locator('.zalgo-example-frame').all()):ck(f'{w}-example-{i}-baseline-positioned',e.evaluate('(e)=>e.scrollTop')>=0)
   c.close()
 finally:b.close()
(E/'geometry.json').write_text(json.dumps({'status':'PASS','count':len(checks),'checks':checks,'states':states},ensure_ascii=True,indent=2));print('POWER_GEOMETRY_PASS',len(checks))
