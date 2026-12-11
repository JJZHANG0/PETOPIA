"""Bake only the atmospheric light and cloud layer to equirectangular panoramas.
Uses deterministic three-dimensional density, directional shading and view transmittance.
Usage: python scripts/art/bake-sky.py (numpy and Pillow).
"""
from pathlib import Path
import numpy as np
from PIL import Image

SIZE = (2048, 1024)
DESTINATION = Path(__file__).resolve().parents[2] / 'public/assets/sky'
noise = np.random.default_rng(807).random((64, 64, 64), dtype=np.float32)

def value_noise(x, y, z):
    xi, yi, zi = (np.floor(c).astype(np.int32) for c in (x, y, z))
    u, v, w = (c - i for c, i in ((x, xi), (y, yi), (z, zi)))
    u, v, w = (t*t*(3-2*t) for t in (u,v,w))
    def mix(a,b,t): return a+(b-a)*t
    def at(i,j,k): return noise[(xi+i)&63,(yi+j)&63,(zi+k)&63]
    return mix(mix(mix(at(0,0,0), at(1,0,0),u),mix(at(0,1,0),at(1,1,0),u),v),
               mix(mix(at(0,0,1), at(1,0,1),u),mix(at(0,1,1),at(1,1,1),u),v),w)

def field(x,y,z):
    d = np.zeros_like(x)
    for scale, weight in [(1,.54),(2.08,.25),(4.17,.13),(8.39,.065),(16.9,.035)]:
        d += weight * value_noise(x*scale, y*scale, z*scale)
    return d

def bake():
    width,height=SIZE
    theta=(np.arange(width)/width*2-1)*np.pi
    rgb = {k: np.empty((height,width,3),np.uint8) for k in ('day','dusk')}
    for offset in range(0,height,16):
        elev=(.5-(np.arange(offset,offset+16)+.5)/height)*np.pi
        dy=np.sin(elev)[:,None]
        dx=np.cos(elev)[:,None]*np.cos(theta)
        dz=np.cos(elev)[:,None]*np.sin(theta)
        v=np.clip(dy,0,1)**.48
        def grad(horizon,zenith):
            return (np.array(horizon)+(np.array(zenith)-np.array(horizon))*v[:,:,None])+np.zeros((*dx.shape,1))
        base_day=grad([167,204,242],[39,105,201])
        night_blend=np.clip(np.maximum(dy,0)*3.4,0,1)**.68
        glow=.5+.5*np.cos(theta+.2)
        pale=np.array([202,167,179])+glow[:,None]*np.array([45,10,-31])
        blue=np.array([64,87,150])
        base_dusk=pale[None,:,:]*(1-night_blend[:,:,None])+blue*night_blend[:,:,None]
        if np.max(dy)>0:
            clear=np.ones_like(dx)
            daylight=np.zeros((*dx.shape,3))
            twilight=np.zeros_like(daylight)
            for t in np.linspace(0,1,24):
                alt=1.0+t*.54
                dist=alt/np.maximum(dy,.038)
                x=dx*dist*.76+.3;z=dz*dist*.76+8.5;y=alt*1.75
                f=field(x,y,z)
                shape=.589+.103*abs(t*2-1)**1.4
                density=np.clip((f-shape)*7.3,0,1)*np.clip(dy*12,0,1)
                shade=np.clip(.62+(f-field(x-.11,y+.12,z+.05))*4.6+.22*t,0,1)
                opacity=(1-np.exp(-density*.39/np.maximum(.45,dy)))*clear
                daylight+=opacity[:,:,None]*(np.array([142,164,201])+shade[:,:,None]*[116,91,54])
                twilight+=opacity[:,:,None]*(np.array([131,110,154])+shade[:,:,None]*[123,103,46])
                clear-=opacity
            base_day=base_day*clear[:,:,None]+daylight
            night_coverage=(1-clear)*.43
            base_dusk=base_dusk*(1-night_coverage[:,:,None])+twilight*.43
        rgb['day'][offset:offset+16]=base_day.clip(0,255)
        rgb['dusk'][offset:offset+16]=base_dusk.clip(0,255)
    DESTINATION.mkdir(exist_ok=True,parents=True)
    for name,img in rgb.items(): Image.fromarray(img).save(DESTINATION/(name+'.webp'),quality=89,method=6)

if __name__=='__main__': bake()
