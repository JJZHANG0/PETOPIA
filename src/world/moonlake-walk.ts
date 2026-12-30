import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import { gateOffset } from './cloud-border'
import { bankHeight, shore } from './ground-shapes'
import { lawnOrigins } from './places'

const moonWalkBlocks=152
const moonWalkTop=.573
const moonWalkInner=.1935
const moonWalkOuter=2.8865
const southAngle=54/moonWalkBlocks*2*Math.PI
const northAngle=91/moonWalkBlocks*2*Math.PI
const [lawnX,lawnY,lawnZ]=lawnOrigins.moonlake
const lawnCenter=lawnZ-8
export const moonGateTop=lawnY+.007
export const moonGateLanding={
  west:lawnX+7.98,east:-20.77,south:lawnCenter+8.19,north:lawnCenter-8.19,
  gates:[lawnCenter-gateOffset,lawnCenter+gateOffset],
}

export function westWalkReplaces(angle:number) {
  return angle>=southAngle && angle<northAngle
}

const centerOffset=(moonWalkInner+moonWalkOuter)/2
const width=moonWalkOuter-moonWalkInner
const [southX,,southZ]=shore(southAngle,centerOffset)
const [northX,,northZ]=shore(northAngle,centerOffset)
const center=-19.48
const centerline=new CatmullRomCurve3([
  new Vector3(southX,0,southZ),
  new Vector3(-17.96,0,7.2),
  new Vector3(center,0,3.4),
  new Vector3(center,0,1.5),
  new Vector3(center,0,-13.9),
  new Vector3(-19.66,0,-16.6),
  new Vector3(-21.25,0,-20.6),
  new Vector3(-21.29,0,-22.5),
  new Vector3(northX,0,northZ),
])
const points=centerline.getSpacedPoints(120)
const moonWestWalkRows=points.map((point,i)=>{
  const y=moonWalkTop+(moonGateTop-moonWalkTop)*
    MathUtils.smoothstep(point.z,northZ,-13.9)*(1-MathUtils.smoothstep(point.z,2,southZ))
  if(i===0 || i===points.length-1){
    const angle=i===0?southAngle:northAngle
    return [moonWalkOuter,moonWalkInner].map(offset=>{
      const [x,,z]=shore(angle,offset)
      return new Vector3(x,y,z)
    })
  }
  const direction=points[i+1].clone().sub(points[i-1]).normalize()
  const half=width/2
  return [
    new Vector3(point.x+direction.z*half,y,point.z-direction.x*half),
    new Vector3(point.x-direction.z*half,y,point.z+direction.x*half),
  ]
})

// Keep the existing terrace ramps, then follow the bank around the remainder
// of the lake. The closing row is exactly the first terrace cross-section.
export const moonWalkRows=[...moonWestWalkRows]
for(let i=1;i<=230;i++){
  if(i===230){
    moonWalkRows.push(moonWalkRows[0])
    break
  }
  const angle=MathUtils.lerp(northAngle,southAngle+2*Math.PI,i/230)
  const [x,,z]=shore(angle,centerOffset)
  const crown=Math.max(moonWalkTop,bankHeight(x,z,centerOffset)+.065)
  const y=MathUtils.lerp(moonWalkTop,crown,MathUtils.smoothstep(i,0,12))
  moonWalkRows.push([moonWalkOuter,moonWalkInner].map(offset=>{
    const [edgeX,,edgeZ]=shore(angle,offset)
    return new Vector3(edgeX,y,edgeZ)
  }))
}

// Keep the southern arrival near the original approach, centred on the paving.
const arrival=moonWalkRows.map(([a,b])=>a.clone().lerp(b,.5)).reduce((best,p)=>
  Math.hypot(p.x+5.5,p.z-17.8)<Math.hypot(best.x+5.5,best.z-17.8)?p:best)
export const moonArrival={x:arrival.x,z:arrival.z}

const spans=moonWalkRows.slice(1).map(([c,d],i)=>{
  const [a,b]=moonWalkRows[i]
  return {
    triangles:[[a,b,c],[b,d,c]],
    minX:Math.min(a.x,b.x,c.x,d.x),maxX:Math.max(a.x,b.x,c.x,d.x),
    minZ:Math.min(a.z,b.z,c.z,d.z),maxZ:Math.max(a.z,b.z,c.z,d.z),
    low:Math.min(a.y,c.y),
  }
})

function triangleHeight(x:number,z:number,p:Vector3,q:Vector3,r:Vector3) {
  const det=(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x)
  const u=((x-p.x)*(r.z-p.z)-(z-p.z)*(r.x-p.x))/det
  const v=((q.x-p.x)*(z-p.z)-(q.z-p.z)*(x-p.x))/det
  return u>=-1e-7 && v>=-1e-7 && u+v<=1+1e-7?p.y+u*(q.y-p.y)+v*(r.y-p.y):null
}

function stripHeight(x:number,z:number,padding:number) {
  let lowest=Infinity
  for(const {triangles,minX,maxX,minZ,maxZ,low} of spans){
    if(z<minZ-padding||z>maxZ+padding||x<minX-padding||x>maxX+padding)continue
    if(padding>0){
      lowest=Math.min(lowest,low)
      continue
    }
    for(const [p,q,r] of triangles){
      const height=triangleHeight(x,z,p,q,r)
      if(height!==null)return height
    }
  }
  return lowest===Infinity?null:lowest
}

export function moonWalkHeight(x:number,z:number) {
  const {west,east,north,south}=moonGateLanding
  if(x>=west && x<=east && z>=north && z<=south)return moonGateTop
  return stripHeight(x,z,0)??arcadePathHeight(x,z)??moonPavilionHeight(x,z)
}

// Follow the lake edge from the mooring around the bend to the north gate.
const quay=moonWalkRows.slice(moonWestWalkRows.length,-1).filter(([,edge])=>edge.x< -4.5&&edge.z>8)
const terrace=moonWestWalkRows.filter(([,edge])=>edge.z>=-13.5)
export const moonRail:Vector3[]=[]
for(const [outer,inner] of [...quay,...terrace]){
  const point=inner.clone().lerp(outer,.13)
  const last=moonRail.at(-1)
  if(last&&last.distanceTo(point)<(point.z>2?.91:1.35))continue
  moonRail.push(point)
}

// Keep a post on each side of the opening, on the low part of the bend.
export const arcadeGate=moonRail.findIndex(p=>p.x< -14&&p.z>8)
moonRail.splice(arcadeGate+1,2)
const entry=moonRail[arcadeGate].clone().lerp(moonRail[arcadeGate+1],.5)
const pathCurve=new CatmullRomCurve3([
  new Vector3(entry.x-.15,0,entry.z+.22),
  new Vector3(-14.27,0,6.72),
  new Vector3(-13.52,0,4.78),
  new Vector3(-12.21,0,3.05),
  new Vector3(-9.58,0,1.65),
])
const pathPoints=pathCurve.getSpacedPoints(36)
export const arcadePath=pathPoints.map((p,i)=>{
  const dir=pathPoints[Math.min(i+1,36)].clone().sub(pathPoints[Math.max(i-1,0)]).normalize()
  return [-.76,.76].map(offset=>{
    const x=p.x+offset*dir.z,z=p.z-offset*dir.x
    const start=stripHeight(pathPoints[0].x+offset*dir.z,pathPoints[0].z-offset*dir.x,0)??entry.y
    return new Vector3(x,MathUtils.lerp(start,.497,MathUtils.smoothstep(i,0,7)),z)
  })
})

// Follow only the exposed shore beside the five columns. Interpolate along
// the actual cap chords so the paving never overshoots the grass mesh.
export const gardenCap={x:-15.25,z:3.5,rx:6.645,rz:8.38,segments:48}
function rimVertex(index:number,inset:number){
  const {x,z,rx,rz,segments}=gardenCap
  const angle=index*2*Math.PI/segments
  return new Vector3(x+(rx-inset)*Math.cos(angle),.505,z+(rz-inset)*Math.sin(angle))
}
export const arcadeRim=Array.from({length:17*4+1},(_,i)=>{
  const index=-12+Math.floor(i/4)
  return [0,2.28].map(s=>rimVertex(index,s).lerp(rimVertex(index+1,s),i%4/4))
})

function arcadePathHeight(x:number,z:number){
  if(x< -17||x> -8||z< -5||z>10)return null
  for(const rows of [arcadeRim,arcadePath])for(let i=1;i<rows.length;i++){
    const [a,b]=rows[i-1],[c,d]=rows[i]
    const y=triangleHeight(x,z,a,b,c)??triangleHeight(x,z,b,d,c)
    if(y!==null)return y
  }
  return null
}

export function besideMoonRail(x:number,z:number){
  for(let i=1;i<moonRail.length;i++){
    if(i===arcadeGate+1)continue
    const a=moonRail[i-1],b=moonRail[i],dx=b.x-a.x,dz=b.z-a.z
    const t=MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1)
    if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<.44**2)return true
  }
  return false
}

export const moonPavilion={x:18.2,y:.44,z:-17.25,scale:.67}
const pavilionTop=moonPavilion.y+.8*moonPavilion.scale
const rampStart=moonPavilion.x+2.30
const rampHalfWidth=.86
const rampEnds=[moonPavilion.z-rampHalfWidth,moonPavilion.z+rampHalfWidth].map(z=>{
  for(let i=1;i<moonWalkRows.length;i++){
    const a=moonWalkRows[i-1][1],b=moonWalkRows[i][1]
    if(a.x<moonPavilion.x||b.x<moonPavilion.x)continue
    if((a.z<=z&&z<b.z)||(b.z<=z&&z<a.z)){
      const t=(z-a.z)/(b.z-a.z)
      const x=MathUtils.lerp(a.x,b.x,t)+.16
      return new Vector3(x,stripHeight(x,z,0)??MathUtils.lerp(a.y,b.y,t),z)
    }
  }
  throw Error('Moonlake pavilion approach requires an eastern ring walk edge')
})
export const moonPavilionApproach=[
  ...rampEnds.map(({z})=>new Vector3(rampStart,pavilionTop,z)),
  ...rampEnds,
]

function moonPavilionHeight(x:number,z:number) {
  const dx=x-moonPavilion.x,dz=z-moonPavilion.z
  if(Math.hypot(dx,dz)<=1.69 || (dx>=1.47&&x<rampStart&&Math.abs(dz)<=.53))return pavilionTop
  if(Math.abs(dz)>rampHalfWidth||x<rampStart)return null
  if(Math.hypot(dx,dz)<=3.71*moonPavilion.scale)return pavilionTop
  const [a,b,c,d]=moonPavilionApproach
  return triangleHeight(x,z,a,b,c)??triangleHeight(x,z,b,d,c)
}

export function moonRoadBankHeight(x:number,z:number,ground:number) {
  const road=stripHeight(x,z,.9)
  const original=road===null?ground:Math.min(ground,road-.12)
  const shoulder=westShoulder(x,z)
  return shoulder===null?original:MathUtils.lerp(original,shoulder.y,shoulder.weight)
}

// The old shoreline retreats behind the terrace. Follow the actual landward
// paving edge through both bends and feather the fill into the bank.
function westShoulder(x:number,z:number) {
  if(x< -27||x> -16||z< -24||z>10)return null
  for(let i=1;i<moonWestWalkRows.length;i++){
    const a=moonWestWalkRows[i-1][0],b=moonWestWalkRows[i][0]
    if(z>a.z||z<b.z)continue
    const t=(z-a.z)/(b.z-a.z)
    const inland=MathUtils.lerp(a.x,b.x,t)-x
    const weight=MathUtils.smoothstep(inland,-.85,-.22)*
      (1-MathUtils.smoothstep(inland,.52,3.6))*
      MathUtils.smoothstep(z,-24,-21)*(1-MathUtils.smoothstep(z,7,10))
    if(weight<=0)return null
    const y=MathUtils.lerp(a.y,b.y,t)-.055
    return {y:Math.min(y,moonGateTop-.07),weight}
  }
  return null
}

export function westShoulderFloor(x:number,z:number){
  const shoulder=westShoulder(x,z)
  if(!shoulder||shoulder.weight<.99)return null
  return shoulder.y
}

export function nearMoonWalk(x:number,z:number,padding:number) {
  return stripHeight(x,z,padding)!==null
}

export function excludeMoonLandscape(x:number,z:number) {
  // Include the stone plinth and the landing outside the two lawn gates.
  if(x>=lawnX-8.19 && x<=moonGateLanding.east && Math.abs(z-lawnCenter)<=8.19)return true
  if(stripHeight(x,z,0)!==null)return true
  // The second point of each cross-section follows the actual water edge,
  // including the west terrace where the old shoreline runs under the lawn.
  for(let i=1;i<moonWalkRows.length;i++){
    const a=moonWalkRows[i-1][1],b=moonWalkRows[i][1]
    const dx=b.x-a.x,dz=b.z-a.z
    const t=MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1)
    if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<=1.5**2)return true
  }
  return false
}
