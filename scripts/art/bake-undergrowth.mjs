// Node 24, from the repository root. Standalone, unit-height specimens for
// close views. The distant, batched Flora V3 ground cover is unchanged.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

const { cos, sin, PI, abs, min, max } = Math
const V = (...p) => new T.Vector3(...p)
const radial = (a,r,h=0) => V(cos(a)*r,h,sin(a)*r)
const clamp = t => max(0,min(1,t))
const mix = (a,b,t) => a.clone().lerp(b,t)
const sample = (n,fn) => Array.from({length:n},(_,i)=>fn(i))
const color = hex => new T.Color(hex)
const output = 'public/assets/gardens/botanical'

// A small two-channel PNG. The fern uses the opaque strip on the left for
// stems and the remainder for a scalloped, veined, translucent-looking fan.
function texture(fern) {
  const width=fern?128:64, height=128, stride=1+width*2
  const scan=Buffer.alloc(height*stride)
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const u=(i+.5)/width, t=(j+.5)/height, k=j*stride+1+2*i
    let light=1, alpha=1
    if(fern && u>.075) {
      const x=(u-.54)/.425
      const a=Math.atan2(x,t), r=Math.hypot(t,x*.77)
      const angle=abs(a)
      const lobes=.5+.5*cos(17*a)
      const teeth=.5+.5*cos(79*a)
      const edge=.98-.20*angle**2-.055*(1-lobes)**2-.017*teeth
      const width=.98*t**.88+.35*t*t
      const margin=min(edge-r,width-abs(x))
      alpha=clamp(.5+margin*64)
      const vein=clamp(1-4*abs(sin(19*a+.6*sin(5*a)*r)))
      const fine=cos(121*a+1.3*sin(12*a)*r)
      light=.84+.105*r+.105*vein+.026*fine+.02*lobes
    } else if(!fern) {
      const x=abs(u-.5)*2
      const fibre=sin(98*u+.23*sin(t*9))+.52*cos(212*u+2*t)
      light=.81+.04*fibre+.15*clamp(1-19*x)+.09*x**7+.045*sin(21*u+t*2)
    }
    scan[k]=Math.round(255*clamp(light))
    scan[k+1]=Math.round(255*alpha)
  }
  function chunk(type,data) {
    const block=Buffer.alloc(12+data.length)
    block.writeUInt32BE(data.length); block.write(type,4); data.copy(block,8)
    block.writeUInt32BE(crc32(block.subarray(4,-4)),block.length-4)
    return block
  }
  const header=Buffer.alloc(13)
  header.writeUInt32BE(width); header.writeUInt32BE(height,4); header.set([8,4],8)
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))])
}

function geometry(name) {
  let seed = name==='grass'?26012:15009
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const positions=[], colors=[], uvs=[], indices=[]
  function vertex(p,c,u=.037,v=.5) {
    positions.push(p.x,p.y,p.z)
    colors.push(...c.toArray().map(x=>Math.round(255*clamp(x))),255)
    uvs.push(Math.round(u*65535),Math.round(v*65535))
    return positions.length/3-1
  }
  function quad(a,b,c,d) { indices.push(a,b,c,a,c,d) }

  function fern() {
    const ebony=color(0x35251f), umber=color(0x574933)
    // Triangular cross-sections keep the wiry black stipes visible edge-on.
    function stipe(points,a) {
      const width=radial(a+PI/2,1)
      points.forEach((p,i)=>{
        const t=i/(points.length-1), r=.0033-.00245*t
        const axis=points[min(i+1,points.length-1)].clone().sub(points[max(0,i-1)]).normalize()
        const across=axis.clone().cross(width).normalize()
        const start=positions.length/3
        for(let k=0;k<3;k++){
          const angle=k*2*PI/3
          const q=p.clone().addScaledVector(width,r*cos(angle)).addScaledVector(across,r*sin(angle))
          if(!i)q.y=0
          vertex(q,mix(ebony,umber,t*t))
        }
        if(i)for(let k=0;k<3;k++){
          const l=start+k, h=start+(k+1)%3
          quad(l-3,h-3,h,l)
        }
      })
    }

    function fan(p,dir,normal,len,tint) {
      const w=dir.clone().cross(normal).normalize().multiplyScalar(len*.69)
      for(const t of [0,.53,1]){
        const mid=p.clone().addScaledVector(dir,t*len).addScaledVector(normal,.16*len*sin(t*PI))
        const c=tint.clone().multiplyScalar(.72+.36*t)
        const k=vertex(mid.clone().sub(w),c,.115,.01+.98*t)
        vertex(mid.add(w),c,.965,.01+.98*t)
        if(t)quad(k-2,k-1,k+1,k)
      }
    }

    function frond(a,reach,height,bow) {
      const root=radial(a,.008+.027*rand())
      const twist=(rand()-.5)*.62
      const points=sample(15,i=>{
        const t=i/14
        return root.clone().add(radial(a+twist*(t-.4),reach*(.30*t+.70*t*t),height*t+bow*t*(1-t)))
      })
      stipe(points,a)
      const tilt=rand()-.5+(height>.87 ? 1.29 : 0)
      const green=mix(color(0x79a336),color(0xbcdc57),.12+.61*height+.22*rand())
      // Opposite pinnae alternate slightly along the arch, tapering at its tip.
      for(let i=4;i<14;i++){
        const direction=points[i+1].clone().sub(points[i-1]).normalize()
        const side=radial(a+PI/2,1).applyAxisAngle(direction,tilt+.38*sin(i*.54+a))
        const normal=side.clone().cross(direction).normalize()
        const size=(.82+.18*rand())*(1-.46*((i-4)/9)**2)
        const sign=i%2?-1:1
        const rib=direction.clone().multiplyScalar(.63).addScaledVector(side,sign*.78).normalize()
        const width=rib.clone().cross(normal).normalize()
        const end=points[i].clone().addScaledVector(rib,.106*size)
        const start=vertex(points[i].clone().addScaledVector(width,-.0015),ebony)
        vertex(points[i].clone().addScaledVector(width,.0015),ebony)
        vertex(end.clone().addScaledVector(width,.0008),umber)
        vertex(end.clone().addScaledVector(width,-.0008),umber)
        quad(start,start+1,start+2,start+3)
        for(let j=0;j<4;j++){
          const p=mix(points[i],end,[.25,.51,.76,1][j])
          const turn=j===3?0:(j%2?1:-1)*sign*(1.08-.11*j)
          const dir=rib.clone().applyAxisAngle(normal,turn).addScaledVector(normal,.22*(rand()-.5)).normalize()
          const c=green.clone().multiplyScalar(.80+.36*rand())
          fan(p,dir,normal,(.048+.014*rand())*size,c)
        }
      }
      const tip=points[14].clone().sub(points[13]).normalize()
      const normal=radial(a+PI/2,1).applyAxisAngle(tip,tilt+.38*sin(14*.54+a)).cross(tip).normalize()
      fan(points[14],tip,normal,.043,green)
    }
    for(let i=0;i<18;i++){
      const a=i*2.39996+.21*rand()
      if(i<3) frond(a,.075+i*.072,.94-i*.095,.39+.16*rand())
      else if(i<8) frond(a,.30+.15*rand(),.52+.17*rand(),.78+.15*rand())
      else if (i<15) frond(a,.35+.17*rand(),.215+.20*rand(),.88+.19*rand())
      else frond(a,.24+.10*rand(),.105+.145*rand(),.49+.09*rand())
    }
  }

  function grass() {
    // A single rooted tuft, not a grid tile. Each blade has a raised midrib,
    // a warm sheath, a small twist and one shared vertex at the pointed end.
    const blades=[
      [.10,.23,.99,.28], [3.32,.29,.89,.34], [1.34,.30,.81,.37],
      [4.89,.36,.73,.52], [2.56,.52,.64,.72], [.06,.49,.63,.60],
      [3.56,.43,.45,.72], [2.14,.41,.51,.70], [5.64,.39,.45,.77],
      [.78,.48,.36,.92], [4.36,.37,.34,.68], [2.97,.41,.34,.89]
    ]
    const steps=14
    for(const [a,reach,height,bow] of blades) {
      const root=radial(a,.008+.025*rand())
      const hue=mix(color(0x789327),color(0xc1c849),rand()*.70)
      const width=.025+.013*rand(), roll=(rand()-.5)*1.12
      const twist=(a>PI?-1:1)*(.19+.96*cos(a)**2)
      const at=t=>root.clone().add(radial(a+.12*sin(PI*t+a),reach*(.29*t+.71*t*t),height*t+bow*t*(1-t)))
      for(let j=0;j<=steps;j++){
        const t=j/steps
        const axis=at(t+.001).sub(at(t-.001)).normalize()
        const across=radial(a+PI/2,1).applyAxisAngle(axis,twist+roll*(t-.38))
        const ridge=across.clone().cross(axis).normalize()
        const span=width*(.48+.65*sin(PI*t))*(1-t**3)**.78
        const pigment=t===0 ? color(0xc7ae5b) : hue.clone().multiplyScalar(.45+.79*t)
        const mid=at(t)
        if(j===steps) {
          const tip=vertex(mid,pigment,.50,.99)
          indices.push(tip-3,tip-2,tip,tip-2,tip-1,tip)
          break
        }
        const first=positions.length/3
        for(const s of [-1,0,1]) {
          const p=mid.clone().addScaledVector(across,span*s).addScaledVector(ridge,s?0:span*.22)
          if(!j)p.y=0
          vertex(p,pigment.clone().multiplyScalar(s===0?1.26:s===1?.85:1),.50+s*.48,.01+.98*t)
        }
        if(j)for(let i=first;i<=first+1;i++)quad(i-3,i-2,i+1,i)
      }
    }
  }

  if(name==='grass')grass()
  else fern()
  const result=new T.BufferGeometry()
  result.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  result.setAttribute('uv',new T.Uint16BufferAttribute(uvs,2,true))
  result.setAttribute('color',new T.Uint8BufferAttribute(colors,4,true))
  result.setIndex(indices)
  result.computeBoundingBox()
  result.translate(0,-result.boundingBox.min.y,0)
  result.scale(...Array(3).fill(1/result.boundingBox.max.y))
  result.computeVertexNormals()
  assert([...result.attributes.normal.array].every(Number.isFinite))
  return result
}

globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
mkdirSync(output,{recursive:true})
for(const name of ['maidenhair','grass']){
  const fern=name==='maidenhair'
  const geo=geometry(name)
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:fern?.4:0,roughness:.78}))
  mesh.name=name
  const exporter=new GLTFExporter().register(writer=>({
    afterParse(){
      writer.json.materials[0].pbrMetallicRoughness.baseColorTexture={index:0}
      writer.json.textures=[{source:0}]
      writer.pending.push(writer.processBufferViewImage(new Blob([texture(fern)])).then(bufferView=>{
        writer.json.images=[{mimeType:'image/png',bufferView}]
      }))
    }
  }))
  const bytes=new Uint8Array(await exporter.parseAsync(mesh,{binary:true}))
  writeFileSync(output+'/'+name+'.glb',bytes)
  console.log({name,triangles:geo.index.count/3,vertices:geo.attributes.position.count,bytes:bytes.length,bounds:geo.boundingBox})
}
