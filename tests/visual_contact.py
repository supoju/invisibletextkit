"""Derived contact sheets; originals remain unchanged."""
from pathlib import Path
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parents[1];E=P/'evidence';locales=['en','pt-BR','id','es','hi','ja']
def sheet(pattern,name,width,columns):
    tiles=[]
    for l in locales:
        path=E/pattern.format(locale=l);im=Image.open(path).convert('RGB');im.resize((width,round(im.height*width/im.width)))
        resized=im.resize((width,round(im.height*width/im.width)))
        tile=Image.new('RGB',(width,resized.height+28),'white');tile.paste(resized,(0,28));ImageDraw.Draw(tile).text((8,8),path.name,fill='black');tiles.append(tile)
    h=max(t.height for t in tiles);out=Image.new('RGB',(width*columns,h*((len(tiles)+columns-1)//columns)),'#dddddd')
    for i,t in enumerate(tiles):out.paste(t,((i%columns)*width,(i//columns)*h))
    out.save(E/name);print(E/name)
if __name__=='__main__':
    sheet('home-{locale}-390.png','initial-contact.png',390,3)
    sheet('custom77-{locale}-390.png','success-contact.png',390,3)
    sheet('home-{locale}-1365.png','desktop-contact.png',600,2)
