import * as THREE from 'three'
import { Workshop, type Point } from './workshop'

const ivory = '#eee1c5', honey = '#ceb991', darkStone = '#af9c79', gold = '#d5ac5b'

function archBlock(w: Workshop, inner: number, outer: number, start: number, end: number, depth: number) {
  const s = new THREE.Shape()
  s.moveTo(Math.cos(start)*outer,Math.sin(start)*outer)
  s.absarc(0,0,outer,start,end,false)
  s.lineTo(Math.cos(end)*inner,Math.sin(end)*inner)
  s.absarc(0,0,inner,end,start,true)
  s.closePath()
  const geom = new THREE.ExtrudeGeometry(s,{depth, bevelEnabled:true, bevelThickness:.018, bevelSize:.018, bevelSegments:1, curveSegments:18})
  geom.translate(0,0,-depth/2)
  return w.geometry(geom)
}

function inscription(w:Workshop,g:THREE.Group,word:string,pos:Point,width:number,height:number) {
  const c=document.createElement('canvas'); c.width=768;c.height=128
  const ctx=c.getContext('2d')!
  ctx.font='600 81px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle='#ffebba'
  ctx.fillText(word,c.width/2,c.height*.52,c.width-30)
  const map=w.texture(new THREE.CanvasTexture(c));map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4
  const material=w.material(new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  const mesh=new THREE.Mesh(w.geometry(new THREE.PlaneGeometry(width,height)),material)
  mesh.position.set(...pos); g.add(mesh)
}

function paw(w:Workshop,g:THREE.Group,x:number,y:number,z:number,size:number,shade:string) {
  const pad=(dx:number,dy:number,sx:number,sy:number,turn:number) =>
    w.put(g,w.orb,w.brass,shade,[x+dx*size,y+dy*size,z],[sx*size,sy*size,.13*size],[0,0,turn])
  pad(0,-.15,.54,.41,0)
  pad(-.32,.08,.19,.29,.45);pad(-.12,.25,.20,.3,.15)
  pad(.12,.25,.20,.30,-.15);pad(.32,.08,.19,.29,-.45)
}

export function entrance(w:Workshop) {
  const g=w.group('Cemetery entrance');g.position.z=8
  // The walk-through opening is part of the doorway's pick volume.
  // Its curved top follows the visible inner arch and moves with the gate.
  const opening = new THREE.Shape()
  opening.moveTo(-2.42, 0)
  opening.lineTo(2.42, 0)
  opening.lineTo(2.42, 3.39)
  opening.absarc(0, 3.39, 2.42, 0, Math.PI, false)
  opening.closePath()
  const portal = new THREE.Mesh(w.geometry(new THREE.ShapeGeometry(opening)), w.material(new THREE.MeshBasicMaterial({side: THREE.DoubleSide})))
  portal.visible = false
  g.add(portal)
  for (const sign of [-1,1]) {
    const x=sign*2.78
    for(const [h,width,height,depth] of [[.18,1.38,.36,1.54],[.48,1.19,.23,1.36],
      [.84,1.04,.56,1.15],[1.15,1.12,.13,1.2],[2.15,.9,1.91,1.04],
      [3.12,1.13,.18,1.22],[3.31,1.23,.18,1.38],[3.48,1.12,.16,1.26]])
      w.put(g,w.box,w.stone,h<1?honey:ivory,[x,h,0],[width,height,depth])
    for (const off of [-.29,.29]) {
      w.put(g,w.tube,w.stone,'#d3c2a0',[x+off,2.14,.58],[.17,1.84,.17])
      w.put(g,w.tube,w.stone,ivory,[x+off,1.27,.58],[.24,.12,.24])
    }
    // The wing piers carry the lanterns and connect the arch to the garden wall.
    for (const [dx,h] of [[1.05,1.35],[2.25,1.78]]) {
      w.put(g,w.box,w.stone,honey,[x+sign*dx,h/2,-.12],[.6,h,.75])
      w.put(g,w.box,w.stone,ivory,[x+sign*dx,h+.05,-.12],[.73,.14,.88])
      w.put(g,w.orb,w.stone,ivory,[x+sign*dx,h+.24,-.12],[.34,.34,.34])
    }
    w.put(g,w.box,w.stone,'#c6b58f',[x+sign*1.39,.63,-.15],[2.2,1.18,.43])
    w.put(g,w.box,w.stone,ivory,[x+sign*1.39,1.25,-.15],[2.3,.14,.59])
  }
  const cloth = new THREE.Shape()
  cloth.moveTo(-.38,0);cloth.lineTo(.38,0);cloth.lineTo(.38,-1.07)
  cloth.lineTo(0,-1.31);cloth.lineTo(-.38,-1.07);cloth.closePath()
  const pennant=w.geometry(new THREE.ShapeGeometry(cloth))
  const silk=w.material(new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.74}))
  for(const sign of [-1,1]) {
    const x=sign*4.58
    w.put(g,w.tube,w.brass,'#847554',[x,2.30,-.02],[.07,3.02,.07])
    w.beam(g,[x-.52,3.70,-.02],[x+.52,3.70,-.02],.065,w.brass,gold)
    w.put(g,w.orb,w.brass,gold,[x,3.90,-.02],[.15,.22,.15])
    w.put(g,pennant,silk,'#d4b278',[x,3.66,.028],[1,1,1])
    w.put(g,pennant,silk,'#7a8760',[x,3.63,.032],[.89,.92,1])
    paw(w,g,x,3.08,.057,.46,'#efdcb2')
  }
  const base=3.39, r=2.42, outer=3.13, n=17
  w.put(g,archBlock(w,r,outer,0,Math.PI,1.04),w.stone,darkStone,[0,base,0],[1,1,1])
  const step=Math.PI/n, block=archBlock(w,r+.03,outer+.015,0,step-.012,.12)
  for(let i=0;i<n;i++) {
    const color = ['#dccaaa','#e8d7b4','#dfcdae','#e4d1ac'][i%4]
    for(const z of [-.56,.56]) w.put(g,block,w.stone,color,[0,base,z],[1,1,1],[0,0,i*step+.006])
  }
  for(const z of [-.59,.59]) {
    w.put(g,archBlock(w,r-.05,r+.1,0,Math.PI,.12),w.stone,ivory,[0,base,z],[1,1,1])
    w.put(g,archBlock(w,outer-.08,outer+.09,0,Math.PI,.13),w.stone,ivory,[0,base,z],[1,1,1])
  }
  w.put(g,w.orb,w.stone,'#dfc99b',[0,6.62,0],[1.14,1.1,.6])
  w.put(g,w.orb,w.brass,gold,[0,6.62,.235],[.94,.94,.19])
  paw(w,g,0,6.62,.34,.93,'#fff0c7')
  w.put(g,w.box,w.brass,'#ac8648',[0,6.00,.67],[2.47,.48,.11])
  w.put(g,w.box,w.rough,'#494f3d',[0,6,.74],[2.40,.40,.04])
  inscription(w,g,'P E T O P I A',[0,5.996,.774],2.27,.39)
  return g
}

export function fountain(w:Workshop,g:THREE.Group) {
  const x=-7.45,z=17
  const water=w.water
  for(const [diam,h,thick,col] of [[7.3,-.05,.22,'#c8b999'],[6.9,.11,.26,'#deceb0'],
    [6.4,.32,.29,'#eee0c6'],[6.13,.48,.12,'#8ac3bd']] as const)
    w.put(g,w.disc,col==='#8ac3bd'?water:w.stone,col==='#8ac3bd'?'#ffffff':col,[x,h,z],[diam,thick,diam])
  for(const r of [3.16,3.28]) w.put(g,w.torus,w.stone,ivory,[x,.52,z],[r,r,.95],[-Math.PI/2,0,0])
  for(const [d,h,t] of [[2,.62,.24],[1.6,.86,.31],[.98,1.35,.78],[1.38,1.81,.16]]) {
    w.put(g,w.disc,w.stone,honey,[x,h,z],[d,t,d])
  }
  for(const [rotation,r] of [[[.2,.22,.35],1.48],[[1.02,.54,-.65],1.56],[[.58,-.65,.55],1.48]] as [Point,number][])
    w.put(g,w.torus,w.brass,gold,[x,3.27,z],[r,r,r*1.3],rotation)
  w.put(g,w.orb,w.brass,'#e4be75',[x,3.27,z],[1.34,1.34,1.34])
  paw(w,g,x,3.27,z+.59,.99,'#fff0c7')
  const stream=w.material(new THREE.MeshPhysicalMaterial({color:'#d4eee5',transparent:true,opacity:.64,
    roughness:.23,metalness:.08,depthWrite:false}))
  const jet=w.geometry(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0,1.26,.51),new THREE.Vector3(0,2.59,1.58),new THREE.Vector3(0,.56,2.58)),24,.038,6,false))
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    for(const scale of [.79,1.22]) {
      w.put(g,w.torus,stream,'#ffffff',[x+Math.sin(a)*2.59,.548,z+Math.cos(a)*2.59],
        [.24*scale,.24*scale,.31],[-Math.PI/2,0,0],false)
    }
    w.put(g,jet,stream,'#ffffff',[x,0,z],[1,1,1],[0,a,0],false)
    w.put(g,w.torus,stream,'#ffffff',[x+Math.sin(a)*2.59,.56,z+Math.cos(a)*2.59],
      [.22,.22,.52],[-Math.PI/2,0,0],false)
  }
}

export function pavilion(w:Workshop,g:THREE.Group,x:number,y:number,z:number,s:number) {
  function column(dx:number,dz:number,h:number,size:number,height:number,col:string){
    w.put(g,w.disc,w.stone,col,[x+dx*s,y+h*s,z+dz*s],[size*s,height*s,size*s])
  }
  column(0,0,.14,5.6,.28,honey);column(0,0,.36,5.13,.21,ivory)
  const count=8
  for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count,dx=Math.sin(a)*1.99,dz=Math.cos(a)*1.99
    for(const [h,d,th] of [[.62,.52,.32],[.88,.41,.13],[2.01,.31,2.16],[3.13,.43,.21],[3.31,.59,.17]])
      column(dx,dz,h,d,th,ivory)
  }
  column(0,0,3.51,4.76,.38,'#d1c0a0');column(0,0,3.76,4.98,.13,ivory)
  const dome=w.geometry(new THREE.SphereGeometry(1,36,14,0,Math.PI*2,0,Math.PI/2))
  w.put(g,dome,w.stone,'#bcbba7',[x,y+3.83*s,z],[2.31*s,1.63*s,2.31*s])
  const ribPath = Array.from({length: 10}, (_, j) => {
    const t = j * Math.PI / 18
    return new THREE.Vector3(0, Math.sin(t) * 1.65, Math.cos(t) * 2.33)
  })
  const rib = w.geometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPath), 14, .031, 4, false))
  for (let i = 0; i < 12; i++) {
    w.put(g, rib, w.stone, '#e3d6b7', [x, y + 3.83*s, z], [s,s,s], [0,i*Math.PI/6,0])
  }
  column(0,0,5.55,.50,.23,honey)
  w.put(g,w.orb,w.brass,gold,[x,y+5.87*s,z],[.33*s,.49*s,.33*s])
}

export function furniture(w:Workshop,g:THREE.Group) {
  for(const [x,z,angle] of [[3.8,20,-Math.PI/2],[-3.86,10.7,Math.PI/2],
    [10,-7,-Math.PI/2],[-10,-10,Math.PI/2]]) {
    const co=Math.cos(angle),si=Math.sin(angle)
    const pt=(dx:number,h:number,dz:number):Point=>[x+co*dx+si*dz,h,z-si*dx+co*dz]
    for(const dx of [-.74,.74]){
      w.put(g,w.box,w.stone,honey,pt(dx,.31,0),[.24,.67,.70],[0,angle,0])
      w.put(g,w.box,w.stone,ivory,pt(dx,.69,.04),[.27,.13,.78],[0,angle,0])
      w.beam(g,pt(dx,.59,-.22),pt(dx,1.2,-.32),.09,w.brass,'#6c694d')
    }
    for(const dz of [-.22,0,.22]) w.put(g,w.box,w.rough,'#9f805a',pt(0,.69,dz),[2.17,.12,.17],[0,angle,0])
    for(const h of [.94,1.14]) w.put(g,w.box,w.rough,'#a88860',pt(0,h,-.28),[2.17,.15,.10],[0,angle,0])
  }
  const glass=w.material(new THREE.MeshStandardMaterial({color:'#fff0c9',emissive:'#f2c16d',emissiveIntensity:.26,roughness:.35}))
  for(const [x,z] of [[3.62,23],[-3.62,23],[3.6,11.4],[-3.6,11.4],
    [9.7,-1],[-9.7,-1],[9.7,-14],[-9.7,-14]]) {
    for (const [h,diam,th] of [[.14,.43,.3],[.38,.27,.26],[1.52,.11,2.1],[2.60,.32,.13]])
      w.put(g,w.tube,w.brass,'#64614d',[x,h,z],[diam,th,diam])
    w.put(g,w.box,glass,'#ffffff',[x,2.9,z],[.29,.49,.29])
    for(const dx of [-.16,.16]) for(const dz of [-.16,.16])
      w.put(g,w.box,w.brass,'#62604d',[x+dx,2.88,z+dz],[.035,.55,.035])
    w.put(g,w.tube,w.brass,'#77725a',[x,3.17,z],[.53,.12,.53])
    w.put(g,w.orb,w.brass,'#827655',[x,3.32,z],[.20,.22,.20])
  }
}

export { buildPublicLandmarks } from './plaza'
