import { rotunda } from '../cloud-architecture-layout'
import { waterShelves, poolSection } from './cloud-water'
import { cloudBorder, gateOffset } from '../cloud-border'
import * as T from 'three'
import { randomSequence, type Point } from './workshop'

type Patch='juniper'|'cherry'|'broadleaf'|'pads'|'pinkLily'|'whiteLily'|'blue'|'lilac'|'lavender'|'fern'|'boxwood'|'azalea'|'tuft'
export type Meadow=Record<Patch,number[][]>

// Cluster coordinates are on the island surface, in local X/Z. The final value
// scales each cluster. An angle of zero runs along X, with flowers facing +Z.
export function plantMeadow(turf:T.Mesh[],banks:T.Mesh[],flowers:(x:number,z:number,s:number,y:number)=>void){
  const rows:Meadow={juniper:[],cherry:[],broadleaf:[],pads:[],pinkLily:[],whiteLily:[],blue:[],lilac:[],lavender:[],fern:[],boxwood:[],azalea:[],tuft:[]}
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
  // One low clipped run on each side of a flower pocket. The three
  // intervals end at the lamp bases or the clear width of a gate.
  const {radius,gateHalfWidth}=cloudBorder
  const inner=gateOffset-gateHalfWidth,outer=gateOffset+gateHalfWidth
  for(const side of [-1,1])for(const vertical of [false,true]){
    const yaw=vertical?Math.PI/2:0
    const at=(t:number)=>vertical?[side*radius,-8+t]:[t,-8+side*radius]
    for(const [a,b] of [[-7.29,-outer],[-inner,inner],[outer,7.29]]){
      const mid=(a+b)/2,flowerWidth=1.13,len=(b-a-flowerWidth)/2
      for(const u of [a+len/2,b-len/2]){
        const [x,z]=at(u)
        rows.boxwood.push([x,-.022,z,len*.96,yaw,.51,cloudBorder.depth])
      }
      for(const d of [-.26,.26]){
        const [x,z]=at(mid+d)
        rows[d<0?'blue':'lilac'].push([x,-.018,z,.54,yaw+d*3])
      }
    }
  }
  // Layout in plan view. Width follows the local X axis, depth the local Z.
  function block(island:number,x:number,z:number,width:number,depth:number,height:number,yaw=0){
    ray.ray.origin.set(x,16,z)
    const hit=ray.intersectObject(turf[island],false)[0]
    if(hit)rows.boxwood.push([x,hit.point.y-.07,z,width,yaw,height,depth])
  }

  // Tilted squares with a low floral apron. Keep the corners exposed.
  function parterre(island:number,x:number,z:number,size:number,phase:number){
    const angle=Math.PI/4
    for(const i of [-1,1])for(const j of [-1,1]){
      const a=size*.32
      block(island,x+(i+j)*a,z+(i-j)*a,size*.91,size*.91,.79*size,angle)
    }
    for(let k=0;k<24;k++){
      const theta=k*Math.PI/12,c=Math.cos(theta),s=Math.sin(theta)
      const r=size*(1.31/(Math.abs(c)+Math.abs(s))+.23)
      const px=x+c*r,pz=z+s*r
      ray.ray.origin.set(px,16,pz)
      const hit=ray.intersectObject(turf[island],false)[0]
      if(!hit)continue
      const y=hit.point.y
      if(k%3===1){
        const kind=(k+phase)%2?'blue':'lilac'
        rows[kind].push([px,y-.04,pz,.52*size,theta])
      }else flowers(px,pz,.68*size,y)
    }
  }
  parterre(0,-4.42,-19.84,1.04,0)
  parterre(0,-.43,-19.84,1.23,1)
  parterre(0,3.56,-19.84,1.04,0)
  parterre(3,-12.24,-24.68,1.02,1)

  // Flat parterre facing the cascade. +X is up, +Z reads left to right.
  const letters=[
    ['11111','10001','10001','11111','10000','10000','10000'],
    ['11111','10000','10000','11110','10000','10000','11111'],
    ['11111','00100','00100','00100','00100','00100','00100'],
  ]
  const pitch=.32
  letters.forEach((glyph,i)=>glyph.forEach((line,r)=>{
    for(let col=0;col<line.length;col++){
      if(line[col]!=='1')continue
      const z=-13.35+(7*(i-1)+col-2)*pitch
      block(2,27.36+(3-r)*pitch,z,pitch,pitch,pitch)
    }
  }))
  // Short clipped edging directly against each side of the bridge approach.
  for(const side of [-1,1]){
    for(const z of [-6.65,-5.59,-4.53]){
      block(2,27.1+(z+8.5)*1.1/10.6+side*1.41,z,1.06,.48,.5,Math.atan2(-10.6,1.1))
    }
  }
  // Frame the rotunda steps, following the circular plinth.
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const a=side*(.76+i*.209)
    block(1,rotunda.x+4.82*Math.sin(a),rotunda.z+4.82*Math.cos(a),1.01,.57,.55,a)
  }
  const groups:[number,PointWithAngle[]][]=[
    // Behind the memorial path, with a gap between the bridge piers.
    [0,[[-2.44,-19.39,0,.72],[1.58,-19.43,0,.72],[5.74,-20.36,.15,.76]]],
    // Across the waterfall, flowers face the water and wrap the stone arcade.
    [2,[[27.4,-20.45,-1.42,.84],[26.97,-18.85,-1.47,.61],[26.81,-9.37,-1.54,.48],
        [30.16,-5.07,-1.56,.91],[30.88,-8.83,-1.2,1.18],[31.04,-15.25,-1.62,1.16]]],
    [3,[[-14.74,-23.19,.33,.74],[-9.86,-25.85,-.12,.66],[-8.46,-21.87,.35,.88]]],
    [1,[[12.28,-25.87,.69,.76],[22.54,-25.87,-.69,.76]]],
  ]
  for(const [island,patches] of groups)patches.forEach((patch,i)=>bed(turf[island],patch,i))
  // Low accents on the dry ledges, set back from the cascade lips.
  bed(banks[1],[22.77,-15.83,-1.36,.72],1)
  bed(banks[1],[12.02,-16.32,1.26,.76],1)
  bed(banks[2],[23.66,-10.93,-1.45,.79],1)
  bed(banks[2],[11.46,-9.1,1.33,.72],1)
  bed(banks[3],[11.44,-3.91,1.56,.64],1)
  // Spread V3 lily groups along the quieter outer edges of each pool.
  const pond=randomSequence(19412)
  waterShelves.forEach((s,j)=>{
    const count=j===4?22:4
    for(const side of [-1,1])for(let i=0;i<count;i++){
      const {cx,width,z}=poolSection(s,.25+.58*(i+pond())/count)
      const x=cx+side*width*(.43+.39*pond())
      const key=i%6===1?((j+side+i)%4?'pinkLily':'whiteLily'):'pads'
      rows[key].push([x,s.y+.119,z,.46+pond()*.34,pond()*Math.PI*2])
    }
  })
  return rows
}
type PointWithAngle=[...Point,number]
