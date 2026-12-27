// Node 24, from the project root. Rebuild both archived tree studies, or pass
// "zelkova" or "evergreen" to bake a single unit-height game asset.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

const { abs, cos, sin, PI, min, max } = Math
const tau = 2*PI, clamp = t => min(1,max(0,t))
const V = (...p) => new T.Vector3(...p)
const mix = (p,q,t) => p.clone().lerp(q,t)
const radial = (a,d,h=0) => V(cos(a)*d,h,sin(a)*d)
const up = V(0,1,0)
const array = (n,fn) => Array.from({length:n},(_,i)=>fn(i))
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const outputs=process.argv.slice(2)
for (const name of outputs.length ? outputs : ['evergreen','zelkova']) {
  assert(['evergreen','zelkova'].includes(name),'Expected evergreen or zelkova')
  await bake(name)
}
async function bake(name) {
  const zelkova=name==='zelkova'
  let seed = zelkova ? 808081 : 121210
  const random = () => (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296

  // Read the archived generator's trunk, roots, leaders, forks and terminal sprays.
  // Preserve the direction, size, roll and pigment samples of its individual leaves.
  const bytes = readFileSync(zelkova ? 'design/flora-v3/08-榉树.glb' : 'design/flora-v3/12-常绿阔叶树.glb')
  const {scene} = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  const g = scene.getObjectByName(zelkova ? 'PETOPIA_8' : 'PETOPIA_12').geometry
  assert.equal(g.index.count,42527*3)
  let cursor = 0
  const point = i => V().fromBufferAttribute(g.attributes.position,i).multiplyScalar(zelkova ? 1/6 : .2)
  function stem(n=6) {
    const a = V(), b = V()
    for (let i=0;i<n;i++) { a.add(point(cursor++)); b.add(point(cursor++)) }
    a.divideScalar(n); b.divideScalar(n)
    return {a,b,r:a.distanceTo(point(cursor-2))}
  }
  function leaf() {
    const delta = point(cursor+7).sub(point(cursor+1))
    const edge = point(cursor+5).sub(point(cursor+3))
    const green = g.attributes.color.getY(cursor+4)
    cursor += 9
    return {angle:Math.atan2(delta.z,delta.x),length:delta.length(),slope:delta.y,
      roll:edge.y/edge.length(),tint:green}
  }
  const trunk = array(7,()=>stem(9)), roots = array(8,()=>stem())
  const limbs = array(13,()=>({...stem(), forks:array(4,()=>({...stem(),
    sprays:array(3,()=>({...stem(),leaves:array(31,leaf)}))}))}))
  assert.equal(cursor,g.attributes.position.count)

  // A 256px cutout atlas per tree. The left half contains its specific blade
  // silhouette and vein pattern. The right half wraps around the bark.
  function atlas() {
    const side=256, row=1+side*2, scan=Buffer.alloc(row*side)
    for(let j=0;j<side;j++)for(let i=0;i<side;i++){
      const x=(i+.5)/side, y=(j+.5)/side, k=row*j+2*i+1
      let value, alpha=1
      if(x<.5 && zelkova) {
        const t=clamp((y-.03)/.94), u=abs((x-.25)/.215-.038*sin(4*t))
        const phase=12*t-.92*u+(x>.25?.21:0)
        const tooth=phase-Math.floor(phase)
        const width=sin(PI*t)**.79*(1.19-.36*t)*(1-.16*tooth)
        alpha=clamp(.5+(width-u)*36)*clamp(90*t)*clamp(90*(1-t))
        const side=clamp(1-3.8*abs(sin(PI*(phase-.54*u))))
        const midrib=clamp(1-u*26)
        value=.74+.13*t+.08*(1-u)+.23*midrib+.11*side+.031*cos(tau*phase)
      } else if(x<.5) {
        const t=clamp((y-.03)/.94), u=abs((x-.25)/.213-.035*sin(5*t))
        const width=sin(PI*t)**.78*(1.11-.27*t) + .026*(1-t)
        alpha=clamp(.5+(width-u)*38)*clamp(90*t)*clamp(90*(1-t))
        const arc=.66*sin(PI*t**.83)
        const veins=max(clamp(1-32*u),clamp(1-42*abs(u-arc))*(1-.55*t))
        const minor=clamp(1-5*abs(sin(PI*(8*t-1.7*u-.27*u*u))))
        value=.62+.15*t+.13*(1-u)+.27*veins+.075*minor+.018*sin(u*38+t*7)
      } else {
        const a=tau*(x-.54)/.42, v=y*7
        const warp=a+.066*sin(5*a+v)+.042*sin(10*a-2*v)+.018*sin(4*v+a)
        const grooves=.5+.5*cos(33*warp+1.4*sin(8*warp+v))
        const grain=sin(74*warp+v+sin(12*v+9*a))
        const patches=sin(5*a+v)*cos(13*a+3*v)+.55*sin(22*a+9*v)
        value=.79+.078*grain-.25*grooves**4+.14*patches+.245*(random()-.5)
        if (zelkova) {
          const flake=sin(13*warp+v)*cos(5*v+3*a)
          value+=.08*sin(9*warp+v)+.10*(flake>.27 ? 1 : flake<-.49 ? -1 : 0)
        }
      }
      scan[k]=4*Math.floor(63*clamp(value))
      scan[k+1]=Math.round(alpha*255)
    }
    function chunk(type,data) {
      const block=Buffer.alloc(data.length+12)
      block.writeUInt32BE(data.length); block.write(type,4); data.copy(block,8)
      block.writeUInt32BE(crc32(block.subarray(4,-4)),block.length-4)
      return block
    }
    const header=Buffer.alloc(13)
    header.writeUInt32BE(side); header.writeUInt32BE(side,4); header.set([8,4],8)
    return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
      chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))])
  }

  const positions=[], uv=[], colors=[], indices=[], seams=[]
  function vertex(p,c,u,v) {
    positions.push(p.x,p.y,p.z)
    colors.push(...c.toArray().map(k=>Math.round(clamp(k)*255)),255)
    uv.push(Math.round(u*65535),Math.round(v*65535))
    return positions.length/3-1
  }
  const quad = (a,b,c,d)=>indices.push(a,b,c,a,c,d)
  const bark = new T.Color(zelkova ? 0x9b9082 : 0x998065)
  function branch(path,radii,sides,tint=1) {
    const first=positions.length/3
    const axis=path[1].clone().sub(path[0]).normalize()
    const side=axis.clone().cross(abs(axis.y)>.8 ? V(1,0,0) : up).normalize()
    for(let i=0;i<path.length;i++) {
      const t=i/(path.length-1)
      seams.push(positions.length/3,positions.length/3+sides)
      axis.subVectors(path[min(i+1,path.length-1)],path[max(0,i-1)]).normalize()
      side.addScaledVector(axis,-axis.dot(side)).normalize()
      const other=axis.clone().cross(side)
      for(let k=0;k<=sides;k++) {
        const a=tau*k/sides, r=radii[i]*(1+.062*sin(3*a+2*t)+.04*cos(7*a+t))
        const p=path[i].clone().addScaledVector(side,cos(a)*r).addScaledVector(other,sin(a)*r)
        if (path[i].y===0 || (zelkova && p.y<0)) p.y=0
        const c=bark.clone().multiplyScalar(tint*(.88+.12*sin(4*a+t)+.12*t))
        const v=t*(sides===16 ? 4 : sides===7 ? 2 : 1)
        const n=vertex(p,c,.54+.42*k/sides,.03+.94*(1-abs(v%2-1)))
        if(i && k)quad(n-sides-2,n-sides-1,n,n-1)
      }
    }
    // Close the bottom of the trunk where the model meets the ground.
    if(sides===16)for(let k=1;k<sides-1;k++)indices.push(first,first+k+1,first+k)
    const end=first+(path.length-1)*(sides+1)
    if(sides>=5)for(let k=1;k<sides-1;k++)indices.push(end,end+k,end+k+1)
  }
  // The zelkova retains its own trunk line and junctions. Lengthen the clear
  // bole under the first fork while preserving the source tree's crown levels.
  const spine = [V(),...trunk.map(({b},i)=>zelkova
    ? V(b.x*(i<2?.40:.73),b.y+.124*min(1,b.y/.21)*clamp((.79-b.y)/.58),b.z)
    : V(b.x*1.15,[.19,.345,.435,.555,.66,.766,.856][i],b.z))]
  const trunkLine = new T.CatmullRomCurve3(spine)
  const base = trunkLine.getPoints(28)
  if (zelkova) base.splice(1,0,...[.09,.21,.42,.72].map(t=>mix(base[0],base[1],t)))
  const widths = base.map((p,i)=>zelkova
    ? .031*(1-.65*p.y)+.044*Math.exp(-p.y*65)+.002*sin(i*1.6)**2
    : .043*(1-1.05*p.y)+.028*Math.exp(-p.y*32)+.004*sin(i*1.6)**2)
  branch(base,widths,16,1.15)
  for(const root of roots) {
    const end=root.b.clone().setY(0).multiplyScalar(zelkova ? 1.04 : .84)
    if(zelkova) branch([V(0,.085,.005),mix(end,V(),.52).setY(.021),mix(end,V(),.21).setY(.006),end],
      [.024,.022,.011,.004],6,1.06)
    else branch([V(0,.102,.008),mix(end,V(),.55).setY(.056),end],[.023,.017,.004],6,1.06)
  }

  const mature = new T.Color(0x3e622b), warm = new T.Color(0xb1c849)
  const copper = new T.Color(0xea7b26), gold = new T.Color(0xffcb64)
  function rosette(p,samples,light,newGrowth,heading) {
    const offset=heading+samples[0].angle
    samples.forEach(({angle,length,slope,roll,tint},i)=>{
      const young=newGrowth && i<3
      const a=offset+(young ? i*tau/3 : i*2.4) + .15*angle
      const len=(.044+.23*length)*(young?.71:1)
      const direction=radial(a,len,(young?.017:-.034)+slope*.46+.014*light+.006*sin(angle*4))
      const width=radial(a+PI/2,(young?.235:.31)*len,roll*.015)
      const glow=clamp(light+.16*sin(i*1.9)+.8*(tint-.16))
      const c=(young ? copper.clone().lerp(gold,random()*.72) : mature.clone().lerp(warm,glow**2))
        .multiplyScalar(.74+.42*random())
      const bend=young || light>.71
      const rows=bend ? [0,.51,1] : [0,1]
      for(const t of rows) {
        const axis=p.clone().addScaledVector(direction,t)
        axis.y+=(young?.007:.012)*sin(t*PI)
        const color=c.clone().multiplyScalar(.67+.54*t+.16*sin(PI*t))
        const k=vertex(axis.clone().sub(width),color,.027,.03+.94*t)
        vertex(axis.add(width),color,.473,.03+.94*t)
        if(t)quad(k-2,k-1,k+1,k)
      }
    })
  }

  // Zelkova blades alternate along thin shoots. The archived leaf samples
  // supply each blade's length, roll, tilt and green variation.
  function zelkovaSpray({a,b,leaves},tip) {
    const bearing=Math.atan2(b.z-a.z,b.x-a.x)
    for(let j=0;j<4;j++) {
      const angle=bearing+j*PI/2+.26*leaves[j].angle
      const shoot=radial(angle,.075+random()*.024,j===0?.052:-.016+random()*.052)
      const rib=radial(angle+PI/2,.0012,.001)
      const k=vertex(tip.clone().sub(rib),bark,.63,.62)
      vertex(tip.clone().add(rib),bark,.76,.62)
      const end=tip.clone().add(shoot)
      vertex(end.clone().addScaledVector(rib,.47),bark,.74,.80)
      vertex(end.clone().addScaledVector(rib,-.47),bark,.65,.80)
      quad(k,k+1,k+2,k+3)
      const depth=.02+.43*tip.y+.21*random()+(j===0?.145:0)
      for(let i=0;i<7;i++) {
        const {angle:turn,length,slope,roll,tint}=leaves[7*j+i]
        const t=.16+.138*i
        const p=tip.clone().addScaledVector(shoot,t)
        const a=angle+(i===6 ? 0 : (i%2?1:-1)*(1.44-.064*i))+.19*turn
        const len=.031+.225*length
        const d=radial(a,len,-.023+.42*slope+.014*random())
        const w=radial(a+PI/2,.287*len,.015*roll)
        const light=clamp(depth+.25*t+.92*(tint-.28)+.14*sin(turn*7))
        const tintLeaf=new T.Color(0x426526).lerp(new T.Color(0xbbdb52),light**1.64)
        for(const f of i===6 && j===0 ? [0,.5,1] : [0,1]) {
          const axis=p.clone().addScaledVector(d,f)
          axis.y+=.008*sin(f*PI)
          const c=tintLeaf.clone().multiplyScalar(.69+.43*f)
          const vert=vertex(axis.clone().sub(w),c,.027,.03+.94*f)
          vertex(axis.add(w),c,.473,.03+.94*f)
          if(f)quad(vert-2,vert-1,vert+1,vert)
        }
      }
    }
  }

  function evergreenSpray({leaves},tip,i) {
    const heading=leaves[0].angle
    for(let k=0;k<4;k++){
      const top=k===3
      const a=heading+k*tau/3
      const p=tip.clone().add(radial(a,top?.006:.043+random()*.012,top?.040:-.007+.026*random()))
      const rib=radial(a+PI/2,.0018)
      const start=vertex(tip.clone().sub(rib),bark,.68,.48)
      vertex(tip.clone().add(rib),bark,.76,.48)
      vertex(p,bark,.70,.6)
      indices.push(start,start+1,start+2)
      const light=clamp(.13+.31*tip.y+.19*random()+(top?.36:0))
      rosette(p,leaves.slice(k*7,k*7+(top?7:6)),light,top && i>1 && random()<.36,a)
    }
  }

  // Re-space the archived branch whorls into low horizontal shelves, broad
  // middle boughs and a rounded upper crown. Values are relative to tree height.
  // [attachment on the curved trunk, crown centre xyz, horizontal spread]
  const canopy=[
    [.153, .285,.326,-.052,.69], [.155,-.30,.303, .036,.84],
    [.224,-.148,.456,-.268,.91], [.261, .350,.495, .094,.93],
    [.279,-.350,.477, .065,1.18], [.316,.295,.603,-.166,1.18],
    [.339,-.106,.573, .238,.95], [.393,-.224,.659,-.213,1.21],
    [.437, .155,.705, .218,1.18], [.503,-.228,.767,.019,1.15],
    [.568, .162,.796,-.132,1.09], [.657,-.044,.869,.085,1.03],
    [.741, .015,.929,-.054,1.21]
  ]
  const leaders=[]
  function evergreenLayout(limb,i) {
    const [at,x,y,z,spread]=canopy[i]
    const joint=i===4 ? leaders[2].getPoint(.40) : i===5 ? leaders[3].getPoint(.4) : trunkLine.getPoint(at)
    const target=V(x,y,z)
    const center=limb.forks.reduce((v,f)=>v.add(f.b),V()).multiplyScalar(.25)
    const dir=Math.atan2(z,x), turn=Math.atan2(center.z,center.x)-dir
    function place(p) {
      const offset=p.clone().sub(center).applyAxisAngle(up,turn)
      offset.y*=.54
      offset.x*=spread; offset.z*=spread
      return offset.add(target)
    }
    const elbow=mix(mix(joint,target,.50),place(limb.b),.26)
    elbow.y=joint.y+(target.y-joint.y)*(.53+.12*sin(i*1.55))
    return {joint,dir,elbow,place}
  }

  function zelkovaLayout(limb) {
    const index=trunk.findIndex(t=>t.b.distanceTo(limb.a)<1e-5)
    assert(index>=0,'Missing attachment on archived trunk')
    const joint=spine[index+1]
    const dir=Math.atan2(limb.b.z-limb.a.z,limb.b.x-limb.a.x)
    // Splay the lower left boughs. Retain all original leader, fork and shoot
    // coordinates in this frame, including the asymmetric upper crown.
    function place(p) {
      const flare=p.x<0 ? clamp((.79-p.y)*3.8) : 0
      return V(p.x*(1.16+.25*flare),p.y-.045*flare,p.z*.86)
    }
    const elbow=place(limb.b)
    elbow.y=max(joint.y+.047,elbow.y+.032)
    return {joint,dir,elbow,place}
  }

  limbs.forEach((limb,i)=>{
    const {joint,dir,elbow,place}=zelkova ? zelkovaLayout(limb) : evergreenLayout(limb,i)
    const across=radial(dir+PI/2,.021*sin(i*4+2))
    const curve=new T.CatmullRomCurve3([joint,mix(joint,elbow,.42).add(across).addScaledVector(up,.021),elbow])
    leaders.push(curve)
    const radius=limb.r*(zelkova ? .86-.024*i : 1.07-.035*i)
    branch(curve.getPoints(6),array(7,k=>radius*(k===0?.76:1.16-.66*k/6)),7)
    for(const fork of limb.forks) {
      const end=place(fork.b)
      const mid=mix(elbow,end,.58).addScaledVector(up,-.004+.015*sin(end.x*28)).addScaledVector(across,-.67)
      const bend=new T.CatmullRomCurve3([elbow,mid,end])
      branch(bend.getPoints(3),zelkova ? [fork.r*.8,.006,.004,.0027] : [fork.r,.008,.006,.0039],5)
      for(const s of fork.sprays) {
        const tip=place(s.b)
        branch([end,tip],[s.r*.87,.0016],3,.86)
        if (zelkova) zelkovaSpray(s,tip)
        else evergreenSpray(s,tip,i)
      }
    }
  })

  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Uint16BufferAttribute(uv,2,true))
  geo.setAttribute('color',new T.Uint8BufferAttribute(colors,4,true))
  geo.setIndex(indices)
  geo.computeBoundingBox()
  geo.translate(0,-geo.boundingBox.min.y,0)
  geo.scale(...Array(3).fill(1/geo.boundingBox.max.y))
  geo.computeVertexNormals()
  // The two ends of each wrapped UV ring should shade like one continuous tube.
  const normal=geo.attributes.normal
  for(let i=0;i<seams.length;i+=2) {
    const a=seams[i], b=seams[i+1]
    const n=V().fromBufferAttribute(normal,a).add(V().fromBufferAttribute(normal,b)).normalize()
    normal.setXYZ(a,n.x,n.y,n.z)
    normal.setXYZ(b,n.x,n.y,n.z)
  }
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,alphaTest:.42,roughness:.72}))
  mesh.name=name
  const exporter=new GLTFExporter().register(writer=>({
    afterParse(){
      const json=writer.json
      json.materials[0].pbrMetallicRoughness.baseColorTexture={index:0}
      json.textures=[{source:0}]
      writer.pending.push(writer.processBufferViewImage(new Blob([atlas()])).then(bufferView=>{
        json.images=[{mimeType:'image/png',bufferView}]
      }))
    }
  }))
  const result=new Uint8Array(await exporter.parseAsync(mesh,{binary:true}))
  const dir='public/assets/gardens/botanical'
  mkdirSync(dir,{recursive:true})
  const file=dir+'/'+name+'.glb'
  if(!existsSync(file) || !readFileSync(file).equals(result)) writeFileSync(file,result)
  console.log({name,vertices:positions.length/3,triangles:indices.length/3,bytes:result.length,bounds:geo.boundingBox})
}
