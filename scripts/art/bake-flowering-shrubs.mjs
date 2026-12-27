// Node 24, from the repository root. Re-index the four Flora V3 studies by
// botanical part so the simplifier never prunes whole sprays, petioles or leaves.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

const studies=[
  ['13-落新妇','astilbe',400,1920],
  ['20-马醉木','pieris',432,243],
  ['21-金焰绣线菊','spirea',1134,504],
  ['22-花叶六道木','abelia',378,123],
]
const output='public/assets/gardens/botanical'
const {sin,cos,abs,min,max,PI}=Math
const clamp=t=>max(0,min(1,t)), fract=t=>t-Math.floor(t)
const V=(...p)=>new T.Vector3(...p)
const midpoint=(a,b)=>a.clone().lerp(b,.5)
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const tone=(color,k)=>color.clone().multiplyScalar(k)

// Left half of a 256px atlas: a toothed or smooth blade with paired oblique
// veins. The stem and bell UVs sample the opaque white patch at top right.
function blade(x,t,kind){
  const a=abs(x),phase=fract(t*12+.08*sin(t*21)+(x<0?.19:0))
  const tooth=kind==='astilbe'?.135:kind==='spirea'?.078:0
  const width=Math.pow(max(0,sin(PI*t)),.81)*(1-tooth*(1-phase))
  const margin=width-a
  const veinT=t-a*.14-a*a*.045
  const veins=abs(fract(veinT*7+(x<0?.23:0))-.5)
  const ribs=clamp(1-veins*24)*.32+clamp(1-a*35)*.79
  const fleck=.023*sin(18*x+cos(t*45))+.022*cos(49*t+5*x)+.035*cos(veinT*44)
  const light=clamp(.35+.25*t+fleck+.12*(1-a)+ribs)
  let rgb=mix([169,187,165],[255,255,249],light)
  if(kind==='abelia'){
    const stripe=.135+.043*sin(t*36+2*x)+.026*cos(t*53-2*x)
    rgb=mix([41,75,34],[138,180,72],light)
    rgb=mix(rgb,[255,228,143],clamp((stripe-margin)*33+.5))
    rgb=mix(rgb,[231,215,123],ribs*.64)
  }
  return [...rgb,255*clamp(.5+min(t,1-t,margin)*48)]
}

// Small V3 blossoms share a floret outline. Its five lobes, warm centre and
// filaments remain visible without retaining 32-36 faces for every tiny flower.
function floret(x,y,white){
  const radius=Math.hypot(x,y),angle=Math.atan2(y,x)
  const edge=.78+.20*cos(5*angle)+.018*sin(10*angle)
  const vein=.05*sin(angle*15+radius*1.5)
  const center=clamp((.22-radius)*16)
  const filament=clamp(1-abs(sin(angle*6))*5)*clamp((.54-radius)*18)
  let rgb=mix(white?[231,189,114]:[180,34,68],white?[255,254,239]:[255,169,202],clamp(.12+1.06*radius+vein))
  rgb=mix(rgb,[224,134,32],max(center,filament*.83))
  return [...rgb,255*clamp((edge-radius)*36+.5)]
}
function atlas(kind){
  const side=256, stride=1+side*4
  const scan=Buffer.alloc(stride*side)
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const u=(x+.5)/side,v=(y+.5)/side
    const rgba=u<.5?blade((u-.25)/.20,(v-.06)/.88,kind)
      :v>.42&&(kind==='astilbe'||kind==='spirea')?floret((u-.75)/.202,(v-.70)/.202,kind==='astilbe')
      :[255,255,255,255]
    scan.set(rgba.map(c=>Math.round(clamp(c/255)*255)),y*stride+1+4*x)
  }
  function chunk(type,data){
    const bytes=Buffer.alloc(12+data.length)
    bytes.writeUInt32BE(data.length);bytes.write(type,4);data.copy(bytes,8)
    bytes.writeUInt32BE(crc32(bytes.subarray(4,-4)),bytes.length-4)
    return bytes
  }
  const header=Buffer.alloc(13)
  header.writeUInt32BE(side);header.writeUInt32BE(side,4);header.set([8,6],8)
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))])
}

// The archived exporter emits disjoint, consecutive vertex runs. Each run
// starts at a new index range, even where a flower touches its parent twig.
function partsOf(g){
  const list=[],ids=g.index.array
  let end=-1
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2],first=min(a,b,c)
    if(first>end)list.push({start:first,faces:0})
    const part=list.at(-1)
    end=max(end,a,b,c)
    part.faces++
    part.count=end-part.start+1
  }
  return list
}

function bake(g,kind,expectedLeaves,expectedFlowers){
  const positions=[],colors=[],uv=[],indices=[]
  const point=i=>V().fromBufferAttribute(g.attributes.position,i)
  const pigment=i=>new T.Color().fromBufferAttribute(g.attributes.color,i)
  const white=new T.Color(0xffffff)
  const vertex=(p,c,u=.76,v=.20)=>{
    positions.push(p.x,p.y,p.z)
    colors.push(...c.toArray().map(k=>Math.round(255*clamp(k))),255)
    uv.push(Math.round(65535*u),Math.round(65535*v))
    return positions.length/3-1
  }
  const triangle=(a,b,c)=>indices.push(a,b,c)
  const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d)
  let leaves=0,flowers=0
  const parts=partsOf(g)
  function stem({start,count}){
    const n=count/2,sides=n===6?4:3
    const a=V(),b=V()
    for(let i=0;i<n;i++){
      a.add(point(start+i*2));b.add(point(start+i*2+1))
    }
    a.divideScalar(n);b.divideScalar(n)
    const axis=b.clone().sub(a).normalize()
    const first=positions.length/3
    for(let k=0;k<sides;k++)for(let tip=0;tip<=1;tip++){
      const center=tip?b:a
      const spoke=point(start+tip).sub(center).applyAxisAngle(axis,k*2*PI/sides)
      const tint=pigment(start+tip)
      if(kind==='pieris'||kind==='spirea')tint.lerp(new T.Color(n===3?0x9b8133:0x5e513b),.46)
      if(kind==='astilbe')tint.lerp(new T.Color(0x8c7940),.45)
      vertex(center.clone().addScaledVector(spoke,sides===3?1.16:1.07),tint)
    }
    for(let k=0;k<sides;k++){
      const l=first+2*k,r=first+2*((k+1)%sides)
      quad(l,r,r+1,l+1)
    }
    return {a,b}
  }

  function leaf(start){
    leaves++
    const cream=kind==='abelia'
    const color=i=>{
      const c=pigment(start+i)
      if(cream)return tone(white,min(1,.55+c.g*1.15))
      return tone(c,kind==='astilbe'?1.02:1.12)
    }
    // Both original pointed ends have three coincident vertices. Weld those
    // tips, keep the roll of each side and preserve the raised midrib.
    const base=vertex(point(start+1),color(1),.25,.06)
    const edge=(row,side)=>{
      const j=3*row+1
      const p=point(start+j).lerp(point(start+j+side),kind==='astilbe'?1.13:1.06)
      return vertex(p,color(cream?j:j+side),.25+side*.20,.06+row*.88/3)
    }
    const outline=[base,edge(1,-1),edge(2,-1),vertex(point(start+10),color(10),.25,.94),edge(2,1),edge(1,1)]
    const middle=vertex(midpoint(point(start+4),point(start+7)),color(4).lerp(color(7),.5),.25,.50)
    for(let i=0;i<outline.length;i++)triangle(middle,outline[i],outline[(i+1)%outline.length])
  }

  // Fit a shallow flower to the original pistil axis and first petal. Each
  // spray retains its authored size, tilt, attachment and random rotation.
  function blossom(start,tip,branch){
    flowers++
    const center=midpoint(point(start),point(start+1))
    const axis=point(tip+1).sub(point(tip)).normalize()
    const radial=midpoint(point(start+4),point(start+5)).sub(center)
    const depth=radial.dot(axis)
    radial.addScaledVector(axis,-depth).multiplyScalar(kind==='spirea'?1.13:1.09)
    const cross=axis.clone().cross(radial)
    const color=tone(white,.83+.17*fract(start*.678351))
    if(kind==='astilbe' && center.y>branch.b.y-.013 && fract(start*.863)<.46)
      color.lerp(new T.Color(0xff997c),.49)
    // Folding a pair of opposite lobes keeps the bloom visible edge-on.
    const corner=(x,y)=>vertex(center.clone().addScaledVector(axis,depth*(kind==='spirea'?.92:x===y?.04:1.56))
        .addScaledVector(radial,x).addScaledVector(cross,y),
      color,.75+x*.202,.70+y*.202)
    const corners=[corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)]
    if(kind==='spirea'){
      const middle=vertex(center,color,.75,.70)
      for(let i=0;i<4;i++)triangle(middle,corners[i],corners[(i+1)%4])
    }else quad(...corners)
    const stemPoint=new T.Line3(branch.a,branch.b).closestPointToPoint(center,true,V())
    if(kind==='spirea'||stemPoint.distanceTo(center)>.0109){
      const side=radial.clone().setLength(kind==='spirea'?.00165:.00086)
      const twig=new T.Color(kind==='spirea'?0x875934:0xb29948)
      triangle(vertex(stemPoint.clone().add(side),twig),vertex(stemPoint.clone().sub(side),twig),vertex(center,twig))
    }
  }

  function bell(start){
    flowers++
    const pink=kind==='abelia'
    const ring=(row,slots,width,tint)=>{
      const pivot=V()
      for(let i=0;i<15;i++)pivot.add(point(start+15*row+i))
      pivot.divideScalar(15)
      return slots.map(i=>vertex(pivot.clone().lerp(point(start+15*row+i),width),new T.Color(tint)))
    }
    // Join unequal rings in angular order, including the five extended
    // tips of Abelia and the narrow lip at the end of each Pieris bell.
    const join=(top,bottom)=>{
      const n=top.length,m=bottom.length
      let i=0,j=0
      while(i<n||j<m){
        const a=top[i%n],b=bottom[j%m]
        if((i+1)*m<(j+1)*n)triangle(a,b,top[++i%n])
        else triangle(a,b,bottom[++j%m])
      }
    }
    const five=[0,3,6,9,12],three=[0,5,10]
    if(pink){
      const upper=ring(0,five,1.08,0xb8363c)
      const mid=ring(3,five,.98,0xffb1c8)
      const rim=ring(4,[0,1,3,4,6,7,9,10,12,13],1.02,0xffe6ec)
      join(upper,mid);join(mid,rim)
      const end=midpoint(point(start+60),point(start+68))
      const length=point(start).y-end.y
      for(const sign of [-1,1]){
        const origin=end.clone().add(V(0,.23*length,0))
        const stamen=end.clone().add(V(.093*sign,-.15,.037*sign).multiplyScalar(length))
        const tip=new T.Color(0xffbc36)
        triangle(vertex(origin,white),vertex(stamen,tip),vertex(stamen.clone().add(V(.035,.02,.018).multiplyScalar(length)),tip))
      }
    }else{
      const neck=ring(0,three,1.23,0xb1a25e)
      const upper=ring(1,five,1.1,0xfff4d7)
      const lower=ring(3,five,1.32,0xfff8e6)
      const lip=ring(4,three,1.32,0xe6c77d)
      join(neck,upper);join(upper,lower);join(lower,lip)
    }
  }

  let branch
  for(let i=0;i<parts.length;i++){
    const part=parts[i],{start,faces,count}=part
    if(count===12&&faces===12)leaf(start)
    else if(count===75&&faces===120)bell(start)
    else if(count===6&&faces===4){
      const petals=kind==='astilbe'?4:5
      for(let j=0;j<petals;j++)assert.equal(parts[i+j].faces,4)
      const pistil=parts[i+=petals]
      assert.equal(pistil.faces,16)
      blossom(start,pistil.start,branch)
    }else if(count===9&&faces===8){
      const c=new T.Color(0xb24b39)
      triangle(vertex(point(start+3),c),vertex(point(start+5),c),vertex(point(start+7),c))
    }else{
      assert([7,13,16].includes(faces),'Unexpected V3 topology')
      branch=stem(part)
    }
  }
  assert.equal(leaves,expectedLeaves)
  assert.equal(flowers,expectedFlowers)
  const result=new T.BufferGeometry()
  result.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  result.setAttribute('color',new T.Uint8BufferAttribute(colors,4,true))
  result.setAttribute('uv',new T.Uint16BufferAttribute(uv,2,true))
  result.setIndex(indices)
  result.computeBoundingBox()
  const box=result.boundingBox
  result.translate(0,-box.min.y,0)
  const scale=1/result.boundingBox.max.y
  result.scale(scale,scale,scale)
  result.computeVertexNormals()
  const normals=result.attributes.normal
  for(let i=0;i<normals.count;i++)assert(V().fromBufferAttribute(normals,i).length()>.99,'Collapsed face')
  return result
}

globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
mkdirSync(output,{recursive:true})
for(const [source,kind,leaves,flowers] of studies){
  const file=readFileSync('design/flora-v3/'+source+'.glb')
  const doc=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
  const original=doc.scene.children[0].geometry
  const geometry=bake(original,kind,leaves,flowers)
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82,alphaTest:.34})
  const model=new T.Mesh(geometry,material)
  model.name=kind
  const exporter=new GLTFExporter().register(writer=>({
    afterParse(){
      const json=writer.json
      json.materials[0].pbrMetallicRoughness.baseColorTexture={index:0}
      json.textures=[{source:0}]
      writer.pending.push(writer.processBufferViewImage(new Blob([atlas(kind)])).then(bufferView=>{
        json.images=[{mimeType:'image/png',bufferView}]
      }))
    }
  }))
  const bytes=new Uint8Array(await exporter.parseAsync(model,{binary:true}))
  writeFileSync(output+'/'+kind+'.glb',bytes)
  console.log(kind,{source:original.index.count/3,faces:geometry.index.count/3,vertices:geometry.attributes.position.count,
    leaves,flowers,bytes:bytes.length})
}
