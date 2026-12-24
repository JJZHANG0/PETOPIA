import * as T from 'three'
import { randomSequence, type Point } from './workshop'

type Patch='blue'|'lilac'|'lavender'|'fern'|'boxwood'|'azalea'|'tuft'
export type Meadow=Record<Patch,number[][]>

// Cluster coordinates are on the island surface, in local X/Z. The final value
// scales each cluster. An angle of zero runs along X, with flowers facing +Z.
export function plantMeadow(turf:T.Mesh[],banks:T.Mesh[],flowers:(x:number,z:number,s:number,y:number)=>void){
  const rows:Meadow={blue:[],lilac:[],lavender:[],fern:[],boxwood:[],azalea:[],tuft:[]}
  const rng=randomSequence(8531)
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,-1,0)
  function bed(surface:T.Mesh,[x,z,angle,size]:PointWithAngle,index:number){
    const c=Math.cos(angle),s=Math.sin(angle)
    function plant(key:Patch|'flowers',along:number,across:number,scale:number){
      const px=x+size*(along*c+across*s),pz=z+size*(across*c-along*s)
      if(surface===turf[0]&&pz> -17.58)return
      ray.ray.origin.set(px,16,pz)
      const hit=ray.intersectObject(surface,false)[0]
      if(!hit)return
      const y=hit.point.y
      if(key==='flowers')flowers(px,pz,scale*size,y)
      else rows[key].push([px,y-(key==='tuft'?.012:.045),pz,scale*size,key==='boxwood'?angle:rng()*6.28])
    }
    const sign=index%2?1:-1
    if(index%3!==1){
      for(let j=0;j<(index%2?2:3);j++)plant('boxwood',(j-1)*.8,-.65,.83)
    }
    plant('azalea',-.82*sign,.04,.89)
    plant(index%3?'blue':'lilac',.31*sign,.15,.87)
    if(index%2===0)plant('lilac',1.04*sign,-.01,.62)
    plant('fern',-1.46*sign,.35,1.16)
    plant('fern',.14*sign,.73,.95)
    plant('lavender',1.36*sign,.45,1.07)
    for(let j=0;j<6;j++)plant('flowers',-1.6+j*.62+rng()*.25,.66+rng()*.57,.59+rng()*.48)
    // Alternate the depth of the fringe so no rectangular sod seams remain.
    for(let j=0;j<13;j++)plant('tuft',(rng()-.5)*4.3,.14+rng()*1.49,.76+rng()*.68)
  }
  const groups:[number,PointWithAngle[]][]=[
    // Behind the memorial path, with a gap between the bridge piers.
    [0,[[-5.23,-19.38,.13,1.18],[-2.91,-21.4,-.36,.97],[-.6,-19.57,-.09,1.2],
        [3.25,-19.5,.23,1.08],[6.18,-20.38,.15,.9]]],
    // Across the waterfall, flowers face the water and wrap the stone arcade.
    [2,[[27.26,-18.6,-1.42,1.04],[28.24,-14.67,-1.83,.93],[27.1,-11.08,-1.38,1.12],
        [29.67,-5.07,-1.56,.96],[30.88,-8.83,-1.2,1.18],[31.04,-15.25,-1.62,1.16]]],
    [3,[[-14.23,-23.19,.33,.97],[-10.45,-25.44,-.12,.93],[-8.46,-21.87,.35,.88]]],
    [1,[[12.06,-26.43,.42,.84],[22.65,-26.03,-.4,.92]]],
  ]
  for(const [island,patches] of groups)patches.forEach((patch,i)=>bed(turf[island],patch,i))
  // Low accents on the dry ledges, set back from the cascade lips.
  bed(banks[1],[22.77,-15.83,-1.36,.72],1)
  bed(banks[1],[12.02,-16.32,1.26,.76],1)
  bed(banks[2],[23.66,-10.93,-1.45,.79],1)
  bed(banks[2],[11.46,-9.1,1.33,.72],1)
  bed(banks[3],[11.44,-3.91,1.56,.64],1)
  return rows
}
type PointWithAngle=[...Point,number]
