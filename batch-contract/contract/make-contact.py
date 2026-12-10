from pathlib import Path
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parent/'browser'
files=[f'fresh-{tool}-{width}-{stage}.png' for tool in ['cleaner','repeater'] for stage in ['first','recovery'] for width in [390,1365]]
canvas=Image.new('RGB',(1600,1900),'#eeeeee');d=ImageDraw.Draw(canvas)
for i,name in enumerate(files):
 im=Image.open(P/name).convert('RGB');im.thumbnail((390,880));x=(i%4)*400;y=(i//4)*950;d.text((x+8,y+8),name,fill='#111111');canvas.paste(im,(x+4,y+34))
canvas.save(P/'contact-fresh.png')
print(P/'contact-fresh.png')
