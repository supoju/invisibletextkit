"""Materialize frozen V4 overlays into full locale dictionaries, offline."""
from pathlib import Path
import json,hashlib
P=Path(__file__).resolve().parent
LOCALES=['en','pt-BR','id','es','hi','ja']
def main():
    overlays=json.loads((P/'content/ux-freeze.json').read_text())
    assert list(overlays)==LOCALES
    assert all(set(v)==set(overlays['en']) for v in overlays.values())
    for locale,changes in overlays.items():
        path=P/'content'/f'{locale}.json';base=json.loads(path.read_text());base['blocks'].update(changes)
        path.write_text(json.dumps(base,ensure_ascii=False,indent=2)+'\n')
    names=[f'content/{l}.json' for l in LOCALES]+['routes.json','spec.md']
    lock={n:hashlib.sha256((P/n).read_bytes()).hexdigest() for n in names}
    (P/'content/freeze-lock.json').write_text(json.dumps(lock,indent=2)+'\n')
    print('V4_COPY_FREEZE',len(LOCALES),'locales;',len(overlays['en']),'changed blocks each')
if __name__=='__main__':main()
