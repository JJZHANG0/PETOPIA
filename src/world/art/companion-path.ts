import * as T from 'three'
import { Workshop, type Point } from './workshop'

// Draw one repeating strip in path coordinates. Increasing canvas Y follows travel.
export function companionPath(w:Workshop, parent:T.Group, route:Point[], width:number) {
  const curve=new T.CatmullRomCurve3(route.map(p=>new T.Vector3(...p)))
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=1024
  const ctx=canvas.getContext('2d')!
  const oval=(x:number,y:number,a:number,b:number,color:string,r=0)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,a,b,r,0,Math.PI*2);ctx.fill()
  }
  for(const side of [-1,1]){
    const x=384+side*346
    for(const offset of [-30,30]){
      ctx.fillStyle='#975e38';ctx.fillRect(x+offset-4,0,8,1024)
      ctx.fillStyle='#efc07a';ctx.fillRect(x+offset-2,0,4,1024)
    }
    ctx.lineWidth=5;ctx.strokeStyle='#667340';ctx.beginPath()
    for(let y=0;y<=1024;y++)ctx.lineTo(x+10*Math.sin(y*Math.PI/64),y)
    ctx.stroke()
    for(let y=32;y<1024;y+=64){
      const sign=y%128===32?1:-1
      if(y%256===32){
        for(let i=0;i<5;i++){
          const r=i*2*Math.PI/5
          oval(x+14*Math.cos(r),y+14*Math.sin(r),13,10,'#b16a57',r)
          oval(x+14*Math.cos(r),y+14*Math.sin(r)-2,12,9,'#faaba0',r)
        }
        oval(x,y,7,7,'#ffcd59')
      }else oval(x,y,8,21,sign>0?'#799149':'#59783e',sign*.73)
    }
  }
  // Left and right heels alternate, with two shorter paw steps per stride.
  for(let i=0;i<4;i++){
    const s=i%2?1:-1,y=128+i*256
    ctx.save();ctx.translate(296+s*25,y);ctx.rotate(-s*.12)
    for(const [dy,a,b] of [[-31,17,15],[12,21,33]]){
      oval(0,dy,a+3,b+3,'#f7d791');oval(0,dy,a,b,'#754628')
    }
    for(let j=-5;j<35;j+=8)oval(0,j,14,1.6,'#dfab64')
    ctx.restore()
    for(const step of [-1,1]){
      const x=468+step*16,v=y+step*56
      for(const d of [2,0]){
        const ink=d?'#ffdc96':'#764322'
        oval(x,v-7,15+d,11+d,ink)
        for(let k=0;k<4;k++)oval(x+(k-1.5)*11,v+(k===0||k===3?5:14),4.6+d,6+d,ink,(1.5-k)*.38)
      }
    }
  }
  const map=w.texture(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.wrapT=T.RepeatWrapping
  const mat=w.material(new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,roughness:.76,side:T.DoubleSide}))
  const vertices:number[]=[],uv:number[]=[],indices:number[]=[]
  const length=curve.getLength(),end=1-1.38/length
  const repeats=Math.round((length-1.38)/3.65)
  for(let i=0;i<=96;i++){
    const t=i/96,p=curve.getPointAt(t*end),v=curve.getTangentAt(t*end)
    for(const side of [1,-1]){
      vertices.push(p.x+v.z*side*width*.49,p.y+.009,p.z-v.x*side*width*.49)
      uv.push((1-side)/2,1-t*repeats)
    }
    const j=2*i
    if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
  }
  const geo=w.geometry(new T.BufferGeometry())
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  const trail=new T.Mesh(geo,mat);trail.receiveShadow=true;parent.add(trail)
}
