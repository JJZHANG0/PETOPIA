import { loggiaEnd } from './cloud-architecture-layout'
import { cloudBorder, gateOffset, directoryX, lakeDirectory } from './cloud-border'
import { cloudFixtures } from './cloud-fixtures'
import type { IslandId, Plot, Stage } from '../types'
import { bankHeight, insideManorSlope, cloudMainland, edgeHeight, islandProfile, shoreWave } from './ground-shapes'
import { plazaFloor } from './plaza-map'
import { lawnOrigins } from './places'
import { besideMoonRail, moonArrival, moonRoadBankHeight, moonWalkHeight, westShoulderFloor } from './moonlake-walk'

type Circle = readonly [x:number, z:number, radius:number]
const clearance = .25

export function spawnFor(stage:Stage, island:IslandId) {
  switch (stage) {
    case 'public': return {x:0, z:14.87}
    case 'gate': return {x:0, z:27.60}
    case 'cemetery': return {x:6.65, z:5.8}
    case 'moonlake': return {...moonArrival}
    case 'city': return {x:.34, z:8}
    case 'lawn': {
      const [x,,z] = lawnOrigins[island]
      return {x:x-1.5, z:z-2.8}
    }
  }
}

function ellipse(x:number, z:number, rx:number, rz:number) {
  return (x/rx)**2 + (z/rz)**2 <= 1
}
function nearCircle(x:number, z:number, circles:readonly Circle[]) {
  return circles.some(([cx,cz,r]) => (x-cx)**2 + (z-cz)**2 < (r+clearance)**2)
}

const cloudPiers:Circle[] = [
  [-1.75,12.56,.40],[1.1,9.43,.40],[3.55,6.22,.40],[...loggiaEnd,.40],
  [-9.1,13.6,.48],[-9.2,9.3,.48],[-10,5.08,.48],[-11,.85,.48],
  [-11.7,-3.38,.48],[-12,-7.6,.48],[-11.9,-11.9,.48],[-11.5,-16.2,.48],
  ...cloudFixtures,

]
type Path = readonly (readonly [number,number])[]
const cloudPaths:Path[]=[
  [[-4.9,17],[-5.8,12.5],[-5.6,8],[-3.5,4.5],[0,2.1],[4.5,2.2],[8.4,1.1]],
  [[.72,13.65],[3.02,10.76],[5.48,8.14],[7.49,5.04],[8.5,1.45]],
]
function onPath(x:number,z:number,points:Path,halfWidth:number) {
  for (let i=1;i<points.length;i++) {
    const [sx,sz]=points[i-1], dx=points[i][0]-sx, dz=points[i][1]-sz
    const t=Math.min(1,Math.max(0,((x-sx)*dx+(z-sz)*dz)/(dx*dx+dz*dz)))
    if ((x-sx-dx*t)**2+(z-sz-dz*t)**2<halfWidth**2) return true
  }
  return false
}

function cloudHeight(x:number,z:number) {
  const land=cloudMainland, dx=(x-land.x)/land.rx, dz=(z-land.z)/land.rz
  const a=Math.atan2(dz,dx), t=Math.hypot(dx,dz)/islandProfile(a,land.seed)
  if (t>.974 || nearCircle(x,z,cloudPiers)) return null
  if (Math.abs(x+11.3)<6 && z<-19.4) return null // Rock wall beneath the elevated rear terrace.
  const turf=land.y+edgeHeight(a,land.seed)*t**9
  const besideLawn=Math.abs(Math.abs(x)-8.64)<.8 && z<1.4 && z>-16.8
  const endWalk=Math.abs(x)<9 && (Math.abs(z+16.65)<.70 || Math.abs(z-.48)<.52)
  const paved=besideLawn || endWalk || cloudPaths.some(p=>onPath(x,z,p,1.4))
  return paved?Math.max(-.07,turf):turf
}

function moonHeight(x:number,z:number) {
  const dx=x-2, dz=z+10
  // Invert the offset used by the concentric shoreline mesh. Its east/west
  // radius exceeds its north/south radius by 2 * shoreWave at every angle.
  let a=Math.atan2(dz,dx)
  for (let i=0;i<4;i++) a=Math.atan2(dz,dx-2*shoreWave(a)*Math.cos(a))
  const c=Math.cos(a)
  const offset=dx*c+dz*Math.sin(a)-(23+2*c*c)*shoreWave(a)
  if (offset<.44)return westShoulderFloor(x,z)
  if (offset>20) return null
  if (insideManorSlope(x,z,-1.5)) return null
  return moonRoadBankHeight(x,z,bankHeight(x,z,offset))
}

const cityBuildings:Circle[] = [
  [0,0,3.45], [8.1,-12.76,2.85], [-18.2,5,2.85],
  [-16.4,-12.2,2.6],[-11.4,-17.9,2.3],[-7.6,-14.3,2],[-4.9,-19.1,2.7],
  [2.4,-21.6,3.1],[7.1,-21.7,2.6],[11.1,-16.8,2.1],[16,-15.6,2.1],
  [-11.2,-15.2,3.8],[1.6,-15.7,3.1],[4.8,-15.3,2.76],[-7.9,-13.4,2.41],
]
function cityHeight(x:number,z:number) {
  if (!ellipse(x,z+1,27.1,23.2) || nearCircle(x,z,cityBuildings)) return null
  if (Math.abs(x)>5.42 && Math.abs(x)<8.65 && Math.abs(z-.4)<9.25) return null
  if (ellipse(x-2.81,z+14,2.92,4.16)) return null
  return Math.abs(x)<5.5 || Math.abs(z+.8)<1.67 ? -.03 : -.053
}

/** Compare a single movement substep with the plinths rendered on this lawn. */
export function canPassMemorials(stage:Stage, island:IslandId, plots:readonly Plot[],
  from:{x:number,z:number}, x:number, z:number) {
  if (stage==='public' || stage==='gate') return true
  const [ox,,oz]=lawnOrigins[island]
  const halfWidth=.86+clearance, halfDepth=.485+clearance
  for (const plot of plots) {
    if (!plot.memorial || plot.cemeteryId!==island) continue
    const cx=ox+plot.x, cz=oz+plot.z+.02
    const depth=Math.min(halfWidth-Math.abs(x-cx), halfDepth-Math.abs(z-cz))
    if (depth<=0) continue
    // A claim or refresh can place a new plinth under a standing visitor.
    // Permit lateral and outward steps until both feet are clear of it.
    const previousDepth=Math.min(halfWidth-Math.abs(from.x-cx), halfDepth-Math.abs(from.z-cz))
    if (previousDepth<=0 || depth>previousDepth+1e-8) return false
  }
  return true
}

/** World-space sole elevation, or null beyond the banks or inside a solid obstacle. */
export function groundAt(stage:Stage, island:IslandId, x:number, z:number):number|null {
  if (stage==='public' || stage==='gate') return plazaFloor(x,z)
  const [ox,oy,oz]=lawnOrigins[island], lx=Math.abs(x-ox), lz=Math.abs(z-oz+8)
  if(island==='moonlake'){
    if(besideMoonRail(x,z))return null
    if(Math.abs(x-ox-lakeDirectory.x)<.56 && Math.abs(z-oz-lakeDirectory.z)<1.15)return null
  }else if(Math.abs(x-ox-directoryX(island==='cloud-garden'))<1.15 && Math.abs(z-oz-1.42)<.56) return null
  if (Math.abs(lx-7.7)<.6 && Math.abs(lz-7.7)<.6) return null
  if(island==='cloud-garden'||(island==='moonlake'&&Math.max(lx,lz)<=cloudBorder.radius+.42)){
    const along=Math.min(lx,lz)
    // Allow a shallow overlap with foliage so the outer aisle remains usable
    // even when every plinth is present.
    const hedgeClearance=cloudBorder.depth/2+clearance-.08
    const edgeDistance=Math.abs(Math.max(lx,lz)-cloudBorder.radius)
    const inGate=Math.abs(along-gateOffset)<=cloudBorder.gateHalfWidth-clearance
    if(inGate && edgeDistance<=.42)return oy+.007
    if(!inGate && edgeDistance<hedgeClearance)return null
  }
  if (lx<=7.75 && lz<=7.75) return oy+.001
  if (island==='moonlake'){
    const terrace=moonWalkHeight(x,z)
    if(terrace!==null)return terrace
    if(lx<=8.19 && lz<=8.18)return 1.95
  }
  switch (island) {
    case 'cloud-garden': return cloudHeight(x,z)
    case 'moonlake': return moonHeight(x,z)
    case 'petopia-city': return cityHeight(x,z)
  }
}
