"""Reproduce PixelEasy synthetic benchmark (Python + Pillow; no external photos).
Run from repository root: python tools/benchmark.py
Images are generated deterministically; output assets live in lab-samples/.
The interactive browser lab uses browser encoders, not Pillow.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageStat, features
import PIL, random, math, json, io
OUT=Path(__file__).resolve().parents[1]/'lab-samples'
OUT.mkdir(exist_ok=True)
W,H=640,480
def gradient():
    im=Image.new('RGB',(W,H))
    im.putdata([(int(25+200*x/(W-1)),int(15+190*y/(H-1)),int(90+100*(1-x/(W-1))*y/(H-1))) for y in range(H) for x in range(W)])
    d=ImageDraw.Draw(im)
    for x,y,r,c in [(480,125,70,'#f7e5a1'),(155,320,98,'#30569b'),(385,340,65,'#cb7590')]: d.ellipse((x-r,y-r,x+r,y+r),fill=c)
    return im
def document():
    im=Image.new('RGB',(W,H),'#fbfaf8');d=ImageDraw.Draw(im);font=ImageFont.load_default()
    d.rectangle((27,28,W-28,H-28),outline='#222a34',width=2)
    d.rectangle((40,42,W-40,90),fill='#27364a');d.text((53,61),'PIXELEASY / SYNTHETIC DOCUMENT',fill='white',font=font)
    for i in range(10):
        y=114+i*29
        d.line((48,y+19,W-48,y+19),fill='#d0d5dd',width=1)
        d.text((54,y),f'ROW {i+1:02d}   Reference  0123456789   ABCDEFG  {i*137:04d}',fill='#222222',font=font)
        d.rectangle((W-90,y-1,W-66,y+15),outline='#21304a')
    d.text((50,H-59),'Test only. No personal information.',fill='#555555',font=font)
    return im
def texture():
    rng=random.Random(20261231);im=Image.new('RGB',(W,H))
    def clamp(n): return max(0,min(255,n))
    pixels=[]
    grain=[[rng.randrange(-28,29) for _ in range((W+3)//4)] for _ in range((H+3)//4)]
    for y in range(H):
        for x in range(W):
            gx,gy=x//4,y//4;n=grain[gy][gx];wave=int(28*math.sin(gx*.20)+22*math.cos(gy*.36)+14*math.sin((gx+gy)*.64))
            pixels.append((clamp(130+wave+n),clamp(145+wave+n),clamp(115+wave+n)))
    im.putdata(pixels);d=ImageDraw.Draw(im)
    for j in range(26):
        x=rng.randrange(W);y=rng.randrange(H);r=rng.randrange(3,28)
        d.ellipse((x-r,y-r,x+r,y+r),outline=(35,75,43),width=2)
    return im
def psnr(src,decoded):
    diff=ImageChops.difference(src,decoded.convert('RGB'))
    mse=sum(v*v for v in ImageStat.Stat(diff).rms)/3
    return None if mse==0 else round(10*math.log10(255**2/mse),2)
data={'pillow':PIL.__version__,'webp':features.version('webp'),'jpeg':features.version('jpg'),'size':[W,H],'samples':[]}
for key,gen in [('gradient',gradient),('document',document),('texture',texture)]:
    im=gen();path=OUT/(key+'.png');im.save(path,format='PNG',compress_level=6)
    source=path.stat().st_size;rows=[]
    for fmt in ['JPEG','WEBP','PNG']:
        for q in ([60,82,95] if fmt!='PNG' else [None]):
            out=io.BytesIO();opts={'quality':q} if q is not None else {'compress_level':6}
            # explicitly use Pillow's default JPEG subsampling and WebP method
            im.save(out,format=fmt,**opts);size=out.tell();out.seek(0)
            dec=Image.open(out);dec.load()
            rows.append({'format':{'JPEG':'JPG','WEBP':'WebP','PNG':'PNG'}[fmt],'quality':q,'bytes':size,'psnr':psnr(im,dec)})
    data['samples'].append({'id':key,'sourceBytes':source,'rows':rows})
(OUT/'benchmark.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(data,ensure_ascii=False))
