import * as T from 'three'
import { Workshop, buffered, type Point } from './workshop'
import { lathe, plazaParts, shades, type PlazaParts } from './plazaDetails'
import { animalStatues } from './cityAnimals'
import { buildCityArchitecture } from './cityBuildings'
import { cityWater, terracedFalls } from './cityWater'
import { cityLightRail } from './cityRail'
import { parkPlants } from './park-plants'
import { gardenPlants } from './garden-plants'

function paving(w:Workshop) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#b6ac99';ctx.fillRect(0,0,512,512)
  const tones=['#d7c8b3','#dfd1bc','#e4d4c1','#d1c0ae','#dfceba','#e6d9c5']
  for(let row=0;row<8;row++)for(let col=-1;col<5;col++){
    ctx.fillStyle=tones[Math.floor(w.rng()*tones.length)]
    const x=(col+(row%2)*.5)*128,y=row*64
    ctx.fillRect(x+1.2,y+1.2,125.8,61.8)
    ctx.fillStyle='rgba(255,248,229,.40)';ctx.fillRect(x+1.5,y+1.5,125,1.3)
  }
  for(let i=0;i<16000;i++){ctx.fillStyle=w.rng()<.5?'rgba(146,121,90,.06)':'rgba(255,246,221,.12)';ctx.fillRect(w.rng()*512,w.rng()*512,1+w.rng()*2,1)}
  const map=w.texture(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
  return w.material(new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.012,roughness:.82}))
}

function ground(w:Workshop,g:T.Group) {
  w.put(g,w.disc,w.water,'#91c8cd',[0,-1.93,0],[188,.26,172],[0,0,0],false)
  for(const [rx,rz,y,h,col] of [[28.2,24.4,-1.13,1.68,'#b19e8c'],[28.05,24.24,-.30,.32,'#d2c5ab'],
    [28.02,24.14,-.141,.09,'#d8ccb3'],[27.63,23.77,-.077,.048,'#8ba565']] as const) {
    w.put(g,w.disc,y>-.1?w.grass:w.stone,col,[0,y,-1],[rx*2,h,rz*2],undefined,false)
  }
  const stone=paving(w)
  function slab(x:number,z:number,dx:number,dz:number,disk=false,level=-.034) {
    const geo:T.BufferGeometry=disk?new T.CircleGeometry(1,80):new T.PlaneGeometry(2,2)
    const uv=geo.getAttribute('uv')
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*dx/5.2,uv.getY(i)*dz/5.2)
    w.put(g,w.geometry(geo),stone,'#fff6e9',[x,level,z],[dx/2,dz/2,1],[-Math.PI/2,0,0],false)
  }
  slab(0,-.5,11,45);slab(0,0,15.6,15.6,true,-.028);slab(0,-.8,52.3,3.35,false,-.031)
  // The east meadow measures 15.5 m on both axes. Public plots are mounted by the scene controller.
  w.put(g,w.box,w.grass,'#98ad70',[16.3,-.065,-2],[15.50,.114,15.50],undefined,false)
  for(const side of [-1,1]){
    slab(16.30+side*8.21,-2,.84,17.21,false,-.025)
    slab(16.30,-2+side*8.2,15.67,.82,false,-.024)
  }
  for(const s of [-1,1])for(let i=0;i<32;i++){
    const z=-14.0+i*.99
    w.put(g,w.box,w.stone,'#d5bf9f',[s*4.63,.005,z],[.17,.113,.95])
  }
}

function cityFountain(w:Workshop,g:T.Group,parts:PlazaParts,flow:T.Material) {
  const body=w.group('友爱广场 · 伙伴雕像与石泉',g)
  const basin=lathe(w,[[0,0],[3.37,0],[3.43,.12],[3.38,.23],[3.22,.25],[3.16,.15],[2.90,.12],[2.88,.31],
    [2.94,.41],[2.87,.49],[2.82,.87],[2.91,.91],[2.91,1.03],[2.84,1.075],[0,1.075]],72)
  w.put(body,basin,w.stone,'#b8ac9c',[0,0,0],[1,1,1])
  w.put(body,w.disc,w.water,'#d7efec',[0,.17,0],[6.48,.048,6.48],undefined,false)
  w.put(body,w.disc,w.water,'#f2ffff',[0,1.076,0],[5.58,.035,5.58],undefined,false)
  w.put(body,w.disc,w.stone,shades.stone,[0,1.185,-.08],[3.90,.20,3.4])
  const arch=lathe(w,[[2.017,-.054],[2.035,-.076],[2.11,-.076],[2.14,-.045],[2.14,.046],[2.11,.076],
    [2.03,.076],[2.018,.052],[2.017,-.054]],96);arch.rotateX(Math.PI/2)
  w.put(body,arch,parts.alloy,'#edb651',[0,2.82,-.112],[1,1,1])
  for(let i=0;i<30;i++){
    const a=i*Math.PI/15
    w.put(body,w.orb,parts.alloy,shades.brass,[Math.sin(a)*2.079,2.82+Math.cos(a)*2.079,-.017],[.042,.042,.027])
  }
  w.put(body,w.orb,parts.alloy,shades.gold,[0,4.87,-.105],[.375,.33,.22])
  parts.paw(body,0,4.87,.015,.33,4,false)
  animalStatues(w,body,1.285,parts)
  const v:number[]=[],uv:number[]=[],ix:number[]=[]
  for(let j=0;j<=8;j++)for(let i=0;i<=14;i++){
    const t=j/8,s=i/14,a=(s-.5)*.50,r=2.85+.145*Math.sin(t*Math.PI/2)+.019*Math.sin(s*47+t*3)
    v.push(Math.sin(a)*r,1.097-.875*t*t,Math.cos(a)*r);uv.push(s,1-t)
    if(i&&j){const b=j*15+i,p=b-15;ix.push(p-1,b-1,p,p,b-1,b)}
  }
  const sheet=w.geometry(buffered(v,ix,undefined,uv))
  for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])w.put(body,sheet,flow,'#ffffff',[0,0,0],[1,1,1],[0,a,0],false)
  parts.paw(body,0,.637,2.974,.68,4,false)
  for(let i=0;i<17;i++){
    const a=(i+.60)*Math.PI*2/17
    if(Math.cos(a)>.94)continue
    parts.flowers(body,Math.sin(a)*3.00,.21,Math.cos(a)*3.00,.79,904+i)
  }
  return body
}

function quay(w:Workshop,g:T.Group,parts:PlazaParts,changed:()=>void) {
  const green=parkPlants(w,g),garden=gardenPlants(w,g,490)
  for(const [x,z,h] of [[-5.6,8.5,4.8],[5.75,9.22,5.05],[-4.63,-5.4,3.87],[4.78,-5.8,3.82],
    [-9.0,-11,4.39],[9.55,-11.2,3.6],[-17.7,11.8,4.24],[16,10.8,4.72]]){
    if(z>0){
      garden.add('botanical/evergreen',x,-.077,z,h)
      garden.add('botanical/boxwood',x,-.065,z+.85,.79)
      garden.add('botanical/boxwood',x+Math.sign(x)*.72,-.065,z+.52,.56)
    }else green.tree(x,0,z,h)
  }
  for(let i=0;i<52;i++) {
    const a=i*Math.PI*2/52,x=26.55*Math.sin(a),z=22.2*Math.cos(a)-1
    if(Math.abs(x)<4&&z>14)continue
    green.cypress(x,-.03,z,2.17+w.rng()*1.68)
  }
  for(const side of [-1,1]) {
    for(let j=0;j<5;j++){
      const x=side*4.28,z=j*4.73-9.43
      parts.lamp(g,x,z,.94,j%2===0?-side:0)
      if(j%2===1) {
        const chair=w.group('城市商街长椅',g)
        chair.position.set(x,.03,z+1.25);chair.rotation.y=-side*Math.PI/2+.10
        for(const dx of [-.67,.67]){
          w.beam(chair,[dx,.05,-.25],[dx,.52,-.18],.07,parts.alloy,shades.iron)
          w.beam(chair,[dx,.05,.22],[dx,.49,.16],.07,parts.alloy,shades.iron)
          w.beam(chair,[dx,.42,-.17],[dx,.95,-.32],.055,parts.alloy,shades.iron)
          w.beam(chair,[dx,.64,.16],[dx,.68,-.27],.050,parts.alloy,shades.iron)
        }
        for(let k=0;k<4;k++)w.put(chair,w.box,w.rough,'#bb8b58',[0,.49,-.18+k*.116],[1.66,.068,.106])
        for(let k=0;k<3;k++)w.put(chair,w.box,w.rough,'#ce995e',[0,.65+k*.123,-.235-k*.031],[1.68,.095,.06])
      }
    }
  }
  // Terraced gardens rise between the rear towers and the avenue.
  for(const [x,z,r,y] of [[-11.2,-15.2,3.8,.95],[1.6,-15.7,3.1,1.35],[4.8,-15.3,2.76,1.80],[-7.9,-13.4,2.41,.63]]){
    w.put(g,w.disc,w.stone,'#caba9e',[x,y*.5,z],[r*2,y,r*1.53])
    w.put(g,w.disc,w.grass,'#819963',[x,y+.02,z],[r*2.01,.09,r*1.55])
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9
      const u=x+Math.sin(a)*r*.85,v=z+Math.cos(a)*r*.56,h=1.05+w.rng()*.66
      if(i===0)garden.add('botanical/spirea',u,y+.06,v,.83)
      else if(i===1||i===8)garden.add('botanical/abelia',u,y+.06,v,h*.73)
      else green.cypress(u,y+.06,v,h)
    }
    garden.add('botanical/pieris',x,y+.06,z,1.93)
  }
  garden.finish(changed)
}

export function buildPetopiaCity(w:Workshop,parent:T.Group,changed:()=>void) {
  const g=w.group('奇趣城市岛 · Petopia City Island',parent),parts=plazaParts(w)
  const water=cityWater(w)
  ground(w,g);cityFountain(w,g,parts,water.flow);buildCityArchitecture(w,g,parts);quay(w,g,parts,changed);terracedFalls(w,g,water.flow)
  const ride=cityLightRail(w,w.group('City elevated railway',g),parts)
  ride(0)
  let arrival:number|undefined
  return {update(elapsed:number) {
    arrival ??= elapsed
    ride(Math.max(0,elapsed-arrival))
    water.update(elapsed)
    w.ripples.offset.set((elapsed*.021)%1,(elapsed*.063)%1)
  }}
}
