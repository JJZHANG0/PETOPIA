"""Tileable close-cut grass. The colour, blade height and roughness share the same blades."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

n=768
out=Path(__file__).resolve().parents[2]/'public/assets/grass'
out.mkdir(exist_ok=True,parents=True)
rng=np.random.default_rng(2044)
def scale_noise(res):
    grid=rng.uniform(-1,1,(res,res))
    y,x=np.indices((n,n),dtype=float)*res/n
    i,j=x.astype(int),y.astype(int)
    u,v=x-i,y-j
    u=u*u*(3-2*u);v=v*v*(3-2*v)
    return ((1-u)*(1-v)*grid[j,i]+u*(1-v)*grid[j,(i+1)%res]+
            (1-u)*v*grid[(j+1)%res,i]+u*v*grid[(j+1)%res,(i+1)%res])
patch=scale_noise(5)*.43+scale_noise(13)*.29+scale_noise(32)*.28
grain=patch*24+scale_noise(97)*8+rng.normal(0,4,(n,n))
base=np.clip(np.array([165,177,140])+grain[:,:,None],0,255).astype('uint8')
surface=Image.fromarray(base)
height=Image.fromarray(np.clip(119+grain*.82,0,255).astype('uint8'))
pen=ImageDraw.Draw(surface);hpen=ImageDraw.Draw(height)
for i in range(67500):
    x,y=rng.integers(0,n,2);t=patch[y,x]
    length=rng.uniform(1.5,7.4)
    dx=int(round(length*(.62*t+rng.uniform(-.69,.69))));dy=-round(length)
    shade=rng.uniform(-46,34)+17*t
    rgb=tuple(int(c+shade) for c in (173,184,150))
    z=int(135+shade*.87)
    for xx in ([x,x+n] if x<8 else [x,x-n] if x>n-8 else [x]):
        for yy in ([y,y+n] if y<8 else [y]):
            pen.line((xx,yy,xx+dx,yy+dy),fill=rgb,width=1 if i%7 else 2)
            hpen.line((xx,yy,xx+dx,yy+dy),fill=z,width=1)
surface.save(out/'meadow.webp',quality=91)
height.save(out/'blades.webp',quality=88)
