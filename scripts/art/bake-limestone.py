"""Seamless base colour and relief for the public square's warm cut-stone pavement."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
dest = Path(__file__).resolve().parents[2] / 'public/assets/stone'
dest.mkdir(exist_ok=True,parents=True)
rng=np.random.default_rng(114)
size=1024
def variation(cells):
    noise=Image.fromarray(rng.integers(0,255,(cells,cells),dtype=np.uint8))
    padded=np.pad(noise,1,mode='wrap')
    scale=size/cells
    tiled=Image.fromarray(padded).resize((round((cells+2)*scale),)*2,Image.Resampling.BICUBIC)
    return np.asarray(tiled.crop((round(scale),round(scale),round(scale)+size,round(scale)+size))).astype(float)/255-.5
grain=variation(256)*9+variation(64)*9+variation(16)*12+variation(4)*12+rng.normal(0,1.8,(size,size))
x,y=np.meshgrid(np.arange(size),np.arange(size))
warp=variation(55)*2.3+variation(12)*2
edge=np.empty((size,size));base=np.zeros((size,size,3))
for row in range(8):
    cuts=np.round(np.linspace(0,size,6)+rng.uniform(-30,30,6)).astype(int); cuts[0]=0;cuts[-1]=size
    offset=0 if row%2==0 else 88
    localx=(x+offset)%size
    for i in range(5):
        mask=(y//128==row)&(localx>=cuts[i])&(localx<cuts[i+1])
        shade=rng.normal(0,7)
        base[mask]=[199+shade+rng.uniform(-7,6),179+shade,159+shade+rng.uniform(-6,7)]
        d=np.minimum(np.minimum(localx-cuts[i],cuts[i+1]-localx),np.minimum(y%128,127-y%128))
        edge[mask]=d[mask]
edge=np.clip((edge+warp-.4)/2.5,0,1)
relief=np.clip(115+edge*100+grain*.77,0,255)
mortar=np.array([144,131,114])
col=base*edge[:,:,None]+mortar*(1-edge[:,:,None])+grain[:,:,None]
Image.fromarray(np.uint8(np.clip(col,0,255))).save(dest/'promenade.webp',quality=91)
Image.fromarray(np.uint8(relief)).save(dest/'promenade-height.webp',quality=89)
