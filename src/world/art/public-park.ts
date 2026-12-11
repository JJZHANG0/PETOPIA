import { sitePath } from '../../site-path'
import * as T from 'three'
import { Workshop, buffered, randomSequence } from './workshop'
import { parkPlants } from './park-plants'
import { treeLine, pavilionIsland, upperStream } from './plaza-horizon'
import { waterfall } from './terrain'

function surface(w: Workshop, group: T.Group, geometry: T.BufferGeometry, material: T.Material) {
  const mesh = new T.Mesh(w.geometry(geometry),material)
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

// A walkable promenade and four raised, fan-shaped garden quarters surround the water feature.
function sector(w:Workshop,g:T.Group, r0:number,r1:number, a0:number,a1:number,height:number, thick:number,color:string, turf=false) {
  const p:number[]=[],idx:number[]=[],uv:number[]=[]
  const steps=32
  for(let i=0;i<=steps;i++) {
    const a=a0+(a1-a0)*i/steps, c=Math.cos(a),s=Math.sin(a)
    for(const [r,y] of [[r0,height],[r1,height],[r0,height-thick],[r1,height-thick]]) {
      p.push(c*r,y,s*r);uv.push(c*r*.36,s*r*.36)
    }
    if(i) {const k=i*4;idx.push(k-4,k,k-3,k-3,k,k+1,k-4,k-2,k,k,k-2,k+2,k-3,k+1,k-1,k-1,k+1,k+3)}
  }
  for(const k of [0,steps*4])idx.push(k,k+1,k+2,k+1,k+3,k+2)
  const material=w.material((turf?w.grass:w.stone).clone())
  material.color.set(color);material.side=T.DoubleSide
  return surface(w,g,buffered(p,idx,undefined,uv),material)
}

function curvedRoof(w:Workshop,g:T.Group) {
  // Right-bank glasshouse. The barrel vault is open at its two glazed gables.
  const house=w.group('Conservatory',g)
  house.position.set(24.8,3.03,-5.3);house.rotation.y=-.43;house.scale.setScalar(1.19)
  const width=6.0,depth=4.2,h=2.05,rad=width/2
  w.put(house,w.box,w.stone,'#c0ad86',[0,.15,0],[width+.46,.3,depth+.48])
  const glass=w.material(new T.MeshPhysicalMaterial({color:'#82bbca',roughness:.22,metalness:.16,clearcoat:.9,transparent:true,opacity:.77,side:T.DoubleSide}))
  // Build the barrel explicitly so that the spring line meets the windows.
  const verts:number[]=[],idx:number[]=[]
  for(let j=0;j<=30;j++) {
    const a=Math.PI*j/30;verts.push(Math.cos(a)*rad,h+Math.sin(a)*rad*.72,-depth/2,Math.cos(a)*rad,h+Math.sin(a)*rad*.72,depth/2)
    if(j){const k=j*2;idx.push(k-2,k-1,k,k,k-1,k+1)}
  }
  surface(w,house,buffered(verts,idx),glass)
  const copper='#bc944f'
  for(let j=0;j<=6;j++) {
    const z=-depth/2+j*depth/6
    for(const side of [-1,1]) w.put(house,w.box,w.brass,copper,[side*rad,h/2,z],[.12,h,.13])
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/16,b=(i+1)*Math.PI/16
      w.beam(house,[Math.cos(a)*rad,h+Math.sin(a)*rad*.72,z],[Math.cos(b)*rad,h+Math.sin(b)*rad*.72,z],.078,w.brass,copper)
    }
  }
  for(const side of [-1,1]) {
    w.put(house,w.box,glass,'#ffffff',[side*rad,h*.5,0],[.03,h,depth])
    w.put(house,w.box,w.brass,copper,[side*rad,h,0],[.18,.16,depth+.25])
    for(let k=0;k<=6;k++) {
      const x=(k/6-.5)*width
      w.put(house,w.box,w.brass,copper,[x,h*.5,side*depth/2],[.085,h,.12])
    }
    w.put(house,w.box,glass,'#ffffff',[0,h*.51,side*depth/2],[width,h,.052])
  }
  w.put(house,w.box,w.brass,copper,[0,h+rad*.72,0],[.1,.12,depth+.3])
}

function kiosk(w:Workshop,g:T.Group) {
  const k=w.group('Information and flower kiosk',g)
  k.position.set(-13.15,0,9.15);k.rotation.y=.63
  w.put(k,w.box,w.stone,'#c5aa87',[0,.12,0],[4.6,.24,3.05])
  const wood='#aa6940',trim='#68442f'
  w.put(k,w.box,w.rough,wood,[0,1.22,0],[4.0,2.13,2.55])
  w.put(k,w.box,w.rough,'#755337',[0,1.67,1.303],[3.70,1.06,.05])
  for(let j=0;j<14;j++)w.put(k,w.box,w.rough,j%3===0?'#ad7448':'#97633e',[(j-6.5)*.254,1.66,1.337],[.249,1.02,.024])
  const display=w.material(new T.MeshStandardMaterial({color:'#ffe4a6',emissive:'#e4ac4e',emissiveIntensity:.34}))
  for(const x of [-1.22,-.42,.42,1.22]){
    w.put(k,w.box,w.rough,'#6c4b32',[x,1.70,1.37],[.58,.58,.037])
    w.put(k,w.box,display,'#ffffff',[x,1.70,1.4],[.49,.49,.025])
    w.put(k,w.orb,w.brass,'#bb995c',[x,1.71,1.43],[.15,.14,.026])
  }
  for(let i=0;i<20;i++)w.put(k,w.box,w.rough,i%3?'#b87847':'#c48b54',[(i-9.5)*.199,.51,1.30],[.19,.72,.085])
  w.put(k,w.box,w.rough,'#d99e66',[0,.94,1.49],[4.25,.13,.66])
  for(const s of [-1,1])w.put(k,w.box,w.rough,trim,[s*1.96,1.51,1.31],[.14,2.69,.14])
  w.put(k,w.box,w.rough,trim,[0,2.74,0],[4.45,.26,2.99])
  w.put(k,w.box,w.stone,'#f0cf92',[0,2.91,0],[4.36,.13,2.91])
  for(let i=0;i<15;i++){
    const x=(i-7)*.277,color=i%2?'#fbdfab':'#d8864d'
    w.put(k,w.box,w.rough,color,[x,2.41,1.82],[.279,.048,1.08],[.24,0,0])
    w.put(k,w.orb,w.rough,color,[x,2.22,2.33],[.276,.277,.047])
  }
  const board=w.material(new T.MeshStandardMaterial({color:'#f5d493',roughness:.74}))
  for(let i=0;i<7;i++) {
    w.put(k,w.box,w.rough,'#705039',[-1.43+i*.47,1.12,1.50],[.32,.38,.055],[-.16,0,0])
    w.put(k,w.box,board,'#ffffff',[-1.43+i*.47,1.12,1.53],[.26,.32,.02],[-.16,0,0])
    w.put(k,w.orb,w.brass,'#b38543',[-1.43+i*.47,1.14,1.56],[.105,.085,.016])
  }
  w.put(k,w.orb,w.brass,'#bd8e46',[0,2.94,1.59],[.85,.85,.11])
  w.put(k,w.orb,w.rough,'#ffdf9a',[0,2.89,1.66],[.27,.23,.045])
  for(let i=0;i<4;i++){
    const a=-.98+i*.65;w.put(k,w.orb,w.rough,'#ffdf9a',[.195*Math.sin(a),2.98+.13*Math.cos(a),1.66],[.086,.116,.032],[0,0,-a*.42])
  }
}

function bridge(w:Workshop,parent:T.Group, x:number,z:number,y:number, turn:number) {
  const g=w.group('Stone footbridge',parent)
  g.position.set(x,y,z);g.rotation.y=turn
  const s=new T.Shape()
  s.moveTo(-3.2,-.6);s.lineTo(-2.78,-.6);s.bezierCurveTo(-2.38,1.40,2.38,1.40,2.78,-.6)
  s.lineTo(3.2,-.6);s.lineTo(3.2,.08);s.quadraticCurveTo(0,2.48,-3.2,.08);s.closePath()
  const arch=w.geometry(new T.ExtrudeGeometry(s,{depth:1.62,bevelEnabled:true,bevelSegments:1,bevelThickness:.035,bevelSize:.03,curveSegments:26}))
  w.put(g,arch,w.stone,'#dcc8a6',[0,0,-.81],[1,1,1])
  for(const side of [-1,1])for(let i=0;i<=14;i++) {
    const x=-3.2+6.4*i/14,base=.13+1.15*(1-(x/3.2)**2)
    const x2=x+6.4/14,y2=.13+1.15*(1-(x2/3.2)**2)
    w.put(g,w.tube,w.stone,'#e9d0a1',[x,base+.31,side*.82],[i%3===0?.17:.09,.67,i%3===0?.17:.09])
    if(i<14)w.beam(g,[x,base+.65,side*.82],[x2,y2+.65,side*.82],.13,w.stone,'#f6dbb7')
  }
}

function backdrop(w:Workshop,g:T.Group) {
  const rng=randomSequence(807)
  const peak=(a:number)=> 12+5*Math.sin(a*7+1.4)+2.8*Math.sin(a*16)+2*Math.cos(a*29)+1.5*Math.sin(a*47)
  for(const [r,hue,h] of [[108,'#85a5ae',1],[88,'#74989a',.70],[65,'#74936a',.45]] as const) {
    const v:number[]=[],idx:number[]=[],c:number[]=[]
    for(let j=0;j<=4;j++)for(let i=0;i<=192;i++) {
      const a=(i%192)/192*Math.PI*2, height=peak(a+r*.03)*h
      const rr=r+(j-2)*5
      v.push(Math.sin(a)*rr, height*(1-Math.abs(j-2)*.55)-1.5,Math.cos(a)*rr)
      const light=.70+.22*rng()+.06*j
      c.push(light,light,light)
      if(j&&i){const k=j*193+i;idx.push(k-194,k-193,k,k-194,k,k-1)}
    }
    surface(w,g,buffered(v,idx,c),w.material(new T.MeshStandardMaterial({color:hue,vertexColors:true,roughness:1,side:T.DoubleSide})))
  }
  treeLine(w,g)
  for(const [x,y,z,r,seed] of [[-26,14,-44,5.3,71],[29,16,-54,6.1,93],[48,18,5,3.8,77],[-44,13,28,4.6,43]])
    pavilionIsland(w,g,x,y,z,r,seed)

}

export function buildPublicPark(w:Workshop,g:T.Group) {
  const plants=parkPlants(w,g),rng=randomSequence(9218)
  const fallingWater:T.Texture[]=[]
  const tex=new T.TextureLoader()
  const load=(file:string, color:boolean,repeat:number)=>{
    const t=w.texture(tex.load(sitePath('assets/stone/'+file)))
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=8
    if(color)t.colorSpace=T.SRGBColorSpace
    return t
  }
  const plazaMat=w.material(new T.MeshStandardMaterial({map:load('promenade.webp',true,11),bumpMap:load('promenade-height.webp',false,11),bumpScale:.033,roughness:.83}))
  const floor=surface(w,g,new T.CircleGeometry(39,144),plazaMat)
  floor.rotation.x=-Math.PI/2;floor.position.y=-.014
  const earth=surface(w,g,new T.CircleGeometry(128,120),w.material(new T.MeshStandardMaterial({color:'#84a16e'})))
  earth.rotation.x=-Math.PI/2;earth.position.y=-.55
  for(let q=0;q<4;q++) {
    for(let j=0;j<3;j++){
      const r=16+j*4.9, y=(q>1?1.17:1.02)+j*(q>1?1.42:1.16),a0=q*Math.PI/2+(q===1?.53:3.25/r),a1=(q+1)*Math.PI/2-(q===0?.53:3.25/r)
      sector(w,g,r,r+4.84,a0,a1,y,y+.51,'#b4a184')
      sector(w,g,r+.08,r+4.78,a0,a1,y+.036,.075,'#92ac68',true)
      sector(w,g,r-.07,r+.16,a0,a1,y+.10,1.1,'#d1b893')
      sector(w,g,r-.19,r+.26,a0,a1,y+.15,.12,'#ead2b1')
      for(let i=0;i<=15;i++) {
        const a=a0+(a1-a0)*(i+.33)/16,rad=r+1.7
        const x=Math.cos(a)*rad,z=Math.sin(a)*rad
        if(i%6===0)plants.cypress(x,y,z,2.2+rng()*1.3)
        else {
          // These repeated reliefs belong to the public architecture, distinct from claimable plots.
          const angle=Math.PI*1.5-a
          if(i%3===1)plants.hedge(x-.42,y+.01,z+.35,.70+rng()*.33)
          w.put(g,w.box,w.stone,'#e6ce9f',[x,y+.31,z],[.54,.62,.18],[0,angle,0])
          w.put(g,w.orb,w.stone,'#eadbb9',[x,y+.60,z],[.54,.42,.18],[0,angle,0])
          w.put(g,w.box,w.stone,'#dfcdac',[x,y+.06,z],[.75,.14,.43],[0,angle,0])
          // The rear of each relief follows the contour of its raised planting bed.
          w.put(g,w.disc,w.rough,'#697844',[x,y+.045,z],[1.19,.08,.80],[0,angle,0],false)
          const nx=-Math.cos(a),nz=-Math.sin(a)
          w.put(g,w.orb,w.brass,'#c8a969',[x+nx*.106,y+.49,z+nz*.106],[.10,.094,.046],[0,angle,0],false)
        }
      }
    }
  }
  // Long bands of darker paving frame the visitor's path from the stone gate.
  for(const side of [-1,1]) for(let i=0;i<36;i++) {
    const z=6.85+i*.94
    const width=z>20?4.03:3.42
    w.put(g,w.box,w.stone,['#b3977a','#bd9e81','#bda889'][i%3],[side*width,.002,z],[.27,.032,.931],undefined,false)
    w.put(g,w.box,w.stone,'#e5ceaf',[side*(width-.18),.002,z],[.075,.033,.931],undefined,false)
  }
  for(const side of [-1,1]){
    // Cut-stone planting troughs flank the ceremonial approach, leaving a clear central path.
    for(const z of [8.2,15.5,26.1]){
      const x=side*(z>22?5.25:4.92),length=z>22?3.9:5.5
      w.put(g,w.box,w.stone,'#c7ac87',[x,.14,z],[1.81,.28,length])
      w.put(g,w.box,w.stone,'#e5cba3',[x,.30,z],[1.89,.10,length+.08])
      w.put(g,w.box,w.rough,'#6b7850',[x,.358,z],[1.68,.05,length-.18])
    }
    for(let k=0;k<8;k++){
      const z=5.6+k*2.4
      for(let j=0;j<3;j++)plants.flowers(side*(4.30+.48*j+.29*rng()),.35,z+rng()*1.4,.94+rng()*.45)
    }
    plants.tree(side*7.85,0,13.5,7.2+side*.24)
    plants.tree(side*11.8,0,3.4,5.4,side<0)
    plants.tree(side*19,1.1,-11.2,5.9)
    plants.tree(side*10.4,0,29.6,8.7)
    plants.tree(side*12.6,0,35.4,8.4)
    for(let j=0;j<10;j++) plants.flowers(side*(4.75+.8*rng()),.36,24.5+rng()*3.15,.86+rng()*.32)
    for(let j=0;j<2;j++){
      const x=side*(10.8+j*1.7),z=-16.6-4.7*j,h=.99+1.03*j
      w.put(g,w.box,w.stone,'#bda98b',[x,h*.49,z-.64],[4.8,h,1.45])
      w.put(g,w.box,w.stone,'#e6cca3',[x,h,z-.63],[4.95,.13,1.58])
      fallingWater.push(waterfall(w,g,x,h+.14,z+.13,3.58,h+.13,-side*.11))
    }
    plants.tree(side*13.6,3.0,-21,6.4)
    bridge(w,g,side*12.3,-10.5,.16,side*.46)
    const stream=surface(w,g,new T.CircleGeometry(1,80),w.water)
    stream.position.set(side*12.6,.014,-11.2);stream.rotation.x=-Math.PI/2;stream.scale.set(3.5,8.7,1)
  }
  fallingWater.push(...upperStream(w,g,plants))
  for(const side of [-1,1])for(let j=0;j<5;j++){
    const x=side*(7.4+j*2.22),z=-16.8-j*.62
    plants.hedge(x,1.18,z,.80+j*.074)
    if(j%2===0)plants.flowers(x+.42,1.20,z+.44,.75,true)
  }
  // The small west kiosk and the opposite glass pavilion are visible from the entrance axis.
  kiosk(w,g);curvedRoof(w,g);backdrop(w,g)
  return {update(time:number){for(const map of fallingWater)map.offset.y=time*.34}}
}
