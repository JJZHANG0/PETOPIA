import * as T from 'three'
import { bankHeight as ground, shore } from '../ground-shapes'
import { Workshop, buffered, randomSequence, type Point } from './workshop'
import { CloudArchitecture } from './cloud-architecture'
import { cloudPlanting } from './cloud-planting'
import { pavilion } from './architecture'
import { plazaParts } from './plazaDetails'
import { glowMap, moonWater } from './moonlake-water'
import { moonBoat } from './moonlake-boat'
import { moonWoods } from './moonlake-woods'
import { moonManor } from './moonlake-manor'
import { gardenPlants } from './garden-plants'

const tau=2*Math.PI

function banks(w:Workshop,g:T.Group) {
  const cols=156,rings=[-1.3,-.55,-.05,.30,1.0,2.25,3.5,5.2,7.1,9.3,12,15.4,19,23,28]
  const p:number[]=[],uv:number[]=[],idx:number[]=[],c:number[]=[]
  for(const [j,off] of rings.entries())for(let i=0;i<=cols;i++){
    const [x,,z]=shore(i/cols*tau,off)
    p.push(x,ground(x,z,off),z);uv.push(x*.30,z*.30)
    const color=new T.Color(j<3?'#968571':'#869064').multiplyScalar(.91+.08*Math.sin(x*.71+z*.49))
    c.push(color.r,color.g,color.b)
    if(i&&j){const b=j*(cols+1)+i,a=b-cols-1;idx.push(a-1,a,b-1,a,b,b-1)}
  }
  const turf=w.material(w.grass.clone());turf.vertexColors=true;turf.side=T.DoubleSide
  const mesh=new T.Mesh(w.geometry(buffered(p,idx,c,uv)),turf);mesh.receiveShadow=true;g.add(mesh)
  w.put(g,w.box,w.stone,'#bfae90',[-30,1.70,-6],[16.38,.47,16.37])
  const lawn=w.geometry(new T.PlaneGeometry(16.13,16.13)),tc=lawn.getAttribute('uv')
  for(let i=0;i<tc.count;i++)tc.setXY(i,tc.getX(i)*7,tc.getY(i)*7)
  w.put(g,lawn,w.grass,'#9eaa75',[-30,1.947,-6],[1,1,1],[-Math.PI/2,0,0],false)
  // A continuous ring walk has staggered paving courses and a carved lakeside curb.
  const stoneShades=['#d1bdad','#d9c7b8','#cbb6a8','#e4d0bc','#cfbcae']
  const blocks=152
  for(let j=0;j<4;j++)for(let k=0;k<blocks;k++){
    const a=(k+(j%2)*.5)/blocks*tau,b=a+tau/blocks
    const p=shore(a,.52+j*.68),q=shore(b,.52+j*.68)
    const dx=q[0]-p[0],dz=q[2]-p[2],angle=-Math.atan2(dz,dx)
    w.put(g,w.box,w.stone,stoneShades[(j*5+k*17)%5],[(q[0]+p[0])*.5,.538,(p[2]+q[2])*.5],
      [Math.hypot(dx,dz)-.025,.07,.653],[0,angle,0],false)
    if(!j)w.put(g,w.box,w.stone,'#dcccb3',[(q[0]+p[0])*.5-.39*Math.cos(a),.375,(p[2]+q[2])*.5-.39*Math.sin(a)],
      [Math.hypot(dx,dz)+.012,.45,.17],[0,angle,0])
  }
}

function ridges(w:Workshop,g:T.Group) {
  for(let layer=0;layer<2;layer++) {
    const p:number[]=[],c:number[]=[],idx:number[]=[],n=196
    for(let j=0;j<5;j++)for(let i=0;i<=n;i++){
      const a=i/n*tau,d=48+layer*25+j*4.2
      const crags=5+2.5*Math.sin(a*9+layer)+2.1*Math.cos(a*14+.4)+Math.sin(a*31+layer)*1.1
      const h=[.7,2.9,crags+2.6,crags+4.1+layer*1.5,.5][j]
      p.push(Math.cos(a)*d,h,-10+Math.sin(a)*d)
      const col=new T.Color(layer?'#777b98':'#5e706d').multiplyScalar(.84+.11*Math.sin(a*17+j*.78))
      c.push(col.r,col.g,col.b)
      if(i&&j){const b=j*(n+1)+i,prev=b-n-1;idx.push(prev-1,prev,b-1,prev,b,b-1)}
    }
    const mat=w.material(new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}))
    g.add(new T.Mesh(w.geometry(buffered(p,idx,c)),mat))
  }
}

export function buildMoonlake(w:Workshop,parent:T.Group,changed:()=>void) {
  const g=w.group('Moonlake · the lantern garden',parent)
  const landscape=w.group('Lake shores and garden path',g)
  banks(w,landscape);ridges(w,landscape)
  const animateWater=moonWater(w,g),parts=plazaParts(w),green=cloudPlanting(w,g)
  const animateBoat=moonBoat(w,g,parts)
  moonManor(w,g)
  const balcony=new CloudArchitecture(w,g)
  // Quayside known from the cover: lantern column, flower urns and the mooring ring.
  for(let j=0;j<5;j++){
    const a=1.84+j*.139,b=a+.139
    const start=shore(a,.16),end=shore(b,.16)
    balcony.railing(start,end)
    w.put(g,w.box,w.stone,'#e1cfb3',[start[0],.96,start[2]],[.62,.9,.62],[0,-a,0])
    w.put(g,w.box,w.stone,'#f1dfc4',[start[0],1.44,start[2]],[.72,.14,.72],[0,-a,0])
    balcony.urn(start[0],1.52,start[2],.83)
    green.shrub(start[0],2.19,start[2],.93,true)
  }
  w.put(g,w.box,w.stone,'#c5b59c',[-4.87,.27,11.52],[1.28,.53,2.27])
  w.put(g,w.tube,w.brass,'#7e6040',[-4.74,.72,10.83],[.22,.48,.22])
  w.put(g,w.orb,w.brass,'#b1996b',[-4.74,.97,10.83],[.31,.14,.31])

  const spit=w.geometry(new T.CylinderGeometry(1,1.12,.88,72))
  w.put(g,spit,w.stone,'#bbad97',[-15.25,-.03,3.50],[6.64,1.04,8.35])
  w.put(g,w.disc,w.grass,'#89965e',[-15.25,.425,3.50],[13.29,.10,16.76])
  const arcPoints:Point[]=[[-11.52,.49,9.5],[-10.82,.49,5.96],[-11.05,.49,2.40],[-12.13,.49,-1.03],[-14.08,.49,-4.02]]
  balcony.arcade(arcPoints,2.8,.52)
  for(let i=1;i<arcPoints.length;i++){
    const a=arcPoints[i-1],b=arcPoints[i],top=3.33+1.23*Math.hypot(b[0]-a[0],b[2]-a[2])/2.3+.19
    green.ivy([a[0],top,a[2]],[b[0],top,b[2]],-1)
  }
  for(let j=0;j<17;j++){
    const a=-.67+j*.12
    green.shrub(-15.25+6.24*Math.cos(a),.48,3.50+7.75*Math.sin(a),1.11+.18*Math.sin(j*2.4),j%3!==2)
  }
  // The principal rotunda stands on a planted promontory opposite the quay.
  const east=w.group('Pavilion promontory',g)
  const baseRock=w.geometry(new T.CylinderGeometry(1,1.08,.96,60))
  w.put(east,baseRock,w.stone,'#bdad98',[18.7,-.08,-17.0],[5.2,.93,4.15])
  w.put(east,w.disc,w.grass,'#91a273',[18.7,.395,-17.0],[10.48,.08,8.36])
  w.put(east,w.box,w.stone,'#dac9b3',[22.95,.23,-17.0],[4.2,.43,2.12])
  const temple=new CloudArchitecture(w,east)
  temple.group.position.set(18.2,.44,-17.25);temple.group.scale.setScalar(.67);temple.rotunda(0,0,0)
  pavilion(w,g,6.7,.55,-31.37,.66)
  pavilion(w,g,-13.3,.58,-26.25,.60)
  const bulb=w.material(new T.MeshBasicMaterial({color:0xffce83,toneMapped:false}))
  const halos=w.material(new T.SpriteMaterial({map:glowMap(w),color:0xffcf90,transparent:true,depthWrite:false,
    toneMapped:false,blending:T.AdditiveBlending}))
  const addHalo=(x:number,y:number,z:number,scale:number,group:T.Group=g)=>{
    const sprite=new T.Sprite(halos);sprite.position.set(x,y,z);sprite.scale.set(scale,scale,1);group.add(sprite)
  }
  for(const [x,y,z,s] of [[18.2,.44,-17.25,1],[6.7,.55,-31.37,.55],[-13.3,.58,-26.25,.50]]){
    w.put(g,w.orb,bulb,'#fff3d8',[x,y+2.1*s,z],[.34*s,.60*s,.34*s])
    addHalo(x,y+2.1*s,z,3.3*s)
    const light=new T.PointLight(0xffc376,72*s,12*s,2)
    light.position.set(x,y+2.25*s,z);g.add(light)
  }

  const lampBase=w.group('Lakeside lantern posts',g);lampBase.position.y=.55
  for(let i=0;i<36;i++){
    const a=(i+.30)/36*tau, pt=shore(a,2.45)
    const close=a>1.65&&a<2.65
    if((a>1.40&&a<1.94) || (close && i%2))continue
    const s=close?1.16:.74
    parts.lamp(lampBase,pt[0],pt[2],s)
    addHalo(pt[0],.56+2.43*s,pt[2],2.3*s)
  }
  parts.lamp(lampBase,-10.02,11.30,1.45)
  addHalo(-10.02,4.06,11.30,3.3)
  const closest=shore(2.14,2.45)
  const key=new T.PointLight(0xffc477,20,7,2);key.position.set(closest[0],3.2,closest[2]);g.add(key)
  addHalo(.52,.58,7.28,1.2)
  const rng=randomSequence(2345)
  const garden=gardenPlants(w,g,513)
  // The quay, its mooring ring and the rowboat occupy the middle of this bay.
  // Keep the pads on the water side and the red flowers on the sloping shelf
  // below the curb. None of the clumps occupy the four courses of paving.
  for(const [i,a] of [1.19,1.46,1.72,1.95,2.82,4.94].entries()){
    const [x,,z]=shore(a,-2.34)
    garden.add(i%2?'botanical/white-lily':'botanical/pink-lily',x,0,z,1.32)
    for(const sign of [-1,1]){
      const [u,,v]=shore(a+sign*.052,-2.17+sign*.41)
      garden.add('botanical/pads',u,0,v,sign>0?.84:1.08)
    }
  }
  for(const a of [1.24,1.54,1.99,2.86,4.97]){
    for(const [da,h] of [[-.017,.85],[.012,1.21]]){
      const [x,,z]=shore(a+da,-.32)
      garden.add('botanical/canna',x,ground(x,z,-.32)-.035,z,h)
    }
  }
  for(let i=0;i<70;i++) {
    const a=(i+rng()*.37)/70*tau,[x,,z]=shore(a,3.46)
    const s=1.0+rng()*.63
    if(i%7===2||i%7===3)garden.add('barberry',x,ground(x,z,3.46)-.04,z,s*.65)
    else green.shrub(x,ground(x,z,3.46),z,s,i%3!==2)
  }
  for(const [a,b] of [
    [[-8.75,.54,16.8],[-11.88,.54,11.98]],
    [[-12.04,.56,11.62],[-17.39,.56,7.17]],
    [[-38,1.85,-13.84],[-38,1.85,1.87]],
    [[-38.0,1.85,-14.11],[-22.05,1.85,-14.11]],
  ] as [Point,Point][])green.border(a,b,13,.66,1.25)
  for(let j=0;j<24;j++){
    const a=j*tau/24
    green.shrub(18.7+4.45*Math.cos(a),.44,-17+3.39*Math.sin(a),.9+rng()*.36,j%3!==1)
  }
  const oak=moonWoods(w,g)
  const loneTrees:Point[]=[[-16.4,.66,12.9],[-21.5,.75,9.4],[24.5,.95,-24.1],
    [-7.78,3.61,-38],[10.7,1.95,-35.2]]
  for(const [j,[x,y,z]] of loneTrees.entries())oak(x,y,z,4.1+rng()*1.7,j===0)
  for(const [angle,offset,h] of [[2.09,5.36,7.85],[-.045,4.9,6.14]]){
    const [x,,z]=shore(angle,offset)
    garden.add('willow',x,ground(x,z,offset)-.094,z,h/6)
  }
  garden.finish(changed)
  // Keep the manor's southern approach open between its steps and the lakeshore.
  const manorGrounds=(x:number,z:number)=>Math.abs(x+15.6)<8.65 && z>-43.05 && z<-27.7
  for(let j=0;j<112;j++){
    const a=j*2.39996,off=4.0+rng()*10.2,[x,,z]=shore(a,off)
    if(Math.abs(x+30)<8.7&&Math.abs(z+6)<9.1 || manorGrounds(x,z))continue
    if(z>8&&x>-12.6&&x<9)continue
    const y=ground(x,z,off)
    if(j%4===0)green.cypress(x,y,z,2.9+rng()*3.1)
    else oak(x,y,z,2.9+rng()*3.9)
  }
  // Forested foothills soften the horizon behind the water and the manor.
  for(let j=0;j<60;j++){
    const a=Math.PI+Math.PI*j/60,off=13+rng()*7.3,[x,,z]=shore(a,off)
    if(manorGrounds(x,z))continue
    oak(x,ground(x,z,off),z,3.0+rng()*4.8)
  }
  // Warm translucent paper around a glowing candle, with an open bottom and wire rim.
  const paper=w.material(new T.MeshStandardMaterial({color:0xffb275,emissive:0xff8732,emissiveIntensity:.71,roughness:.91,side:T.DoubleSide}))
  const shade=w.geometry(new T.LatheGeometry([[.21,0],[.28,.08],[.41,.70],[.38,.82],[.25,.89]]
    .map(([r,y])=>new T.Vector2(r,y)),12))
  const lanterns:T.Group[]=[]
  for(const [x,y,z,s] of [[-.9,7.9,-9.5,.75],[9.9,9.1,-14.8,1.05],[-7.4,8.2,-17.5,.62],[3.5,7.0,-31,.56],[25,12,-41,.61]]){
    const lamp=w.group('Floating paper lantern',g);lamp.position.set(x,y,z);lamp.scale.setScalar(s)
    w.put(lamp,shade,paper,'#ffdfa6',[0,0,0],[1,1,1])
    w.put(lamp,w.torus,w.brass,'#a07a47',[0,0,0],[.214,.214,.42],[Math.PI/2,0,0])
    w.put(lamp,w.orb,bulb,'#fff7cd',[0,.07,0],[.18,.18,.18])
    addHalo(0,.27,0,1.73,lamp);lanterns.push(lamp)
  }
  const baseHeights=lanterns.map(lamp=>lamp.position.y)
  return {update(elapsed:number){
    animateWater(elapsed);animateBoat(elapsed)
    lanterns.forEach((lamp,i)=>{lamp.position.y=baseHeights[i]+Math.sin(elapsed*.25+i)*.15;lamp.rotation.z=Math.sin(elapsed*.29+i)*.04})
  }}
}
