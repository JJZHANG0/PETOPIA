import * as T from 'three'
import type { Point } from './workshop'

type Joint = {
  index: number
  source: T.Group
  bone: T.Bone
  pivot: T.Vector3
  parent?: Joint
  children: Joint[]
}

// Signed distance along the limb determines flexion across a joint. The
// transverse envelope confines the influence to its own limb at shoulders,
// hips and paws, where other surfaces can be at the same height.
type Envelope = { axis: T.Vector3; band: number; inner: number; outer: number }
function envelope(x:number, y:number, z:number, band:number, inner:number, outer:number): Envelope {
  return {axis:new T.Vector3(x,y,z).normalize(),band,inner,outer}
}

function jointEnvelope(joint:Joint, dog:boolean): Envelope | undefined {
  const name=joint.bone.name, sign=joint.pivot.x<0?-1:1
  if(dog) {
    if(name==='Head') return envelope(0,.85,-.55,.045,.065,.128)
    if(name==='Tail') return envelope(0,.8,.6,.035,.028,.070)
    if(name.endsWith('Paw')) return envelope(0,-1,-.12,.031,.048,.080)
    if(/^(Fore|Hind)[LR]$/.test(name)) return envelope(0,-1,0,.055,.035,.094)
    return
  }
  if(name==='Spine'||name==='Chest') return envelope(0,1,0,.080,.195,.245)
  if(name==='Neck') return envelope(0,1,0,.027,.070,.135)
  if(/^Shoulder[LR]$/.test(name)) return envelope(sign*.66,-.75,0,.070,.077,.115)
  if(/^Elbow[LR]$/.test(name)) return envelope(sign*.1,-1,0,.061,.082,.12)
  if(/^Wrist[LR]$/.test(name)) return envelope(0,-1,0,.023,.052,.080)
  if(/^Hip[LR]$/.test(name)) return envelope(sign*.27,-1,0,.062,.065,.12)
  if(/^Knee[LR]$/.test(name)) return envelope(0,-1,0,.064,.094,.135)
  if(/^Ankle[LR]$/.test(name)) return envelope(0,-1,-.07,.040,.073,.112)
  // Skull, hair, lashes, bag hardware and other ornaments keep their shape.
  return
}

export function characterRig(input:T.Group, result:T.Group, dog:boolean) {
  const joints:Joint[]=[], envelopes=new Map<Joint,Envelope>()
  function collect(source:T.Group, parent?:Joint) {
    const pivot=new T.Vector3(...source.userData.pivot as Point)
    const bone=new T.Bone()
    bone.name=source.name
    bone.position.copy(pivot)
    if(parent)bone.position.sub(parent.pivot)
    const node=parent?.bone??result
    node.add(bone)
    const joint:Joint={index:joints.length,source,bone,pivot,parent,children:[]}
    joints.push(joint)
    parent?.children.push(joint)
    const env=jointEnvelope(joint,dog)
    if(env)envelopes.set(joint,env)
    for(const child of source.children)if(child instanceof T.Group)collect(child,joint)
  }
  for(const child of input.children)if(child instanceof T.Group)collect(child)
  if(!joints.length || joints.filter(j=>!j.parent).length!==1) throw Error('Character requires one root joint')
  result.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(joints.map(j=>j.bone))
  const point=new T.Vector3(), delta=new T.Vector3()
  function contribution(child:Joint, sourceIsChild:boolean) {
    const env=envelopes.get(child)
    if(!env)return 0
    delta.copy(point).sub(child.pivot)
    const along=delta.dot(env.axis)
    const cross=Math.sqrt(Math.max(0,delta.lengthSq()-along*along))
    const falloff=1-T.MathUtils.smoothstep(cross,env.inner,env.outer)
    const amount=T.MathUtils.smoothstep(along,-env.band,env.band)
    return (sourceIsChild?1-amount:amount)*falloff
  }

  function bindPiece(geo:T.BufferGeometry, owner:Joint) {
    const pos=geo.getAttribute('position')
    const indices=joints.length<=256?new Uint8Array(pos.count*4):new Uint16Array(pos.count*4)
    const weights=new Uint16Array(pos.count*4)
    const candidates=[...(owner.parent?[owner.parent]:[]),...owner.children]
    const influences:{index:number; amount:number}[]=[]
    for(let i=0;i<pos.count;i++) {
      point.fromBufferAttribute(pos,i)
      influences.length=0
      for(const neighbor of candidates) {
        const parent=neighbor===owner.parent
        const weight=contribution(parent?owner:neighbor,parent)
        if(weight>.0001)influences.push({index:neighbor.index,amount:weight})
      }
      influences.sort((a,b)=>b.amount-a.amount)
      influences.length=Math.min(3,influences.length)
      const sum=influences.reduce((s,inf)=>s+inf.amount,0)
      if(sum<1)influences.push({index:owner.index,amount:1-sum})
      influences.sort((a,b)=>b.amount-a.amount)
      let cumulative=0,encoded=0
      for(const [slot,inf] of influences.entries()){
        cumulative+=inf.amount/Math.max(1,sum)
        const rounded=Math.round(cumulative*65535)
        const weight=rounded-encoded
        if(weight){
          indices[4*i+slot]=inf.index
          weights[4*i+slot]=weight
        }
        encoded=rounded
      }
    }
    geo.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
    geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true))
  }
  return {joints,skeleton,bindPiece}
}
