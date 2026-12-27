// node scripts/art/bake-round-boxwood.mjs
// Study 02, freestanding form. The clipped hedge uses a separate generator.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

const { abs, cos, sin, PI, max, min }=Math
const tau=2*PI,clamp=x=>max(0,min(1,x))
let seed=20943
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const between=(a,b)=>a+(b-a)*random()
const V=(...p)=>new T.Vector3(...p)
const radial=(a,r,y)=>V(r*cos(a),y,r*sin(a))
const up=V(0,1,0)

// A softly rounded, slightly obovate blade. The veins curve out from the
// midrib, tapering before the leaf margin. Reserve a white swatch for wood.
function leafMap(){
  const size=128,stride=1+size*2,scan=Buffer.alloc(size*stride)
  for(let i=0;i<size;i++)for(let j=0;j<size;j++){
    const t=clamp(((i+.5)/size-.055)/.89),u=(j+.5)/size/.875
    const x=(u-.5)/.431+.036*sin(t*tau),a=abs(x)
    const edge=sin(PI*t)**.55*(.75+.41*t)+.054*(1-t)
    const rib=clamp(1-a*27),vein=clamp(1-6*abs(sin(PI*(5.3*t-.96*a-.48*a*a))))
    const shine=clamp(1-abs(x+.46)*3)*sin(PI*t)
    const tone=.79+.113*t+.052*(1-a)+.065*shine+.19*rib+.077*vein+.11*clamp(1-24*(edge-a))
    const k=i*stride+1+j*2
    scan[k]=Math.round(clamp(tone)*255)
    scan[k+1]=Math.round(255*clamp(.5+min(t,1-t,edge-a)*56))
    if(u>=1)scan[k]=scan[k+1]=255
  }
  function chunk(type,data){
    const bytes=Buffer.alloc(12+data.length)
    bytes.writeUInt32BE(data.length);bytes.write(type,4);data.copy(bytes,8)
    bytes.writeUInt32BE(crc32(bytes.subarray(4,-4)),bytes.length-4)
    return bytes
  }
  const header=Buffer.alloc(13)
  header.writeUInt32BE(size);header.writeUInt32BE(size,4);header.set([8,4],8)
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))])
}

const positions=[],colors=[],normals=[],uv=[],indices=[]
function vertex(p,n,c,u=.938,v=.5){
  positions.push(...p.toArray())
  normals.push(...n.normalize().toArray())
  colors.push(...c.toArray().map(x=>Math.round(clamp(x)*255)),255)
  uv.push(Math.round(65535*u),Math.round(65535*v))
  return positions.length/3-1
}
const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d)
function branch(a,b,r,s,sides){
  const axis=b.clone().sub(a).normalize()
  const tangent=V().crossVectors(axis,abs(axis.y)>.9?V(1,0,0):up).normalize()
  const first=positions.length/3
  const bark=new T.Color(r>.006?0x724526:0x785132)
  for(let i=0;i<sides;i++){
    const n=tangent.clone().applyAxisAngle(axis,tau*i/sides)
    const color=bark.clone().multiplyScalar(between(.78,1.14))
    const p=a.clone().addScaledVector(n,r)
    if(a.y===0)p.y=0
    vertex(p,n,color)
    vertex(b.clone().addScaledVector(n,s),n,color.multiplyScalar(1.24))
    const h=first+2*i,k=first+2*((i+1)%sides)
    quad(h,k,k+1,h+1)
  }
}

// Four vertices per leaf. Varying normals roll over its midrib to catch
// directional light without additional subdivision or a second material.
function leaf(base,direction,length,color){
  const n=up.clone().addScaledVector(direction,-direction.y).normalize()
  n.applyAxisAngle(direction,between(-.83,.83))
  const side=V().crossVectors(direction,n),width=length*between(.305,.365)
  const start=base.clone().addScaledVector(direction,-length*.05)
  const end=base.clone().addScaledVector(direction,length*1.05)
  const first=positions.length/3
  for(const sign of [-1,1]){
    const normal=n.clone().addScaledVector(side,sign*.46)
    vertex(start.clone().addScaledVector(side,sign*width),normal.clone().addScaledVector(direction,-.22),
      color.clone().multiplyScalar(.80),.875*(.5+sign*.45),.04)
    vertex(end.clone().addScaledVector(side,sign*width),normal.addScaledVector(direction,.24),color,.875*(.5+sign*.45),.96)
  }
  quad(first,first+2,first+3,first+1)
}

// Several woody stems fan out at the soil line. Fork each into low, middle
// and upper leaders so the base stays open between the arching branches.
const fans=9,leaders=[]
for(let i=0;i<fans;i++){
  const a=tau*i/fans,root=radial(a,between(.018,.065),0)
  const fork=radial(a,between(.066,.098),between(.047,.093))
  branch(root,fork,.016,.011,6)
  for(const [r,y] of [[.239,.15],[.222,.297],[.126,.501]]){
    const p=radial(a+between(-.18,.18),r,y+between(-.04,.04))
    const elbow=fork.clone().lerp(p,.54).add(radial(a+.94,.028,y<.2?.003:-.018))
    branch(fork,elbow,.010,.007,5)
    branch(elbow,p,.007,.004,4)
    leaders.push(p)
  }
}

// Fibonacci spacing keeps the crown continuous from above. Low-frequency
// lobes and occasional longer shoots break the clipped outline at the tips.
const sprays=241,inside=[]
let leaves=0
for(let i=0;i<sprays;i++){
  const t=(i+.5)/sprays,a=i*2.399963+between(-.067,.067)
  const lobe=.019*cos(5*a-5*t)+.014*sin(3*a+9*t)+.012*cos(8*a+15*t)
  const extension=lobe+between(-.037,.035)+(random()<.18?.055:0)
  const r=.463*(4*t*(1-t))**.53*(1.19-.41*t)
  const angle=.065+1.46*t+between(-.21,.21)
  const axis=radial(a+between(-.41,.41),cos(angle),sin(angle))
  const tip=radial(a,r,.133+.761*t).addScaledVector(axis,extension)
  const span=min(.104+1.5*t,between(.153,.205)),base=tip.clone().addScaledVector(axis,-span)
  const leader=leaders.reduce((p,q)=>base.distanceToSquared(q)<base.distanceToSquared(p)?q:p)
  branch(leader,base,.004,.0024,3)
  branch(base,tip,.0025,.0014,3)
  if(t>.21&&t<.92)inside.push({leader,base,axis})
  const radialAxis=V().crossVectors(axis,up).normalize().applyAxisAngle(axis,tau*random())
  const flush=between(.28,1)*clamp(.25+1.4*t),pairs=6
  for(let j=0;j<pairs;j++){
    const f=j/(pairs-1)
    const node=base.clone().lerp(tip,f)
    const fresh=flush*clamp((f-.58)*2.55)
    const color=new T.Color(0x3c6421).lerp(new T.Color(0x709138),.24+.63*f)
      .lerp(new T.Color(0xc5db36),fresh).multiplyScalar(between(.77,1.13)*(.72+.31*t))
    const length=between(.059,.076)*(1-.29*fresh)
    for(const sign of [-1,1]){
      const dir=axis.clone().multiplyScalar(between(.26,.76)+.74*fresh)
        .addScaledVector(radialAxis,sign).addScaledVector(up,between(.06,.32)).normalize()
      leaf(node,dir,length*between(.92,1.08),color)
      leaves++
    }
    radialAxis.applyAxisAngle(axis,PI*.5+between(-.19,.19))
  }
}
// Larger, darker older leaves close the gaps between neighbouring sprays.
for(const {leader,base,axis} of inside){
  const node=leader.clone().lerp(base,between(.40,.86))
  const side=V().crossVectors(axis,up).normalize().applyAxisAngle(axis,between(-.9,.9))
  for(const sign of [-1,1]){
    const dir=axis.clone().multiplyScalar(.42).addScaledVector(side,sign).addScaledVector(up,.4).normalize()
    leaf(node,dir,between(.074,.094),new T.Color(0x3c6227).multiplyScalar(between(.56,.87)))
    leaves++
  }
}
const geometry=new T.BufferGeometry()
geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
geometry.setAttribute('color',new T.Uint8BufferAttribute(colors,4,true))
geometry.setAttribute('uv',new T.Uint16BufferAttribute(uv,2,true))
geometry.setIndex(indices)
geometry.computeBoundingBox()
const scale=1/geometry.boundingBox.max.y
geometry.scale(scale,scale,scale)
assert.equal(geometry.boundingBox.min.y,0)
assert.equal(geometry.boundingBox.max.y,1)
const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.66,alphaTest:.39})
const model=new T.Mesh(geometry,material)
model.name='boxwood'
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const exporter=new GLTFExporter().register(writer=>({
  afterParse(){
    const json=writer.json
    json.materials[0].pbrMetallicRoughness.baseColorTexture={index:0}
    json.textures=[{source:0}]
    writer.pending.push(writer.processBufferViewImage(new Blob([leafMap()])).then(bufferView=>{
      json.images=[{mimeType:'image/png',bufferView}]
    }))
  }
}))
const bytes=new Uint8Array(await exporter.parseAsync(model,{binary:true}))
const folder='public/assets/gardens/botanical'
mkdirSync(folder,{recursive:true})
writeFileSync(folder+'/boxwood.glb',bytes)
console.log('boxwood',{leaves,faces:indices.length/3,vertices:positions.length/3,bytes:bytes.length,
  size:geometry.boundingBox.getSize(V()).toArray()})
