from pathlib import Path
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parents[1];E=P/'evidence';B=E/'batch1'
def sheet(files,out,width,cols):
 tiles=[]
 for p in files:
  im=Image.open(p).convert('RGB');im=im.resize((width,round(im.height*width/im.width)))
  tile=Image.new('RGB',(width,im.height+26),'white');tile.paste(im,(0,26));ImageDraw.Draw(tile).text((5,5),p.name,fill='black');tiles.append(tile)
 height=max(x.height for x in tiles);image=Image.new('RGB',(width*cols,height*((len(tiles)+cols-1)//cols)),'#ddd')
 for i,t in enumerate(tiles):image.paste(t,((i%cols)*width,(i//cols)*height))
 image.save(out);print(out)
sheet([B/f'{n}-initial-{w}.png' for w in [390,320] for n in ['repeater','cleaner']],B/'mobile-contact.png',390,2)
sheet([B/f'{n}-initial-1365.png' for n in ['repeater','cleaner']],B/'desktop-contact.png',682,2)
sheet([B/n for n in ['cleaner-result-390.png','repeater-error-390.png','repeater-failure-390.png','cleaner-selected-390.png']],B/'states-contact.png',390,2)
sheet([E/f'home-{l}-390.png' for l in ['en','pt-BR','id','es','hi','ja']],B/'v4-mobile-contact.png',390,3)
