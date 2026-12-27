import placements from './plaza-layout.json'
import type { IslandId } from '../types'

interface Placement {
  asset: string
  x: number
  z: number
  angle: number
  island?: IslandId
}
export const plazaLayout = (placements as Placement[]).map(p => {
  const angle = p.angle * Math.PI / 180
  return {...p, angle, cos: Math.cos(angle), sin: Math.sin(angle)}
})
const bridges = plazaLayout.filter(p => p.island)
const clearance = .25

// Both ends of each grass crescent are clear of the benches and spoke walks.
export const crescentTrees = [-1,1].flatMap(side=>[-1,1].flatMap(end=>[
  {x:side*6.55,z:end*12.38},
  {x:side*12.38,z:end*6.55},
]))

export function plazaExit(x:number, z:number):IslandId|undefined {
  for (const bridge of bridges) {
    const dx=x-bridge.x, dz=z-bridge.z
    const across=dx*bridge.cos-dz*bridge.sin, along=dx*bridge.sin+dz*bridge.cos
    if (Math.abs(across)<1.96 && along < -5 && along >= -6.8) return bridge.island
  }
}

const pavilionBays = Array.from({length:8}, (_,i) => {
  const a = Math.PI / 8 + i*Math.PI/4
  return {x:2.83*Math.cos(a), z:-2.83*Math.sin(a)}
})
function pavilionFloor(x:number,z:number) {
  for (let i=0; i<8; i++) {
    const a=pavilionBays[i], b=pavilionBays[(i+1)%8]
    if (Math.abs(x-a.x)<.49 && Math.abs(z-a.z)<.49) return null
    if (i%2===0) {
      const dx=b.x-a.x, dz=b.z-a.z
      const t=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)))
      const bx=(a.x+t*dx)*.93, bz=(a.z+t*dz)*.93
      if ((x-bx)**2+(z-bz)**2<.58**2) return null
    }
  }
  return Math.min(.104,Math.max(0,(3.5-Math.hypot(x,z))*.42))
}

// Ground obstacles are specified in the same local coordinates as their editable models.
export function plazaFloor(x:number,z:number):number|null {
  if(crescentTrees.some(t=>(t.x-x)**2+(t.z-z)**2<(.26+clearance)**2))return null
  for (const p of plazaLayout) {
    const dx=x-p.x, dz=z-p.z
    if (Math.abs(dx)>8 || Math.abs(dz)>8) continue
    const u=dx*p.cos-dz*p.sin, v=dx*p.sin+dz*p.cos
    const au=Math.abs(u), av=Math.abs(v)
    switch (p.asset) {
      case 'island-gallery':
        if (av<=6.8 && au<=2.53) return au<1.96 ? .05 : null
        break
      case 'paw-armillary': {
        const radius=Math.hypot(u,v)
        if (radius>=5.5+clearance) break
        // A six-tread fan on the south side opens onto the waterside coping.
        if (v>0 && Math.abs(Math.atan2(u,v))<.60 && radius>3.52)
          return radius>=5.5 ? .018 : .177+.159*Math.min(5,Math.floor((5.5-radius)/.303))
        return null
      }
      case 'petopia-triple-arch':
        if (av<1.64 && au>2.69 && au<7.29) return null
        break
      case 'rose-parterre':
        if ((u/5.05)**2+(v/1.50)**2<1) return null
        break
      case 'water-garden':
        if ((u/4.25)**2+(v/2.25)**2<1) return null
        break
      case 'promenade-pavilion':
        if (u*u+v*v<3.5**2) return pavilionFloor(u,v)
        break
      case 'garden-seat':
        if (au<1.69 && av<.72) return null
        break
      case 'promenade-lantern':
        if (u*u+v*v<.50**2) return null
        break
      case 'flowering-tree':
        if (u*u+v*v<2.25**2) return null
        break
      case 'moon-waypost': case 'cloud-waypost': case 'city-waypost':
        if (au<.92 && av<.53) return null
        break
      case 'paw-cafe':
        if (Math.abs(u-.67)<3.48 && Math.abs(v-.16)<2.60) return null
        break
      case 'visitor-kiosk':
        if (Math.abs(u-.26)<3.55 && av<2.60) return null
        break
      case 'grooming-salon': case 'tailor-shop': case 'accessory-shop': case 'carrier-boutique':
        if (au<3.46 && Math.abs(v-.15)<2.67) return null
        break
    }
  }
  const radius=Math.hypot(x,z)
  if (radius>37.0 && Math.min(Math.abs(x),Math.abs(z))>1.78) return null
  return radius < 38-clearance ? .018 : null
}
