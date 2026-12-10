"""Author frozen contract artifacts; no product/SUT imported. Refuse overwrites."""
from pathlib import Path
import json
P=Path(__file__).resolve().parent

def put(name,value):
 f=P/name;f.parent.mkdir(parents=True,exist_ok=True)
 if f.exists():raise RuntimeError('REFUSE_OVERWRITE '+name)
 f.write_text(json.dumps(value,ensure_ascii=True,indent=2)+'\n')

options=['normalize_line_breaks','ascii_line_edge_trim','collapse_ascii_space','remove_blank_lines']
obj=lambda props,req=None:{'type':'object','additionalProperties':False,'required':list(props) if req is None else req,'properties':props}
s={'type':'string'};integer={'type':'integer','minimum':0};boolean={'type':'boolean'}
request={'$schema':'https://json-schema.org/draft/2020-12/schema','oneOf':[
 obj({'tool':{'const':'repeater'},'input':s,'count':s,'separator':s}),
 obj({'tool':{'const':'cleaner'},'input':s,'options':obj({k:boolean for k in options})})]}
result={'$schema':request['$schema'],'oneOf':[
 obj({'ok':{'const':True},'text':s,'utf16_units':integer,'utf8_bytes':integer,'changed':boolean}),
 obj({'ok':{'const':False},'error':{'enum':['INVALID_REQUEST','EMPTY_INPUT','INVALID_COUNT','INVALID_UNICODE','INPUT_LIMIT','SEPARATOR_LIMIT','OUTPUT_LIMIT']},'field':{'enum':['request','input','count','separator','options','output']}})]}
diff=obj({'mode':{'enum':['none','inline','summary']},'changed':boolean,'prefix_units':integer,'suffix_units':integer,'removed_units':integer,'inserted_units':integer,'segments':{'type':'array','maxItems':4,'items':obj({'kind':{'enum':['prefix','removed','inserted','suffix']},'text':{'type':'string','minLength':1,'maxLength':2000}})}})
diff['$schema']=request['$schema']
put('schemas/input.schema.json',request);put('schemas/result.schema.json',result);put('schemas/diff.schema.json',diff)
put('data-contract.json',{
 'version':'batch1-v1','scope':'CONTRACT_ONLY','product_qa':'NOT_RUN','adapter_exports':['repeat','clean','describeDiff'],
 'request_schema':'schemas/input.schema.json','result_schema':'schemas/result.schema.json','diff_schema':'schemas/diff.schema.json',
 'ingestion':{'engine':'Exact well-formed JS string; no implicit trim or Unicode normalization','browser':'textarea.value capture is authoritative original for UI, not raw clipboard/file bytes; browser normalizes pasted line endings','invalid_surrogates':'reject before UTF8 replacement encoding','text_sink':'textContent/native textarea; never innerHTML'},
 'repeater':{'count_regex':'^[1-9][0-9]{0,4}$','count_min':1,'count_max':10000,'input_utf16_max':10000,'separator_utf16_max':100,'input_utf8_max':40000,'separator_utf8_max':400,'output_utf16_max':100000,'output_utf8_max':200000,'join':'n inputs, n-1 literal separators; no appended delimiter','allocation':'safe integer checks and complete UTF16+UTF8 formula before string allocation; no clamping/truncation','error_priority':['INVALID_REQUEST','INVALID_UNICODE(input then separator)','EMPTY_INPUT','INVALID_COUNT','INPUT_LIMIT','SEPARATOR_LIMIT','OUTPUT_LIMIT']},
 'cleaner':{'options':options,'defaults':{k:False for k in options},'input_utf16_max':100000,'input_utf8_max':200000,'output_utf16_max':100000,'output_utf8_max':200000,'order':options,'line_record':'scan CRLF as one delimiter, otherwise CR/LF; each record=(content,following delimiter); no virtual final empty record; empty input -> []','trim':'U+0020/U+0009 only at each line edge','collapse':'runs of >=2 U+0020 to one; internal tabs untouched','blank':'content entirely U+0020/U+0009 or empty; deleting record deletes its following delimiter only','newline':'CRLF/CR -> LF only when selected; otherwise original delimiters retained','original':'request immutable; keep original/result separate in page memory','undo':'one previous clean snapshot incl options within the same input_revision only; input edit invalidates cross-input undo, even if bytes later match; no same-input prior result -> clear result but keep current input; options edit may retain same-input history but dirty disables undo','reset':'clear original/result/undo; all options false; no copy','error_priority':['INVALID_REQUEST','INVALID_UNICODE','INPUT_LIMIT']},
 'diff':{'algorithm':'longest shared scalar prefix then longest nonoverlapping scalar suffix; single contiguous replacement, not minimum edit/LCS','input_output_scanned_utf16_max':200000,'inline_each_text_utf16_max':4000,'inline_max_line_utf16':2000,'inline_removed_utf16_max':2000,'inline_inserted_utf16_max':2000,'context_utf16_max':512,'segments_max':4,'diff_content_nodes_max':8,'summary':'when any inline limit exceeded, segments=[]; keep exact complete before/after text in bounded native controls','none':'unchanged: prefix_units=input units,suffix/removed/inserted=0,segments=[]','render':'scalar-safe textContent, no per-character nodes, no markup interpretation; viewport contained'},
 'copy':{'source':'immutable snapshot.text, never textarea.value','trigger_repeater':'trusted submit synchronously computes then copies before handler returns; no await before write','trigger_cleaner':'Clean text computes without copy; trusted Copy result only current nonempty snapshot','pending_lock':['input','count','separator','options','generate','copy','select','undo','reset'],'identity':['operation_id','generation_revision','result_id'],'success':'modern resolve OR legacy===true only','fallback':'same current identity, global lock; verify exact selected payload before execCommand; no truthy success','legacy_selection':'raw text node in pre white-space:pre, separate visible tail marker outside Range, endOffset=raw.length; selection.toString must equal captured payload; marker must not enter payload','failure':'open manual selection; selected is not copied; failed selection has its own guidance','hang_ms':10000,'timeout_unlock':False,'input_writes':False,'clipboard_read':False,'success_timer':'preserve success; only clear timer; edit/new attempt cancels old identity','bfcache':'pagehide destroy; persisted pageshow reloads new document; cannot cancel already submitted OS write'},
 'permissions':{'local_contract_write':True,'product_source_write':False,'deploy':False,'dns':False,'index_change':False,'analytics':False,'ads':False,'accounts':False,'payments':False,'real_user_data':False,'external_publish':False},
 'budget_provenance':'Chosen engineering limits, not observed market/competitor optimum; performance calibration required in implementation before QA acceptance'})
base=json.loads((P.parents[1]/'optimization-v4/routes.json').read_text())
put('route-contract.json',{'version':'batch1-v1','status':'CANDIDATE_FOR_DEFAULT_REVIEW','target':'known V4 local development derivative only','current_source':'optimization-v4','original_routes':base,'new_routes':[{'path':'/text-repeater','file':'text-repeater.html','locale':'en','primary_keyword':'text repeater','secondary':['repeat text','text multiplier','emoji repeater'],'intent':'Do','role':'core-tool','priority':'P0','h1':'Text Repeater','cta':'Repeat & Copy'},{'path':'/text-cleaner','file':'text-cleaner.html','locale':'en','primary_keyword':'text cleaner','secondary':['remove extra spaces','remove blank lines'],'intent':'Do','role':'core-tool','priority':'P0','h1':'Text Cleaner','cta':'Clean text'}],'canonical_origin':'https://invisible-character-dev-preview.syaoyong.workers.dev','new_hreflang':[],'existing_locales':['en','pt-BR','id','es','hi','ja'],'new_locale_policy':'English only; link from other locales with (English), not a translated route','schema':'no new JSON-LD in current noindex preview; future WebApplication/FAQ only after release gate, exact visible FAQ text','navigation':{'homepage':'retain invisible character main task and article; add working tools to Other Tools below it','header_footer':['/','/text-repeater','/text-cleaner','/about','/privacy','/terms'],'new_pages_mutual_links':True,'no_tools_hub_this_batch':True},'unimplemented_paths':'real404, not English fallback200 or shell','noindex':True,'sitemap_status':404,'new_route_count':2,'total_canonical_routes':26,'seo_verdict':'WATCH','volume':None,'kd':None,'roi':None,'formal_site_mapping':'UNKNOWN; do not mirror two sites','current_card_permissions':{'implementation':False,'deployment':False,'index_change':False},'continuation':'Owner direction approved; after default CONTRACT_READY create dependent implementation card, do not request same direction approval again'})

# Literal expected strings typed independently of the contract interpreter/SUT.
fixtures=[]
def ok(tool,id,input,expected,**kwargs):
 req={'tool':tool,'input':input,**kwargs}
 fixtures.append({'id':id,'request':req,'expected':{'ok':True,'text':expected,'utf16_units':len(expected.encode('utf-16-le'))//2,'utf8_bytes':len(expected.encode()),'changed':expected!=input}})
def bad(tool,id,input,error,field,**kwargs):fixtures.append({'id':id,'request':{'tool':tool,'input':input,**kwargs},'expected':{'ok':False,'error':error,'field':field}})
def ro(id,x,n,sep,y):ok('repeater',id,x,y,count=n,separator=sep)
def rn(id,x,n,sep,err,field):bad('repeater',id,x,err,field,count=n,separator=sep)
def co(id,x,y,**enabled):ok('cleaner',id,x,y,options={k:enabled.get(k,False) for k in options})
ro('R-ONE','ab','1','::','ab');ro('R-THREE','Hi','3',' ','Hi Hi Hi');ro('R-NEWLINE','a','3','\n','a\na\na');ro('R-EMOJI','👩🏽\u200d💻','3','|','👩🏽\u200d💻|👩🏽\u200d💻|👩🏽\u200d💻')
ro('R-RAW',' e\u0301\r\n','2','::',' e\u0301\r\n:: e\u0301\r\n');ro('R-LITERAL-HTML','<b>&</b>','2','\\n','<b>&</b>\\n<b>&</b>')
ro('R-SPACE-INPUT',' ','2','','  ');ro('R-TRAILING-LF','A\n','2','','A\nA\n')
for idx,n in enumerate(['','0','-1','1.5','1e3','01',' 3','3 ','10001','Infinity','NaN','٣','+3','99999999999999999999999999']):rn('R-N'+str(idx+1),'x',n,'','INVALID_COUNT','count')
rn('R-N-EMPTY','','3','','EMPTY_INPUT','input');rn('R-N-SURROGATE','\ud800','2','','INVALID_UNICODE','input');rn('R-N-SEP-SURROGATE','a','2','\udfff','INVALID_UNICODE','separator')
rn('R-N-INPUT','a'*10001,'1','','INPUT_LIMIT','input');rn('R-N-SEP','x','1','a'*101,'SEPARATOR_LIMIT','separator')
# Large expected strings are frozen as JSON literal outputs, from independent author notation, never from SUT.
ro('R-B-UNITS-EXACT','a'*10,'10000','','a'*100000)
ro('R-B-BELOW','a'*9,'10000','a','a'*99999)
rn('R-B-UNITS-PLUS1','a'*9091,'11','','OUTPUT_LIMIT','output') # 100001
ro('R-B-BYTES-EXACT','😀'*5,'10000','','😀'*50000)
rn('R-B-BYTES-PLUS1','中'*6060+'a','11','x','OUTPUT_LIMIT','output') # 200001 bytes; UTF16 below cap
rn('R-B-BYTES-OVER','中'*10,'10000','','OUTPUT_LIMIT','output')
ro('R-B-SEP-EXACT','x','1','a'*100,'x')
co('C-IDENTITY','  e\u0301 👩🏽\u200d💻 می\u200cروم 中文  \r\n A\tB ','  e\u0301 👩🏽\u200d💻 می\u200cروم 中文  \r\n A\tB ')
co('C-TRIM',' \tA  B\t \r\n\tC\tD \r','A  B\r\nC\tD\r',ascii_line_edge_trim=True)
co('C-COLLAPSE','A  B\t  C\r\n  D ','A B\t C\r\n D ',collapse_ascii_space=True)
co('C-NORMALIZE','A\r\nB\rC\n','A\nB\nC\n',normalize_line_breaks=True)
co('C-DEL-MIXED','\r\nA\r\n \t\rB\n\n','A\r\nB\n',remove_blank_lines=True)
co('C-DEL-TAIL-LINE','A\n\n','A\n',remove_blank_lines=True)
co('C-KEEP-TAIL','A\n','A\n',remove_blank_lines=True)
co('C-DEL-FINAL','A\r\n \t','A\r\n',remove_blank_lines=True)
co('C-ALL-BLANK','\r\n \t\r\n\n','',remove_blank_lines=True)
co('C-EMPTY','','',**{k:True for k in options})
co('C-PRESERVE','\u00a0x\u202f\n\u200d\u200c e\u0301 é 🇺🇸 1️⃣ 👩🏽\u200d💻 क्\u200dष','\u00a0x\u202f\n\u200d\u200c e\u0301 é 🇺🇸 1️⃣ 👩🏽\u200d💻 क्\u200dष',**{k:True for k in options})
co('C-BLANK-NBSP','\n\u00a0\r\n\u202f\n','\u00a0\r\n\u202f\n',remove_blank_lines=True)
co('C-HTML',' <img src=x onerror=alert(1)>  & <script>x</script> ','<img src=x onerror=alert(1)> & <script>x</script>',ascii_line_edge_trim=True,collapse_ascii_space=True)
co('C-ORDER',' \tA  B \r\n \t\rC  D \n','A B\nC D\n',**{k:True for k in options})
co('C-B-LONG-LINE','x'*100000,'x'*100000)
co('C-B-BYTES-EXACT','😀'*50000,'😀'*50000)
bad('cleaner','C-B-UNITS-PLUS1','a'*100001,'INPUT_LIMIT','input',options={k:False for k in options})
bad('cleaner','C-B-BYTES-PLUS1','中'*66667,'INPUT_LIMIT','input',options={k:False for k in options})
bad('cleaner','C-N-SURROGATE','a\udfff','INVALID_UNICODE','input',options={k:False for k in options})
fixtures.extend([{'id':'N-SHAPE-UNKNOWN','invalid_shape':True,'request':{'tool':'cleaner','input':'x','options':{**{k:False for k in options},'remove_all':True}},'expected':{'ok':False,'error':'INVALID_REQUEST','field':'request'}},{'id':'N-SHAPE-TYPE','invalid_shape':True,'request':{'tool':'repeater','input':'x','count':3,'separator':''},'expected':{'ok':False,'error':'INVALID_REQUEST','field':'request'}}])
put('fixtures/core.json',{'version':'batch1-v1','expected_provenance':'Author literal strings / independently expanded notation; no product SUT exists or imported','cases':fixtures})
# Diff literal contract examples and threshold boundaries.
d=[]
def df(id,a,b,expected):d.append({'id':id,'input':a,'output':b,'expected':expected})
def dv(mode,changed,p,s,r,i,segs):return dict(mode=mode,changed=changed,prefix_units=p,suffix_units=s,removed_units=r,inserted_units=i,segments=[{'kind':k,'text':t} for k,t in segs])
df('D-NONE','abc','abc',dv('none',False,3,0,0,0,[]));df('D-REMOVE','A  B','A B',dv('inline',True,2,1,1,0,[('prefix','A '),('removed',' '),('suffix','B')]))
df('D-INSERT','AB','A B',dv('inline',True,1,1,0,1,[('prefix','A'),('inserted',' '),('suffix','B')]))
df('D-EMOJI','😀x','😀y',dv('inline',True,2,0,1,1,[('prefix','😀'),('removed','x'),('inserted','y')]))
df('D-TAIL','A\r\n','A\n',dv('inline',True,1,1,1,0,[('prefix','A'),('removed','\r'),('suffix','\n')]))
df('D-LONG-EXACT','x'*1999+'a','x'*1999+'b',dv('inline',True,1999,0,1,1,[('prefix','x'*512),('removed','a'),('inserted','b')]))
df('D-LONG-PLUS1','x'*2000+'a','x'*2000+'b',dv('summary',True,2000,0,1,1,[]))
df('D-CHUNK-EXACT','a'*2000,'b'*2000,dv('inline',True,0,0,2000,2000,[('removed','a'*2000),('inserted','b'*2000)]))
df('D-CHUNK-PLUS1','a'*2001,'b'*2001,dv('summary',True,0,0,2001,2001,[]))
df('D-TOTAL-EXACT',('a\n'*1999)+'ab',('a\n'*1999)+'ac',dv('inline',True,3999,0,1,1,[('prefix','\na'*256),('removed','b'),('inserted','c')]))
df('D-TOTAL-PLUS1',('a\n'*1999)+'xab',('a\n'*1999)+'xac',dv('summary',True,4000,0,1,1,[]))
put('fixtures/diff.json',{'version':'batch1-v1','cases':d})
print('AUTHORED',len(fixtures),'core cases,',len(d),'diff cases')
