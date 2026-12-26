import * as T from 'three'
import { visitorFace, visitorMouth } from './visitor-face.mjs'
import { visitorJoints } from './visitor-joints.mjs'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const smooth = T.MathUtils.smoothstep
const blend = (a,b,t) => [[a,1-t],[b,t]]

// Regions are calibrated against cross-sections of each of the two A poses.
// Radial gates keep the pack and long hair out of the arm's influence.
function weightsAt(kind, joints, x, y, z) {
  const boy = kind === 'male', side = x < 0 ? 'L' : 'R', w = Math.abs(x)
  const [,sy,sz] = joints.ShoulderR
  const [ex,ey] = joints.ElbowR, [wx,wy] = joints.WristR
  const pack = smooth(z,boy ? .083 : .057,boy ? .142 : .135)
    * (1-smooth(y,.839,.935)) * (1-smooth(w,.112,.17))
  // The two front curls hang clear of the hood. The back locks sit on
  // the pack, so let their tips follow the chest as the head turns.
  const hair = boy ? 0 : Math.max(
    smooth(w,.114,.161)*smooth(y,.94,.988),
    smooth(w,.13,.155)*smooth(-z,.105,.133)*smooth(y,.79,.836),
    smooth(z,.022,.05)*smooth(y,.796,.857)*smooth(w,.081,.148),
    smooth(z,.128,.164)*smooth(y,.831,.929))
  const skull = Math.max(hair, smooth(y,1.009,1.074))
  if (skull >= 1) return [['Head',1]]
  // Below the armpit, disjoint sleeve and torso surfaces are only a few
  // millimetres apart. Let the inner cuff follow the elbow all the way up.
  const seam=boy ? .165 : .160
  const upper=smooth(y,sy-.185,sy-.04)
  const edge=T.MathUtils.lerp(seam+.40*Math.max(0,.738-y),.14,upper)
  const radius=.009+upper*.045
  const arm = smooth(w,edge-radius,edge+radius)
    * (1-smooth(y,sy-.021,sy+.041)) * (1-smooth(Math.abs(z-sz),.088,.122))
  const out = []
  const add = (entries, share) => {
    for (const [bone,weight] of entries) if (share*weight > 0) out.push([bone,share*weight])
  }
  if (arm > 0) {
    const elbow = smooth((ey-y)*.85+(w-ex)*.53,-.064,.061)
    const hand = smooth((wy-y)*.85+(w-wx)*.53,-.033,.027)
    add(hand ? blend('Elbow'+side,'Wrist'+side,hand) : blend('Shoulder'+side,'Elbow'+side,elbow), arm*(1-skull))
  }
  const trunk=(1-arm)*(1-skull)
  if (trunk > 0) {
    if (y < .63) {
      // The shorts are one continuous mesh above the crotch. Feather each leg
      // into the waistband before crossing the centre line.
      const knee=smooth(y, .289, .425)
      const ankle=smooth(y, .111, .192)
      const hip=smooth(y, boy ? .487 : .478, .622)
      const split = (1-smooth(w,.002,boy ? .028 : .048))*smooth(y,boy ? .517 : .465,.546)
      if (ankle < 1) add(blend('Ankle'+side,'Knee'+side,ankle),trunk)
      else if (knee < 1) add(blend('Knee'+side,'Hip'+side,knee),trunk)
      else add(blend('Hip'+side,'Pelvis',hip+(1-hip)*split),trunk)
    } else {
      const neck = smooth(y,.965,1.036)
      const upper = smooth(y,.667,.813)
      const lower = smooth(y,.63,.688)
      add(neck ? blend('Chest','Neck',neck) : lower < 1
        ? blend('Pelvis','Spine',lower) : blend('Spine','Chest',upper), trunk*(1-pack))
      if (pack > 0) out.push(['Satchel',pack*trunk])
    }
  }
  if (skull > 0) out.push(['Head',skull])
  return out
}

// Short-range diffusion on the welded surface, never through empty air.
// UV boundaries share positional keys so sleeves and trouser seams stay shut.
function smoothWeights(geometry, joints, kind) {
  const p=geometry.attributes.position, index=geometry.index.array
  const ids=new Uint32Array(p.count), vertices=[], keys=new Map()
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const key=[x,y,z].map(v=>Math.round(v*1e6)).join('/')
    if (!keys.has(key)) {
      keys.set(key,vertices.length)
      vertices.push({x,y,z,weights:weightsAt(kind,joints,x,y,z),neighbors:new Set()})
    }
    ids[i]=keys.get(key)
  }
  for (let i=0;i<index.length;i+=3) for(let j=0;j<3;j++) {
    const a=ids[index[i+j]], b=ids[index[i+(j+1)%3]]
    vertices[a].neighbors.add(b)
    vertices[b].neighbors.add(a)
  }
  for (let pass=0;pass<9;pass++) {
    const next=vertices.map(v=>{
      if (v.y>1.085 || v.y<.09 || !v.neighbors.size) return v.weights
      const map=new Map(v.weights)
      for (const id of v.neighbors) for(const [bone,value] of vertices[id].weights)
        map.set(bone,(map.get(bone)??0)+value/v.neighbors.size)
      return [...map].filter(([,weight])=>weight>.0001).map(([name,value])=>[name,value*.5])
    })
    vertices.forEach((v,i)=>v.weights=next[i])
  }
  return i=>vertices[ids[i]].weights
}

export function bindVisitor(geometry, material, kind) {
  const face=visitorFace(kind)
  const joints={...visitorJoints(kind),...face.pivots}
  const root=new T.Group()
  root.name=kind==='male'?'VisitorInCap':'VisitorInBeret'
  const bones=new Map()
  function joint(name, parent) {
    const bone=new T.Bone()
    bone.name=name
    bone.position.fromArray(joints[name])
    if (parent) bone.position.sub(new T.Vector3(...joints[parent]))
    ;(bones.get(parent)??root).add(bone)
    bones.set(name,bone)
  }
  joint('Pelvis')
  joint('Spine','Pelvis')
  joint('Chest','Spine')
  joint('Satchel','Chest')
  joint('Neck','Chest')
  joint('Head','Neck')
  joint('Mouth','Head')
  for (const side of ['L','R']) {
    joint('Eye'+side,'Head')
    joint('Shoulder'+side,'Chest')
    joint('Elbow'+side,'Shoulder'+side)
    joint('Wrist'+side,'Elbow'+side)
    joint('Hip'+side,'Pelvis')
    joint('Knee'+side,'Hip'+side)
    joint('Ankle'+side,'Knee'+side)
  }
  const names=[...bones.keys()]
  const bodyWeights=smoothWeights(geometry,joints,kind)
  const mouth=visitorMouth(kind)
  const bodySize=geometry.attributes.position.count
  // The two material groups share a single skin and a single inverse bind table.
  geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(bodySize*3).fill(1),3))
  mouth.setAttribute('uv',new T.BufferAttribute(new Float32Array(mouth.attributes.position.count*2),2))
  const merged=mergeGeometries([geometry,mouth],true)
  const p=merged.attributes.position
  const indices=new Uint8Array(p.count*4), weights=new Uint16Array(p.count*4)
  for (let i=0;i<p.count;i++) {
    const influences=i>=bodySize ? [['Mouth',1]] : face.weights(p.getX(i),p.getY(i),p.getZ(i))??bodyWeights(i)
    const top=influences.slice().sort((a,b)=>b[1]-a[1]).slice(0,4)
    const total=top.reduce((sum,[,amount])=>sum+amount,0)
    let encoded=0, sum=0
    for (const [slot,[bone,value]] of top.entries()) {
      const id=names.indexOf(bone)
      if (id<0 || !(total>0)) throw Error('Invalid skin at '+i)
      sum+=value/total
      const target=Math.round(sum*65535)
      indices[4*i+slot]=id
      weights[4*i+slot]=target-encoded
      encoded=target
    }
  }
  merged.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
  merged.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true))
  const inside=new T.MeshStandardMaterial({name:'Smile',vertexColors:true,roughness:1,side:T.DoubleSide})
  material.name='Explorer'
  const mesh=new T.SkinnedMesh(merged,[material,inside])
  mesh.name='Visitor'
  root.add(mesh)
  root.updateMatrixWorld(true)
  mesh.bind(new T.Skeleton([...bones.values()]))
  return {root,joints}
}
