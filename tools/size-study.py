"""Reproduce the size-limit study: python tools/size-study.py (requires Pillow)."""
from PIL import Image, ImageDraw, features
from pathlib import Path
import PIL, io, random, json
r=random.Random(20261231)
w,h=1600,1200
im=Image.new('RGB',(w,h))
im.putdata([(max(0,min(255, x*190//w+n)),max(0,min(255,y*190//h+n)),max(0,min(255,130+n))) for y in range(h) for x in range(w) for n in [r.randrange(-50,51)]])
d=ImageDraw.Draw(im)
for i in range(12):
    d.rectangle((80,40+i*90,1520,55+i*90),fill=(30,50,80))
rows=[]
for width in (1600,800):
    src=im if width==1600 else im.resize((800,600),Image.Resampling.LANCZOS)
    for q in (95,82,60,40,20,10):
        b=io.BytesIO();src.save(b,format='JPEG',quality=q)
        rows.append(dict(width=width,height=src.height,quality=q,bytes=b.tell()))
out=Path(__file__).resolve().parents[1]/'lab-samples'/'size-study.json'
out.write_text(json.dumps(dict(pillow=PIL.__version__,jpeg=features.version('jpg'),seed=20261231,rows=rows),indent=2)+'\n')
