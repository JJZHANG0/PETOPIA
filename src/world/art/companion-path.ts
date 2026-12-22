import * as T from 'three'
import { Workshop, type Point } from './workshop'

// Draw a continuous strip in path coordinates. Increasing canvas Y follows travel.
export function companionPath(w:Workshop, parent:T.Group, route:Point[], width:number, endGap=1.38, patternOffset=0) {
  const curve=new T.CatmullRomCurve3(route.map(p=>new T.Vector3(...p)))
  const canvas=document.createElement('canvas')
  const length=curve.getLength(),end=1-endGap/length
  if(end<=0)return
  const sections=Math.min(4,Math.max(1,Math.round(length*end/4.8)))
  canvas.width=768;canvas.height=1024*sections
  const ctx=canvas.getContext('2d')!
  const oval=(x:number,y:number,a:number,b:number,color:string,r=0)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,a,b,r,0,Math.PI*2);ctx.fill()
  }
  for(const side of [-1,1]){
    const x=384+side*346
    for(const offset of [-30,30]){
      ctx.fillStyle='#975e38';ctx.fillRect(x+offset-4,0,8,canvas.height)
      ctx.fillStyle='#efc07a';ctx.fillRect(x+offset-2,0,4,canvas.height)
    }
    ctx.lineWidth=5;ctx.strokeStyle='#667340';ctx.beginPath()
    for(let y=0;y<=canvas.height;y++)ctx.lineTo(x+10*Math.sin(y*Math.PI/64),y)
    ctx.stroke()
    for(let y=32;y<canvas.height;y+=64){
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
  // Each short passage has its own gait and heading. Leave bare paving between them.
  const passages=[
    [[-1,246,168,.18],[1,280,342,.28],[-1,383,514,.23],[1,369,678,.06]],
    [[0,570,314,.32],[0,513,413,.27],[0,524,518,.15],[0,464,619,.36],[0,451,724,.04]],
    [[0,208,194,-.22],[-1,480,316,-.08],[0,256,342,-.34],[1,421,504,.04],[0,284,478,-.08]]
  ]
  for(let i=0;i<sections;i++)for(const [foot,x,y,angle] of passages[(i+patternOffset)%passages.length]){
    ctx.save()
    ctx.translate(x,i*1024+y)
    ctx.rotate(angle)
    if(foot){
      ctx.rotate(foot*.09)
      for(const [dy,a,b] of [[-31,17,15],[12,21,33]]){
        oval(0,dy,a+3,b+3,'#f7d791');oval(0,dy,a,b,'#754628')
      }
      for(let j=-5;j<35;j+=8)oval(0,j,14,1.6,'#dfab64')
    }else{
      for(const d of [2,0]){
        const ink=d?'#ffdc96':'#764322'
        oval(0,-7,15+d,11+d,ink)
        for(let k=0;k<4;k++)oval((k-1.5)*11,k===0||k===3?5:14,4.6+d,6+d,ink,(1.5-k)*.38)
      }
    }
    ctx.restore()
  }
  const map=w.texture(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const mat=w.material(new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,roughness:.76,side:T.DoubleSide}))
  const vertices:number[]=[],uv:number[]=[],indices:number[]=[]
  for(let i=0;i<=96;i++){
    const t=i/96,p=curve.getPointAt(t*end),v=curve.getTangentAt(t*end)
    for(const side of [1,-1]){
      vertices.push(p.x+v.z*side*width*.49,p.y+.009,p.z-v.x*side*width*.49)
      uv.push((1-side)/2,1-t)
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
