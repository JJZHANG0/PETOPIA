import * as T from 'three'
import { Workshop, buffered } from './workshop'

export function cityWater(w:Workshop) {
  const c=document.createElement('canvas');c.width=128;c.height=256
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#7ebbd2';ctx.fillRect(0,0,128,256)
  for(let i=0;i<420;i++){
    const x=w.rng()*128,y=w.rng()*256,width=.4+w.rng()*2.4,h=12+w.rng()*98
    ctx.fillStyle='rgba(231,251,255,'+(.06+w.rng()*.38)+')'
    ctx.fillRect(x,y,width,h);ctx.fillRect(x,y-256,width,h)
  }
  const map=w.texture(new T.CanvasTexture(c));map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  const flow=w.material(new T.MeshPhysicalMaterial({map,roughness:.20,metalness:.10,clearcoat:.7,
    clearcoatRoughness:.24,side:T.DoubleSide}))
  return {flow, update(elapsed:number){map.offset.y=(elapsed*.37)%1}}
}

export function terracedFalls(w:Workshop,g:T.Group,material:T.Material) {
  const moss=['#81a16c','#8ea577','#799367']
  const flows=[[2.81,4.15,-15.2,2.16,1.46],[2.82,2.73,-13.73,2.33,1.30],[2.80,1.49,-12.2,2.52,1.25]]
  for(let i=0;i<flows.length;i++){
    const [x,y,z,wide,drop]=flows[i],radius=2.13+.26*i
    w.put(g,w.disc,w.stone,'#b2ad98',[x,y*.48,z-1.23],[radius*2,y*.96,radius*1.77])
    w.put(g,w.disc,w.grass,moss[i],[x,y-.045,z-1.23],[radius*2.01,.11,radius*1.78])
    w.put(g,w.disc,w.water,'#d6f0e6',[x,y+.045,z-.83],[wide*1.36,.095,2.41])
    const verts:number[]=[],uv:number[]=[],idx:number[]=[]
    for(let j=0;j<=12;j++)for(let k=0;k<=17;k++){
      const t=j/12,s=k/17
      verts.push((s-.5)*wide*(.92+t*.12),-t*t*drop,.48*Math.sin(t*Math.PI*.5)+.069*Math.cos(s*22))
      uv.push(s*1.7,1-t)
      if(j&&k){const b=j*18+k,p=b-18;idx.push(p-1,b-1,p,p,b-1,b)}
    }
    w.put(g,w.geometry(buffered(verts,idx,undefined,uv)),material,'#ffffff',[x,y+.095,z+.25],[1,1,1],undefined,false)
    for(let j=0;j<10;j++){
      const a=j*Math.PI*.2,dx=Math.cos(a)*(radius-.12),dz=Math.sin(a)*(radius*.48)
      if(Math.abs(dx)<wide*.57&&dz>.05)continue
      w.put(g,w.orb,w.rough,moss[j%3],[x+dx,y+.13,z-.79+dz],[.73,.42,.60],undefined,false)
    }
  }
  w.put(g,w.disc,w.water,'#daeede',[2.8,.035,-11.47],[4.1,.08,2.15],undefined,false)
}
