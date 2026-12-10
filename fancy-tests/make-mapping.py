from pathlib import Path
import json,re,hashlib
P=Path(__file__).resolve().parents[1];F=P/'fancy-contract'
rows={int(f[0],16):f for l in (F/'sources/UnicodeData.txt').read_text().splitlines() if (f:=l.split(';'))}
alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
configs=[('bold','Bold','Strong','BOLD'),('italic','Italic','Slanted','ITALIC'),('script','Script','Script','SCRIPT'),('double-struck','Double-struck','Classic','DOUBLE-STRUCK'),('monospace','Monospace','Simple','MONOSPACE'),('sans-bold','Sans bold','Strong','SANS-SERIF BOLD'),('bold-italic','Bold italic','Strong','BOLD ITALIC'),('bold-script','Bold script','Script','BOLD SCRIPT'),('fraktur','Fraktur','Classic','FRAKTUR'),('bold-fraktur','Bold fraktur','Classic','BOLD FRAKTUR'),('sans','Sans','Simple','SANS-SERIF'),('sans-italic','Sans italic','Slanted','SANS-SERIF ITALIC')]
exceptions={'italic':{'h':0x210E},'script':dict(zip('BEFHILMRego',[0x212C,0x2130,0x2131,0x210B,0x2110,0x2112,0x2133,0x211B,0x212F,0x210A,0x2134])),'double-struck':dict(zip('CHNPQRZ',[0x2102,0x210D,0x2115,0x2119,0x211A,0x211D,0x2124])),'fraktur':dict(zip('CHIRZ',[0x212D,0x210C,0x2111,0x211C,0x2128]))}
digits=['ZERO','ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE'];out=[]
for sid,label,category,style in configs:
 records=[]
 for c in alphabet:
  name='MATHEMATICAL '+style+' '+('CAPITAL '+c if c.isupper() else 'SMALL '+c.upper() if c.islower() else 'DIGIT '+digits[int(c)])
  hits=[cp for cp,r in rows.items() if r[1]==name]
  cp=exceptions.get(sid,{}).get(c,hits[0] if hits else ord(c));r=rows[cp];action='map' if cp!=ord(c) else 'preserve'
  if action=='map':assert r[5]=='<font> '+format(ord(c),'04X'),(sid,c,r)
  records.append({'input':c,'output':chr(cp),'codepoint':f'U+{cp:04X}','name':r[1],'decomposition':r[5],'action':action,'source':'https://www.unicode.org/Public/17.0.0/ucd/UnicodeData.txt','version':'17.0.0','notice':'sources/LICENSE.txt','exception':c in exceptions.get(sid,{})})
 out.append({'id':sid,'name':label,'category':category,'records':records})
data={'schema_version':'fancy-map-v1','ucd_version':'17.0.0','alphabet':alphabet,'styles':out}
(F/'mapping.json').write_text(json.dumps(data,ensure_ascii=False,indent=2))
scalar=lambda typ,**kw:{'type':typ,**kw}
def obj(props):return {'type':'object','additionalProperties':False,'required':list(props),'properties':props}
record=obj({'input':scalar('string',minLength=1,maxLength=1),'output':scalar('string',minLength=1,maxLength=1),'codepoint':scalar('string',pattern='^U\\+[0-9A-F]{4,6}$'),'name':scalar('string',minLength=1),'decomposition':scalar('string'),'action':{'enum':['map','preserve']},'source':{'const':'https://www.unicode.org/Public/17.0.0/ucd/UnicodeData.txt'},'version':{'const':'17.0.0'},'notice':{'const':'sources/LICENSE.txt'},'exception':scalar('boolean')})
schema=obj({'schema_version':{'const':'fancy-map-v1'},'ucd_version':{'const':'17.0.0'},'alphabet':{'const':alphabet},'styles':{'type':'array','minItems':12,'maxItems':12,'items':obj({'id':scalar('string',pattern='^[a-z-]+$'),'name':scalar('string',minLength=1),'category':{'enum':['Strong','Slanted','Script','Classic','Simple']},'records':{'type':'array','minItems':62,'maxItems':62,'items':record}})}})
schema={'$schema':'https://json-schema.org/draft/2020-12/schema',**schema};(F/'mapping.schema.json').write_text(json.dumps(schema,indent=2))
# Browser needs only the minimal lookup, no external source request.
payload=[{'id':s['id'],'name':s['name'],'category':s['category'],'map':{r['input']:r['output'] for r in s['records'] if r['action']=='map'}} for s in out]
(P/'fancy-src/maps.mjs').write_text('export const styles = '+json.dumps(payload,ensure_ascii=False,separators=(',',':'))+';\n')
literal=json.loads((F/'literals.json').read_text());assert all(''.join(r['output'] for r in s['records'])==literal['outputs'][s['id']] for s in out)
print('MAPPING_VERIFIED',len(out)*62,'fields; literals match independent official parser')
