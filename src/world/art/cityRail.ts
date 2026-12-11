import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Workshop, buffered, type Point } from './workshop'
import { shades, type PlazaParts } from './plazaDetails'

export function cityLightRail(w:Workshop,g:T.Group,parts:PlazaParts) {
  const stations:Point[]=[[-5.04,4.83,-8.6],[-5.12,4.91,-3],[-5.5,5.55,2.6],[-6.77,6.35,7.4],
    [-11.5,6.09,14.6],[-7.1,4.72,19.4],[5.5,4.08,20],[18.6,3.9,15.8],[25.5,3.91,7.4],
    [26.6,4,-1.6],[24.5,4.1,-11.7],[16.2,4.13,-19.1],[3.5,4.2,-23],[-11.42,4.3,-20.6],
    [-16.9,4.4,-15.1],[-12.2,4.4,-11.2]]
  const path=new T.CatmullRomCurve3(stations.map(p=>new T.Vector3(...p)),true,'centripetal')
  const length=path.getLength()
  const v:number[]=[],idx:number[]=[],uv:number[]=[]
  const profile=[[-.56,-.33],[-.68,-.20],[-.67,.02],[-.52,.07],[.52,.07],[.67,.02],[.68,-.20],[.56,-.33]]
  const stepCount=240
  for(let i=0;i<=stepCount;i++){
    const u=i/stepCount,p=path.getPointAt(u),tan=path.getTangentAt(u)
    const normal=new T.Vector3(tan.z,0,-tan.x).normalize()
    for(let j=0;j<=profile.length;j++){
      const [offset,h]=profile[j%profile.length]
      v.push(p.x+normal.x*offset,p.y+h,p.z+normal.z*offset);uv.push(u*38,j/profile.length)
      if(i&&j){const b=i*(profile.length+1)+j,a=b-profile.length-1;idx.push(a-1,b-1,b,a-1,b,a)}
    }
  }
  const concrete=w.material(new T.MeshStandardMaterial({map:w.stone.map,side:T.DoubleSide,roughness:.88}))
  w.put(g,w.geometry(buffered(v,idx,undefined,uv)),concrete,'#d5c6ae',[0,0,0],[1,1,1])
  for(const side of [-1,1])for(const [offset,h,r,col] of [[.58,.14,.034,'#a99b8b'],[.39,.085,.044,'#918c83']] as const){
    const pts=Array.from({length:180},(_,j)=>{
      const t=j/180,p=path.getPointAt(t),tan=path.getTangentAt(t)
      return p.addScaledVector(new T.Vector3(tan.z,0,-tan.x).normalize(),side*offset).add(new T.Vector3(0,h,0))
    })
    const ribbon=w.geometry(new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),240,r,5,true))
    w.put(g,ribbon,parts.alloy,col,[0,0,0],[1,1,1])
  }
  for(let i=0;i<39;i++){
    const u=(i+.35)/39,p=path.getPointAt(u),tan=path.getTangentAt(u)
    const yaw=Math.atan2(tan.x,tan.z)
    w.put(g,w.box,w.stone,'#cfc1ac',[p.x,.13,p.z],[.70,.26,.73],[0,yaw,0])
    w.put(g,w.box,w.stone,'#d8c9af',[p.x,(p.y-.49)/2,p.z],[.39,p.y-.49,.55],[0,yaw,0])
    w.put(g,w.box,w.stone,'#e1d2b7',[p.x,p.y-.47,p.z],[1.30,.29,.67],[0,yaw,0])
  }

  const wagons:T.Group[]=[], windows=w.material(new T.MeshPhysicalMaterial({roughness:.18,metalness:.26,clearcoat:.85}))
  const shell=w.geometry(new RoundedBoxGeometry(.90,.71,1.91,4,.155))
  for(let i=0;i<3;i++){
    const car=w.group(i?'轻轨 · 客车':'轻轨 · 流线车头',g);wagons.push(car)
    w.put(car,shell,w.stone,'#f1e5cf',[0,.53,0],[1,1,1])
    const nose=i===0?1:(i===2?-1:0)
    if(nose){
      w.put(car,w.orb,w.stone,'#efe4d0',[0,.44,nose*.86],[.88,.55,.82])
      w.put(car,w.orb,windows,'#557f9c',[0,.613,nose*.89],[.76,.282,.49],[nose*-.11,0,0])
      for(const s of [-1,1])w.put(car,w.orb,parts.warm,'#fff2be',[s*.275,.403,nose*1.177],[.087,.063,.064])
    }
    for(const side of [-1,1]){
      w.put(car,w.box,w.rough,'#cf8491',[side*.452,.389,0],[.012,.102,1.64])
      w.put(car,w.box,parts.alloy,'#d6ab72',[side*.452,.302,0],[.017,.027,1.73])
      for(let j=0;j<4;j++)w.put(car,w.box,windows,'#678fa4',[side*.447,.645,(j-1.5)*.412],
        [.021,.26,.337])
    }
    for(const z of [-.56,.56])w.put(car,w.box,parts.alloy,'#58575a',[0,.169,z],[.68,.18,.42])
  }
  return (elapsed:number)=>{
    for(let i=0;i<wagons.length;i++){
      const u=((elapsed*.018+.053-i*2.09/length)%1+1)%1,p=path.getPointAt(u),tan=path.getTangentAt(u)
      wagons[i].position.copy(p);wagons[i].rotation.set(-Math.asin(tan.y),Math.atan2(tan.x,tan.z),0,'YXZ')
    }
  }
}
