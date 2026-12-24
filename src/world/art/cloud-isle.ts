import { loggiaEnd, rotunda } from '../cloud-architecture-layout'
import { plantMeadow } from './cloud-meadow'
import { cloudFlora } from './cloud-flora'
import { cloudSeats, cloudTaps } from '../cloud-fixtures'
import { companionFurniture } from './companion-furniture'
import { companionPath } from './companion-path'
import { cloudMainland } from '../ground-shapes'
import { sitePath } from '../../site-path'
import * as T from 'three'
import { Workshop, buffered, randomSequence, type Point } from './workshop'
import type { Island } from './terrain'
import { cloudLand, limestone } from './cloud-rock'
import { CloudArchitecture } from './cloud-architecture'
import { cloudWater, waterShelves, poolSection } from './cloud-water'

const tau=Math.PI*2
const pavingColors=['#d8bf9c','#e3ceae','#e9d6b5','#d6c5a8','#decaab','#e5d5b7']

// Offset the joints on alternate rows; each face follows the path curvature.
function flagstones(w:Workshop,g:T.Group,route:Point[],width:number,mat:T.Material) {
  const curve=new T.CatmullRomCurve3(route.map(p=>new T.Vector3(...p)),false,'centripetal')
  const rows=Math.ceil(curve.getLength()/.94),columns=Math.max(2,Math.round(width/.93))
  const p:number[]=[],c:number[]=[],uv:number[]=[],idx:number[]=[]
  const rng=randomSequence(415+Math.floor(curve.getLength()))
  function vertex(t:number,d:number,color:T.Color) {
    const center=curve.getPointAt(t), dir=curve.getTangentAt(t)
    const along=Math.hypot(dir.x,dir.z)
    const x=center.x+dir.z/along*d,z=center.z-dir.x/along*d
    p.push(x,center.y,z);c.push(color.r,color.g,color.b);uv.push(x*.34,z*.34)
  }
  for(let j=0;j<rows;j++){
    const start=(j+.014)/rows,end=(j+.986)/rows
    const divisions=[0]
    for(let i=j%2?.5:1;i<columns;i++)divisions.push(i/columns)
    divisions.push(1)
    for(let i=1;i<divisions.length;i++){
      const left=(divisions[i-1]-.5)*width+.011,right=(divisions[i]-.5)*width-.011,k=p.length/3
      const color=new T.Color(pavingColors[Math.floor(rng()*pavingColors.length)])
      vertex(start,left,color);vertex(start,right,color);vertex(end,right,color);vertex(end,left,color)
      idx.push(k,k+1,k+2,k,k+2,k+3)
    }
  }
  // Some paths run north and some south; tangent-based winding remains consistent.
  const mesh=new T.Mesh(w.geometry(buffered(p,idx,c,uv)),mat)
  mesh.receiveShadow=true;g.add(mesh)
}

function staircase(w:Workshop,g:T.Group,x:number,z:number,y:number,width:number,steps:number,dh:number,run:number) {
  for(let i=0;i<steps;i++){
    const h=(i+1)*dh
    w.put(g,w.box,w.stone,pavingColors[i%6],[x,y+h*.5,z-i*run],[width,h,run+.015])
    w.put(g,w.box,w.stone,'#f0dcba',[x,y+h-.037,z-i*run+.008],[width+.05,.077,run+.076])
  }
}

export function buildCloudIsle(w:Workshop,parent:T.Group) {
  const terraces=w.group('Cloud Garden Isle terrain',parent)
  const road=w.group('Promenade and stairs',parent)
  const arch=new CloudArchitecture(w,parent)
  const rng=randomSequence(71224)
  const loader=new T.TextureLoader()
  const pavingMap=w.texture(loader.load(sitePath('assets/stone/promenade.webp')))
  const pavingHeight=w.texture(loader.load(sitePath('assets/stone/promenade-height.webp')))
  for(const map of [pavingMap,pavingHeight]){map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8}
  pavingMap.colorSpace=T.SRGBColorSpace
  const pathStone=w.material(new T.MeshStandardMaterial({map:pavingMap,bumpMap:pavingHeight,bumpScale:.033,roughness:.85,vertexColors:true,side:T.DoubleSide}))
  const walk=(points:Point[],width:number)=>flagstones(w,road,points,width,pathStone)
  const levels:Island[]=[
    cloudMainland,
    {x:17.2,z:-32.0,rx:13.1,rz:9.4,y:7.53,depth:16,seed:61},
    {x:29.5,z:-12.4,rx:5.4,rz:14.7,y:3.98,depth:12,seed:96},
    {x:-11.3,z:-24.8,rx:7.6,rz:6.8,y:3.20,depth:10,seed:191},
    {x:-37,z:-39,rx:7.5,rz:5.7,y:1.5,depth:7,seed:111},
    {x:49,z:-49,rx:11,rz:6.2,y:7.4,depth:10,seed:37},
  ]
  const rock=limestone(w)
  const turf=levels.map(land=>cloudLand(w,terraces,land,rock))
  const {banks,animateWater}=cloudWater(w,terraces,rock)

  const pavilion=arch.rotunda(rotunda.x,rotunda.ground+.12,rotunda.z)
  staircase(w,road,rotunda.x,rotunda.z+5,rotunda.ground-.09,3.65,5,.17,.39)
  arch.bridge([-8.6,3.32,-23.8],[8.1,3.32,-23.8],4,2.44)
  arch.bridge([27.1,3.98,-8.5],[28.2,3.98,2.1],3,2.08)

  const west:Point[]=[[-9.1,-.11,13.6],[-9.2,-.13,9.3],[-10,-.13,5.08],
    [-11,-.13,.85],[-11.7,-.13,-3.38],[-12,-.13,-7.60],[-11.9,-.13,-11.9],[-11.5,-.13,-16.2]]
  const east:Point[]=[[28.4,4.05,-9.32],[29.0,4.05,-12.54],[29.2,4.05,-16.23],[29.0,4.05,-20.4]]
  const rear:Point[]=[[-16.0,3.24,-25],[-12.7,3.24,-26.6],[-9.1,3.24,-27.6],[-5.4,3.24,-27.9]]
  for(const [points,h,d] of [[west,3.30,.61],[east,2.69,.46],[rear,2.51,.44]] as const){
    arch.arcade(points,h,d)
  }
  const mainWalk:Point[]=[[-4.9,-.095,17],[-5.8,-.065,12.5],[-5.6,-.075,8.0],[-3.5,-.075,4.5],[0,-.075,2.1],[4.5,-.075,2.2],[8.4,-.075,1.1]]
  walk(mainWalk,3.0)
  // Stop the inlay before the approaches meet at the meadow.
  companionPath(w,road,mainWalk,3,7.2,1)
  const overlook:Point[]=[[.72,-.081,13.65],[3.02,-.078,10.76],[5.48,-.078,8.14],[7.49,-.075,5.04],[8.5,-.072,1.45]]
  walk(overlook,2.70)
  const loggia:Point[]=[[-1.75,-.13,12.56],[1.1,-.13,9.43],[3.55,-.13,6.22],[loggiaEnd[0],-.13,loggiaEnd[1]]]
  arch.arcade(loggia,2.92,.49,'Cloud promenade loggia')
  const fixtures=companionFurniture(w,parent)
  for(const [x,z,yaw,side] of cloudSeats)fixtures.bench(x,-.155,z,yaw,side)
  const flows=cloudTaps.map(([x,z,yaw])=>fixtures.fountain(x,-.13,z,yaw))
  companionPath(w,road,overlook,2.7)
  // Leave the central bay open; small asymmetrical clusters flank the walk.
  for(const [x,z,size] of [[3.19,8.13,.47],[3.78,7.86,.28],
    [7.04,8.86,.39],[-7.77,11.26,.38],[-7.48,10.88,.25],
    [-3.49,7.05,.41],[-6.12,3.11,.32],[-9.96,-5.38,.43],[-10.27,-5.86,.28],
    [9.86,-11.32,.36],[6.14,-17.4,.34]])fixtures.stone(x,z,size)
  for(const [x,z,size] of [[-.23,11.48,.78],[.06,11.78,.48],[2.92,7.75,.68],
    [3.26,7.61,.93],[5.42,3.72,.57],[6.93,9.38,.76],[7.37,9.06,.51],
    [-7.97,11.79,.61],[-8.15,10.9,.82],[-7.71,6.51,.66],[-3.24,7.42,.72],
    [-7.51,3.93,.59],[-6.08,2.69,.69],[-10.04,-2.61,.88],[-10.56,-5.65,.53],
    [-10.23,-10.3,.82],[9.98,-10.75,.54],[5.64,-17.51,.69]])fixtures.flowers(x,z,size)
  for(const x of [-8.66,8.62])walk([[x,-.07,1.4],[x,-.07,-7.5],[x,-.07,-16.4]],1.58)
  walk([[-9,-.07,-16.65],[0,-.07,-16.65],[9,-.07,-16.65]],1.4)
  walk([[-7.7,-.063,.48],[0,-.063,.48],[7.7,-.063,.48]],1.08)
  const urns:[number,number,number,number][]=[[-10.1,0,11.9,1.28],[-9.46,0,2.67,1.1],[7.9,.01,.45,1.38]]
  // Keep each basin and its hydrangea together on the upper lawn.
  for(const [side,front,size] of [[-1,5.94,1.05],[1,5.94,1.04],[-1,4.52,1.2],[1,4.52,1.2]]){
    urns.push([rotunda.x+side*2.68,rotunda.ground-.012,rotunda.z+front,size])
  }
  const meadow=plantMeadow(turf,banks,fixtures.flowers)
  // Check trunks against oriented hedge footprints on the same level.
  function clearPlanting(x:number,y:number,z:number,r:number){
    if(x>-9.1&&x<8.6&&Math.abs(z+23.8)<1.4+r)return false
    return meadow.boxwood.every(([cx,cy,cz,width,yaw,,depth])=>{
      if(Math.abs(y-cy)>1.1)return true
      const dx=x-cx,dz=z-cz,c=Math.cos(yaw),s=Math.sin(yaw)
      const u=Math.max(0,Math.abs(dx*c-dz*s)-width*.55)
      const v=Math.max(0,Math.abs(dx*s+dz*c)-depth*.55)
      return Math.hypot(u,v)>r
    })
  }
  for(const [x,y,z,s] of urns){
    arch.urn(x,y,z,s)
  }

  // Use the same instanced ground cover as the flower beds. Sample the
  // intended shelf only, since several terraces overlap in plan view.
  const coverRng=randomSequence(6023),probe=new T.Raycaster()
  probe.ray.direction.set(0,-1,0)
  function cover(surface:T.Mesh,x:number,z:number,size:number,fern:boolean){
    probe.ray.origin.set(x,16,z)
    const hit=probe.intersectObject(surface,false)[0]
    if(!hit)return
    const y=hit.point.y
    meadow.tuft.push([x,y-.015,z,size,coverRng()*tau])
    if(fern)meadow.fern.push([x,y-.035,z,size*1.04,coverRng()*tau])
  }
  function border(a:Point,b:Point,count:number,spread:number,size:number){
    for(let i=0;i<count;i++){
      const t=(i+.5)/count
      const x=a[0]+(b[0]-a[0])*t+(coverRng()-.5)*spread
      const z=a[2]+(b[2]-a[2])*t+(coverRng()-.5)*spread
      cover(turf[0],x,z,size*(.74+coverRng()*.42),i%3!==1)
    }
  }
  for(let i=1;i<loggia.length;i++){
    const a=loggia[i-1],b=loggia[i]
    border([a[0]-.52,-.12,a[2]],[b[0]-.52,-.12,b[2]],4,.32,.63)
  }
  // Keep the 5×5 lawn clear; borders follow the outer edges of its walkways.
  border([-10.15,-.13,-16],[-10.47,-.13,-10.68],7,.48,1.02)
  border([-11.43,-.13,-9.9],[-11.31,-.13,-6.62],5,.23,.84)
  border([-10.76,-.13,-5.9],[-10.82,-.13,-2.73],5,.55,.86)
  border([-11.35,-.13,-1.77],[-11.53,-.13,.32],3,.21,.91)
  border([9.86,-.13,-15.7],[9.93,-.13,1.5],21,.45,1.12)
  border([-7.47,-.13,-17.6],[7.48,-.13,-17.6],19,.52,.95)
  for(const [a,b,s] of [
    [[-9.53,-.13,15.73],[-9.64,-.13,7.94],.74],[[-3.09,-.13,16],[-3.28,-.13,8.8],.85],
    [[-3.76,-.13,8.8],[-1.91,-.13,5.5],1.20],[[-8.84,-.13,6.47],[-8.39,-.13,3.19],.69],

  ] as [Point,Point,number][])border(a,b,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])*1.35),.55,s)
  border([1.3,-.13,4.05],[5.6,-.13,3.16],9,.42,1.08)
  // All three V3 tree masters are five units tall.
  const trees=randomSequence(217)
  function plantTree(kind:'juniper'|'cherry'|'broadleaf',x:number,y:number,z:number,h:number){
    meadow[kind].push([x,y-.045,z,h/5,trees()*tau])
  }
  for(const [j,s] of waterShelves.entries()){
    for(const side of [-1,1]){
      // Follow the actual pool contour so roots stay on the dry bank.
      for(let k=0;k<12;k++){
        const t=.24+(.65/12)*(k+coverRng()*.65)
        const {cx,width,z}=poolSection(s,t)
        const x=cx+side*(width+.35+coverRng()*.47)
        cover(banks[j],x,z,.82+coverRng()*.4,coverRng()<.66)
      }
      if(j<4 && !(side===1&&j===2))plantTree('juniper',s.x+side*s.width*.40,s.y-.02,s.z-s.length*.57,2.1+j*.21)
    }
  }

  // Reserve the full arch spans, not just the column footprints.
  const spans=[west,east,rear,loggia].flatMap(row=>row.slice(1).map((end,i)=>
    new T.Line3(new T.Vector3(...row[i]).setY(0),new T.Vector3(...end).setY(0))))
  const nearest=new T.Vector3()
  function clearOfArcades(x:number,z:number,radius:number){
    const base=new T.Vector3(x,0,z)
    return spans.every(span=>span.closestPointToPoint(base,true,nearest).distanceTo(base)>radius+.54)
  }
  for(const [i,land] of levels.entries()){
    const n=[31,22,17,9,6,13][i]
    for(let j=0;j<n;j++){
      const a=(j+rng()*.47)/n*tau,r=.68+rng()*.19
      const x=land.x+Math.cos(a)*land.rx*r,z=land.z+Math.sin(a)*land.rz*r
      if(i===0 && ((x>-12.2&&x<9.7&&z>-18.5) || (x>5&&z>-18)))continue
      if(i===1 && z>-25.8 && x>12.5 && x<22.9)continue
      if(i===2 && x<30 && z>-21.5)continue
      const height=(i<=2?3.4:2.85)+rng()*3.7
      // Keep the two existing flower beds open after shifting the hedge.
      if(i===1 && Math.hypot(Math.abs(x-rotunda.x)-5.13,z+25.87)<1.15)continue
      if(!clearOfArcades(x,z,height*.23)||!clearPlanting(x,land.y,z,.21*height))continue
      // Keep the seeded tree sequence intact while clearing the rear roofline.
      const treeZ=i===1 && Math.hypot(x-rotunda.x,z-rotunda.z)<5.6 ? z-.85 : z
      plantTree('juniper',x,land.y,treeZ,height)
      if(j%3===0)cover(turf[i],x+.45,treeZ-.4,1.35,true)
    }
  }
  for(const [x,y,z,h,pink] of [[-15.18,-.19,6.9,5.65,0],[-16.16,-.2,-10.45,5.1,0],
    [32.5,3.98,-13,3.9,0],[-14.6,3.2,-28.61,3.1,1]]){
    if(clearOfArcades(x,z,h*.72)&&clearPlanting(x,y,z,.45))plantTree(pink?'cherry':'broadleaf',x,y,z,h)
  }
  cloudFlora(w,parent,west,loggia,east,pavilion,urns,meadow)
  return {update(elapsed:number){animateWater(elapsed);for(const flow of flows)flow(elapsed)}}
}
