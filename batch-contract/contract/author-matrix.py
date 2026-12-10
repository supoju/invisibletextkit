"""Freeze all option combinations from a manually specified literal table."""
from pathlib import Path
import json
P=Path(__file__).resolve().parent
f=P/'fixtures/cleaner-matrix.json'
if f.exists():raise SystemExit('REFUSE_OVERWRITE')
opts=['normalize_line_breaks','ascii_line_edge_trim','collapse_ascii_space','remove_blank_lines']
x=' \tA  B \r\n \t\rC  D \n'
literals={
 '0000':' \tA  B \r\n \t\rC  D \n',
 '0001':' \tA  B \r\nC  D \n',
 '0010':' \tA B \r\n \t\rC D \n',
 '0011':' \tA B \r\nC D \n',
 '0100':'A  B\r\n\rC  D\n',
 '0101':'A  B\r\nC  D\n',
 '0110':'A B\r\n\rC D\n',
 '0111':'A B\r\nC D\n',
 '1000':' \tA  B \n \t\nC  D \n',
 '1001':' \tA  B \nC  D \n',
 '1010':' \tA B \n \t\nC D \n',
 '1011':' \tA B \nC D \n',
 '1100':'A  B\n\nC  D\n',
 '1101':'A  B\nC  D\n',
 '1110':'A B\n\nC D\n',
 '1111':'A B\nC D\n'}
cases=[]
def add(id,text,out,options):cases.append({'id':id,'request':{'tool':'cleaner','input':text,'options':options},'expected':{'ok':True,'text':out,'utf16_units':len(out.encode('utf-16-le'))//2,'utf8_bytes':len(out.encode()),'changed':out!=text}})
for key,out in literals.items():add('C-MATRIX-'+key,x,out,{k:v=='1' for k,v in zip(opts,key)})
add('C-STRESS-MANY-RECORDS','\n'*100000,'',{k:k=='remove_blank_lines' for k in opts})
add('C-FINAL-CR','A\r','A\r',{k:k=='remove_blank_lines' for k in opts})
add('C-FINAL-ONLY-CR','\r','',{k:k=='remove_blank_lines' for k in opts})
f.write_text(json.dumps({'version':'batch1-v1','provenance':'16 manually enumerated literal outcomes; stress literal independently expanded; not SUT-generated','cases':cases},ensure_ascii=True,indent=2))
print('AUTHORED_MATRIX',len(cases))
