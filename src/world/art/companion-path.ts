import * as T from 'three'
import { Workshop, type Point } from './workshop'

// All paths in one garden share a single repeat of the stone inlay.
const borders = new WeakMap<Workshop,T.MeshStandardMaterial>()
function edging(w:Workshop) {
  const cached = borders.get(w)
  if (cached) return cached
  const canvas=document.createElement('canvas')
  canvas.width=96
  canvas.height=384
  const ctx=canvas.getContext('2d')!
  const oval=(x:number,y:number,a:number,b:number,color:string,r=0)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,a,b,r,0,Math.PI*2);ctx.fill()
  }
  for(const x of [9,87]){
    ctx.fillStyle='#976f4d';ctx.fillRect(x-4,0,8,canvas.height)
    ctx.fillStyle='#efcf90';ctx.fillRect(x-2,0,4,canvas.height)
  }
  ctx.lineWidth=4;ctx.strokeStyle='#7e8359';ctx.beginPath()
  for(let y=0;y<=canvas.height;y++)ctx.lineTo(48+10*Math.sin(y*Math.PI/96),y)
  ctx.stroke()
  for(const y of [48,144,240,336]){
    if(y===144){
      for(let i=0;i<5;i++){
        const r=i*2*Math.PI/5
        oval(48+16*Math.cos(r),y+16*Math.sin(r),14,11,'#d6937e',r)
      }
      oval(48,y,8,8,'#efbc6b')
    }else{
      const side=y%192===48?1:-1
      oval(48+side*5,y,9,25,side>0?'#90a167':'#758756',side*.73)
    }
  }
  const map=w.texture(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace
  map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  const mat=w.material(new T.MeshStandardMaterial({map,transparent:true,opacity:.78,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,roughness:.86}))
  borders.set(w,mat)
  return mat
}

// Only the two borders have geometry. Leave the dry stone between them bare.
export function companionPath(w:Workshop, parent:T.Group, route:Point[], width:number, endGap=1.38) {
  const curve=new T.CatmullRomCurve3(route.map(p=>new T.Vector3(...p)))
  const length=curve.getLength(), paved=length-endGap
  if(paved<=0)return
  const sections=route.length===3 && route.every(p=>p[0]===0) ? 1 : Math.ceil(paved*5)
  const repeats=Math.max(1,Math.round(paved/1.18))
  const vertices:number[]=[],uv:number[]=[],indices:number[]=[]
  for(let i=0;i<=sections;i++){
    const t=i/sections,u=t*paved/length
    const p=curve.getPointAt(u),v=curve.getTangentAt(u)
    for(const side of [-1,1]){
      const j=vertices.length/3
      for(const edge of [1,-1]){
        const offset=side*width*.443+edge*Math.min(.15,width*.039)
        vertices.push(p.x+v.z*offset,p.y+.006,p.z-v.x*offset)
        uv.push((1-side*edge)/2,1-t*repeats)
      }
      if(i)indices.push(j-4,j-3,j,j,j-3,j+1)
    }
  }
  const geo=w.geometry(new T.BufferGeometry())
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  const trim=new T.Mesh(geo,edging(w))
  trim.receiveShadow=true
  parent.add(trim)
}
